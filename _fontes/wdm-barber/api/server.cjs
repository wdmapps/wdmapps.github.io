const {
  AppError,
  ok,
  slug,
  phone,
  str,
  view,
  access,
  mutate,
  newShop,
  active,
  price,
} = require("./core.cjs");
const { checkout, syncMP } = require("./providers.cjs");
const send = (res, status, data) => {
  res.setHeader("Content-Type", "application/json;charset=utf-8");
  res.statusCode = status;
  res.end(JSON.stringify(data));
};
const requireUser = (x) => ok(x, "Sem permissão.", 403);
function file(src) {
  ok(typeof src === "string" && src.length <= 14000000, "Use até 10 MB.");
  let [prefix, s] = src.split(",", 2),
    buffer = Buffer.from(s || "", "base64");
  const formats = {
    "image/png": ["png", "89504e470d0a1a0a"],
    "image/jpeg": ["jpg", "ffd8ff"],
    "image/webp": ["webp", "52494646"],
    "video/mp4": ["mp4", "66747970", 4],
    "video/webm": ["webm", "1a45dfa3"],
  };
  let mime = prefix.slice(5, -7),
    [ext, magic, pos = 0] = formats[mime] || [];
  ok(
    ext &&
      prefix === "data:" + mime + ";base64" &&
      buffer.length > 32 &&
      buffer
        .subarray(pos, pos + 4)
        .toString("hex")
        .startsWith(magic.substring(0, 8)) &&
      (ext !== "webp" || buffer.toString("ascii", 8, 12) === "WEBP"),
    "Use PNG, JPEG, WebP, MP4 ou WebM.",
  );
  return { buffer, mime, ext, video: mime.startsWith("video/") };
}
async function body(req) {
  if (req.body) return req.body;
  let chunks = [],
    n = 0;
  for await (let c of req) {
    n += c.length;
    ok(n < 14100000, "Arquivo muito grande.", 413);
    chunks.push(c);
  }
  try {
    return JSON.parse(Buffer.concat(chunks));
  } catch {
    throw new AppError("Pedido inválido.");
  }
}
function api(store) {
  return async function (req, res) {
    res.setHeader("Cache-Control", "private,no-store");
    res.setHeader("X-Content-Type-Options", "nosniff");
    const origin = req.headers.origin;
    if (origin && store.origins?.includes(origin)) {
      res.setHeader("Access-Control-Allow-Origin", origin);
      res.setHeader("Vary", "Origin");
      res.setHeader(
        "Access-Control-Allow-Headers",
        "authorization, content-type, x-wdm",
      );
      res.setHeader("Access-Control-Allow-Methods", "POST, OPTIONS");
      if (req.method === "OPTIONS") {
        res.statusCode = 204;
        res.end();
        return;
      }
    }
    try {
      ok(
        req.method === "POST" &&
          req.headers["x-wdm"] === "1" &&
          req.headers["content-type"]?.startsWith("application/json"),
        "Pedido inválido.",
        400,
      );
      if (origin) requireUser(store.origins?.includes(origin));
      const b = await body(req);
      ok(b && typeof b.op === "string");
      if (b.op === "config") return send(res, 200, await store.config());
      if (store.account && ["register", "signin", "logout"].includes(b.op))
        return send(res, 200, await store.account(req, res, b));
      const u = await store.identify(req);
      if (b.op === "profile") {
        requireUser(u);
        await store.profile(u, { name: str(b.name), phone: phone(b.phone) });
        return send(res, 200, { ok: true });
      }
      if (b.op === "shops" || b.op === "newShop") {
        requireUser(u?.root);
        if (b.op === "newShop")
          await store.create(newShop(b.slug, b.name, b.owner, b.until));
        return send(res, 200, {
          price,
          shops: (await store.list()).map(
            ({ id, name, until, owner, suspended, mp, demo }) => ({
              id,
              name,
              until,
              owner,
              suspended,
              status: mp?.status || "",
              demo,
            }),
          ),
        });
      }
      let id = slug(b.slug),
        d = await store.get(id);
      ok(d, "Barbearia não encontrada.", 404);
      const rights = access(d, u);
      let created = null;
      if (b.op === "subscribe" || b.op === "syncMP" || b.op === "cancelMP") {
        requireUser(rights.owner && !d.demo);
        if (b.op === "subscribe")
          return send(res, 200, { link: await checkout(store, d) });
        await syncMP(store, d, b.op === "cancelMP");
      } else if (b.op !== "state") {
        delete b.media;
        delete b.video;
        if (b.op === "post" || b.op === "brand") {
          requireUser(
            active(d) &&
              (rights.owner ||
                (b.op === "post" && rights.staff >= 0 && rights.staff === b.p)),
          );
          let media = file(b.file);
          delete b.file;
          ok(b.op !== "brand" || !media.video);
          b.video = media.video;
          b.media = await store.upload(id, media);
        }
        created = await store.change(id, (x) => mutate(x, u, b));
      }
      if (b.op !== "state") d = await store.get(id);
      send(res, 200, {
        ...view(d, u),
        created,
        canPay: !!(process.env.MP_TOKEN && process.env.PUBLIC_URL) && !d.demo,
        autoWA:
          !!(
            process.env.WA_NUMBER_ID &&
            process.env.WA_TOKEN &&
            process.env.WA_VERSION &&
            process.env.WA_TEMPLATE
          ) && !d.demo,
      });
    } catch (e) {
      if (e instanceof AppError)
        return send(res, e.status, { error: e.message });
      console.error("Falha na API", e.code || e.name);
      send(res, 500, {
        error: "Não foi possível processar agora. Tente novamente.",
      });
    }
  };
}
module.exports = { api };
