import {
  initializeTestEnvironment,
  assertFails,
} from "@firebase/rules-unit-testing";
import {
  doc,
  setDoc,
  getDoc,
  updateDoc,
  getDocs,
  collection,
  query,
  where,
  setLogLevel,
} from "firebase/firestore";
import { reserve, saveCatalog, publish } from "../barber/reservas.mjs";
import fs from "node:fs";
import assert from "node:assert/strict";
setLogLevel("error");
const env = await initializeTestEnvironment({
  projectId: "demo-barber",
  firestore: {
    host: "127.0.0.1",
    port: 8787,
    rules: fs.readFileSync(new URL("firestore.rules", import.meta.url), "utf8"),
  },
});
const tenant = (uid, shop = "foo", verified = true) =>
  doc(
    (uid
      ? env.authenticatedContext(uid, {
          email: uid + "@example.org",
          email_verified: verified,
        })
      : env.unauthenticatedContext()
    ).firestore(),
    "barberManual",
    shop,
  );
const owner = tenant("owner"),
  client = tenant("client"),
  other = tenant("other"),
  visitor = tenant(null),
  shopB = tenant("boss", "bar");
const seed = {
  name: "Loja",
  about: "",
  city: "",
  wa: "",
  team: [],
  services: [],
  revision: 0,
};
const catalog = {
  ...seed,
  services: [{ name: "Corte", price: 50, min: 40 }],
  team: [0, 1].map((i) => ({
    name: "Prof" + i,
    role: "Barbeiro",
    skills: [0],
    active: true,
    start: "09:00",
    end: "18:00",
    days: [1],
    rate: 45,
    mail: "privado",
  })),
};
const admin = (fn) =>
  env.withSecurityRulesDisabled((ctx) => fn(ctx.firestore()));
const get = (s, p) => getDoc(doc(s, p));
try {
  await env.clearFirestore();
  await admin(async (db) => {
    for (const [id, name] of [
      ["foo", "owner"],
      ["bar", "boss"],
    ]) {
      await setDoc(doc(db, "barberManual", id), {
        ownerEmail: name + "@example.org",
        active: true,
      });
      await setDoc(doc(db, "barberManual", id, "public/catalog"), seed);
    }
  });
  await assertFails(
    setDoc(doc(owner.firestore, "barberManual/new"), {
      ownerEmail: "owner@example.org",
      active: true,
    }),
  );
  await assertFails(updateDoc(owner, { active: false }));
  await assertFails(getDoc(tenant("owner", "foo", false)));
  await assertFails(getDoc(client));
  await getDoc(owner);
  await saveCatalog(owner, catalog);
  await saveCatalog(shopB, catalog);
  await assertFails(saveCatalog(client, { ...catalog, revision: 1 }));
  await assertFails(get(tenant("owner", "bar"), "private/team"));
  await assertFails(get(visitor, "private/team"));
  assert.equal(
    (await get(visitor, "public/catalog")).data().team[0].mail,
    undefined,
  );
  assert.equal((await get(owner, "private/team")).data().personal[0].rate, 45);
  console.log(
    "OK ativação manual, titular verificado, isolamento e privacidade",
  );
  const a = {
    id: 101,
    uid: "client",
    customer: "Ana",
    phone: "",
    p: 0,
    s: 0,
    date: "2027-01-11",
    t: 540,
    status: "Confirmado",
    min: 40,
    name: "Corte",
    price: 50,
    ref: null,
  };
  const b = { ...a, id: 102, customer: "Beto", uid: "other", t: 570 };
  await assert.rejects(reserve(client, a, null, 0), /atualizado/);
  const result = await Promise.allSettled([
    reserve(client, a),
    reserve(other, b),
  ]);
  console.log(
    result.map((r) =>
      r.status === "fulfilled" ? "ok" : r.reason.message.slice(0, 400),
    ),
  );
  assert.equal(result.filter((r) => r.status === "fulfilled").length, 1);
  const [who, won, lost] =
    result[0].status === "fulfilled" ? [client, a, other] : [other, b, client];
  const path = "appointments/" + won.id;
  await assertFails(get(lost, path));
  assert.equal((await get(shopB, path)).exists(), false);
  await get(owner, path);
  await get(who, path);
  await getDocs(
    query(collection(who, "appointments"), where("uid", "==", won.uid)),
  );
  await getDocs(collection(owner, "appointments"));
  await assertFails(
    updateDoc(doc(who, path), { status: "Concluído", rate: 40 }),
  );
  await assertFails(setDoc(doc(client, "appointments/505"), { ...a, id: 505 }));
  await assertFails(
    updateDoc(doc(lost, "days/2027-01-11_0"), {
      slots: Array(48).fill(0),
      free: won.id,
      take: 0,
    }),
  );
  await reserve(tenant("client", "bar"), a);
  console.log("OK concorrência, horários sobrepostos, consultas e duas lojas");
  const together = [
    { ...a, id: 910, t: 810 },
    { ...b, id: 911, t: 810 },
  ];
  const exact = await Promise.allSettled([
    reserve(client, together[0]),
    reserve(other, together[1]),
  ]);
  assert.equal(exact.filter((r) => r.status === "fulfilled").length, 1);
  assert.equal(
    exact.find((r) => r.status === "rejected").reason.message,
    "ocupado",
  );
  console.log("OK horário idêntico, uma confirmação");
  const moved = { ...won, t: won.t + 30 };
  await reserve(who, moved, won);
  await assert.rejects(
    reserve(owner, { id: won.id, status: "Concluído", rate: 40 }, won),
    /atualizado/,
  );
  await assert.rejects(reserve(owner, { ...won, status: "Cancelado" }, won), /atualizado/);
  assert.equal((await get(owner, path)).data().t, moved.t);
  console.log("OK alterações de catálogo, cancelamento e conclusão com dados antigos");
  const another = { ...moved, p: 1, date: "2027-01-18" };
  await reserve(owner, another, moved);
  await reserve(who, { ...another, status: "Cancelado" }, another);
  const final = { ...a, id: 201 };
  await reserve(client, final, null, 1);
  await reserve(owner, {
    id: 201,
    status: "Concluído",
    rate: 40,
  }, final);
  assert.equal((await get(owner, "appointments/201")).data().rate, 40);
  await publish(owner, {
    id: 42,
    p: 0,
    s: 0,
    name: "Foto",
    src: "a".repeat(750000),
    video: false,
  });
  assert.equal(
    (await get(visitor, "posts/42/media/1")).data().value.length,
    110000,
  );
  await assertFails(
    publish(client, {
      id: 43,
      p: 0,
      s: 0,
      name: "Foto",
      src: "ab",
      video: false,
    }),
  );
  await admin((db) => updateDoc(doc(db, "barberManual/foo"), { active: false }));
  await assertFails(get(visitor, "public/catalog"));
  await assertFails(get(owner, "private/team"));
  await assertFails(reserve(client, { ...a, id: 301, t: 720 }));
  await get(shopB, "public/catalog");
  console.log(
    "OK reagendar, cancelar, concluir, publicar, suspender só uma loja",
  );
} finally {
  await env.cleanup();
}
