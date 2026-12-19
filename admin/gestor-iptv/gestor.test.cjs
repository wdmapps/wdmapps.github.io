const test=require("node:test"),assert=require("node:assert/strict"),fs=require("node:fs"),vm=require("node:vm");
require("./ledger.js");
const L=global.GestorLedger;
const fresh=()=>({profile:"Exemplo",servers:[{name:"S",id:"s",tracking:true,balance:5,unitCents:850}],
  plans:[{name:"P",id:"p",serverId:"s",amount:35,months:1,units:2}],
  clients:[{id:"a",serverId:"s",name:"Teste",amount:35,planId:"p",due:"2026-01-31",paid:false}],payments:[],expenses:[]});
const day="2026-01-30";
function pay(d){return L.record(d,d.clients[0],day,"id");}
test("validação não aceita backup corrompido",()=>{
  const d=fresh();L.validate(d);d.clients.push(d.clients[0]);assert.throws(()=>L.validate(d));d.clients=[];delete d.payments;assert.throws(()=>L.validate(d));
});
test("pagamento, renovação, custo histórico e estorno",()=>{
  const d=fresh(),c=d.clients[0],p=pay(d);
  assert.throws(()=>pay(d));L.renew(d,c,day,1,2);assert.equal(c.due,"2026-02-28");
  const s=d.servers[0];s.unitCents=1500;
  assert.deepEqual(L.totals(d,2026)[0],{name:"S",income:3500,cost:1700,units:2,unknown:0});
  assert.equal(s.balance,3);L.reverse(d,p,day,"erro");
  assert.equal(s.balance,5);assert.equal(c.due,"2026-01-31");assert.equal(c.paid,false);
  assert.equal(L.totals(d,2026)[0].income,0);assert.throws(()=>L.reverse(d,p,day,"erro"));
});
test("não presume lucro ou desconta saldo indefinido",()=>{
  const d=fresh();d.servers[0].tracking=false;pay(d);L.renew(d,d.clients[0],day,1,1);
  assert.equal(d.servers[0].balance,5);assert.equal(L.totals(d,2026)[0].unknown,1);
});
test("bloqueia saldo insuficiente, correção de ciclo anterior e suspensão",()=>{
  const d=fresh(),c=d.clients[0];c.suspended=true;assert.throws(()=>pay(d));c.suspended=false;
  const p=pay(d);assert.throws(()=>L.renew(d,c,day,1,6));assert.equal(d.servers[0].balance,5);
  L.renew(d,c,day,1,1);L.record(d,c,day,"id2");assert.throws(()=>L.reverse(d,p,day,"teste"));
});
test("previsão cumulativa, sem atrasados, pagos ou suspensos",()=>{
  const d=fresh(),c=d.clients[0],list=[c,{...c,paid:true},{...c,suspended:true},{...c,due:"2026-01-29"},{...c,due:"2026-02-06"},{...c,due:"2026-02-15"}];
  assert.deepEqual([7,15,30].map(n=>L.forecast(list,day,n)),[35,70,105]);
});
test("não apaga os nomes de vendas anteriores",()=>{
  const d=fresh();d.payments=[{clientId:"a",serverId:"s"}];L.remember(d);d.clients=[];assert.equal(d.payments[0].clientName,"Teste");
});
test("WhatsApp convida a renovar sem cobrança e confirma pagamentos sem valores",()=>{
  const c=fresh().clients[0];
  const check=text=>{
    assert.match(text,/Olá, Teste!/);
    assert.match(text,/WDM IPTV/);
    assert.doesNotMatch(text,/R\$|35|cobrança|atraso|venceu|pix/i);
  };
  for(const [date,pattern] of [["2026-01-30",/vai até 31\/01/],["2026-01-31",/até hoje \(31\/01\)/],["2026-02-01",/foi até 31\/01/]]){
    const text=L.message(c,date,"31/01");
    check(text);
    assert.match(text,/Se quiser renovar/);
    assert.doesNotMatch(text,/pagamento|pagar|mensalidade/i);
  }
  const paid=L.message({...c,paid:true},day,"31/01");
  const renewed=L.message(c,day,"28/02",{amount:35,renewedTo:"2026-02-28"});
  for(const text of [paid,renewed]){
    check(text);
    assert.match(text,/Recebemos seu pagamento/);
    assert.doesNotMatch(text,/Se quiser renovar/);
  }
  assert.match(renewed,/renovada até 28\/02/);
});
test("vencimento atrasado conta desde hoje, trata ano bissexto",()=>{
  assert.equal(L.next("2023-11-01","2024-01-31",1),"2024-02-29");assert.throws(()=>L.next(day,day,0));
});
function fake(d){
  const docs=new Map([["wdmAdmin/iptv",{gestorState:d,clients:[{id:"legacy"}]}]]);
  const col=path=>({doc:id=>ref(path+"/"+id)});
  const ref=path=>({path,collection:name=>col(path+"/"+name),get:async()=>({data:()=>structuredClone(docs.get(path))})});
  const db={collection:col,async runTransaction(callback){
    const updates=[];
    await callback({get:r=>r.get(),set:(r,v,o)=>updates.push(()=>docs.set(r.path,o?{...docs.get(r.path),...v}:v)),delete:r=>updates.push(()=>docs.delete(r.path))});
    if(db.fail)throw Error("denied");
    updates.forEach(fn=>fn());
  }};
  const ctx={window:{},firebase:{firestore:Object.assign(()=>db,{FieldValue:{serverTimestamp:()=>0}})},
    crypto:require("node:crypto").webcrypto,TextEncoder,TextDecoder,atob,btoa,CompressionStream,DecompressionStream,Blob,Response,
    firebaseUser:async()=>({uid:"tester"}),isAllowedAdmin:()=>true,requireAuth:async()=>true,logout(){}};
  vm.runInNewContext(fs.readFileSync(require("node:path").join(__dirname,"cloud.js"),"utf8"),ctx);
  return {storage:ctx.window.WDM_GESTOR_STORAGE,db,docs};
}
test("migração, releitura integral, restauração, compatibilidade e cópias",async()=>{
  const d=fresh(),{storage,docs}=fake(d);await storage.load();await storage.migrate();assert.ok(storage.info().split);
  const state=await storage.load();state.clients[0].name="Outro";await storage.save(state);
  assert.equal((await storage.load()).clients[0].name,"Outro");assert.equal((await storage.copy(0)).clients[0].name,"Teste");
  assert.equal(docs.get("wdmAdmin/iptv").gestorState.clients[0].name,"Teste");
  assert.equal(docs.get("wdmAdmin/iptv").clients[0].id,"legacy");
  for(let n=0;n<9;n++){state.profile="V"+n;await storage.save(state,{forceBackup:true});}
  assert.equal(storage.info().copies.length,7);assert.equal((await storage.copy(6)).profile,"V1");
});
test("uma coleção acima de 1 MiB é dividida sem truncar Unicode",async()=>{
  const {storage}=fake(fresh());await storage.load();await storage.migrate();const d=await storage.load();
  d.clients[0].notes="á🌙".repeat(190000);await storage.save(d);assert.equal((await storage.load()).clients[0].notes.length,d.clients[0].notes.length);
});
test("falha da migração não muda o original; salva e recupera no formato anterior",async()=>{
  const {storage,docs,db}=fake(fresh());const d=await storage.load();db.fail=true;
  await assert.rejects(storage.migrate(),/denied/);assert.equal(docs.size,1);assert.equal(storage.info().split,false);
  db.fail=false;d.clients=[];await storage.save(d);assert.equal((await storage.copy(0)).clients.length,1);
});
test("recusa sobrescrever alterações de outro aparelho",async()=>{
  const {storage,docs}=fake(fresh());const d=await storage.load();docs.get("wdmAdmin/iptv").gestorState.profile="novo";
  await assert.rejects(storage.save(d),/outro dispositivo/);
});
if(process.env.GESTOR_TEST_BACKUP)test("migração isolada do arquivo fornecido",async()=>{
  const d=L.validate(JSON.parse(fs.readFileSync(process.env.GESTOR_TEST_BACKUP,"utf8")));
  const {storage}=fake(d);await storage.load();await storage.migrate();
  assert.deepEqual(JSON.parse(JSON.stringify(await storage.load())),d);
  assert.deepEqual(JSON.parse(JSON.stringify(await storage.copy(0))),d);
});
test("integra as seis telas, gravação confirmada, rollback, recibo e WhatsApp em memória",async()=>{
  const el={addEventListener(){},classList:{toggle(){},remove(){}},append(){},remove(){},setAttribute(){},focus(){}};
  const modal={...el},app={...el},notifications=[];
  const ctx={location:{hash:""},document:{querySelector:q=>q==="#modal-root"?modal:q==="#app"?app:el,body:el,addEventListener(){},querySelectorAll:()=>[],createElement:()=>({...el})},
    setInterval(){},setTimeout(){},addEventListener(){},console,open:url=>notifications.push(decodeURIComponent(url)),
    WDM_GESTOR_STORAGE:{authenticate:async()=>({id:"test",name:"Gestor"}),load:async()=>fresh(),info:()=>({split:false,copies:[]}),
    save:async d=>{if(ctx.fail)throw Error("teste");ctx.saved=structuredClone(d);}}
  };
  ctx.window=ctx;vm.createContext(ctx);
  const run=code=>vm.runInContext(code,ctx);
  for(const name of ["due-status","phone","client-order","ledger","features","script"])
    run(fs.readFileSync(require("node:path").join(__dirname,name+".js"),"utf8").replace(/\nboot\(\);\s*$/,"\n"));
  await run("boot()");
  for(const route of ["inicio","clientes","financeiro","historico","renovar","ajustes"]){
    ctx.location.hash="#/"+route;run("render()");assert.match(app.innerHTML,/<h1>/);
  }
  run('settingsTab="Conta";render()');assert.match(app.innerHTML,/Backups automáticos/);
  ctx.location.hash="#/clientes";ctx.fail=true;
  const checkout='handleSpecialForm("checkout","a",{advance:true,months:1,units:2})';
  await run(checkout);assert.equal(run("data.payments.length"),0);
  ctx.fail=false;await run(checkout);assert.equal(ctx.saved.servers[0].balance,3);assert.equal(ctx.saved.payments.length,1);
  run('receipt(data.payments[0])');assert.match(modal.innerHTML,/Recibo de pagamento/);
  run('chat({...data.clients[0],phone:"5511999999999"},data.payments[0])');
  assert.match(notifications[0],/Recebemos/);
  assert.doesNotMatch(notifications[0],/R\$|35,00/);
  await run('handleSpecialForm("reverse",data.payments[0].id,{reason:"teste"})');
  assert.equal(ctx.saved.servers[0].balance,5);
});
