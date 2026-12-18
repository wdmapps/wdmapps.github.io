const crypto = require("node:crypto");
const { ok, price, active } = require("./core.cjs");
const env = process.env;
async function external(url, options) {
  const r = await fetch(url, {
    ...options,
    signal: AbortSignal.timeout(18000),
  });
  ok(
    r.ok,
    "O provedor não concluiu a operação. Confira o painel da integração.",
    502,
  );
  return r.json();
}
async function cloud(id, media) {
  const { CLOUD_NAME, CLOUD_KEY, CLOUD_SECRET } = env;
  ok(
    CLOUD_NAME && CLOUD_KEY && CLOUD_SECRET,
    "Configure o Cloudinary para publicar arquivos.",
    503,
  );
  let timestamp = Math.floor(Date.now() / 1000),
    public_id = "barber/" + id + "/" + crypto.randomUUID();
  let signature = crypto
    .createHash("sha256")
    .update("public_id=" + public_id + "&timestamp=" + timestamp + CLOUD_SECRET)
    .digest("hex");
  let body = new FormData();
  for (let [k, v] of Object.entries({
    timestamp,
    public_id,
    api_key: CLOUD_KEY,
    signature,
  }))
    body.append(k, v);
  body.append(
    "file",
    new Blob([media.buffer], { type: media.mime }),
    "upload." + media.ext,
  );
  let r = await external(
    "https://api.cloudinary.com/v1_1/" +
      encodeURIComponent(CLOUD_NAME) +
      "/" +
      (media.video ? "video" : "image") +
      "/upload",
    { method: "POST", body },
  );
  ok(
    /^https:\/\/res\.cloudinary\.com\/[a-z0-9_./-]+$/i.test(r.secure_url),
    "URL de arquivo inválida.",
  );
  return r.secure_url;
}
const pay = (path, init = {}) =>
  external("https://api.mercadopago.com/preapproval" + path, {
    headers: {
      Authorization: "Bearer " + env.MP_TOKEN,
      "Content-Type": "application/json",
    },
    ...init,
  });
async function checkout(store, d) {
  ok(
    env.MP_TOKEN && /^https:\/\//.test(env.PUBLIC_URL) && !d.demo,
    "Pagamento não configurado para esta barbearia.",
    503,
  );
  let key = crypto.randomUUID();
  await store.change(d.id, (x) => {
    ok(
      !x.mp || x.mp.status === "cancelled",
      "Já existe um pedido de assinatura. Confira o status.",
      409,
    );
    x.mp = { status: "criando", key };
  });
  let r = await pay("", {
    method: "POST",
    body: JSON.stringify({
      reason: "WDM Barber • " + d.name,
      payer_email: d.owner,
      external_reference: d.id + "_" + key,
      auto_recurring: {
        frequency: 1,
        frequency_type: "months",
        transaction_amount: price / 100,
        currency_id: "BRL",
      },
      status: "pending",
      back_url: env.PUBLIC_URL.replace(/\/$/, "") + "/" + d.id + "/",
    }),
  });
  ok(
    /^https:\/\/(?:www\.)?mercadopago\.com(?:\.br)?\//.test(r.init_point) &&
      r.id,
    "Confira a assinatura no Mercado Pago.",
    502,
  );
  await store.change(d.id, (x) => {
    ok(x.mp.key === key);
    x.mp = { key, id: r.id, link: r.init_point, status: r.status };
  });
  return r.init_point;
}
async function syncMP(store, d, cancel = false) {
  ok(env.MP_TOKEN && d.mp?.id, "Não há assinatura vinculada.");
  let r = await pay(
    "/" + encodeURIComponent(d.mp.id),
    cancel
      ? { method: "PUT", body: JSON.stringify({ status: "cancelled" }) }
      : {},
  );
  ok(
    r.external_reference === d.id + "_" + d.mp.key &&
      r.id === d.mp.id &&
      r.auto_recurring?.currency_id === "BRL" &&
      Number(r.auto_recurring.transaction_amount) === price / 100 &&
      +r.auto_recurring.frequency === 1 &&
      r.auto_recurring.frequency_type === "months",
    "Assinatura divergente.",
  );
  await store.change(d.id, (x) => {
    ok(x.mp.id === r.id);
    x.mp.status = r.status;
    if (r.status !== "pending") x.mp.link = "";
    if (
      r.status === "authorized" &&
      r.next_payment_date &&
      Number(r.summarized?.charged_quantity) > 0 &&
      r.summarized?.last_charged_date
    ) {
      let date = new Date(r.next_payment_date),
        last = new Date(r.summarized.last_charged_date);
      if (
        date - last <= 33 * 86400000 &&
        date > last &&
        date.getTime() < Date.now() + 34 * 86400000
      )
        x.until = [x.until, date.toISOString().slice(0, 10)].sort().at(-1);
    }
  });
}
async function dispatch(store, d) {
  if (
    !env.WA_TOKEN ||
    !env.WA_NUMBER_ID ||
    !env.WA_VERSION ||
    !env.WA_TEMPLATE ||
    !active(d) ||
    d.demo
  )
    return;
  for (const q of d.outbox
    .filter((q) => q.due <= Date.now() && q.attempts < 4)
    .slice(0, 20)) {
    let claim = crypto.randomUUID();
    let x = await store.change(d.id, (m) => {
      let item = m.outbox.find((v) => v.key === q.key);
      if (!item || item.due > Date.now() || item.attempts >= 4) return;
      item.attempts++;
      item.claim = claim;
      item.due = Date.now() + 600000;
      return item;
    });
    if (!x) continue;
    try {
      let params = [
        x.action,
        x.customer,
        x.shop,
        x.service,
        new Date(x.when).toLocaleString("pt-BR", {
          timeZone: "America/Sao_Paulo",
          dateStyle: "short",
          timeStyle: "short",
        }),
      ];
      if (x.action !== "Lembrete" || x.when > Date.now())
        await external(
          "https://graph.facebook.com/" +
            env.WA_VERSION +
            "/" +
            env.WA_NUMBER_ID +
            "/messages",
          {
            method: "POST",
            headers: {
              Authorization: "Bearer " + env.WA_TOKEN,
              "Content-Type": "application/json",
            },
            body: JSON.stringify({
              messaging_product: "whatsapp",
              to: x.phone,
              type: "template",
              template: {
                name: env.WA_TEMPLATE,
                language: { code: "pt_BR" },
                components: [
                  {
                    type: "body",
                    parameters: params.map((text) => ({ type: "text", text })),
                  },
                ],
              },
            }),
          },
        );
      await store.change(d.id, (m) => {
        m.outbox = m.outbox.filter((v) => v.claim !== claim);
      });
    } catch {
      console.warn("WhatsApp pendente", d.id, q.key);
    }
  }
}
module.exports = { dispatch, checkout, syncMP, cloud };
