import { provision } from "./contas.mjs";
import { initializeApp } from "firebase-admin/app";
import { getFirestore } from "firebase-admin/firestore";
import { mkdtemp, readFile, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import assert from "node:assert/strict";
if (process.env.FIRESTORE_EMULATOR_HOST !== "127.0.0.1:8787")
  throw Error("Use o emulador");
const db = getFirestore(initializeApp({ projectId: "demo-barber" }));
const root = await mkdtemp(join(tmpdir(), "barber-"));
const data = { name: "Loja teste", email: "teste@example.org", paid: true };
const run = (a, s, d) => provision(db, root, a, s, d);
try {
  for (const key of ["admin", "barber", "../mal", "imperial", ""])
    await assert.rejects(run("criar", key, data));
  await assert.rejects(run("criar", "testeloja", { ...data, paid: false }));
  assert.equal((await db.doc("barberManual/testeloja").get()).exists, false);
  for (const key of ["testeloja", "testeloja2"]) {
    assert.equal(
      await run("criar", key, data),
      "https://wdmapps.com.br/" + key + "/",
    );
    const html = await readFile(join(root, key, "index.html"), "utf8");
    assert(!html.includes(data.email));
    assert(html.includes("/barber/loja.mjs"));
    await assert.rejects(run("criar", key, data));
    assert.deepEqual(
      (await db.doc("barberManual/" + key + "/public/catalog").get()).data().team,
      [],
    );
  }
  await run("suspender", "testeloja");
  assert.equal((await db.doc("barberManual/testeloja").get()).data().active, false);
  await assert.rejects(run("renovar", "testeloja"));
  await run("renovar", "testeloja", data);
  assert.equal((await db.doc("barberManual/testeloja").get()).data().active, true);
  console.log(
    "OK sem pagamento, endereços reservados, 2 contas vazias, sem duplicação, suspensão e renovação",
  );
} finally {
  await db.terminate();
  await rm(root, { recursive: true });
}
