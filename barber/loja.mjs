import "./conta-fonte.js";
import { getApp } from "firebase/app";
import {
  getFirestore,
  doc,
  getDocFromServer,
  collection,
  onSnapshot,
  query,
  where,
  orderBy,
  limit,
  documentId,
  setDoc,
  addDoc,
  deleteDoc,
} from "firebase/firestore";
import { reserve, available, saveCatalog, publish } from "./reservas.mjs?v=2";

const slug = location.pathname.split("/")[1];
if (!/^[a-z0-9][a-z0-9-]{1,55}$/.test(slug) || slug === "barber")
  throw Error("Endereço inválido");
const shop = doc(getFirestore(getApp("wdm-barber")), "barberManual", slug);
const ref = (p) => doc(shop, p);
const value = async (r) => (await getDocFromServer(r)).data();
const list = (p) => collection(shop, p);
let privateListeners = [],
  roleVersion = 0,
  mediaVersion = 0;
let personal = [],
  feedback = [],
  posts = [],
  catalog,
  owner = false,
  trial = false,
  uid = null,
  profileReady = false,
  profile = {},
  appointments = [],
  days = {};
let notify,
  stop,
  failed = false;
function emit() {
  if (!catalog || failed) return;
  const team = catalog.team.map((p, i) => ({
    ...p,
    ...(owner
      ? {
          mail: personal[i]?.mail || "",
          tel: personal[i]?.tel || "",
          rate: Number(personal[i]?.rate || 0),
        }
      : {}),
  }));
  const reviews = [],
    feed = posts
      .filter((p) => catalog.services[p.s] && catalog.team[p.p])
      .map((p) => ({
        ...p,
        saved: !!profile.saved?.includes(p.id),
        likes: 0,
        liked: false,
        comments: [],
      }));
  for (const f of feedback) {
    if (f.kind === "review") {
      reviews.push([f.name, f.text, f.score]);
      continue;
    }
    const post = feed.find((p) => p.id === f.post);
    if (!post) continue;
    if (f.kind === "comment") post.comments.push([f.name, f.text]);
    if (f.kind === "like") f.uid === uid ? (post.liked = true) : post.likes++;
  }
  notify({
    ...catalog,
    team,
    posts: feed,
    contact: profile.phone || "",
    reviews,
    appointments: appointments.map((a) => ({
      ...a,
      rate: a.rate ?? personal[a.p]?.rate ?? 0,
    })),
  });
}
function abort() {
  if (failed) return;
  failed = true;
  owner = false;
  privateListeners.forEach((un) => un());
  stop();
}
function watch(r, fn) {
  return onSnapshot(
    r,
    { includeMetadataChanges: true },
    (s) => {
      if (!s.metadata.hasPendingWrites && !failed) fn(s);
    },
    abort,
  );
}
function connect(cb, offline, today) {
  notify = cb;
  stop = offline;
  watch(ref("public/catalog"), (s) => {
    if (!s.exists()) return abort();
    const c = s.data();
    if (
      !Array.isArray(c.services) ||
      !Array.isArray(c.team) ||
      c.services.some(
        (s) =>
          !Number.isInteger(s.min) ||
          s.min < 5 ||
          s.min > 600 ||
          !Number.isFinite(s.price),
      ) ||
      c.team.some(
        (p) =>
          typeof p.name !== "string" ||
          !Array.isArray(p.skills) ||
          p.skills.some((k) => !Number.isInteger(k) || !c.services[k]),
      )
    )
      return abort();
    catalog = c;
    document.title = catalog.name + " · WDM Barber";
    emit();
  });
  watch(query(list("days"), where(documentId(), ">=", today)), (s) => {
    days = Object.fromEntries(s.docs.map((d) => [d.id, d.data().slots]));
    emit();
  });
  watch(list("feedback"), (s) => {
    feedback = s.docs.map((d) => d.data());
    emit();
  });
  const cache = new Map();
  watch(query(list("posts"), orderBy("id", "desc"), limit(60)), async (s) => {
    const version = ++mediaVersion;
    try {
      const result = await Promise.all(
        s.docs.map(async (d) => {
          if (cache.has(d.id)) return cache.get(d.id);
          const p = d.data();
          if (
            !Number.isInteger(p.s) ||
            !Number.isInteger(p.p) ||
            !Number.isSafeInteger(p.id) ||
            !Number.isInteger(p.parts) ||
            p.parts < 1 ||
            p.parts > 5
          )
            return null;
          const pieces = await Promise.all(
            Array.from({ length: p.parts }, (_, i) =>
              value(doc(d.ref, "media", String(i))),
            ),
          );
          p.src = pieces.map((x) => x.value).join("");
          if (
            !/^data:(image|video)\/[a-zA-Z0-9.+-]+;base64,[A-Za-z0-9+/=]+$/.test(
              p.src,
            )
          )
            return null;
          cache.set(d.id, p);
          return p;
        }),
      );
      if (version === mediaVersion) {
        posts = result.filter(Boolean);
        emit();
      }
    } catch {
      abort();
    }
  });
}
async function identify(user) {
  const version = ++roleVersion;
  privateListeners.forEach((un) => un());
  privateListeners = [];
  owner = false;
  trial = false;
  personal = [];
  appointments = [];
  profile = {};
  profileReady = false;
  uid = user?.uid || null;
  emit();
  if (!uid || failed) return;
  let role = false;
  let isTrial = false;
  if (user.emailVerified) {
    try {
      const account = await value(shop);
      role = account?.active === true;
      isTrial = role && account.trial === true && !account.lastPayment;
    } catch (e) {
      if (e.code !== "permission-denied") return abort();
    }
  }
  if (version !== roleVersion || failed) return;
  if (role) {
    try {
      const team = await value(ref("private/team"));
      if (version !== roleVersion) return;
      personal = team?.personal || [];
    } catch {
      if (version === roleVersion) abort();
      return;
    }
  }
  if (version !== roleVersion || failed) return;
  owner = role;
  trial = isTrial;
  emit();
  function observe(r, fn) {
    privateListeners.push(
      onSnapshot(
        r,
        { includeMetadataChanges: true },
        (s) => {
          if (
            version !== roleVersion ||
            s.metadata.hasPendingWrites ||
            s.metadata.fromCache
          )
            return;
          fn(s);
          emit();
        },
        () => {
          if (version === roleVersion) abort();
        },
      ),
    );
  }
  observe(ref("clients/" + uid), (s) => {
    profile = s.data() || {};
    profileReady = true;
  });
  if (owner)
    observe(ref("private/team"), (s) => {
      personal = s.data()?.personal || [];
    });
  observe(
    owner
      ? list("appointments")
      : query(list("appointments"), where("uid", "==", uid)),
    (s) => {
      appointments = s.docs.map((d) => d.data());
    },
  );
}
function record(a) {
  const {
    uid,
    id,
    name,
    s,
    p,
    min,
    price,
    customer,
    phone,
    ref = null,
    status,
    date,
    t,
  } = a;
  return {
    uid,
    id,
    name,
    s,
    p,
    min,
    price,
    customer,
    phone,
    ref,
    status,
    date,
    t,
  };
}
window.BarberLive = {
  slug,
  connect,
  identify,
  get owner() {
    return owner;
  },
  get trial() {
    return owner && trial;
  },
  available: (a) => available(days, a, a.old),
  save: ({ team, services, wa, name, about, city, revision }) =>
    saveCatalog(shop, { team, services, wa, name, about, city, revision }),
  async reserve(a, old) {
    const next = record(a);
    const version = roleVersion, revision = catalog.revision;
    // O login pode terminar antes de chegar o primeiro retrato do perfil.
    if (!old && !profileReady && uid) {
      const contact = await value(ref("clients/" + uid));
      if (version !== roleVersion || failed) throw Error("atualizado");
      next.phone = contact?.phone || "";
    }
    return reserve(shop, next, old, revision);
  },
  status: (a, done) =>
    done
      ? reserve(shop, {
          status: "Concluído",
          id: a.id,
          rate: Number(a.rate || 0),
        }, a)
      : reserve(shop, record({ ...a, status: "Cancelado" }), a),
  profile: (phone) => setDoc(ref("clients/" + uid), { phone }, { merge: true }),
  publish: (p) => publish(shop, p),
  async react(kind, name, text = "", score = 5, post = 0, remove = false) {
    if (kind === "saved") {
      const saved = new Set(profile.saved || []);
      remove ? saved.delete(post) : saved.add(post);
      return setDoc(
        ref("clients/" + uid),
        { saved: [...saved] },
        { merge: true },
      );
    }
    const info = { uid, kind, name, text, score, post };
    if (kind !== "like") return addDoc(list("feedback"), info);
    const r = ref("feedback/" + post + "_" + uid);
    return remove ? deleteDoc(r) : setDoc(r, info);
  },
};
const script = document.createElement("script");
script.src = "/barber/app.js?v=vitrine3";
script.onerror = () =>
  (document.getElementById("app").textContent =
    "Não foi possível abrir a loja. Atualize a página.");
document.body.append(script);
