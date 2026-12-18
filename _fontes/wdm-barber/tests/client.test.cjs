const test = require("node:test"),
  assert = require("node:assert/strict"),
  vm = require("node:vm"),
  fs = require("node:fs"),
  path = require("node:path");
const { view, newShop } = require("../api/core.cjs");
test("Tela de cliente e gerência com estado da API", async () => {
  let d = newShop(
    "imperial",
    "Imperial",
    "admin@example.com",
    "2099-01-01",
    true,
  );
  const user = {
    id: "root",
    email: d.owner,
    name: "Dono",
    phone: "5511999999999",
    root: true,
  };
  const state = view(d, user);
  const el = () => ({
    innerHTML: "",
    style: { setProperty() {} },
    addEventListener() {},
    showModal() {},
    close() {},
  });
  const elements = { head: el(), app: el(), modal: el(), toast: el() };
  const document = {
    getElementById: (id) => elements[id],
    documentElement: el(),
    querySelector: () => el(),
  };
  let ctx = vm.createContext({
    document,
    location: { pathname: "/imperial/" },
    window: { scrollTo() {} },
    navigator: {},
    fetch: async (url, o) => ({
      ok: true,
      json: async () =>
        JSON.parse(o.body).op === "config" ? { local: true } : state,
    }),
    setTimeout,
    clearTimeout,
    console,
  });
  const run = (s) => vm.runInContext(s, ctx);
  run(fs.readFileSync(path.join(__dirname, "../public/app.js"), "utf8"));
  await new Promise((resolve) => setImmediate(resolve));
  assert.match(elements.head.innerHTML, /Painel/);
  assert.match(elements.app.innerHTML, /0.webp/);
  for (let i = 0; i < 4; i++) run("tab=" + i + ";shop()");
  run('go("admin")');
  for (let i = 0; i < 5; i++) run("admin=" + i + ";dashboard()");
  assert.match(elements.app.innerHTML, /39,90/);
  for (let x of [
    "login()",
    "newPost()",
    "editStaff()",
    "editService()",
    "blockTime()",
    "detailPost(0)",
    "start(0,0,0)",
    "whatsapp()",
  ])
    run(x);
  run("data.manager=false;data.user=null;nav()");
  assert.doesNotMatch(elements.head.innerHTML, /Painel/);
});
