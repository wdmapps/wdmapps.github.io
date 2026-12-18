const { initializeApp } = require("firebase-admin/app");
const { getAuth } = require("firebase-admin/auth");
const { getFirestore } = require("firebase-admin/firestore");
const { onRequest } = require("firebase-functions/v2/https");
const { onSchedule } = require("firebase-functions/v2/scheduler");
const { defineJsonSecret } = require("firebase-functions/params");
const { api } = require("./server.cjs");
const { ok } = require("./core.cjs");
const { cloud, dispatch, syncMP } = require("./providers.cjs");
initializeApp();
const db = getFirestore(),
  tenants = db.collection("barberTenants"),
  profiles = db.collection("barberProfiles"),
  keys = defineJsonSecret("BARBER_INTEGRATIONS");
const opt = {
  region: "southamerica-east1",
  secrets: [keys],
  timeoutSeconds: 120,
  maxInstances: 10,
};
function configure() {
  const k = keys.value();
  for (const name of [
    "CLOUD_NAME",
    "CLOUD_KEY",
    "CLOUD_SECRET",
    "MP_TOKEN",
    "WA_TOKEN",
    "WA_VERSION",
    "WA_NUMBER_ID",
    "WA_TEMPLATE",
  ])
    process.env[name] = k[name] || "";
}
const doc = (id) => tenants.doc(id);
// O Firestore rejeita arrays diretamente aninhados. Codificamos listas de pares como mapas.
function encode(d) {
  return {
    ...d,
    reviews: d.reviews.map(([n, t, v, id]) => ({ n, t, v, id: id || null })),
    posts: d.posts.map((p) => ({
      ...p,
      comments: p.comments.map(([n, t]) => ({ n, t })),
    })),
  };
}
function decode(d) {
  return (
    d && {
      ...d,
      reviews: d.reviews.map(({ n, t, v, id }) => [n, t, v, id]),
      posts: d.posts.map((p) => ({
        ...p,
        comments: p.comments.map(({ n, t }) => [n, t]),
      })),
    }
  );
}
const store = {
  get origins() {
    return (process.env.BARBER_ORIGINS || "")
      .split(",")
      .map((s) => s.trim())
      .filter(Boolean);
  },
  config() {
    return {
      local: false,
      firebase: JSON.parse(process.env.BARBER_WEB_CONFIG),
    };
  },
  async identify(req) {
    const token = (req.headers.authorization || "").match(
      /^Bearer (\S+)$/,
    )?.[1];
    if (!token) return null;
    let user;
    try {
      user = await getAuth().verifyIdToken(token, true);
    } catch {
      ok(false, "Sessão expirada. Entre novamente.", 401);
    }
    ok(
      user.email && user.email_verified,
      "Confirme seu e-mail e entre novamente.",
      403,
    );
    const profile = (await profiles.doc(user.uid).get()).data();
    return {
      id: user.uid,
      email: user.email.toLowerCase(),
      name: profile?.name || user.name || user.email.split("@")[0],
      phone: profile?.phone || "",
      verified: true,
      root:
        !!process.env.BARBER_ADMIN_UID &&
        user.uid === process.env.BARBER_ADMIN_UID,
    };
  },
  profile: (u, p) => profiles.doc(u.id).set(p),
  get: async (id) => decode((await doc(id).get()).data()),
  async create(d) {
    try {
      await doc(d.id).create(encode(d));
    } catch (e) {
      if (e.code === 6) ok(false, "Endereço já existe.", 409);
      throw e;
    }
  },
  change(id, fn) {
    return db.runTransaction(async (tx) => {
      let ref = doc(id),
        d = decode((await tx.get(ref)).data());
      ok(d, "Barbearia não encontrada.", 404);
      const result = fn(d);
      ok(
        Buffer.byteLength(JSON.stringify(d)) < 840000,
        "Limite da versão beta atingido. Arquive os registros antigos.",
        409,
      );
      tx.set(ref, encode(d));
      return result;
    });
  },
  async list() {
    return (await tenants.get()).docs.map((s) => decode(s.data()));
  },
  upload: cloud,
};
exports.barberApi = onRequest(opt, (req, res) => {
  configure();
  return api(store)(req, res);
});
exports.barberJobs = onSchedule(
  {
    ...opt,
    schedule: "every 10 minutes",
    timeZone: "America/Sao_Paulo",
    timeoutSeconds: 540,
  },
  async () => {
    configure();
    const shops = await store.list();
    for (const d of shops) {
      if (
        d.mp?.id &&
        process.env.MP_TOKEN &&
        d.mp.status !== "cancelled" &&
        (d.mp.status === "pending" || new Date().getUTCMinutes() < 10)
      )
        try {
          await syncMP(store, d);
        } catch {
          console.warn("Verificar assinatura", d.id);
        }
      await dispatch(store, d);
    }
  },
);
