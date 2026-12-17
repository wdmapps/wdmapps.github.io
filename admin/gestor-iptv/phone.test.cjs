const test=require("node:test");
const assert=require("node:assert/strict");
const {digits,format}=require("./phone.js");

test("mostra telefone celular com máscara (##) # ####-####",()=>{
  assert.equal(format("11987654321"),"(11) 9 8765-4321");
  assert.equal(format("5511987654321"),"(11) 9 8765-4321");
  assert.equal(digits("(11) 9 8765-4321"),"11987654321");
});
test("aceita telefone fixo e entrada parcial sem inventar dígitos",()=>{
  assert.equal(format("1133334444"),"(11) 3333-4444");
  assert.equal(format("11"),"(11)");
  assert.equal(format("119"),"(11) 9");
  assert.equal(format("1198765"),"(11) 9 8765");
  assert.equal(format(""),"");
});
