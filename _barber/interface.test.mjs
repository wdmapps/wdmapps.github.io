import { JSDOM } from "jsdom";
import assert from "node:assert/strict";
import fs from "node:fs";
const source = fs.readFileSync(
  new URL("../barber/app.js", import.meta.url),
  "utf8",
);
for (const role of ["demo", "visitor", "owner"]) {
  const demo = role === "demo",
    owner = role === "owner";
  const html = fs.readFileSync(
    new URL(demo ? "../barber/index.html" : "loja.html", import.meta.url),
    "utf8",
  );
  const dom = new JSDOM(html, {
    url: "https://wdmapps.com.br/" + (demo ? "barber" : "teste") + "/",
    runScripts: "outside-only",
  });
  const w = dom.window,
    doc = w.document;
  w.scrollTo = () => {};
  w.structuredClone = structuredClone;
  w.HTMLDialogElement.prototype.showModal = function () {
    this.open = true;
  };
  w.HTMLDialogElement.prototype.close = function () {
    this.open = false;
  };
  let identity = null, restore;
  const user = {
    uid: "teste",
    emailVerified: true,
    displayName: "William Moraes",
    email: "teste@example.org",
    providerData: [{ providerId: "google.com" }],
  };
  w.BarberAccount = {
    observe: (cb) => {
      restore = cb;
      if (!demo) cb(null);
    },
    google: async () => user,
    logout: async () => {},
  };
  const snapshot = {
    name: "Loja Teste",
    city: "Salto",
    about: "",
    wa: "",
    contact: "",
    reviews: [],
    posts: [],
    appointments: [],
    services: [],
    team: [],
    revision: 0,
  };
  let refresh, abort;
  if (!demo)
    w.BarberLive = {
      get owner() {
        return owner && !!identity;
      },
      slug: "teste",
      identify: (u) => {
        identity = u;
      },
      connect: (cb, stop) => {
        refresh = cb;
        abort = stop;
        cb(snapshot);
      },
      save: async (data) => {
        Object.assign(snapshot, data);
        refresh(snapshot);
      },
      available: () => true,
      reserve: async (a) => {
        snapshot.appointments.push(a);
        refresh(snapshot);
      },
    };
  w.eval(source);
  const referral = doc.querySelector("footer .wdm-referral");
  assert.equal(referral.textContent, "Quer um site como este? Conheça a WDM Apps");
  const link = referral.querySelector("a");
  assert.equal(link.href, "https://wdmapps.com.br/landingpage/");
  assert.equal(link.target, "_blank");
  assert(link.relList.contains("noopener"));
  const text = () => doc.getElementById("app").textContent;
  const head = () => doc.getElementById("head").textContent;
  assert.equal(text().includes("Imperial"), demo);
  assert.equal(head().includes("Painel"), demo);
  w.login();
  assert.equal(
    doc.querySelector("dialog").textContent.includes("cliente de teste"),
    demo,
  );
  if (demo) {
    restore(user);
    assert(!doc.querySelector("dialog").open);
    assert(head().includes("William"));
    await w.leave();
    assert(!head().includes("William"));
    w.login();
  }
  await w.googleEnter();
  assert(head().includes("William"));
  assert.equal(head().includes("Painel"), demo || owner);
  w.go("admin");
  assert.equal(text().includes("Nova publicação"), demo || owner);
  if (owner || demo) {
    assert(w.settings().includes("R$ 29,90/mês"));
    assert(w.settings().includes("diretamente à WDM Apps"));
    assert(!w.settings().includes("/imperial"));
  }
  if (!demo) {
    if (owner) {
      w.editService();
      const form = doc.querySelector("dialog form");
      for (const key of ["nome", "price", "minutes"])
        form[key] = form.elements.namedItem(key);
      form.nome.value = "Corte";
      await w.serviceSave(form, 0);
      assert.equal(snapshot.services.length, 1);
      w.editStaff();
      const staff = doc.querySelector("dialog form");
      staff.elements.namedItem("nome").value = "Bruno";
      await w.staffSave(staff, 0);
      assert.equal(snapshot.team.length, 1);
      w.go("shop");
      w.start(0);
      w.pick(0);
      const button = doc.querySelector(".times button");
      assert(button);
      const time = Number(button.getAttribute("onclick").match(/\d+/)[0]);
      w.reviewSlot(time);
      snapshot.services[0].price = 62;
      refresh(snapshot);
      await w.confirmSlot(time, 0);
      assert.equal(snapshot.appointments.length, 0);
      assert.match(doc.querySelector("dialog").textContent, /mudaram/);
      assert.match(doc.querySelector("dialog").textContent, /62,00/);
      await w.confirmSlot(time, 0);
      assert.equal(snapshot.appointments[0].customer, "William Moraes");
      const entry = snapshot.appointments[0];
      assert.equal(entry.price, 62);
      refresh({ ...snapshot, appointments: [] });
      w.whatsapp(entry.id);
      assert.match(doc.getElementById("draft").value, /Corte/);
      refresh(snapshot);
      w.go("agenda");
      assert(text().includes("Corte"));
      entry.customer = "Cliente da loja";
      w.go("admin");
      w.move(entry.id);
      assert(!doc.querySelector("dialog").textContent.includes("Trocar serviço"));
      w.pick(0, entry.date);
      w.reviewSlot(time);
      assert.match(doc.querySelector("dialog").textContent, /Cliente · Cliente da loja/);
    }
    assert.equal(w.localStorage.length, 0);
    abort();
    assert(text().includes("indisponível"));
  } else {
    await w.leave();
    w.guestMode();
    w.go("admin");
    assert(text().includes("demonstração"));
    w.start(0);
    w.pick(0);
    const first = () => Number(doc.querySelector(".times button").getAttribute("onclick").match(/\d+/)[0]);
    const t = first();
    w.reviewSlot(t);
    w.confirmSlot(t, 0);
    w.go("agenda");
    const id = Number(doc.querySelector("#app [onclick^='move']").getAttribute("onclick").match(/\d+/)[0]);
    w.move(id);
    w.pick(0);
    const t2 = first();
    w.reviewSlot(t2);
    w.confirmSlot(t2, 0);
    w.change(id, false);
    w.setStatus(id, false);
    assert(text().includes("Cancelado"));
    w.login();
    await w.googleEnter();
    w.go("agenda");
    assert(!text().includes("Cancelado"));
  }
  dom.window.close();
  console.log("OK interface", role);
}
