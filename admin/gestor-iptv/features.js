// Controles integrados às telas existentes do Gestor.
const ledger=globalThis.GestorLedger;
const actionButton=(action,key,text,style="secondary")=>`<button type="button" class="button compact ${style}" data-action="${action}" data-id="${esc(key)}">${text}</button>`;
const activeClients=()=>data.clients.filter(c=>!c.suspended);
const fullMoney=n=>new Intl.NumberFormat("pt-BR",{style:"currency",currency:"BRL"}).format(n);
const currentPayment=c=>data.payments.find(p=>p.id===c.paymentId&&!p.reversed);
function clientActions(c){
  return (c.suspended?"":(c.paid?actionButton("renew",c.id,"Renovar"):actionButton("pay",c.id,"Marcar pago",""))+
    (!c.paid?actionButton("pix",c.id,"Gerar Pix"):"")+(c.phone?actionButton("whatsapp",c.id,"WhatsApp","whatsapp"):""))+
    actionButton("edit-client",c.id,"Editar")+actionButton("suspend",c.id,c.suspended?"Reativar":"Suspender")+actionButton("delete-client",c.id,"Excluir","danger");
}
function projection(){
  return `<section class="card"><h2 class="section-title">Previsão de recebimentos</h2>
  <p class="section-sub">Vencimentos em aberto a partir de hoje, sem atrasados. Os períodos são cumulativos.</p>
  <div class="grid grid-3 projections">${[7,15,30].map(n=>`<div><span>Próximos ${n} dias</span><strong>${money(ledger.forecast(data.clients,today(),n))}</strong></div>`).join("")}</div></section>`;
}
function margins(year){
  const rows=ledger.totals(data,year);
  return `<section class="card"><h2 class="section-title">Lucro bruto por servidor · ${year}</h2>
  <p class="section-sub">Recebimentos menos créditos consumidos. Sem custo registrado, a margem fica pendente. Despesas gerais ficam no fluxo de caixa.</p>
  ${rows.length?rows.map(r=>`<div class="margin-row"><b>${esc(r.name)}</b><span>Recebido<strong>${money(r.income/100)}</strong></span>
  <span>${r.units} crédito(s)<strong>${money(r.cost/100)}</strong></span><span>Lucro bruto<strong>${r.unknown?"Pendente ("+r.unknown+")":money((r.income-r.cost)/100)}</strong></span></div>`).join(""):"Cadastre um servidor em Ajustes."}</section>`;
}
function paymentRow(p){
  const c=data.clients.find(x=>x.id===p.clientId),name=p.clientName||clientName(p.clientId);
  return `<article class="card list-row"><div><strong>${esc(name)} · ${money(p.amount)}</strong>
  <p>${dateBR(p.date)} · ${esc(p.serverName||serverName(p.serverId))}${p.renewedTo?" · Renovado até "+dateBR(p.renewedTo):""}</p>
  ${p.reversed?`<p class="reversed">Estornado em ${dateBR(p.reversed.date)} · ${esc(p.reversed.reason)}</p>`:""}</div>
  ${p.reversed?"":`<div class="row-actions">${actionButton("receipt",p.id,"Recibo")}${c?.phone?actionButton("thanks",p.id,"WhatsApp","whatsapp"):""}${actionButton("reverse",p.id,"Estornar","danger")}</div>`}</article>`;
}
function receipt(p){
  if(!p||p.reversed)return;
  $("#modal-root").innerHTML=`<div class="overlay"><section role="dialog" aria-modal="true" aria-label="Recibo" class="modal receipt">
    <div class="modal-head"><img src="./assets/logo.png" width="88" height="58" alt="WDM IPTV"><strong>${esc(data.profile)}</strong></div>
    <h2>Recibo de pagamento</h2><p>Recebemos de <strong>${esc(p.clientName||clientName(p.clientId))}</strong> o valor de</p>
    <h2>${fullMoney(p.amount)}</h2><p>${esc(p.serverName||serverName(p.serverId))} · ${esc(p.planName||"Assinatura IPTV")}</p>
    <p>Pagamento em ${dateBR(p.date)}${p.due?" · Vencimento em "+dateBR(p.due):""}</p>
    ${p.renewedTo?`<p>Próximo vencimento em ${dateBR(p.renewedTo)}</p>`:""}
    <p class="small">Referência ${esc(p.id)}</p><div class="form-actions">${actionButton("close-modal","","Fechar")}${actionButton("print","","Imprimir / Salvar PDF","")}</div></section></div>`;
}
function chat(c,p){
  if(!c||p?.reversed)return;
  const number=WDMPhone.digits(c.phone);
  if(number.length<10)return toast("WhatsApp inválido.");
  const text=ledger.message(c,today(),fullMoney(p?.amount??c.amount),dateBR(p?.renewedTo||c.due),p);
  window.open("https://wa.me/55"+number+"?text="+encodeURIComponent(text),"_blank","noopener,noreferrer");
}
function checkout(c){
  const {server,plan,units,months}=ledger.details(data,c);
  if(!server)return toast("Confira o servidor do cliente.");
  showModal(c.paid?"Renovar vencimento":"Confirmar pagamento",`
    <p><strong>${esc(c.name)} · ${fullMoney(c.amount)}</strong></p>
    <p class="muted">${esc(server.name)} · ${esc(plan?.name||"Sem plano associado")} · Vence em ${dateBR(c.due)}</p>
    ${c.paid?"":`<label class="checkbox-label"><input name="advance" type="checkbox" checked> Renovar junto com o pagamento</label>`}
    <fieldset class="checkout"><div class="form-grid">
      ${field("Duração (meses)","months",months??"","number",'min="1" max="120" required')}
      ${server.tracking?field("Créditos a descontar","units",units??"","number",'min="1" step="1" required'):""}
    </div><p id="checkout-preview"></p><p class="muted">${server.tracking?`Saldo: ${server.balance} · ${fullMoney(server.unitCents/100)} por crédito`:"Controle de créditos desativado para este servidor."}</p>
    </fieldset><p class="muted">A renovação atualiza apenas o Gestor. Confira o pagamento no banco e a ativação no servidor.</p>`,"checkout",c.id);
  const form=$("#modal-form");
  function preview(){
    const advance=c.paid||form.elements.advance?.checked,box=$("fieldset",form);
    box.hidden=box.disabled=!advance;
    $('button[type="submit"]',form).textContent=c.paid?"Confirmar renovação":advance?"Receber e renovar":"Registrar pagamento";
    const m=+form.elements.months.value;
    $("#checkout-preview").textContent=m>=1&&m<=120&&Number.isInteger(m)?"Novo vencimento: "+dateBR(ledger.next(c.due,today(),m)):"Informe a duração.";
  }
  form.addEventListener("input",preview);preview();
}
function creditForm(s){
  showModal("Créditos · "+s.name,`<label class="checkbox-label"><input name="tracking" type="checkbox" ${s.tracking?"checked":""}> Controlar saldo neste servidor</label>
    <p class="muted">Informe o saldo total disponível após a recarga ou conferência. O novo custo vale só para as próximas renovações.</p>
    <fieldset><div class="form-grid">${field("Saldo disponível","balance",s.balance??"","number",'min="0" step="1" required')}
    ${field("Custo por crédito (R$)","unit",s.unitCents==null?"":s.unitCents/100,"number",'min="0" step="0.01" required')}</div></fieldset>
    <p class="muted">Defina o consumo em Ajustes → Planos ou informe ao renovar. Registre a compra em Financeiro → Nova saída para o fluxo de caixa.</p>`,"credits",s.id);
  const form=$("#modal-form"),box=$("fieldset",form);
  const sync=()=>{box.disabled=!form.elements.tracking.checked;};
  form.elements.tracking.onchange=sync;sync();
}
function backupPanel(){
  const info=cloudStorage?.info?.();
  if(!info)return "";
  return `<div class="card"><h2>Backups automáticos</h2><p class="muted">Antes da primeira alteração do dia e de cada importação. Até sete versões, conforme o espaço disponível. Para restaurar, baixe a cópia e use Importar backup.</p>
    ${info.copies.length?info.copies.map((b,i)=>`<div class="profile-row"><span>${esc(new Date(b.at).toLocaleString("pt-BR"))}</span>${actionButton("download-copy",i,"Baixar JSON")}</div>`).join(""):"Nenhuma versão anterior."}
    <h2>Armazenamento</h2><p>${info.split?"Coleções separadas no Firebase":"Documento original no Firebase"}</p>
    ${info.split?"":actionButton("migrate","","Separar em coleções")}</div>`;
}
function remindersPanel(){
  return `<div class="card"><h2>Avisos de vencimento</h2><p class="muted">Um resumo por dia neste aparelho, ao abrir ou manter o painel aberto. Inclui atrasos e os próximos três dias.</p>
  ${actionButton("notify","",enabledAlerts()?"Desativar avisos":"Ativar avisos")}</div>`;
}
function enabledAlerts(){try{return localStorage.getItem("gestor-alerts:"+user.id)==="1"&&Notification.permission==="granted";}catch{return false;}}
async function notifyDue(){
  if(!user||!enabledAlerts())return;
  const key="gestor-last-alert:"+user.id;
  if(localStorage.getItem(key)===today())return;
  const due=activeClients().filter(c=>["today","soon","late"].includes(statusOf(c)));
  if(!due.length)return;
  const late=due.filter(c=>statusOf(c)==="late").length;
  const options={body:`${late} em atraso · ${due.length-late} vencem hoje ou nos próximos 3 dias.`,tag:"gestor-"+today(),icon:"./assets/icon-192.png"};
  const registration=await navigator.serviceWorker?.getRegistration(location.href);
  if(registration?.active)await registration.showNotification("Gestor IPTV WDM",options);
  else new Notification("Gestor IPTV WDM",options);
  localStorage.setItem(key,today());
}
async function toggleAlerts(){
  try{
    if(enabledAlerts()){localStorage.removeItem("gestor-alerts:"+user.id);render();return;}
    if(!("Notification" in window))return toast("Abra o Gestor instalado em um aparelho compatível.");
    if(await Notification.requestPermission()!=="granted")return toast("Autorize notificações no navegador para receber avisos.");
    localStorage.setItem("gestor-alerts:"+user.id,"1");render();
    await notifyDue();toast("Avisos ativados neste aparelho.");
  }catch{localStorage.removeItem("gestor-alerts:"+user.id);render();toast("Não foi possível ativar. Abra o Gestor fora da janela do Admin.");}
}
let busy=false;
async function change(mutator,message,options={}){
  if(busy||!user)return;
  busy=true;
  const copy=JSON.parse(JSON.stringify(data));
  const lock=document.createElement("div");
  lock.className="saving";lock.setAttribute("role","status");lock.textContent="Salvando…";document.body.append(lock);
  try{
    ledger.remember(copy);
    mutator(copy);
    ledger.validate(copy);
    if(cloudStorage)await cloudStorage.save(copy,options);
    else{
      const r=await fetch("/api/state",{method:"PUT",headers:{"content-type":"application/json"},body:JSON.stringify(copy)});
      if(!r.ok)throw Error("Não foi possível salvar.");
    }
    data=copy;
    $("#modal-root").innerHTML="";
    render();toast(message);
  }catch(err){toast("Não salvo. "+err.message);}
  finally{lock.remove();busy=false;}
}
async function storageAction(action,itemId){
  if(busy||!user)return;
  if(action==="download-copy"){
    try{
      const item=await cloudStorage.copy(+itemId);
      download("gestor-"+cloudStorage.info().copies[+itemId].day+".json",JSON.stringify(item,null,2),"application/json");
    }catch(e){toast("Não foi possível baixar a cópia. "+e.message);}
    return;
  }
  if(!confirm("Copiar os dados para coleções separadas? A versão original será preservada. Feche outras abas antigas antes de continuar."))return;
  busy=true;
  try{
    await cloudStorage.migrate();render();toast("Migração verificada. Coleções ativas.");
  }catch(e){
    const message=e.code==="permission-denied"?"O Firebase não autorizou as novas coleções. O documento original foi preservado.":e.message;
    alert(message);
  }finally{busy=false;}
}
function handleSpecialForm(type,key,v){
  if(type==="checkout")return change(d=>{
    const c=d.clients.find(c=>c.id===key);
    const alreadyPaid=c.paid;
    if(!alreadyPaid)ledger.record(d,c,today(),id());
    if(alreadyPaid||v.advance)ledger.renew(d,c,today(),+v.months,+v.units);
  },"Operação confirmada.");
  if(type==="credits")return change(d=>{
    const s=d.servers.find(s=>s.id===key);
    s.tracking=!!v.tracking;
    if(s.tracking){s.balance=+v.balance;s.unitCents=ledger.cents(v.unit);}
  },"Controle de créditos atualizado.");
  if(type==="reverse")return change(d=>ledger.reverse(d,d.payments.find(p=>p.id===key),today(),v.reason),"Estorno registrado.");
}
function reverseForm(p){
  showModal("Estornar pagamento",`<p>${esc(p.clientName||clientName(p.clientId))} · ${fullMoney(p.amount)} · ${dateBR(p.date)}</p>
    <p class="muted">Este ajuste não transfere dinheiro.${p.renewedTo?" A renovação será desfeita no Gestor.":""}${p.units?" Créditos devolvidos: "+p.units+".":""}${!p.due?" Registro antigo: apenas o histórico financeiro será ajustado.":""}</p>
    ${field("Motivo do estorno","reason","","text",'required maxlength="200"')}`,"reverse",p.id);
  $('#modal-form button[type="submit"]').textContent="Confirmar estorno";
}
function saveForm(type,key,values,form){
  if(["checkout","credits","reverse"].includes(type))return handleSpecialForm(type,key,values);
  return change(d=>{
    if(type==="profile"){ledger.check(values.profile.trim(),"Informe um nome.");d.profile=values.profile.trim();return;}
    const list=d[({client:"clients",plan:"plans",server:"servers",expense:"expenses"})[type]];
    const old=list.find(x=>x.id===key),row={...old,...values,id:old?.id||id()};
    if("name" in row)row.name=row.name.trim();
    if("amount" in row)row.amount=+row.amount;
    if(type==="client"){
      row.phone=WDMPhone.digits(row.phone);
      ledger.check(!row.phone||[10,11].includes(row.phone.length),"Confira o DDD e telefone.");
      row.paid=!!old?.paid;
      if(old?.paid&&old.paymentId)ledger.check(old.due===row.due&&old.serverId===row.serverId&&old.amount===row.amount&&old.planId===row.planId,"Renove ou estorne antes de alterar um pagamento confirmado.");
      if(form.elements.paid.checked&&!old?.paid)ledger.record(d,row,today(),id());
    }
    if(type==="plan"){
      row.months=+row.months;row.units=values.units===""?null:+values.units;
      if(old&&old.serverId!==row.serverId)ledger.check(!d.clients.some(c=>c.planId===key),"Há clientes com este plano. Reatribua o plano antes de mudar o servidor.");
    }
    if(old)Object.assign(old,row);else list.push(row);
  },"Salvo com sucesso.");
}
function removeRecord(kind,key){
  const list=({client:"clients",plan:"plans",server:"servers",expense:"expenses"})[kind];
  const record=data[list].find(x=>x.id===key);if(!record)return;
  if(kind==="server"&&(data.clients.some(c=>c.serverId===key)||data.plans.some(p=>p.serverId===key)||data.payments.some(p=>p.serverId===key&&!p.reversed&&p.units)))return toast("Servidor com planos, clientes ou créditos vinculados.");
  if(kind==="plan"&&data.clients.some(c=>c.planId===key))return toast("Plano em uso.");
  if(confirm("Excluir "+(record.name||record.description)+"?"))return change(d=>{d[list]=d[list].filter(x=>x.id!==key);},"Registro excluído.");
}
