const test = require("node:test"),
  assert = require("node:assert/strict"),
  { local } = require("../local.cjs");
const { today, mutate, view, newShop } = require("../api/core.cjs");
const fs = require("node:fs"),
  path = require("node:path"),
  os = require("node:os");
const day = today(
  Date.now() +
    86400000 * (new Date(today() + "T12:00Z").getUTCDay() === 6 ? 2 : 1),
);
const booking = {
  op: "book",
  date: day,
  p: 0,
  s: 0,
  price: 45,
  min: 40,
  t: 600,
  ref: 0,
};
const customer = {
  id: "a",
  email: "ana@example.com",
  phone: "5511999998888",
  name: "Ana",
  verified: true,
};
const owner = { ...customer, id: "b", email: "dono@example.com" };
const make = () =>
  newShop("imperial", "Imperial", owner.email, "2099-12-31", true);
test("Privacidade, cliente, profissional e proprietário", () => {
  let d = make();
  d.team[1].mail = "func@example.com";
  let id = mutate(d, customer, booking);
  const outsider = {
    ...customer,
    id: "xyz",
    phone: "5511999990000",
    email: "no@example.com",
  };
  for (let u of [
    null,
    outsider,
    { ...outsider, email: "func@example.com" },
    { ...outsider, email: owner.email, verified: false },
  ]) {
    const state = view(d, u);
    assert.equal(state.appointments.length, 0);
    assert.equal(state.busy.length, 1);
    assert(!state.team[1].mail);
    assert(!JSON.stringify(state).includes(customer.phone));
    assert.throws(() => mutate(d, u, { op: "status", id, done: true }));
  }
  assert.equal(view(d, owner).appointments[0].phone, customer.phone);
  assert.equal(view(d, customer).appointments[0].rate, undefined);
  assert.throws(() => mutate(d, customer, { op: "status", id, done: true }));
  mutate(d, owner, { op: "status", id, done: true });
  assert.equal(view(d, owner).appointments[0].status, "Concluído");
});
test("Conflitos, remarcação, cancelamento, preços e folgas", () => {
  let d = make(),
    id = mutate(d, customer, booking);
  for (const t of [570, 600, 630, 0, 1140])
    assert.throws(() => mutate(d, customer, { ...booking, t }));
  mutate(d, customer, { ...booking, p: 1 });
  assert.throws(() => mutate(d, customer, { ...booking, id, p: 1 }));
  assert.equal(d.appointments[0].p, 0);
  mutate(d, customer, { ...booking, id, t: 660 });
  assert.equal(d.appointments.length, 2);
  assert.throws(() => mutate(d, customer, { ...booking, price: 1 }));
  mutate(d, customer, { op: "status", id, done: false });
  mutate(d, customer, { ...booking, t: 660 });
  mutate(d, owner, { op: "block", date: day, p: 0, t: 780, min: 120 });
  assert.throws(() => mutate(d, customer, { ...booking, t: 810 }));
  d.team[0].pause = "12:00";
  d.team[0].back = "13:00";
  assert.throws(() => mutate(d, customer, { ...booking, t: 720 }));
});
test("Membros, serviços, tema e revisão concorrente", () => {
  let d = make();
  mutate(d, owner, {
    op: "staff",
    rev: 1,
    i: 3,
    person: { ...d.team[1], name: "Rui", mail: "rui@example.com" },
  });
  assert.equal(d.team[3].name, "Rui");
  assert.throws(() =>
    mutate(d, owner, {
      op: "service",
      rev: 1,
      i: 0,
      ids: [0],
      price: 32,
      min: 50,
      name: "Teste",
    }),
  );
  mutate(d, owner, {
    op: "service",
    rev: 2,
    i: 5,
    ids: [3],
    price: 32,
    min: 50,
    name: "Teste",
  });
  assert(d.team[3].skills.includes(5));
  mutate(d, owner, {
    op: "settings",
    rev: 3,
    name: "Barbearia",
    address: "Salto",
    bio: "Cortes",
    theme: "#e1ab46",
    wa: "11988887777",
  });
  assert.equal(d.wa, "5511988887777");
});
test("Publicações, curtidas, avaliações e moderação", () => {
  let d = make();
  assert.throws(() =>
    mutate(d, customer, { op: "post", p: 0, s: 0, media: "img", name: "Foto" }),
  );
  mutate(d, owner, { op: "post", p: 0, s: 0, media: "img", name: "Foto" });
  let id = d.posts[0].id;
  mutate(d, customer, { op: "comment", id, text: "Gostei" });
  mutate(d, customer, { op: "toggle", id, field: "liked" });
  mutate(d, customer, { op: "toggle", id, field: "saved" });
  assert.equal(view(d, owner).posts[0].liked, false);
  assert.equal(view(d, customer).posts[0].saved, true);
  assert.throws(() =>
    mutate(d, customer, { op: "removeComment", id, index: 0 }),
  );
  mutate(d, owner, { op: "removeComment", id, index: 0 });
  assert.equal(d.posts[0].comments.length, 0);
  mutate(d, customer, { op: "review", score: 4, text: "Bom" });
  mutate(d, customer, { op: "review", score: 5, text: "Excelente" });
  assert.equal(d.reviews.length, 4);
});
test("API HTTP, isolamento entre barbearias, sessões e persistência em SQLite", async (t) => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "wdm-")),
    port = 46227,
    url = "http://127.0.0.1:" + port;
  let { server, db, store } = local(dir, port);
  await new Promise((resolve) => server.listen(port, "127.0.0.1", resolve));
  t.after(() => {
    server.close();
    db.close();
    fs.rmSync(dir, { recursive: true, force: true });
  });
  const client = () => {
    let cookie = "";
    return async (op, more = {}, status = 200) => {
      const r = await fetch(url + "/api", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Origin: url,
          Cookie: cookie,
          "X-WDM": "1",
        },
        body: JSON.stringify({ op, slug: "imperial", ...more }),
      });
      if (r.headers.get("set-cookie"))
        cookie = r.headers.get("set-cookie").split(";")[0];
      const result = await r.json();
      assert.equal(r.status, status, JSON.stringify(result).slice(0, 100));
      return result;
    };
  };
  let adm = client(),
    user = client(),
    guest = client();
  assert((await adm("config")).setup);
  const account = {
    name: "Fernando",
    password: "senha-teste-123",
    email: "admin@example.com",
    phone: "11999887766",
  };
  await adm("register", account);
  assert((await adm("state")).root);
  await user("register", { ...account, email: "cliente@example.com" });
  await guest("shops", {}, 403);
  await user("shops", {}, 403);
  await adm("newShop", {
    name: "Outra",
    slug: "outra",
    owner: account.email,
    until: day,
  });
  const empty = await user("state", { slug: "outra" });
  assert.equal(empty.posts.length, 0);
  assert.equal(empty.owner, false);
  const results = await Promise.allSettled([
    adm("book", booking),
    user("book", booking),
  ]);
  assert.equal(results.filter((r) => r.status === "fulfilled").length, 1);
  assert.match(
    results.find((r) => r.status === "rejected").reason.message,
    /ocupado/,
  );
  assert.equal((await guest("state")).appointments.length, 0);
  assert.equal((await adm("state", { slug: "outra" })).busy.length, 0);
  await adm("license", { slug: "outra", suspended: true, until: day });
  await guest("state", { slug: "outra" }, 403);
  await adm("logout");
  await adm("shops", {}, 403);
  await adm("signin", account);
  assert.equal((await adm("state")).appointments.length, 1);
  let staticPage = await (await fetch(url + "/imperial/")).text();
  assert.match(staticPage, /app.js/);
  const img = fs.readFileSync(path.join(__dirname, "../public/0.webp"));
  await adm("post", {
    name: "Corte",
    file: "data:image/webp;base64," + img.toString("base64"),
    p: 0,
    s: 0,
  });
  const pic = (await guest("state")).posts[0];
  assert.deepEqual(
    Buffer.from(await (await fetch(url + pic.src)).arrayBuffer()),
    img,
  );
  await adm(
    "post",
    {
      name: "Falso",
      file: "data:image/png;base64," + img.toString("base64"),
      p: 0,
      s: 0,
    },
    400,
  );
  const second = local(dir, port + 1);
  assert.equal(second.store.get("imperial").appointments.length, 1);
  second.db.close();
});
