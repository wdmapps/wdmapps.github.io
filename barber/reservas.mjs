import {
  doc,
  getDocFromServer,
  runTransaction,
  writeBatch,
} from "firebase/firestore";

export const dayKey = (a) => a.date + "_" + a.p;
const first = (a) => Math.floor(a.t / 30);
const last = (a) => first(a) + Math.ceil(a.min / 30);
export function available(days, a, old = 0) {
  const slots = days[dayKey(a)] || [];
  return !slots.slice(first(a), last(a)).some((id) => id && id !== old);
}
export function reserve(shop, next, old = null, revision) {
  return runTransaction(shop.firestore, async (tx) => {
    const target = doc(shop, "appointments", String(next.id));
    if (old) {
      const previous = (await tx.get(target)).data();
      if (
        !previous ||
        previous.status !== "Confirmado" ||
        ["id", "uid", "date", "t", "p", "s", "min", "name", "price"].some(
          (field) => previous[field] !== old[field],
        )
      )
        throw Error("atualizado");
      if (next.status === "Concluído") {
        tx.update(target, { status: next.status, rate: next.rate });
        return;
      }
    }
    if (revision !== undefined && next.status === "Confirmado") {
      const catalog = (await tx.get(doc(shop, "public/catalog"))).data();
      if (catalog?.revision !== revision) throw Error("atualizado");
    }
    const days = new Map();
    for (const a of [old, next]) {
      if (!a || days.has(dayKey(a))) continue;
      const ref = doc(shop, "days", dayKey(a));
      const snapshot = await tx.get(ref);
      days.set(dayKey(a), {
        ref,
        slots: snapshot.data()?.slots || Array(48).fill(0),
        free: 0,
        take: 0,
      });
    }
    if (old) {
      const d = days.get(dayKey(old));
      if (d.slots.slice(first(old), last(old)).some((x) => x !== old.id))
        throw Error("atualizado");
      d.free = old.id;
      d.slots.fill(0, first(old), last(old));
    }
    if (next.status === "Confirmado") {
      const d = days.get(dayKey(next));
      if (d.slots.slice(first(next), last(next)).some(Boolean))
        throw Error("ocupado");
      d.slots.fill(next.id, first(next), last(next));
      d.take = next.id;
    }
    for (const { ref, ...d } of days.values()) tx.set(ref, d);
    tx.set(target, next);
  }).catch(async (error) => {
    if (error.code === "permission-denied" && next.status === "Confirmado") {
      const key = dayKey(next);
      const day = await getDocFromServer(doc(shop, "days", key));
      if (!available({ [key]: day.data()?.slots }, next, old?.id))
        throw Error("ocupado");
    }
    throw error;
  });
}
export function saveCatalog(shop, catalog) {
  return runTransaction(shop.firestore, async (tx) => {
    const ref = doc(shop, "public/catalog");
    const original = (await tx.get(ref)).data();
    if (original?.revision !== catalog.revision) throw Error("atualizado");
    const personal = catalog.team.map((p) => ({
      tel: p.tel || "",
      mail: p.mail || "",
      rate: p.rate ?? 0,
    }));
    const mins = (s) =>
      s ? Number(s.slice(0, 2)) * 60 + Number(s.slice(3)) : -1;
    const team = catalog.team.map(
      ({
        name,
        role,
        start,
        end,
        days,
        skills,
        active,
        pause = "",
        back = "",
      }) => ({
        name,
        role,
        start,
        end,
        days,
        skills,
        active,
        pause,
        back,
        from: mins(start),
        to: mins(end),
        lunch: mins(pause),
        resume: mins(back),
      }),
    );
    tx.set(doc(shop, "private/team"), { personal });
    tx.set(ref, { ...catalog, team, revision: catalog.revision + 1 });
  });
}
export async function publish(shop, post) {
  const { src, id, name, p, s, video } = post;
  const ref = doc(shop, "posts", String(id));
  const batch = writeBatch(shop.firestore);
  const parts = src.match(/.{1,640000}/g);
  batch.set(ref, { id, name, p, s, video, parts: parts.length });
  parts.forEach((value, i) =>
    batch.set(doc(ref, "media", String(i)), { value }),
  );
  await batch.commit();
}
