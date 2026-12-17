const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const html = fs.readFileSync(path.join(__dirname, "index.html"), "utf8");
const script = fs.readFileSync(path.join(__dirname, "script.js"), "utf8");
const css = fs.readFileSync(path.join(__dirname, "style.css"), "utf8");

test("todas as abas inferiores possuem rota e destaque da aba ativa", () => {
  for (const route of ["inicio", "clientes", "financeiro", "historico", "renovar", "ajustes"]) {
    assert.match(html, new RegExp(`href="#/${route}" data-route="${route}"`));
    assert.match(script, new RegExp(`${route}:`));
  }
  assert.match(script, /aria-current/);
  assert.match(css, /\.primary-nav a\.active/);
  assert.match(css, /\.primary-nav\{position:fixed;bottom:0/);
  assert.doesNotMatch(html,/data-route="tutoriais"/);
});
