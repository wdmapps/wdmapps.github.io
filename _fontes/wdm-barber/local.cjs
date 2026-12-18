"use strict";
const { DatabaseSync } = require("node:sqlite"),
  crypto = require("node:crypto"),
  fs = require("node:fs"),
  path = require("node:path"),
  http = require("node:http"),
  util = require("node:util");
const { ok, email, str, phone, newShop, AppError } = require("./api/core.cjs");
const { api } = require("./api/server.cjs");
const publicDir = path.join(__dirname, "public");
const scrypt = util.promisify(crypto.scrypt),
  token = () => crypto.randomBytes(32).toString("hex");
const hash = (x) => crypto.createHash("sha256").update(x).digest("hex");
function local(dir, port = 4387) {
  fs.mkdirSync(path.join(dir, "media"), { recursive: true });
  const db = new DatabaseSync(path.join(dir, "barber.sqlite"));
  db.exec(
    "PRAGMA journal_mode=WAL; PRAGMA busy_timeout=4000; CREATE TABLE IF NOT EXISTS shops(id TEXT PRIMARY KEY, doc TEXT); CREATE TABLE IF NOT EXISTS users(id TEXT PRIMARY KEY, email TEXT UNIQUE, name TEXT, phone TEXT, salt TEXT, pw TEXT, root INTEGER, verified INTEGER); CREATE TABLE IF NOT EXISTS sessions(id TEXT PRIMARY KEY, user TEXT, expires INTEGER);",
  );
  const run = (sql, ...params) => db.prepare(sql).run(...params),
    one = (sql, ...params) => db.prepare(sql).get(...params);
  const cookie = (req) =>
    hash(
      (req.headers.cookie || "").match(
        /(?:^|; *)wdmBarber=([a-f0-9]{64})/,
      )?.[1] || "",
    );
  const attempts = new Map();
  const empty = () => !one("SELECT id FROM users LIMIT 1");
  const host = "127.0.0.1:" + port;
  const store = {
    origins: ["http://" + host],
    config: () => ({ local: true, setup: empty() }),
    get: (id) =>
      JSON.parse(one("SELECT doc FROM shops WHERE id=?", id)?.doc || "null"),
    create: (d) =>
      ok(
        run("INSERT OR IGNORE INTO shops VALUES(?,?)", d.id, JSON.stringify(d))
          .changes,
        "Endereço já cadastrado.",
        409,
      ),
    change(id, fn) {
      db.exec("BEGIN IMMEDIATE");
      try {
        let d = store.get(id);
        ok(d, "Barbearia desconhecida.", 404);
        let result = fn(d);
        run("UPDATE shops SET doc=? WHERE id=?", JSON.stringify(d), id);
        db.exec("COMMIT");
        return result;
      } catch (e) {
        db.exec("ROLLBACK");
        throw e;
      }
    },
    list: () =>
      db
        .prepare("SELECT doc FROM shops")
        .all()
        .map((x) => JSON.parse(x.doc)),
    identify: (req) =>
      one(
        "SELECT u.id,u.name,u.email,u.phone,u.root,u.verified FROM sessions s JOIN users u ON u.id=s.user WHERE s.id=? AND expires>?",
        cookie(req),
        Date.now(),
      ),
    profile: (u, p) =>
      run("UPDATE users SET name=?,phone=? WHERE id=?", p.name, p.phone, u.id),
    upload: (id, m) => {
      let f = token() + "." + m.ext;
      fs.writeFileSync(path.join(dir, "media", f), m.buffer, { flag: "wx" });
      return "/media/" + f;
    },
    async account(req, res, b) {
      if (b.op === "logout") {
        run("DELETE FROM sessions WHERE id=?", cookie(req));
        res.setHeader(
          "Set-Cookie",
          "wdmBarber=; Max-Age=0; Path=/; HttpOnly; SameSite=Strict",
        );
        return {};
      }
      const mail = email(b.email),
        pw = b.password;
      ok(
        typeof pw === "string" && pw.length >= 8 && pw.length <= 128,
        "Use de 8 a 128 caracteres na senha.",
      );
      let tries = (attempts.get(mail) || []).filter(
        (x) => Date.now() - x < 60000,
      );
      ok(tries.length < 8, "Aguarde um minuto.", 429);
      tries.push(Date.now());
      attempts.set(mail, tries);
      let row = one("SELECT * FROM users WHERE email=?", mail);
      const salt = row?.salt || token(),
        value = await scrypt(pw, salt, 64);
      if (b.op === "register") {
        let root = Number(empty()),
          id = token();
        ok(
          run(
            "INSERT OR IGNORE INTO users VALUES(?,?,?,?,?,?,?,?)",
            id,
            mail,
            str(b.name),
            phone(b.phone),
            salt,
            value.toString("hex"),
            root,
            root,
          ).changes,
          "E-mail já cadastrado.",
          409,
        );
        if (root) store.change("imperial", (d) => (d.owner = mail));
        row = { id };
      } else
        ok(
          row && crypto.timingSafeEqual(value, Buffer.from(row.pw, "hex")),
          "E-mail ou senha incorretos.",
          401,
        );
      attempts.delete(mail);
      let key = token();
      run(
        "DELETE FROM sessions WHERE id=? OR expires<=?",
        cookie(req),
        Date.now(),
      );
      run(
        "INSERT INTO sessions VALUES(?,?,?)",
        hash(key),
        row.id,
        Date.now() + 604800000,
      );
      res.setHeader(
        "Set-Cookie",
        "wdmBarber=" +
          key +
          "; Path=/; HttpOnly; SameSite=Strict; Max-Age=604800",
      );
      return {};
    },
  };
  if (!store.get("imperial"))
    store.create(
      newShop(
        "imperial",
        "Barbearia Imperial",
        "teste@example.com",
        "2099-12-31",
        true,
      ),
    );
  function serve(req, res) {
    res.setHeader("X-Content-Type-Options", "nosniff");
    res.setHeader("X-Frame-Options", "DENY");
    if (req.headers.host !== host) {
      res.writeHead(403).end();
      return;
    }
    let url = req.url.split("?")[0];
    if (url === "/api") return api(store)(req, res);
    if (
      url === "/local-users" &&
      req.method === "POST" &&
      req.headers["x-wdm"] === "1" &&
      req.headers.origin === store.origins[0] &&
      store.identify(req)?.root
    ) {
      let id = req.headers["x-approve"];
      if (id && /^[a-f0-9]{64}$/.test(id))
        run("UPDATE users SET verified=1 WHERE id=?", id);
      res.setHeader("Cache-Control", "no-store");
      res.setHeader("Content-Type", "application/json");
      return res.end(
        JSON.stringify(
          db.prepare("SELECT id,email,name FROM users WHERE verified=0").all(),
        ),
      );
    }
    if (url === "/") {
      res.writeHead(302, { Location: "/imperial/" }).end();
      return;
    }
    if (/^\/(?:[a-z][a-z0-9-]{1,39}|admin\/barber)\/?$/.test(url))
      url = "/index.html";
    if (
      !/^\/(?:media\/[a-f0-9]{64}\.(?:png|jpg|mp4|webp|webm)|[a-z0-9-]+\.[a-z0-9]+)$/i.test(
        url,
      )
    ) {
      res.writeHead(404).end();
      return;
    }
    let file = path.join(url.startsWith("/media/") ? dir : publicDir, url);
    const type = {
      js: "text/javascript",
      css: "text/css",
      html: "text/html",
      webmanifest: "application/manifest+json",
      png: "image/png",
      jpg: "image/jpeg",
      webp: "image/webp",
      mp4: "video/mp4",
      webm: "video/webm",
      svg: "image/svg+xml",
    }[url.split(".").pop()];
    if (!type || !fs.existsSync(file)) {
      res.writeHead(404).end();
      return;
    }
    res.setHeader("Content-Type", type);
    res.setHeader("Cache-Control", "no-cache");
    let size = fs.statSync(file).size,
      range = /^bytes=(\d+)-(\d*)$/.exec(req.headers.range || "");
    res.setHeader("Accept-Ranges", "bytes");
    if (range) {
      let start = +range[1],
        end = range[2] ? Math.min(+range[2], size - 1) : size - 1;
      if (start > end) return res.writeHead(416).end();
      res.writeHead(206, {
        "Content-Range": `bytes ${start}-${end}/${size}`,
        "Content-Length": end - start + 1,
      });
      fs.createReadStream(file, { start, end }).pipe(res);
    } else {
      res.setHeader("Content-Length", size);
      fs.createReadStream(file).pipe(res);
    }
  }
  return { server: http.createServer(serve), db, store };
}
module.exports = { local };
if (require.main === module) {
  const port = 4387,
    dir = process.env.BARBER_DATA || path.join(__dirname, "dados");
  const { server } = local(dir, port);
  server.listen(port, "127.0.0.1", () => {
    const url = "http://127.0.0.1:" + port + "/imperial/";
    console.log(
      "WDM Barber • " +
        url +
        "\nDeixe esta janela aberta. Ctrl+C encerra o servidor.",
    );
    if (process.argv.includes("--abrir") && process.platform === "win32")
      require("node:child_process")
        .spawn("explorer.exe", [url], { detached: true, stdio: "ignore" })
        .unref();
  });
}
