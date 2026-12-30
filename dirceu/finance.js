// Datas civis (São Paulo). Competências e planos em AAAA-MM, valores em reais.
function firstFeeMonth(s){
 const since=s.enrolledOn||s.since||today(),m=since.slice(0,7)
 const due=s.initialDue||s.due||1
 return Number(since.slice(8))<=Math.min(due,lastDay(m))?m:shiftMonth(m,1)
}
function normalizeStudent(s){
 s.paid=Array.isArray(s.paid)?s.paid:[]
 s.payLog ||= {}
 s.receipts ||= {}
 s.since ||= today()
 s.enrolledOn ||= s.since
 s.initialDue ||= s.due
 s.plans ||= [{from:'0000-01',fee:s.fee,due:s.due}]
 // O cadastro antigo só trazia a data de pagamento e o último preço conhecido.
 for(const m of s.paid) s.receipts[m] ||= {...planFor(s,m)}
}
function planFor(s,m){
 return s.plans?.findLast(p=>p.from<=m)||{fee:s.fee,due:s.due}
}
function updatePlan(s,fee,due){
 normalizeStudent(s)
 if(s.fee===fee&&s.due===due)return
 const from=s.paid.includes(month())?shiftMonth(month(),1):month()
 s.plans=s.plans.filter(p=>p.from<from)
 s.plans.push({from,fee,due})
 if(firstFeeMonth(s)>=month()&&s.enrolledOn.slice(0,7)===month()&&!s.paid.length)s.initialDue=due
 s.fee=fee;s.due=due
}
function invoice(s,m,now=today()){
 const paid=s.paid.includes(m)
 const plan=paid&&s.receipts?.[m]||planFor(s,m)
 if(!paid&&(m<firstFeeMonth(s)||!plan.fee))return null
 const due=m+'-'+String(Math.min(plan.due,lastDay(m))).padStart(2,'0')
 return {m,due,fee:plan.fee,status:paid?'Pago':due<now?'Em atraso':'Em aberto'}
}
function overdue(s){
 const now=today()
 return monthRange(firstFeeMonth(s),now.slice(0,7)).filter(m=>invoice(s,m,now)?.status==='Em atraso')
}
function isLate(s){
 const now=today()
 return monthRange(firstFeeMonth(s),now.slice(0,7)).some(m=>invoice(s,m,now)?.status==='Em atraso')
}
function invoices(m){
 return db.students.map((s,j)=>({s,j,bill:invoice(s,m)})).filter(x=>x.bill).sort((a,b)=>a.s.name.localeCompare(b.s.name,'pt-BR'))
}
function totals(rows){
 const t={total:0,'Pago':0,'Em aberto':0,'Em atraso':0}
 for(const {bill} of rows){
  const cents=Math.round(bill.fee*100)
  t.total+=cents;t[bill.status]+=cents
 }
 for(const key in t)t[key]/=100
 return t
}
function setPayment(s,m,paid){
 const bill=invoice(s,m)
 if(!bill||paid===(bill.status==='Pago'))return false
 if(paid){
  s.paid.push(m);s.paid.sort()
  s.payLog[m]=today();s.receipts[m]={...planFor(s,m)}
 }else{
  s.paid=s.paid.filter(x=>x!==m);delete s.payLog[m];delete s.receipts[m]
 }
 return true
}
let feeFilter='',feeSearch=''
function showMoney(m=month(),filter='',search=''){
 feeMonth=m;feeFilter=filter;feeSearch=search;go(3)
}
function feeRows(){
 const rows=invoices(feeMonth).filter(({s,bill})=>(!feeFilter||bill.status===feeFilter)&&matchName(s.name,feeSearch))
 return list(rows.map(({s,j,bill})=>{
  const paid=bill.status==='Pago',hist=s.payLog[feeMonth]
  return `<div class="row invoice">
    <div class="fill"><b>${esc(s.name)}</b><small>Vencimento em ${dateLabelBR(bill.due)}${paid&&hist?' · Recebido em '+esc(dateLabelBR(hist)):''}</small></div>
    <div class="amount"><b>${money(bill.fee)}</b>${statusPill(bill.status)}</div>
    <div class="actions">
     ${paid?'':waButton('charge('+j+')',bill.status==='Em atraso'?'Cobrar':'Lembrar')}
     <button class="${paid?'secondary':'cta'} sm" onclick="pay(${j})">${paid?'Desfazer':'Receber'}</button>
    </div></div>`
 }).join(''),feeSearch||feeFilter?'Nenhuma mensalidade com esses filtros.':'Sem mensalidades previstas para este mês.')
}
function fees(){
 const t=totals(invoices(feeMonth))
 const filters=['','Em aberto','Em atraso','Pago']
 return title('Mensalidades','<button class="secondary" onclick="pixForm()">'+(db.pix.key?'Editar Pix':'Configurar Pix')+'</button>')+
 `<div class="period">
   <button aria-label="Mês anterior" onclick="stepFeeMonth(-1)">‹</button>
   <label>${monthLabel(feeMonth)}<input type="month" aria-label="Mês de referência" min="1900-01" max="9999-12" value="${feeMonth}" onchange="setFeeMonth(this.value)"></label>
   <button aria-label="Próximo mês" onclick="stepFeeMonth(1)">›</button>
   ${feeMonth!==month()?'<button class="link" onclick="setFeeMonth(month())">Mês atual</button>':''}
  </div>
  <div class="stats four">${['total','Pago','Em aberto','Em atraso'].map((key,i)=>`<div><small>${['Previsto','Recebido','Em aberto','Em atraso'][i]}</small><b class="${['','good','warn','late'][i]}">${money(t[key])}</b></div>`).join('')}</div>
  <div class="toolbar"><input type="search" placeholder="Buscar aluno" aria-label="Buscar mensalidade por nome" value="${esc(feeSearch)}" oninput="feeSearch=this.value;$('#bills').innerHTML=feeRows()">
  <div class="seg">${filters.map((v,i)=>`<button aria-pressed="${v===feeFilter}" onclick="feeFilter='${v}';render()">${['Todas','Em aberto','Em atraso','Pagas'][i]}</button>`).join('')}</div></div>
  <div id="bills">${feeRows()}</div>
  <small class="hint">O WhatsApp abre a mensagem para revisão. Registre o recebimento só depois de confirmar o pagamento.</small>`
}
function setFeeMonth(v){if(/^\d{4}-(0[1-9]|1[0-2])$/.test(v)&&v>='1900-01')feeMonth=v;render()}
function stepFeeMonth(n){setFeeMonth(shiftMonth(feeMonth,n))}
function pay(j){
 const s=db.students[j],m=feeMonth,bill=invoice(s,m)
 if(!bill)return
 const paid=bill.status==='Pago'
 const hist=s.paid.slice().sort().reverse()
 const html=`<p><b>${esc(s.name)}</b></p><p>${monthLabel(m)} · ${money(bill.fee)}</p><small>${paid?'O pagamento deixará de constar como recebido.':'Confirme apenas se o dinheiro já foi recebido.'}</small>`+
 (hist.length?'<h3>Histórico de pagamentos</h3>'+list(hist.map(x=>`<div class="row"><div>${esc(monthLabel(x))}<small>${s.payLog[x]?esc(dateLabelBR(s.payLog[x])):'Registrado'}</small></div><b>${money(invoice(s,x).fee)}</b></div>`).join('')):'')
 pop(paid?'Desfazer recebimento?':'Registrar recebimento',html,()=>{
  if(setPayment(s,m,!paid))save((paid?'Recebimento desfeito':'Pagamento registrado')+' · '+m)
 },paid?'Desfazer':'Confirmar recebimento')
}
