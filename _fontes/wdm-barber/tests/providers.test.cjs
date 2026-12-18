const test = require("node:test"),
  assert = require("node:assert/strict");
const { newShop, mutate, today } = require("../api/core.cjs");
const { checkout, syncMP, dispatch } = require("../api/providers.cjs");
test("Cobrança simulada de R$ 39,90 sem liberação por retorno do checkout", async (t) => {
  const d = newShop("cliente", "Salão", "cliente@example.com", "2022-01-01"),
    store = { change: async (id, fn) => fn(d) };
  process.env.MP_TOKEN = "teste";
  process.env.PUBLIC_URL = "https://example.com";
  let payload,
    orig = global.fetch;
  t.after(() => {
    global.fetch = orig;
  });
  global.fetch = async (url, opts) => {
    if (opts.body) payload = JSON.parse(opts.body);
    return {
      ok: true,
      json: async () => ({
        ...payload,
        id: "pay",
        init_point: "https://www.mercadopago.com.br/exemplo",
      }),
    };
  };
  await checkout(store, d);
  assert.equal(payload.auto_recurring.transaction_amount, 39.9);
  assert.equal(d.mp.status, "pending");
  await syncMP(store, d);
  assert.equal(d.until, "2022-01-01");
  await assert.rejects(checkout(store, d));
  payload.status = "authorized";
  payload.next_payment_date = today(Date.now() + 86400000 * 30);
  await syncMP(store, d);
  assert.equal(d.until, "2022-01-01");
  payload.summarized = { charged_quantity: 1, last_charged_date: today() };
  await syncMP(store, d);
  assert.equal(d.until, payload.next_payment_date);
  payload.external_reference = "outra";
  await assert.rejects(syncMP(store, d));
});
test("Aviso por WhatsApp somente com aceite e sem reenvio após sucesso simulado", async (t) => {
  const d = newShop("salto", "Salto", "teste@example.com", "2099-01-01");
  Object.assign(process.env, {
    WA_TOKEN: "teste",
    WA_VERSION: "v00",
    WA_NUMBER_ID: "123",
    WA_TEMPLATE: "teste",
  });
  d.team[0].active = true;
  const u = { id: "x", name: "Ana", phone: "5511999991111" };
  const date = today(
    Date.now() +
      86400000 * (new Date(today() + "T12:00Z").getUTCDay() === 5 ? 3 : 2),
  );
  const b = { op: "book", p: 0, s: 0, t: 570, date, price: 45, min: 30 };
  let id = mutate(d, u, b);
  assert.equal(d.outbox.length, 0);
  id = mutate(d, u, { ...b, t: 660, notify: true });
  assert.equal(d.outbox.length, 2);
  let sent = [],
    orig = global.fetch;
  t.after(() => {
    global.fetch = orig;
  });
  global.fetch = async (url, o) => {
    sent.push(JSON.parse(o.body));
    return { ok: true, json: async () => ({}) };
  };
  let store = { change: async (id, fn) => fn(d) };
  await dispatch(store, d);
  await dispatch(store, d);
  assert.equal(sent.length, 1);
  mutate(d, u, { op: "status", id, done: false });
  assert.equal(d.outbox.length, 1);
  assert.equal(d.outbox[0].action, "Cancelamento");
});
