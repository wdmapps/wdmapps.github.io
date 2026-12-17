const test=require("node:test");
const assert=require("node:assert/strict");
const fs=require("node:fs");
const path=require("node:path");
const dir=__dirname;
const manifest=JSON.parse(fs.readFileSync(path.join(dir,"manifest.webmanifest"),"utf8"));
const html=fs.readFileSync(path.join(dir,"index.html"),"utf8");
const sw=fs.readFileSync(path.join(dir,"sw.js"),"utf8");

test("manifest instalável com escopo isolado e ícones válidos",()=>{
  assert.equal(manifest.start_url,"/admin/gestor-iptv/");
  assert.equal(manifest.scope,"/admin/gestor-iptv/");
  assert.equal(manifest.display,"standalone");
  for(const icon of manifest.icons){
    const bytes=fs.readFileSync(path.join(dir,icon.src));
    assert.equal(bytes.subarray(1,4).toString(),"PNG");
    const [width,height]=icon.sizes.split("x").map(Number);
    assert.equal(bytes.readUInt32BE(16),width);
    assert.equal(bytes.readUInt32BE(20),height);
  }
  assert.match(html,/rel="manifest"/);
  assert.match(html,/rel="apple-touch-icon"/);
  assert.match(html,/id="install-button"/);
  assert.match(sw,/event\.request\.mode !== "navigate"/);
  assert.match(sw,/\/admin\/gestor-iptv\//);
  assert.doesNotMatch(sw,/\/api\/|firestore|wdmAdmin/);
});
