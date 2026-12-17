const today = () => new Date().toLocaleDateString("en-CA");
const initial = () => ({profile:"Meu painel",servers:[{id:"s1",name:"Servidor 1",type:"Outro"},{id:"s2",name:"Servidor 2",type:"Outro"}],plans:[],clients:[],payments:[],expenses:[],pix:{key:"",name:"",city:""},theme:"light"});
let data = initial(), user = null, saveQueue = Promise.resolve();
const cloudStorage = window.WDM_GESTOR_STORAGE || null;
let settingsTab = "Servidores", filters = {query:"",server:"",plan:"",status:"",historyQuery:"",historyServer:"",historyMonth:""};
let valuesHidden = false;
const $ = (selector, root=document) => root.querySelector(selector);
const esc = value => String(value ?? "").replace(/[&<>"']/g, char => ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[char]));
const money = value => valuesHidden ? "R$ •••" : new Intl.NumberFormat("pt-BR",{style:"currency",currency:"BRL"}).format(Number(value)||0);
const dateBR = value => value ? new Date(`${value}T12:00:00`).toLocaleDateString("pt-BR") : "—";
const id = () => globalThis.crypto?.randomUUID?.() || `${Date.now()}-${Math.random()}`;
const save = () => {
  const snapshot=JSON.stringify(data);
  saveQueue=saveQueue.then(async()=>{
    if(cloudStorage)await cloudStorage.save(JSON.parse(snapshot));
    else {
      const response=await fetch("/api/state",{method:"PUT",headers:{"content-type":"application/json"},body:JSON.stringify({state:JSON.parse(snapshot)})});
      if(!response.ok)throw Error((await response.json()).error||"Não foi possível salvar.");
    }
  }).catch(error=>{toast(`Erro ao salvar: ${error.message}`);});
  return saveQueue;
};
const serverName = id => data.servers.find(s=>s.id===id)?.name || "Sem servidor";
const planName = id => data.plans.find(p=>p.id===id)?.name || "Sem plano";
const clientName = id => data.clients.find(c=>c.id===id)?.name || "Cliente removido";
const statusOf = client => {
  if(client.paid) return "paid";
  if(client.due < today()) return "late";
  if(client.due === today()) return "today";
  return "upcoming";
};
const statusText = {paid:"🟢 Pago",late:"🔴 Atrasado",today:"🟡 Vence hoje",upcoming:"🔵 A vencer"};
const serverOptions = (selected="", all="Servidor") => `<option value="">${all}</option>${data.servers.map(s=>`<option value="${esc(s.id)}" ${selected===s.id?"selected":""}>${esc(s.name)}</option>`).join("")}`;
const planOptions = (selected="", all="Plano") => `<option value="">${all}</option>${data.plans.map(p=>`<option value="${esc(p.id)}" ${selected===p.id?"selected":""}>${esc(p.name)} · ${esc(serverName(p.serverId))}</option>`).join("")}`;
const notice = () => `<div class="notice"><span>Bem-vindo ao seu painel de gestão de clientes</span><button class="button compact" data-action="profile">Editar perfil</button></div>`;
const heading = (text,action="") => `<div class="page-heading"><h1>${text}</h1>${action}</div>`;
const empty = text => `<div class="empty">${text}</div>`;
const stats = clients => ["today","late","upcoming","paid"].map((s,i)=>`<div class="card stat" style="--accent:${["#f2b400","#ed325c","#397bff","#26bb76"][i]}"><strong>${clients.filter(c=>statusOf(c)===s).length}</strong><span>${statusText[s]}</span></div>`).join("");
const monthPayments = (year,month) => data.payments.filter(p=>p.date?.startsWith(`${year}-${String(month).padStart(2,"0")}`));
const yearStats = year => {
  const entries = Array.from({length:12},(_,m)=>monthPayments(year,m+1).reduce((sum,p)=>sum+Number(p.amount),0));
  const exits = Array.from({length:12},(_,m)=>data.expenses.filter(e=>e.date?.startsWith(`${year}-${String(m+1).padStart(2,"0")}`)).reduce((sum,e)=>sum+Number(e.amount),0));
  return {entries,exits};
};
function chart() {
  const year = new Date().getFullYear(), {entries,exits}=yearStats(year);
  const totalIn=entries.reduce((a,b)=>a+b,0),totalOut=exits.reduce((a,b)=>a+b,0),max=Math.max(1,...entries,...exits);
  return `<section class="card"><h2 class="section-title">Estatísticas financeiras</h2><p class="section-sub">Desempenho anual do fluxo de caixa em ${year}</p>
    <div class="grid grid-3 finance-summary"><div><small class="muted">ENTRADAS NO ANO</small><h2>${money(totalIn)}</h2></div><div><small class="muted">SAÍDAS NO ANO</small><h2>${money(totalOut)}</h2></div><div><small class="muted">LUCRO NO ANO</small><h2>${money(totalIn-totalOut)}</h2></div></div>
    <div class="chart" role="img" aria-label="Gráfico de entradas e saídas mensais">${["jan","fev","mar","abr","mai","jun","jul","ago","set","out","nov","dez"].map((m,i)=>`<div class="chart-col"><div class="bars"><i class="bar" style="height:${Math.max(2,entries[i]/max*135)}px"></i><i class="bar out" style="height:${Math.max(2,exits[i]/max*135)}px"></i></div>${m}</div>`).join("")}</div><div class="legend"><b>●</b> Entradas &nbsp; <b class="orange">●</b> Saídas</div></section>`;
}
function home() {
  const current = data.clients, now = new Date(), m=now.getMonth()+1,y=now.getFullYear();
  const received=monthPayments(y,m).reduce((s,p)=>s+Number(p.amount),0), pending=current.filter(c=>["late","today"].includes(statusOf(c))).reduce((s,c)=>s+Number(c.amount),0);
  return `${notice()}<p class="greeting">☀️ Bom dia, <strong>${esc(data.profile)}</strong></p>
  <section class="card profile-card"><div class="profile-head"><button class="avatar" data-action="profile">${esc(data.profile[0]?.toUpperCase()||"M")}</button><div><strong>${esc(data.profile)}</strong><p class="small muted">Seu painel de clientes</p></div></div>
  <div class="profile-row"><span>Servidores cadastrados</span><strong>${data.servers.length}</strong></div><div class="profile-row"><span>Clientes ativos</span><strong>${current.length}</strong></div></section>
  ${heading("Início",`<button class="button secondary compact" data-action="toggle-values">${valuesHidden?"Mostrar":"Ocultar"} valores</button>`)}
  <div class="grid grid-4">${stats(current)}</div><div class="grid grid-2"><div class="card amount"><strong>${money(received)}</strong><span>Recebido no mês (${monthPayments(y,m).length} pagamentos)</span></div><div class="card amount"><strong>${money(pending)}</strong><span>Valor pendente (atrasados + vencem hoje)</span></div></div>
  ${chart()}<div class="grid grid-3">${[["Total de clientes",current.length],...data.servers.slice(0,2).map(s=>[`Clientes no ${s.name}`,current.filter(c=>c.serverId===s.id).length])].map(([label,n])=>`<div class="card amount"><strong>${n}</strong><span>${esc(label)}</span></div>`).join("")}</div>
  <section class="card"><h2 class="section-title">Para cobrar agora</h2>${current.filter(c=>["late","today"].includes(statusOf(c))).length?current.filter(c=>["late","today"].includes(statusOf(c))).map(c=>`<div class="list-row"><div><strong>${esc(c.name)}</strong><p>Vence em ${dateBR(c.due)} · ${money(c.amount)}</p></div><button class="button compact" data-action="pay" data-id="${c.id}">Marcar pago</button></div>`).join("<hr>"):"<p class='muted'>Ninguém para cobrar hoje. 🎉</p>"}</section>`;
}
function clients() {
  const found = WDMClientOrder.sort(data.clients.filter(c=>(!filters.query||`${c.name} ${c.phone}`.toLowerCase().includes(filters.query.toLowerCase()))&&(!filters.server||c.serverId===filters.server)&&(!filters.plan||c.planId===filters.plan)&&(!filters.status||statusOf(c)===filters.status)),statusOf);
  return `${notice()}${heading("Clientes")}<div class="grid filters"><input id="filter-query" type="search" placeholder="Buscar por nome ou WhatsApp" aria-label="Buscar por nome ou WhatsApp" value="${esc(filters.query)}"><select id="filter-server" aria-label="Servidor">${serverOptions(filters.server)}</select><select id="filter-plan" aria-label="Plano">${planOptions(filters.plan)}</select><select id="filter-status" aria-label="Status"><option value="">Status</option>${Object.entries(statusText).map(([k,v])=>`<option value="${k}" ${filters.status===k?"selected":""}>${v}</option>`).join("")}</select></div>
  <p class="result-count">${found.length} cliente${found.length!==1?"s":""} · Atrasados primeiro, pagos por último</p>
  <div id="client-results">${found.length?found.map(c=>`<article class="card client-row"><div><strong>${esc(c.name)}</strong><p>${esc(c.phone||"Sem WhatsApp")} · ${esc(serverName(c.serverId))} · ${esc(planName(c.planId))}</p><div class="row-meta"><span class="pill ${statusOf(c)}">${statusText[statusOf(c)]}</span><span class="small muted">Vencimento: ${dateBR(c.due)} · ${money(c.amount)}</span></div></div><div class="row-actions">${!c.paid?`<button class="button compact" data-action="pay" data-id="${c.id}">Marcar pago</button>`:`<button class="button secondary compact" data-action="renew" data-id="${c.id}">Renovar</button>`}<button class="button secondary compact" data-action="pix" data-id="${c.id}">Gerar Pix</button>${c.phone?`<button class="button secondary compact" data-action="whatsapp" data-id="${c.id}">WhatsApp</button>`:""}<button class="button secondary compact" data-action="edit-client" data-id="${c.id}">Editar</button><button class="button danger compact" data-action="delete-client" data-id="${c.id}">Excluir</button></div></article>`).join(""):empty('Você ainda não tem clientes com esses filtros. Toque em "Novo cliente" para começar.')}</div><button class="button floating" data-action="new-client">+ Novo cliente</button>`;
}
function finance() {
  const year=new Date().getFullYear();
  return `${notice()}${heading("Financeiro",`<button class="button secondary compact" data-action="toggle-values">${valuesHidden?"Mostrar":"Ocultar"} valores</button>`)}${chart()}
    <div class="card"><p class="muted">As entradas vêm dos pagamentos marcados como pagos. As saídas são os gastos lançados aqui.</p><h2 class="section-title">Saídas de ${year}</h2>${data.expenses.filter(e=>e.date?.startsWith(String(year))).length?data.expenses.filter(e=>e.date?.startsWith(String(year))).sort((a,b)=>b.date.localeCompare(a.date)).map(e=>`<div class="list-row card"><div><strong>${esc(e.description)}</strong><p>${dateBR(e.date)} · ${money(e.amount)}</p></div><div class="row-actions"><button class="button secondary compact" data-action="edit-expense" data-id="${e.id}">Editar</button><button class="button danger compact" data-action="delete-expense" data-id="${e.id}">Excluir</button></div></div>`).join(""):empty("Nenhuma saída neste ano. Toque em Nova saída para lançar seus gastos.")}</div>
    <section class="card"><h2 class="section-title">Dados para análise</h2><p class="muted">Baixe seus dados em formato CSV para abrir em uma planilha.</p><div class="row-actions" style="justify-content:flex-start"><button class="button secondary" data-action="export" data-type="clients">Clientes (CSV)</button><button class="button secondary" data-action="export" data-type="payments">Vendas (CSV)</button><button class="button secondary" data-action="export" data-type="expenses">Saídas (CSV)</button></div></section><button class="button floating" data-action="new-expense">+ Nova saída</button>`;
}
function history() {
  const found=data.payments.filter(p=>(!filters.historyQuery||clientName(p.clientId).toLowerCase().includes(filters.historyQuery.toLowerCase()))&&(!filters.historyServer||p.serverId===filters.historyServer)&&(!filters.historyMonth||p.date.startsWith(filters.historyMonth))).sort((a,b)=>b.date.localeCompare(a.date));
  const months=[...new Set(data.payments.map(p=>p.date?.slice(0,7)).filter(Boolean))].sort().reverse();
  return `${notice()}${heading("Histórico de pagamentos")}<div class="grid filters history"><input type="search" id="history-query" placeholder="Buscar cliente" value="${esc(filters.historyQuery)}"><select id="history-server" aria-label="Servidor">${serverOptions(filters.historyServer)}</select><select id="history-month" aria-label="Mês"><option value="">Mês</option>${months.map(m=>`<option value="${m}" ${filters.historyMonth===m?"selected":""}>${m.slice(5)}/${m.slice(0,4)}</option>`).join("")}</select></div><p class="result-count">${found.length} pagamento${found.length!==1?"s":""} · total ${money(found.reduce((s,p)=>s+Number(p.amount),0))}</p>${found.length?found.map(p=>`<div class="card list-row"><div><strong>${esc(clientName(p.clientId))}</strong><p>${dateBR(p.date)} · ${esc(serverName(p.serverId))}</p></div><strong>${money(p.amount)}</strong></div>`).join(""):empty("Nenhum pagamento encontrado.")}`;
}
function renewals() {
  const list=[...data.clients].sort((a,b)=>a.due.localeCompare(b.due));
  return `${notice()}${heading("Renovar")}<p class="muted">Acompanhe os vencimentos dos clientes e avance a próxima cobrança após confirmar o pagamento.</p>
  <div class="grid grid-4">${stats(list)}</div>
  <h2 class="section-title">Próximas renovações</h2>${list.length?list.map(c=>`<article class="card list-row"><div><strong>${esc(c.name)}</strong><p>${esc(serverName(c.serverId))} · ${esc(planName(c.planId))} · Vencimento: ${dateBR(c.due)} · ${money(c.amount)}</p><div class="row-meta"><span class="pill ${statusOf(c)}">${statusText[statusOf(c)]}</span></div></div><div class="row-actions">${c.paid?`<button class="button compact" data-action="renew" data-id="${esc(c.id)}">Renovar vencimento</button>`:`<button class="button compact" data-action="pay" data-id="${esc(c.id)}">Marcar pago</button>`}<button class="button secondary compact" data-action="pix" data-id="${esc(c.id)}">Gerar Pix</button></div></article>`).join(""):empty('Nenhum cliente cadastrado. Use a aba "Clientes" para começar.')}`;
}
function tutorials() {
  return `${notice()}${heading("Tutoriais")}<div class="grid grid-2">
  <section class="card"><h2>1. Cadastrar clientes</h2><p class="muted">Na aba Clientes, clique em “Novo cliente”. Informe servidor, plano, valor e data do próximo vencimento.</p><a class="button secondary" href="#/clientes">Abrir Clientes →</a></section>
  <section class="card"><h2>2. Criar planos e servidores</h2><p class="muted">Abra Ajustes para adicionar servidores e planos com o valor e a duração em meses.</p><a class="button secondary" href="#/ajustes">Abrir Ajustes →</a></section>
  <section class="card"><h2>3. Cobrar com Pix</h2><p class="muted">Cadastre sua chave em Ajustes → Pix. Depois, na ficha do cliente, clique em “Gerar Pix” para copiar o código.</p><p class="small muted">Confira o recebimento no banco antes de marcar como pago.</p></section>
  <section class="card"><h2>4. Renovar e acompanhar</h2><p class="muted">Registre o pagamento do cliente e use Renovar para avançar a data de vencimento. O Histórico mostra os pagamentos registrados.</p><a class="button secondary" href="#/renovar">Abrir Renovações →</a></section>
  </div>`;
}
function settings() {
  let content="";
  if(settingsTab==="Servidores") content=`<h2>Servidores</h2>${data.servers.map(s=>`<div class="card list-row"><div><strong>${esc(s.name)}</strong><p>${data.clients.filter(c=>c.serverId===s.id).length} clientes · ${data.plans.filter(p=>p.serverId===s.id).length} planos · ${esc(s.type)}</p></div><div class="row-actions"><button class="button secondary compact" data-action="edit-server" data-id="${s.id}">Editar</button><button class="button danger compact" data-action="delete-server" data-id="${s.id}">Excluir</button></div></div>`).join("")}<button class="button" data-action="new-server">+ Adicionar servidor</button>`;
  if(settingsTab==="Planos") content=data.servers.map(s=>`<div class="settings-group"><h2>${esc(s.name)}</h2>${data.plans.filter(p=>p.serverId===s.id).length?data.plans.filter(p=>p.serverId===s.id).map(p=>`<div class="card list-row"><div><strong>${esc(p.name)}</strong><p>${money(p.amount)} · ${p.months} mês(es)</p></div><div class="row-actions"><button class="button secondary compact" data-action="edit-plan" data-id="${p.id}">Editar</button><button class="button danger compact" data-action="delete-plan" data-id="${p.id}">Excluir</button></div></div>`).join(""):`<p class="muted">Nenhum plano neste servidor.</p>`}<button class="button secondary" data-action="new-plan" data-id="${s.id}">+ Novo plano no ${esc(s.name)}</button></div>`).join("");
  if(settingsTab==="Pix") content=`<div class="card"><h2>Dados para cobrar por Pix</h2><p class="muted">Cadastre sua chave Pix, nome do recebedor e cidade. O código será gerado na ficha do cliente. Confirme o pagamento manualmente após consultar o banco.</p><form id="pix-settings" class="form-grid"><div class="span-2">${field("Chave Pix","key",data.pix?.key,"text","required")}</div>${field("Nome do recebedor","name",data.pix?.name,"text",'maxlength="25" required')}${field("Cidade","city",data.pix?.city,"text",'maxlength="15" required')}<button class="button span-2" type="submit">Salvar dados Pix</button></form></div>`;
  if(settingsTab==="Conta") content=`<div class="card"><h2>Minha conta</h2><p>E-mail de acesso: <strong>${esc(user?.email||"")}</strong></p><p>Nome exibido: <strong>${esc(data.profile)}</strong></p><button class="button" data-action="profile">Editar nome</button></div><div class="card"><h2>Backup</h2><p class="muted">Seus dados estão no servidor. Exporte um backup adicional para guardar uma cópia.</p><div class="row-actions" style="justify-content:flex-start"><button class="button secondary" data-action="backup">Baixar backup (JSON)</button><label class="button secondary" style="cursor:pointer">Importar backup <input id="import-backup" type="file" accept=".json,application/json" hidden></label></div></div>`;
  return `${notice()}${heading("Ajustes")}<div class="tabs" role="tablist">${["Servidores","Planos","Pix","Conta"].map(t=>`<button class="tab ${settingsTab===t?"active":""}" role="tab" aria-selected="${settingsTab===t}" data-action="settings-tab" data-tab="${t}">${t}</button>`).join("")}</div><section class="settings-group">${content}</section>`;
}
function render() {
  if(!user)return;
  const route=location.hash.slice(2)||"inicio";
  $("#app").innerHTML=({inicio:home,clientes:clients,financeiro:finance,historico:history,renovar:renewals,tutoriais:tutorials,ajustes:settings}[route]||home)();
  document.querySelectorAll(".primary-nav a").forEach(a=>{
    const active=a.dataset.route===route;
    a.classList.toggle("active",active);
    if(active)a.setAttribute("aria-current","page");else a.removeAttribute("aria-current");
  });
  document.body.classList.toggle("dark",data.theme==="dark");
  $("#profile-button").textContent=data.profile[0]?.toUpperCase()||"M";
}
function showModal(title,body,submit,idValue="") {
  $("#modal-root").innerHTML=`<div class="overlay"><section class="modal" role="dialog" aria-modal="true" aria-label="${esc(title)}"><div class="modal-head"><h2>${esc(title)}</h2><button class="close" type="button" data-action="close-modal" aria-label="Fechar">×</button></div><form id="modal-form" data-submit="${submit}" data-id="${esc(idValue)}">${body}<div class="form-actions"><button class="button secondary" type="button" data-action="close-modal">Cancelar</button><button class="button" type="submit">Salvar</button></div></form></section></div>`;
  $(".modal input:not([type=checkbox]),.modal select")?.focus();
}
const field=(label,name,value="",type="text",extra="")=>`<label>${label}<input name="${name}" type="${type}" value="${esc(value)}" ${extra}></label>`;
function clientModal(client) {
  const c=client||{}, selectedServer=c.serverId||data.servers[0]?.id||"";
  showModal(client?"Editar cliente":"Novo cliente",`<div class="form-grid">${field("Nome","name",c.name,"text","required")}${field("WhatsApp","phone",c.phone,"tel")}
    <label>Servidor<select name="serverId" required>${data.servers.map(s=>`<option value="${s.id}" ${selectedServer===s.id?"selected":""}>${esc(s.name)}</option>`).join("")}</select></label>
    <label>Plano<select name="planId" id="modal-plan"><option value="">Escolha o plano</option>${data.plans.filter(p=>p.serverId===selectedServer).map(p=>`<option value="${p.id}" ${c.planId===p.id?"selected":""}>${esc(p.name)}</option>`).join("")}</select></label>
    ${field("Valor (R$)","amount",c.amount??"","number",'min="0" step="0.01" required')}${field("Próximo vencimento","due",c.due||today(),"date","required")}
    <label class="checkbox-label span-2"><input name="paid" type="checkbox" ${c.paid?"checked":""}> Já está pago neste vencimento</label>
    <label class="span-2">Observação<textarea name="notes">${esc(c.notes)}</textarea></label></div>`,"client",c.id);
}
function planModal(plan,defaultServer) {
  const p=plan||{};
  showModal(plan?"Editar plano":"Novo plano",`<div class="form-grid"><label class="span-2">Servidor<select name="serverId" required>${data.servers.map(s=>`<option value="${s.id}" ${(p.serverId||defaultServer)===s.id?"selected":""}>${esc(s.name)}</option>`).join("")}</select></label>${field("Nome do plano","name",p.name,"text","required")}${field("Valor (R$)","amount",p.amount??"","number",'min="0" step="0.01" required')}${field("Duração (meses)","months",p.months||1,"number",'min="1" max="120" required')}</div>`,"plan",p.id);
}
function serverModal(server) {
  const s=server||{};
  showModal(server?"Editar servidor":"Novo servidor",`${field("Nome do servidor","name",s.name,"text","required")}<label style="margin-top:13px">Tipo de painel<select name="type">${["Outro","Warez","UniPlay","UniTV","Sigma"].map(t=>`<option ${s.type===t?"selected":""}>${t}</option>`).join("")}</select></label>`,"server",s.id);
}
function expenseModal(expense) {
  const e=expense||{};
  showModal(expense?"Editar saída":"Nova saída",`<div class="form-grid"><div class="span-2">${field("Descrição","description",e.description,"text","required")}</div>${field("Valor (R$)","amount",e.amount??"","number",'min="0.01" step="0.01" required')}${field("Data","date",e.date||today(),"date","required")}</div>`,"expense",e.id);
}
function profileModal() { showModal("Editar perfil",field("Seu nome","profile",data.profile,"text","required"),"profile"); }
function pixModal(client) {
  try{
    const code=WDMPix.generate({...data.pix,amount:client.amount,txid:"WDM"+client.id.replace(/-/g,"").slice(0,20).toUpperCase()});
    $("#modal-root").innerHTML=`<div class="overlay"><section class="modal" role="dialog" aria-modal="true" aria-label="Cobrança Pix"><div class="modal-head"><h2>Pix · ${esc(client.name)}</h2><button class="close" data-action="close-modal" aria-label="Fechar">×</button></div><p>Valor: <strong>${money(client.amount)}</strong></p><p class="muted">Copie o código abaixo e envie ao cliente. Confirme o pagamento no banco antes de marcar como pago.</p><label>Pix Copia e Cola<textarea id="pix-code" readonly rows="5">${esc(code)}</textarea></label><div class="form-actions"><button class="button secondary" data-action="close-modal">Fechar</button><button class="button" data-action="copy-pix">Copiar código</button></div></section></div>`;
  }catch(error){toast(error.message+" Configure em Ajustes → Pix.");}
}
function authScreen(mode="login",error="") {
  document.body.classList.add("auth-mode");
  $("#app").innerHTML=`<div class="auth-card"><div class="brand auth-brand"><span class="brand-mark">↗</span><span><strong>Gestor IPTV WDM</strong><small>gestão de clientes</small></span></div><h1>${mode==="register"?"Criar conta":"Entrar"}</h1><p class="muted">${mode==="register"?"Comece a organizar seus clientes":"Acesse seu painel de clientes"}</p><form id="auth-form" data-mode="${mode}">${mode==="register"?field("Seu nome","name","","text",'required minlength="2" autocomplete="name"'):""}${field("E-mail","email","","email",'required autocomplete="email"')}${field("Senha","password","","password",`required minlength="${mode==="register"?10:1}" autocomplete="${mode==="register"?"new-password":"current-password"}"`)}<p class="auth-error" role="alert">${esc(error)}</p><button class="button" type="submit">${mode==="register"?"Criar conta":"Entrar"}</button></form><p class="muted auth-switch">${mode==="register"?"Já tem conta?":"Ainda não tem conta?"} <button class="link-button" data-action="auth-switch" data-mode="${mode==="register"?"login":"register"}">${mode==="register"?"Entrar":"Criar conta"}</button></p></div>`;
}
async function boot() {
  try{
    let stored;
    if(cloudStorage) {
      user=await cloudStorage.authenticate();
      stored=await cloudStorage.load();
    } else {
      const response=await fetch("/api/me");
      if(!response.ok)throw Error("Sessão não iniciada");
      user=(await response.json()).user;
      const stateResponse=await fetch("/api/state");
      if(!stateResponse.ok)throw Error("Não foi possível carregar seus dados.");
      stored=(await stateResponse.json()).state;
    }
    data={...initial(),profile:user.name,...stored,pix:{...initial().pix,...stored?.pix}};
    document.body.classList.remove("auth-mode");
    render();
  }catch(error){
    user=null;
    if(cloudStorage)$("#app").innerHTML=`<div class="card"><h1>Não foi possível abrir o Gestor IPTV WDM</h1><p>${esc(error.message)}</p><button class="button" data-action="retry">Tentar novamente</button></div>`;
    else authScreen("login",location.protocol==="file:"?"Inicie o servidor com node server.js e abra http://localhost:3080":error.message==="Sessão não iniciada"?"":error.message);
  }
}
function toast(message) { document.querySelector(".toast")?.remove(); const el=document.createElement("div");el.className="toast";el.textContent=message;document.body.append(el);setTimeout(()=>el.remove(),3500); }
function download(name,contents,type) { const a=document.createElement("a"),url=URL.createObjectURL(new Blob([contents],{type}));a.href=url;a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(url),1000); }
function exportCSV(type) {
  const rows={clients:[["Nome","WhatsApp","Servidor","Plano","Valor","Vencimento","Pago"],...data.clients.map(c=>[c.name,c.phone,serverName(c.serverId),planName(c.planId),c.amount,c.due,c.paid?"Sim":"Não"])],payments:[["Cliente","Servidor","Valor","Data"],...data.payments.map(p=>[clientName(p.clientId),serverName(p.serverId),p.amount,p.date])],expenses:[["Descrição","Valor","Data"],...data.expenses.map(e=>[e.description,e.amount,e.date])]}[type];
  download(`${type}.csv`,"\ufeff"+rows.map(r=>r.map(v=>`"${String(v??"").replace(/"/g,'""')}"`).join(";")).join("\r\n"),"text/csv;charset=utf-8");
}
function nextDue(date,months) { const d=new Date(`${date}T12:00:00`),day=d.getDate();d.setDate(1);d.setMonth(d.getMonth()+months);d.setDate(Math.min(day,new Date(d.getFullYear(),d.getMonth()+1,0).getDate()));return d.toLocaleDateString("en-CA"); }
document.addEventListener("click",e=>{
  const button=e.target.closest("[data-action]"); if(!button)return;
  const action=button.dataset.action, itemId=button.dataset.id;
  if(action==="retry"){location.reload();return;}
  if(action==="auth-switch"){authScreen(button.dataset.mode);return;}
  if(action==="close-modal"){$("#modal-root").innerHTML="";return;}
  if(action==="copy-pix"){navigator.clipboard.writeText($("#pix-code").value).then(()=>toast("Código Pix copiado.")).catch(()=>{ $("#pix-code").select();toast("Selecione e copie o código Pix.");});return;}
  if(action==="settings-tab"){settingsTab=button.dataset.tab;render();return;}
  if(action==="toggle-values"){valuesHidden=!valuesHidden;render();return;}
  if(action==="new-client"||action==="edit-client")return clientModal(data.clients.find(c=>c.id===itemId));
  if(action==="new-plan"||action==="edit-plan")return planModal(data.plans.find(p=>p.id===itemId),itemId);
  if(action==="new-server"||action==="edit-server")return serverModal(data.servers.find(s=>s.id===itemId));
  if(action==="new-expense"||action==="edit-expense")return expenseModal(data.expenses.find(x=>x.id===itemId));
  if(action==="profile")return profileModal();
  if(action==="pix")return pixModal(data.clients.find(c=>c.id===itemId));
  if(action==="whatsapp"){
    const c=data.clients.find(x=>x.id===itemId),phone=c?.phone.replace(/\D/g,"");
    if(!phone||phone.length<10)return toast("WhatsApp inválido.");
    const number=phone.startsWith("55")?phone:"55"+phone;
    const text=`Olá, ${c.name}! Sua mensalidade de ${new Intl.NumberFormat("pt-BR",{style:"currency",currency:"BRL"}).format(c.amount)} vence em ${dateBR(c.due)}.`;
    window.open(`https://wa.me/${number}?text=${encodeURIComponent(text)}`,"_blank","noopener,noreferrer");return;
  }
  if(action==="pay"){
    const c=data.clients.find(x=>x.id===itemId);if(!c)return;
    if(!confirm(`Registrar pagamento de ${money(c.amount)} para ${c.name}?`))return;
    c.paid=true;data.payments.push({id:id(),clientId:c.id,serverId:c.serverId,amount:Number(c.amount),date:today()});save();render();toast("Pagamento registrado.");return;
  }
  if(action==="renew"){
    const c=data.clients.find(x=>x.id===itemId);if(!c)return;
    c.due=nextDue(c.due<today()?today():c.due,Number(data.plans.find(p=>p.id===c.planId)?.months||1));c.paid=false;save();render();toast("Vencimento renovado.");return;
  }
  if(action.startsWith("delete-")){
    const kind=action.slice(7),key={client:"clients",server:"servers",plan:"plans",expense:"expenses"}[kind];
    const record=data[key]?.find(x=>x.id===itemId);if(!record)return;
    if(kind==="server"&&(data.clients.some(c=>c.serverId===itemId)||data.plans.some(p=>p.serverId===itemId)))return toast("Remova os planos e clientes deste servidor primeiro.");
    if(kind==="plan"&&data.clients.some(c=>c.planId===itemId))return toast("Este plano está em uso por clientes.");
    if(!confirm(`Excluir ${record.name||record.description}?`))return;
    data[key]=data[key].filter(x=>x.id!==itemId);save();render();return;
  }
  if(action==="export")return exportCSV(button.dataset.type);
  if(action==="backup")return download("gestor-iptv-wdm-backup.json",JSON.stringify(data,null,2),"application/json");
});
document.addEventListener("submit",e=>{
  if(e.target.id==="auth-form"){
    e.preventDefault();const form=e.target,mode=form.dataset.mode,values=Object.fromEntries(new FormData(form));
    const button=form.querySelector('button[type="submit"]');button.disabled=true;button.textContent="Aguarde...";
    fetch(`/api/${mode==="register"?"register":"login"}`,{method:"POST",headers:{"content-type":"application/json"},body:JSON.stringify(values)})
      .then(async response=>{const result=await response.json();if(!response.ok)throw Error(result.error);await boot();})
      .catch(error=>authScreen(mode,error.message));
    return;
  }
  if(e.target.id==="pix-settings"){
    e.preventDefault();data.pix=Object.fromEntries(new FormData(e.target));save();toast("Dados Pix salvos.");return;
  }
  if(e.target.id!=="modal-form")return;e.preventDefault();
  const form=e.target,values=Object.fromEntries(new FormData(form)),type=form.dataset.submit,existingId=form.dataset.id;
  if(type==="profile")data.profile=values.profile.trim();
  else {
    const key={client:"clients",plan:"plans",server:"servers",expense:"expenses"}[type],old=data[key].find(x=>x.id===existingId);
    const record={...old,...values,id:old?.id||id()};
    if("name" in record)record.name=record.name.trim();
    if(type==="client"){
      record.paid=!!form.elements.paid.checked;record.amount=Number(record.amount);record.phone=record.phone?.trim()||"";
      if(record.paid&&!old?.paid)data.payments.push({id:id(),clientId:record.id,serverId:record.serverId,amount:record.amount,date:today()});
    }
    if(type==="plan"){record.amount=Number(record.amount);record.months=Number(record.months);}
    if(type==="expense")record.amount=Number(record.amount);
    if(old)Object.assign(old,record);else data[key].push(record);
  }
  save();$("#modal-root").innerHTML="";render();toast("Salvo com sucesso.");
});
document.addEventListener("input",e=>{
  const field={ "filter-query":"query","history-query":"historyQuery"}[e.target.id];
  if(field){filters[field]=e.target.value;const selection=e.target.selectionStart;render();const newInput=document.getElementById(e.target.id);newInput.focus();newInput.setSelectionRange(selection,selection);}
});
document.addEventListener("change",async e=>{
  const field={"filter-server":"server","filter-plan":"plan","filter-status":"status","history-server":"historyServer","history-month":"historyMonth"}[e.target.id];
  if(field){filters[field]=e.target.value;render();}
  if(e.target.name==="serverId"&&e.target.closest("#modal-form")?.dataset.submit==="client"){
    const select=$("#modal-plan");select.innerHTML=`<option value="">Escolha o plano</option>${data.plans.filter(p=>p.serverId===e.target.value).map(p=>`<option value="${p.id}">${esc(p.name)}</option>`).join("")}`;
  }
  if(e.target.id==="modal-plan"){const p=data.plans.find(p=>p.id===e.target.value);if(p)$('[name="amount"]',$("#modal-form")).value=p.amount;}
  if(e.target.id==="import-backup"&&e.target.files[0]){
    try{const parsed=JSON.parse(await e.target.files[0].text());if(!["servers","plans","clients","payments","expenses"].every(k=>Array.isArray(parsed[k])))throw Error("Formato inválido");if(!confirm("Substituir todos os seus dados pelo backup selecionado?"))return;data={...initial(),...parsed};save();render();toast("Backup importado.");}
    catch{toast("Não foi possível importar o backup.");}
  }
});
$("#theme-toggle").addEventListener("click",()=>{data.theme=data.theme==="dark"?"light":"dark";save();render();});
$("#profile-button").addEventListener("click",profileModal);
$("#logout-button").addEventListener("click",async()=>{await saveQueue;if(cloudStorage)return cloudStorage.logout();await fetch("/api/logout",{method:"POST"});user=null;data=initial();authScreen();});
window.addEventListener("hashchange",()=>{window.scrollTo(0,0);render();});
boot();
