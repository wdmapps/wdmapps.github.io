// Uso administrativo local. Nunca grave credenciais ou dados do titular no Git.
import { initializeApp, applicationDefault } from "firebase-admin/app";
import { getFirestore, FieldValue } from "firebase-admin/firestore";
import { readFile, mkdir, writeFile, access } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import { join } from "node:path";

export function address(slug) {
  if (
    !/^[a-z0-9][a-z0-9-]{1,55}$/.test(slug) ||
    /^(barber|admin|imperial|projetos|shopping|iptv|www|api|login|assets|firebase|wdmapps|index|404)$/.test(
      slug,
    )
  )
    throw Error("Endereço inválido ou reservado");
  return "https://wdmapps.com.br/" + slug + "/";
}
const exists = async (p) =>
  access(p).then(
    () => true,
    (e) => {
      if (e.code === "ENOENT") return false;
      throw e;
    },
  );
export async function provision(
  db,
  root,
  action,
  slug,
  { paid = false, email = "", name = "", wa = "", city = "" } = {},
) {
  const url = address(slug);
  if (!["criar", "suspender", "renovar", "pagina"].includes(action))
    throw Error("Ação desconhecida");
  if (["criar", "renovar"].includes(action) && !paid)
    throw Error("Confirmação manual do pagamento obrigatória");
  const dir = join(root, slug);
  const site = db.doc("barberManual/" + slug);
  if (action === "suspender" || action === "renovar") {
    const changes =
      action === "suspender"
        ? { active: false, suspendedAt: FieldValue.serverTimestamp() }
        : { active: true, lastPayment: FieldValue.serverTimestamp() };
    await site.update(changes);
    return url;
  }
  if ((await exists(dir)) || (await exists(dir + ".html")))
    throw Error("Endereço já utilizado no site");
  const template = await readFile(
    new URL("loja.html", import.meta.url),
    "utf8",
  );
  if (action === "criar") {
    if (
      !name.trim() ||
      !/^\S+@[^@\s]+\.[^@\s]+$/.test(email) ||
      !(wa === "" || /^\d{10,15}$/.test(wa))
    )
      throw Error("Confira nome, e-mail do titular e WhatsApp");
    const batch = db.batch();
    batch.create(site, {
      ownerEmail: email.trim().toLowerCase(),
      active: true,
      lastPayment: FieldValue.serverTimestamp(),
    });
    batch.create(site.collection("public").doc("catalog"), {
      name: name.trim(),
      wa,
      city,
      about: "",
      services: [],
      team: [],
      revision: 0,
    });
    await batch.commit();
  } else if (!(await site.get()).exists) throw Error("Conta não ativada");
  await mkdir(dir);
  await writeFile(join(dir, "index.html"), template, { flag: "wx" });
  return url;
}
if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const [, , action, slug, flag] = process.argv;
  const projectId = process.env.FIRESTORE_EMULATOR_HOST
    ? "demo-barber"
    : "wdm-barber";
  const db = getFirestore(
    initializeApp({ projectId, credential: applicationDefault() }),
  );
  const root = fileURLToPath(new URL("../", import.meta.url));
  try {
    const url = await provision(db, root, action, slug, {
      paid: flag === "--pago",
      email: process.env.TITULAR,
      name: process.env.LOJA,
      wa: process.env.WHATSAPP,
      city: process.env.CIDADE,
    });
    console.log(action, url);
    if (action === "criar" || action === "pagina")
      console.log("Publique somente a nova pasta", slug);
  } finally {
    await db.terminate();
  }
}
