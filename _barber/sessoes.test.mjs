import { initializeTestEnvironment } from "@firebase/rules-unit-testing";
import { JSDOM } from "jsdom";
import * as firestore from "firebase/firestore";
import { readFileSync } from "node:fs";

import assert from "node:assert/strict";
import {
  reserve,
  available,
  saveCatalog,
  publish,
} from "../barber/reservas.mjs";
const { getDoc, doc, setDoc } = firestore;
const env = await initializeTestEnvironment({
  projectId: "demo-barber",
  firestore: {
    host: "127.0.0.1",
    port: 8787,
    rules: readFileSync("_barber/firestore.rules", "utf8"),
  },
});
const until = async (fn, msg) => {
  for (let i = 0; i < 120; i++) {
    if (fn()) return;
    await new Promise((r) => setTimeout(r, 100));
  }
  throw Error("timeout " + msg);
};
const windows = [],
  listeners = [];
function session(uid) {
  const dom = new JSDOM(readFileSync("_barber/loja.html", "utf8"), {
    url: "https://wdmapps.com.br/teste/",
    runScripts: "outside-only",
  });
  const w = dom.window;
  windows.push(w);
  const ctx = env.authenticatedContext(uid, {
    email: uid + "@example.org",
    email_verified: true,
  });
  const db = ctx.firestore();
  w.scrollTo = () => {};
  w.structuredClone = structuredClone;
  w.HTMLDialogElement.prototype.showModal = function () {
    this.open = true;
  };
  w.HTMLDialogElement.prototype.close = function () {
    this.open = false;
  };
  w.BarberAccount = {
    observe: (cb) =>
      cb({
        uid,
        emailVerified: true,
        displayName: uid,
        email: uid + "@example.org",
      }),
  };
  const adapter = readFileSync("barber/loja.mjs", "utf8").split(
    "const slug =",
  )[1];
  const src = "const slug =" + adapter.split("const script =")[0];
  const bindings = {
    ...firestore,
    onSnapshot: (...args) => {
      const off = firestore.onSnapshot(...args);
      listeners.push(off);
      return off;
    },
    location: w.location,
    window: w,
    document: w.document,
    console,
    getApp: () => null,
    getFirestore: () => db,
    reserve,
    available,
    saveCatalog,
    publish,
  };
  Function(...Object.keys(bindings), src)(...Object.values(bindings));
  w.eval(readFileSync("barber/app.js", "utf8"));
  return w;
}
try {
  await env.withSecurityRulesDisabled(async (ctx) => {
    const db = ctx.firestore();
    await setDoc(doc(db, "barberManual/teste"), {
      ownerEmail: "dono@example.org",
      active: true,
    });
    await setDoc(doc(db, "barberManual/teste/public/catalog"), {
      name: "Barbearia Teste",
      team: [],
      services: [],
      city: "Salto",
      wa: "",
      about: "",
      revision: 0,
    });
  });
  const o = session("dono"),
    a = session("ana"),
    b = session("bruno");
  await until(() => o.BarberLive.owner, "owner");
  assert(!a.BarberLive.owner);
  await o.BarberLive.save({
    name: "Barbearia Real",
    city: "Salto",
    wa: "",
    about: "",
    revision: 0,
    services: [{ name: "Corte", min: 40, price: 40 }],
    team: [
      {
        name: "Pedro",
        role: "Barbeiro",
        active: true,
        start: "09:00",
        end: "17:00",
        days: [0, 1, 2, 3, 4, 5, 6],
        skills: [0],
        rate: 35,
      },
    ],
  });
  await until(
    () =>
      [a, b, o].every(
        (w) => w.document.querySelector("h1")?.textContent === "Barbearia Real",
      ),
    "catalog",
  );
  o.go("admin");
  a.start(0);
  a.pick(0);
  b.start(0);
  b.pick(0);
  const first = (w) =>
    Number(
      w.document
        .querySelector(".times button")
        .getAttribute("onclick")
        .match(/\d+/)[0],
    );
  const t = first(a);
  assert.equal(first(b), t);
  a.reviewSlot(t);
  await a.confirmSlot(t, 0);
  await until(
    () => o.document.querySelector("#app").textContent.includes("ana"),
    "agenda",
  );
  await until(() => first(b) !== t, "slot disappears");
  a.go("agenda");
  await until(
    () => a.document.querySelector("#app").textContent.includes("Corte"),
    "client",
  );
  b.document.querySelector("dialog").close();
  b.go("agenda");
  assert(!b.document.querySelector("#app").textContent.includes("Corte"));
  const btn = [...a.document.querySelectorAll("#app button")].find(
    (b) => b.textContent === "Cancelar",
  );
  const id = Number(btn.getAttribute("onclick").match(/\d+/)[0]);
  await a.setStatus(id, false);
  await until(
    () => o.document.querySelector("#app").textContent.includes("Cancelado"),
    "cancel",
  );
  b.pick(0);
  await until(() => first(b) === t, "reopen");
  console.log(
    "OK 3 sessões simultâneas, catálogo, reserva, disponibilidade sincronizada, privacidade, cancelamento e reabertura",
  );
} finally {
  listeners.forEach((off) => off());
  await env.cleanup();
  windows.forEach((w) => w.close());
}
