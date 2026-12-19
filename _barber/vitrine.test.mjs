import { JSDOM } from "jsdom";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
const read = p => readFileSync(new URL(p, import.meta.url), "utf8");
const script = read("../barber/app.js");
for (const live of [false,true]) {
  const html = read(live ? "loja.html" : "../barber/index.html");
  assert.match(html, /vitrine.css/);
  const dom = new JSDOM(html, {
    url: "https://wdmapps.com.br/" + (live ? "exemplo/" : "barber/"),
    runScripts: "outside-only",
  });
  const w = dom.window, d = w.document;
  const text = sel => d.querySelector(sel).textContent;
  let target, refreshed;
  w.scrollTo = () => {};
  w.HTMLElement.prototype.scrollIntoView = function(){target = this.id};
  w.structuredClone = structuredClone;
  w.HTMLDialogElement.prototype.showModal = function(){this.open = true};
  w.HTMLDialogElement.prototype.close = function(){this.open = false};
  const team = [
    {name:"Bruno",role:"Barbeiro",days:[1,2,3],skills:[0],start:"08:00",end:"17:00",pause:"12:00",back:"13:00",active:true},
    {name:"Tiago",role:"Barbeiro",days:[1,2],skills:[0],start:"11:00",end:"19:00",active:true},
    {name:"Inativo",role:"Teste",days:[0,4],skills:[0],start:"08:00",end:"19:00",active:false}
  ];
  const shop = {name:"Estúdio da Vila",city:"Rua Teste, 100",about:"<em>Sobre a loja</em>",wa:"",
    reviews:[],posts:[],appointments:[],team,services:[{name:"Corte",price:55,min:30}],revision:1};
  if(live)w.BarberLive = {owner:false,connect:cb=>{refreshed=cb;cb(shop)},available:()=>true};
  try {
    w.eval(script);
    for (const id of ["inicio","servicos","portfolio","equipe","sobre","contato"]) {
      assert.equal(d.querySelectorAll("#"+id).length,1);
      w.goSection(id);
      if (id !== "inicio") assert.equal(target,id);
    }
    assert.equal(d.querySelectorAll(".opening > div").length,7);
    w.start(0);
    assert.match(text("dialog"),/profissional/);
    if (live) {
      assert.equal(text("h1"),shop.name);
      assert.match(text("#contato"),/Rua Teste/);
      assert.equal(text("#sobre p"),shop.about);
      assert(!d.querySelector("#sobre p em"));
      assert(!text("#app").includes("Imperial"));
      assert(!text("#app").includes("Inativo"));
      assert.match(text(".opening > div:nth-child(2)"),/08:00 às 19:00/);
      assert.match(text(".opening > div:nth-child(4)"),/08:00 às 12:00 · 13:00 às 17:00/);
      assert.match(text(".opening > div:first-child"),/Fechado/);
      refreshed({...shop,team:[],services:[]});
      assert.match(text("#servicos"),/ainda não/);
      assert.match(text("#contato"),/a confirmar/);
      assert.equal(w.localStorage.length,0);
    } else {
      assert.equal(d.querySelectorAll("#works article").length,6);
      assert.equal(d.querySelectorAll(".price-row").length,5);
      w.login(); w.guestMode();
      w.togglePost(0,"liked",false);
      assert(d.querySelector("#works article .liked"));
      w.comment(0,"Muito bom!");
      assert.match(text("dialog"),/Muito bom!/);
      w.togglePost(0,"saved",false);
      w.layoutFeed(true);
      assert(d.querySelector("#works .single"));
      w.go("saved");
      assert.equal(d.querySelectorAll("article").length,1);
      w.goSection("portfolio");
      w.start(0,0,0); w.pick(0);
      const t = Number(d.querySelector(".times button").getAttribute("onclick").match(/\d+/)[0]);
      w.reviewSlot(t);
      assert.match(text("dialog .ref"),/Degradê/);
      w.whatsapp();
      assert.match(d.querySelector("#draft").value,/Imperial/);
    }
    console.log("OK vitrine",live ? "loja, horários, intervalos e equipe ativa" : "demo, curtida, comentário, favorito e agendamento com foto");
  } finally { w.close(); }
}
