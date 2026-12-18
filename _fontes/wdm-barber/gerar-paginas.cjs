const fs = require("node:fs"),
  path = require("node:path"),
  { slug } = require("./api/core.cjs");
const [endpoint, ...shops] = process.argv.slice(2);
if (!/^https:\/\/[a-z0-9-]+\.web\.app\/api$/.test(endpoint) || !shops.length)
  throw Error("Use node gerar-paginas.cjs https://ID.web.app/api NOME-CURTO");
const out = path.join(__dirname, "paginas");
for (const name of [...shops.map(slug), "admin/barber"]) {
  const base = "/" + name + "/",
    to = path.join(out, name);
  fs.mkdirSync(to, { recursive: true });
  fs.cpSync(path.join(__dirname, "public"), to, { recursive: true });
  fs.writeFileSync(
    path.join(to, "config.js"),
    "window.BARBER_API=" + JSON.stringify(endpoint) + ";",
  );
  const index = path.join(to, "index.html");
  fs.writeFileSync(
    index,
    fs
      .readFileSync(index, "utf8")
      .replace('<base href="/">', '<base href="' + base + '">'),
  );
  console.log("Página preparada", base);
}
