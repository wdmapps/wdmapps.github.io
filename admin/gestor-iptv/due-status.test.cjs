const test=require("node:test");
const assert=require("node:assert/strict");
const {of}=require("./due-status.js");
const current="2026-12-17";
test("atrasados vermelhos e vencimentos em até três dias amarelos",()=>{
  assert.equal(of({due:"2026-12-16"},current),"late");
  assert.equal(of({due:"2026-12-17"},current),"today");
  assert.equal(of({due:"2026-12-18"},current),"soon");
  assert.equal(of({due:"2026-12-20"},current),"soon");
});
test("clientes em dia e já pagos permanecem verdes",()=>{
  assert.equal(of({due:"2026-12-21"},current),"upcoming");
  assert.equal(of({due:"2026-12-15",paid:true},current),"paid");
});
