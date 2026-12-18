"use strict";
const crypto = require("node:crypto");
const price = 3990;
const reserved = new Set(
  "admin api projetos barber wdm-barber shopping loja gestao vendezap radio jornada player office shopping iptv login js css assets admin-barber download img abtec app encontrar encontrapet digitacao jogos leitor landingpage".split(
    " ",
  ),
);
class AppError extends Error {
  constructor(message, status = 400) {
    super(message);
    this.status = status;
  }
}
function ok(x, msg = "Dados inválidos.", code = 400) {
  if (!x) throw new AppError(msg, code);
}
function slug(s) {
  ok(
    typeof s === "string" &&
      /^[a-z][a-z0-9-]{1,39}$/.test(s) &&
      !reserved.has(s),
    "Endereço indisponível. Use letras minúsculas, números e hífen.",
  );
  return s;
}
function str(x, n = 80, m = 1) {
  ok(
    typeof x === "string" && x.trim().length >= m && x.trim().length <= n,
    "Confira o tamanho dos campos.",
  );
  return x.trim();
}
function num(x, max = 9999999, min = 0) {
  ok(
    Number.isSafeInteger(x) && x >= min && x <= max,
    "Número fora do intervalo.",
  );
  return x;
}
function email(x) {
  let e = str(x, 180).toLowerCase();
  ok(/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(e), "E-mail inválido.");
  return e;
}
function phone(x) {
  let p = str(x, 25).replace(/\D/g, "");
  if (p.length <= 11) p = "55" + p;
  ok(/^55[1-9]\d{9,10}$/.test(p), "Informe o WhatsApp com DDD.");
  return p;
}
function clock(s) {
  ok(/^([01]\d|2[0-3]):[0-5]\d$/.test(s), "Horário inválido.");
  return +s.slice(0, 2) * 60 + +s.slice(3);
}
const today = (ms = Date.now()) =>
  new Intl.DateTimeFormat("sv-SE", { timeZone: "America/Sao_Paulo" }).format(
    ms,
  );
