const test = require("node:test");
const assert = require("node:assert/strict");
const vm = require("node:vm");
const fs = require("node:fs");
const path = require("node:path");
const source = fs.readFileSync(path.join(__dirname, "cloud.js"), "utf8");

test("usa a conta admin e importa clientes IPTV antigos sem sobrescrevê-los", async () => {
  const writes = [];
  const legacy = [{ id: "abc", name: "Maria", username: "maria-iptv", whatsapp: "5511999999999", plan: "Mensal", value: 35, renewalDate: "2026-12-20" }];
  const context = {
    window: {},
    TextEncoder,
    firebaseUser: async () => ({ uid: "admin-1", email: "admin@example.com" }),
    isAllowedAdmin: user => user?.uid === "admin-1",
    requireAuth: async () => true,
    logout: () => {},
    firebase: {
      auth: () => ({ currentUser: { uid: "admin-1" } }),
      firestore: Object.assign(() => ({
        runTransaction: fn => fn({get: ref => ref.get(), set: (ref,val,opts) => ref.set(val,opts)}),
        collection(name) {
          assert.equal(name, "wdmAdmin");
          return {
            doc(id) {
              assert.equal(id, "iptv");
              return {
                get: async () => ({ data: () => ({ clients: legacy }) }),
                set: async (value, options) => { writes.push({ value, options }); }
              };
            }
          };
        }
      }), { FieldValue: { serverTimestamp: () => "timestamp" } })
    }
  };
  context.TextEncoder=TextEncoder;
  vm.runInNewContext(source, context);
  const storage = context.window.WDM_GESTOR_STORAGE;
  assert.equal((await storage.authenticate()).id, "admin-1");
  const imported = await storage.load();
  assert.equal(imported.clients[0].name, "Maria");
  assert.equal(imported.clients[0].due, "2026-12-20");
  assert.equal(imported.plans.find(p => p.name === "Mensal").months, 1);
  await storage.save(imported);
  assert.equal(writes.length, 1);
  assert.equal(writes[0].value.clients, undefined);
  assert.equal(writes[0].value.gestorState.clients[0].name, "Maria");
  assert.ok(writes[0].options.mergeFields.includes("gestorState"));
});

test("nega acesso a usuário que não é administrador", async () => {
  const context = {
    window: {},
    TextEncoder,
    firebaseUser: async () => ({ uid: "other" }),
    isAllowedAdmin: () => false,
    requireAuth: async () => true,
    logout: () => {},
    firebase: { firestore: () => { throw Error("Não deve ler Firestore"); } }
  };
  context.TextEncoder=TextEncoder;
  vm.runInNewContext(source, context);
  await assert.rejects(context.window.WDM_GESTOR_STORAGE.load(), /administrativa/);
  await assert.rejects(context.window.WDM_GESTOR_STORAGE.save({}), /administrativa/);
});
