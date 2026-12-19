import { initializeTestEnvironment } from "@firebase/rules-unit-testing";
import { JSDOM } from "jsdom";
import * as firestore from "firebase/firestore";
import { readFileSync, mkdtempSync, rmSync } from "node:fs";
import { join } from "node:path";
import { tmpdir } from "node:os";
import { provision } from "./contas.mjs";
import { initializeApp } from "firebase-admin/app";
import { getFirestore } from "firebase-admin/firestore";

import assert from "node:assert/strict";
import {
  reserve,
  available,
  saveCatalog,
  publish,
} from "../barber/reservas.mjs";
process.env.FIRESTORE_EMULATOR_HOST = "127.0.0.1:8787";
const operator = getFirestore(initializeApp({ projectId: "demo-barber" }));
const root = mkdtempSync(join(tmpdir(), "barber-sessoes-"));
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
  const dom = new JSDOM(readFileSync(join(root, "teste/index.html"), "utf8"), {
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
  await env.clearFirestore();
  await provision(operator, root, "criar", "teste", {
    name: "Barbearia Teste",
    city: "Salto",
    email: "dono@example.org",
    paid: true,
  });
  const o = session("dono"),
    a = session("ana"),
    b = session("bruno");
  await until(() => o.BarberLive.owner, "owner");
  assert(!a.BarberLive.owner);
  const catalog = {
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
  };
  await o.BarberLive.save(catalog);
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
  await o.BarberLive.save({
    ...catalog,
    revision: 1,
    services: [{ name: "Corte", min: 40, price: 52 }],
  });
  await until(() => a.services(false).includes("52"), "novo preço");
  await a.confirmSlot(t, 0);
  assert.match(a.document.querySelector("dialog").textContent, /mudaram/);
  assert.equal(first(b), t);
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
  o.change(id, true);
  a.move(id);
  a.pick(0);
  const otherDay = a.document.querySelectorAll(".dates button")[3];
  const date = otherDay.getAttribute("onclick").match(/'(.*?)'/)[1];
  a.pick(0, date);
  const movedTime = first(a);
  a.reviewSlot(movedTime);
  await a.confirmSlot(movedTime, 0);
  const formatted = date.split("-").reverse().join("/");
  await until(() => o.document.querySelector("#app").textContent.includes(formatted), "reagendamento");
  await o.setStatus(id, true);
  assert.match(o.document.querySelector("dialog").textContent, /dados mudaram/);
  assert(!o.document.querySelector("#app").textContent.includes("Concluído"));
  o.document.querySelector("dialog").close();
  a.go("agenda");
  await until(() => a.document.querySelector("#app").textContent.includes(formatted), "nova data");
  b.pick(0, date);
  await until(() => first(b) !== movedTime, "novo bloqueio");
  a.change(id, false);
  await a.setStatus(id, false);
  await until(
    () => o.document.querySelector("#app").textContent.includes("Cancelado"),
    "cancel",
  );
  await until(() => first(b) === movedTime, "reopen");
  b.reviewSlot(movedTime);
  await b.confirmSlot(movedTime, 0);
  await until(() => o.document.querySelector("#app").textContent.includes("bruno"), "nova reserva");
  const finish = [...o.document.querySelectorAll("#app button")].find(
    (button) => button.textContent === "Concluir",
  );
  const otherId = Number(finish.getAttribute("onclick").match(/\d+/)[0]);
  o.change(otherId, true);
  await o.setStatus(otherId, true);
  await until(() => o.finance().includes("52,00"), "receita");
  assert.match(o.finance(), /18,20/);
  assert(!a.document.querySelector("#app").textContent.includes("bruno"));
  console.log(
    "OK ativação, 3 sessões, preço, reserva, reagendamento, conflito, privacidade, cancelamento, reabertura, conclusão e comissão",
  );
} finally {
  listeners.forEach((off) => off());
  await env.cleanup();
  await operator.terminate();
  rmSync(root, { recursive: true, force: true });
  windows.forEach((w) => w.close());
}