const uid = () => crypto.randomInt(1000000, 2 ** 46);
const allowed = (x) => ok(x, "Acesso não autorizado.", 403);
const active = (d) => !d.suspended && (d.demo || d.until >= today());
function newShop(id, name, owner, until, demo = false) {
  slug(id);
  let base = structuredClone(require("./seed.json"));
  if (!demo) {
    base.team = [
      {
        ...base.team[0],
        name: "Proprietário",
        role: "Proprietário",
        skills: [0],
        active: false,
      },
    ];
    base.services = [{ name: "Corte", price: 45, min: 30 }];
    base.posts = [];
    base.reviews = [];
  }
  return {
    ...base,
    id,
    name: str(name, 56),
    address: demo ? "Salto, SP" : "",
    bio: demo
      ? "Cortes clássicos, degradês e barba na navalha em Salto, SP."
      : "",
    owner: email(owner),
    until: day(until),
    demo,
    suspended: false,
    revision: 1,
    likes: [],
    favorites: [],
    blocks: [],
    outbox: [],
    theme: "#e9bd74",
    logo: demo ? "seal.svg" : "icon.png",
    cover: "cover.webp",
    mp: null,
  };
}
function day(d) {
  ok(
    typeof d === "string" &&
      /^\d{4}-\d{2}-\d{2}$/.test(d) &&
      Number.isFinite(Date.parse(d)) &&
      new Date(d).toISOString().startsWith(d),
    "Data inválida.",
  );
  return d;
}
function access(d, u) {
  let root = !!u?.root,
    owner = root || (!!u?.verified && !!d.owner && u.email === d.owner);
  let staff =
    u?.verified && !owner
      ? d.team.findIndex((p) => p.active && p.mail && p.mail === u.email)
      : -1;
  return { root, owner, staff, manager: owner || staff >= 0 };
}
function view(d, u) {
  const { owner, staff, manager, root } = access(d, u),
    live = active(d);
  if (!live && !owner)
    throw new AppError("Barbearia temporariamente indisponível.", 403);
  const { id, name, address, bio, wa, theme, logo, cover, revision, services } =
    d;
  let appointments = d.appointments
    .filter((a) => owner || (u && (a.user === u.id || a.p === staff)))
    .map((a) => {
      let { user, rate, ...other } = a;
      return {
        ...other,
        own: user === u?.id,
        ...(owner || a.p === staff ? { rate } : {}),
      };
    });
  return {
    id,
    name,
    address,
    bio,
    wa,
    theme,
    logo,
    cover,
    revision,
    services,
    manager,
    owner,
    staff,
    root,
    live,
    appointments,
    team: d.team.map((p) =>
      owner
        ? p
        : (({ name, role, start, end, pause, back, skills, active, days }) => ({
            name,
            role,
            start,
            end,
            pause,
            back,
            skills,
            active,
            days,
          }))(p),
    ),
    busy: [
      ...d.blocks,
      ...d.appointments.filter((a) => a.status !== "Cancelado"),
    ]
      .filter((a) => a.date >= today())
      .map(({ p, date, t, min, id, user }) => ({
        p,
        date,
        t,
        min,
        ...(owner || (u && (user === u.id || staff === p)) ? { id } : {}),
      })),
    reviews: d.reviews.map(([n, t, v]) => [n, t, v]),
    posts: d.posts.map((p) => ({
      ...p,
      liked: d.likes.includes(p.id + ":" + u?.id),
      saved: d.favorites.includes(p.id + ":" + u?.id),
    })),
    user: u
      ? {
          name: u.name,
          email: u.email,
          phone: u.phone || "",
          verified: u.verified,
        }
      : null,
    blocks: d.blocks.filter((x) => owner || staff === x.p),
    ...(owner
      ? {
          until: d.until,
          suspended: d.suspended,
          subscription: d.mp?.status || "",
          checkout: d.mp?.link || "",
          plan: price,
        }
      : {}),
    demo: d.demo,
  };
}
function queue(d, a, action) {
  d.outbox = d.outbox.filter((q) => q.id !== a.id);
  if (!a.notify || d.demo || !process.env.WA_TOKEN) return;
  let when = Date.parse(a.date + "T00:00:00-03:00") + a.t * 60000;
  const event = {
    id: a.id,
    key: crypto.randomUUID(),
    phone: a.phone,
    shop: d.name,
    customer: a.customer,
    service: a.name,
    when,
    action,
    due: Date.now(),
    attempts: 0,
  };
  d.outbox.push(event);
  if (a.status === "Confirmado" && when > Date.now() + 86400000)
    d.outbox.push({
      ...event,
      key: crypto.randomUUID(),
      action: "Lembrete",
      due: when - 86400000,
    });
}
function overlaps(d, a, old) {
  return [...d.blocks, ...d.appointments].some(
    (x) =>
      x.status !== "Cancelado" &&
      x.id !== old &&
      x.p === a.p &&
      x.date === a.date &&
      x.t < a.t + a.min &&
      x.t + x.min > a.t,
  );
}
function mutate(d, u, b) {
  ok(u, "Entre na sua conta.", 401);
  let { owner, staff, manager, root } = access(d, u);
  if (b.op === "license") {
    allowed(root);
    d.suspended = !!b.suspended;
    d.until = day(b.until);
    d.revision++;
    return;
  }
  allowed(active(d));
  const post = d.posts.find((x) => x.id === b.id),
    a = d.appointments.find((x) => x.id === b.id);
  const manages = (p) => owner || (p === staff && staff >= 0);
  const who = u.name || "Cliente";
  switch (b.op) {
    case "book": {
      let { s, p, t, date, ref } = b;
      day(date);
      num(s);
      num(p);
      num(t, 1439);
      let service = d.services[s],
        person = d.team[p];
      ok(
        person?.active && service && person.skills.includes(s),
        "Serviço indisponível.",
      );
      if (b.id != null) {
        allowed(
          a && a.status === "Confirmado" && (a.user === u.id || manages(a.p)),
        );
        allowed(owner || a.user === u.id || staff === p);
      }
      let min = service.min,
        from = clock(person.start);
      ok(
        day(date) <= today(Date.now() + 21 * 86400000) &&
          Date.parse(date + "T00:00:00-03:00") + t * 60000 > Date.now() &&
          person.days.includes(new Date(date + "T12:00Z").getUTCDay()) &&
          t >= from &&
          (t - from) % 30 === 0 &&
          t + min <= clock(person.end) &&
          !(
            person.pause &&
            t < clock(person.back) &&
            t + min > clock(person.pause)
          ),
        "Horário indisponível.",
      );
      ok(
        ref == null || d.posts.some((z) => z.id === ref && z.s === s),
        "Referência inválida.",
      );
      ok(
        !overlaps(d, { p, t, date, min }, a?.id),
        "Horário ocupado. Selecione outro.",
        409,
      );
      ok(
        b.price === service.price && b.min === min,
        "O serviço mudou. Confira o preço e a duração.",
        409,
      );
      const item = {
        id: a?.id || uid(),
        s,
        p,
        t,
        date,
        ref: ref ?? null,
        user: a?.user || u.id,
        customer: a?.customer || who,
        phone: phone(a?.phone || u.phone),
        rate: person.rate,
        min,
        name: service.name,
        price: service.price,
        status: "Confirmado",
        notify: a ? a.notify : !!b.notify,
      };
      if (a) Object.assign(a, item);
      else d.appointments.push(item);
      queue(d, item, a ? "Reagendamento" : "Confirmação");
      return item.id;
    }
    case "status":
      allowed(a && (manages(a.p) || (!b.done && a.user === u.id)));
      ok(a.status === "Confirmado", "Atendimento já atualizado.", 409);
      a.status = b.done ? "Concluído" : "Cancelado";
      if (!b.done) queue(d, a, "Cancelamento");
      else d.outbox = d.outbox.filter((x) => x.id !== a.id);
      break;
    case "toggle": {
      ok(post && ["saved", "liked"].includes(b.field));
      const list = b.field === "liked" ? d.likes : d.favorites,
        k = b.id + ":" + u.id,
        index = list.indexOf(k);
      if (index >= 0) list.splice(index, 1);
      else list.push(k);
      if (b.field === "liked") post.likes += index >= 0 ? -1 : 1;
      break;
    }
    case "comment":
      ok(post);
      post.comments.push([who, str(b.text, 350)]);
      break;
    case "removeComment":
      allowed(owner);
      ok(post);
      post.comments.splice(num(b.index, post.comments.length - 1), 1);
      break;
    case "review":
      d.reviews = d.reviews.filter((x) => x[3] !== u.id);
      d.reviews.push([who, str(b.text, 300), num(b.score, 5, 1), u.id]);
      break;
    case "post":
      allowed(manages(b.p));
      ok(
        d.team[num(b.p)]?.active &&
          d.team[b.p].skills.includes(num(b.s)) &&
          b.media,
      );
      d.posts.unshift({
        id: uid(),
        name: str(b.name, 120),
        s: b.s,
        p: b.p,
        src: b.media,
        video: !!b.video,
        comments: [],
        likes: 0,
      });
      break;
    case "block":
      allowed(manages(b.p));
      ok(d.team[num(b.p)]);
      day(b.date);
      num(b.min, 1440, 1);
      num(b.t, 1439);
      ok(b.min + b.t <= 1440 && !overlaps(d, b), "O período já está ocupado.");
      d.blocks.push({ id: uid(), p: b.p, t: b.t, min: b.min, date: b.date });
      break;
    case "unblock":
      allowed(d.blocks.some((x) => x.id === b.id && manages(x.p)));
      d.blocks = d.blocks.filter((x) => x.id !== b.id);
      break;
    default: {
      allowed(owner);
      ok(
        b.rev === d.revision,
        "Dados alterados em outra sessão. Reabra o formulário.",
        409,
      );
      if (b.op === "staff") {
        const p = b.person,
          i = num(b.i, d.team.length);
        ok(p.days?.length && p.skills?.length, "Marque dias e serviços.");
        let v = {
          name: str(p.name),
          role: str(p.role || "Barbeiro"),
          mail: p.mail ? email(p.mail) : "",
          tel: p.tel ? phone(p.tel) : "",
          days: p.days.map((k) => num(k, 6)),
          skills: p.skills.map((k) => num(k, d.services.length - 1)),
          start: p.start,
          end: p.end,
          pause: p.pause || "",
          back: p.back || "",
          rate: num(p.rate, 100),
          active: !!p.active,
        };
        ok(
          clock(v.start) < clock(v.end) &&
            (!(v.pause || v.back) ||
              (clock(v.pause) >= clock(v.start) &&
                clock(v.back) > clock(v.pause) &&
                clock(v.back) <= clock(v.end))),
          "Confira os horários da equipe.",
        );
        ok(
          !v.mail || !d.team.some((p, k) => i !== k && v.mail === p.mail),
          "Este e-mail já faz parte da equipe.",
        );
        d.team[i] = v;
      } else if (b.op === "service") {
        let i = num(b.i, d.services.length);
        ok(b.ids.length);
        b.ids.forEach((k) => num(k, d.team.length - 1));
        d.services[i] = {
          name: str(b.name),
          price: num(Math.round(b.price * 100), 10000000) / 100,
          min: num(b.min, 600, 5),
        };
        d.team.forEach((p, k) => {
          p.skills = p.skills.filter((a) => a !== i);
          if (b.ids.includes(k)) p.skills.push(i);
        });
      } else if (b.op === "settings") {
        d.name = str(b.name, 56);
        d.address = str(b.address, 180, 0);
        d.bio = str(b.bio, 300, 0);
        d.wa = b.wa ? phone(b.wa) : "";
        ok(/^#[a-f0-9]{6}$/i.test(b.theme));
        d.theme = b.theme;
      } else if (b.op === "brand") {
        ok(["logo", "cover"].includes(b.field) && b.media && !b.video);
        d[b.field] = b.media;
      } else throw new AppError("Ação desconhecida.");
      d.revision++;
    }
  }
}
module.exports = {
  AppError,
  ok,
  slug,
  email,
  phone,
  str,
  day,
  today,
  access,
  view,
  mutate,
  newShop,
  active,
  price,
};
