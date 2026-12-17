const test=require("node:test");
const assert=require("node:assert/strict");
const {sort}=require("./client-order.js");

const status=client=>client.paid?"paid":client.due<"2026-12-17"?"late":client.due==="2026-12-17"?"today":"upcoming";

test("atrasados vêm primeiro por data, seguidos de hoje, futuros e pagos",()=>{
  const clients=[
    {name:"Pago antigo",due:"2026-01-01",paid:true},
    {name:"Futuro distante",due:"2027-01-01"},
    {name:"Vence hoje",due:"2026-12-17"},
    {name:"Atrasado recente",due:"2026-12-16"},
    {name:"Futuro próximo",due:"2026-12-18"},
    {name:"Atrasado antigo",due:"2026-11-01"},
    {name:"Pago novo",due:"2026-12-30",paid:true}
  ];
  const ordered=sort(clients,status);
  assert.deepEqual(ordered.map(c=>c.name),[
    "Atrasado antigo","Atrasado recente","Vence hoje",
    "Futuro próximo","Futuro distante","Pago antigo","Pago novo"
  ]);
  assert.equal(clients[0].name,"Pago antigo");
});

test("datas iguais são ordenadas pelo nome",()=>{
  const ordered=sort([{name:"Zeca",due:"2026-12-16"},{name:"Ana",due:"2026-12-16"}],status);
  assert.deepEqual(ordered.map(c=>c.name),["Ana","Zeca"]);
});
