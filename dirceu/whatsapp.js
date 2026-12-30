// Apenas prepara conversas individuais. Não registra envio nem altera pagamentos.
function brPhone(raw){
 let n=String(raw||'').replace(/\D/g,'')
 if(n.length>=12&&n.startsWith('55'))n=n.slice(2)
 if((n.length===11||n.length===12)&&n.startsWith('0'))n=n.slice(1)
 return /^[1-9]\d(?:[2-5]\d{7}|9\d{8})$/.test(n)?'55'+n:''
}
function nationalMask(digits){
 if(!digits)return ''
 const ddd=digits.slice(0,2),n=digits.slice(2)
 if(!n)return '('+ddd
 const mobile=n.startsWith('9')
 const local=mobile?n.slice(1):n
 const start=mobile?'9'+(local?' ':''):''
 return '('+ddd+') '+start+local.slice(0,4)+(local.length>4?'-'+local.slice(4):'')
}
function formatPhone(raw){
 const digits=brPhone(raw).slice(2)
 return digits?nationalMask(digits):'Sem WhatsApp válido'
}
function contactPhone(raw){
 return brPhone(raw)?formatPhone(raw):String(raw||'')
}
function emergencyContact(text){
 return String(text||'').replace(/(?<!\d)(?:\+?55[\s.-]*)?\(?[1-9]\d\)?[\s.-]*9[\s.-]*\d{4}[\s.-]*\d{4}(?!\d)/g,contactPhone)
}
function applyPhoneMask(input,event){
 const raw=input.value,caret=input.selectionStart??raw.length
 const digits=raw.replace(/\D/g,'')
 let n=digits,offset=0,prefix=''
 const international=raw.trimStart().startsWith('+')
 if(international&&!digits.startsWith('55'))return
 if(international||(/^55/.test(digits)&&digits.length>=12&&!raw.startsWith('('))){
  offset=2;n=digits.slice(2)
  if(n.length<11&&!(n.length===10&&n[2]!=='9'))prefix='+55 '
 }else if(n.startsWith('0')){offset=1;n=n.slice(1)}
 if(n.length>11){if(brPhone(raw))input.value=formatPhone(raw);return}
 const masked=prefix+nationalMask(n)
 if(masked===raw)return
 const count=raw.slice(0,caret).replace(/\D/g,'').length-offset
 let pos=prefix.length,seen=0
 while(pos<masked.length&&seen<count){if(/\d/.test(masked[pos]))seen++;pos++}
 if(event.inputType==='deleteContentBackward'&&caret<raw.length){
  while(pos>0&&/\D/.test(masked[pos-1]))pos--
 }
 input.value=masked
 input.setSelectionRange(pos,pos)
}
function waLink(phone,text){
 const n=brPhone(phone)
 return n&&text.trim()?'https://wa.me/'+n+'?text='+encodeURIComponent(text.trim()):''
}
const waIcon='<svg viewBox="0 0 24 24" width="19" height="19" fill="none" stroke="currentColor" stroke-width="1.8" aria-hidden="true"><path d="M4 17A9.5 9.5 0 1 1 7 20L2.5 21.5Z"/><path fill="currentColor" stroke="none" d="M8 6.6q-2 1-1 4 2 5 7 6.5 3 .5 3.6-2l-3-1.8-1.4 1.3q-2.7-1.2-3.9-3.9l1.2-1.5-1.3-2.6Z"/></svg>'
function waButton(fn,label='WhatsApp'){
 return `<button type="button" class="secondary sm wa" onclick="${fn}">${waIcon}${label}</button>`
}
const firstName=s=>s.name.trim().split(/\s+/)[0]
function chargeText(s,bill,pix){
 const intro=bill.status==='Em atraso'?'A mensalidade de '+monthLabel(bill.m)+' consta em atraso no nosso controle.':'Passando para lembrar da mensalidade de '+monthLabel(bill.m)+'.'
 return `Olá, ${firstName(s)}! Tudo bem? Aqui é do CT Dirceu Sanches.\n\n${intro}\nValor: ${money(bill.fee)}\nVencimento: ${dateLabelBR(bill.due)}${pix.key?'\n\nPix: '+pix.key+(pix.holder?'\nRecebedor: '+pix.holder:''):''}\n\nSe já fez o pagamento, por favor, desconsidere este lembrete. Obrigado!`
}
function charge(j,m=feeMonth){
 const s=db.students[j],bill=invoice(s,m)
 if(!bill||bill.status==='Pago')return
 previewMessage(j,chargeText(s,bill,db.pix),'Lembrete de mensalidade')
}
function previewMessage(j,text,heading='Mensagem individual'){
 const s=db.students[j],valid=brPhone(s.phone)
 if(!valid){
  pop('WhatsApp indisponível',`<p>Confira o telefone de ${esc(s.name)}. Informe o número com DDD na ficha do aluno.</p><div class="actions end"><button type="button" class="cta" onclick="student(${j})">Editar ficha</button></div>`)
  return
 }
 pop(heading,`<p><b>${esc(s.name)}</b></p><small>${formatPhone(s.phone)}</small>`+
 area('Mensagem','message',text,'rows="9" maxlength="1500"')+
 `<small id="waInfo" role="status">Confira o número e o texto. Você confirma o envio no WhatsApp.</small>
 <div class="actions end"><button type="button" class="secondary" id="copyMsg">Copiar</button>
 <a id="sendMsg" class="cta wa" target="_blank" rel="noopener noreferrer" referrerpolicy="no-referrer">${waIcon}Abrir WhatsApp</a></div>`)
 const box=modal.querySelector('textarea'),link=$('#sendMsg')
 const sync=()=>{
  const url=waLink(s.phone,box.value)
  if(url)link.href=url
  else link.removeAttribute('href')
  link.setAttribute('aria-disabled',String(!url))
  $('#copyMsg').disabled=!url
 }
 box.oninput=sync;sync()
 $('#copyMsg').onclick=async()=>{
  try{await navigator.clipboard.writeText(box.value);$('#waInfo').textContent='Mensagem copiada.'}
  catch{box.select();$('#waInfo').textContent='Texto selecionado. Use a opção Copiar do aparelho.'}
 }
 link.onclick=()=>{
  if(!link.hasAttribute('href'))return
  $('#waInfo').textContent='Confira o envio na conversa do WhatsApp.'
  if(heading==='Revisar aviso'){
   draft.opened.add(j)
   $('#recipients').innerHTML=recipients()
  }
 }
}
const templates=[
 ['Aviso geral','Olá, {nome}! Aqui é do CT Dirceu Sanches.\n\n'],
 ['Mudança de horário','Olá, {nome}! O horário do próximo treino mudou.\n\nNovo horário: [dia e hora].\n\nAté lá! CT Dirceu Sanches'],
 ['Aula cancelada','Olá, {nome}! A aula de [dia e hora] foi cancelada. Avisaremos assim que houver uma nova data.\n\nCT Dirceu Sanches'],
 ['Lembrete de treino','Olá, {nome}! Passando para lembrar do nosso treino de [dia e hora]. Esperamos você!\n\nCT Dirceu Sanches'],
 ['Aniversário','Feliz aniversário, {nome}! Toda a equipe do CT Dirceu Sanches deseja muita saúde, alegria e conquistas. Parabéns!']
]
const draft={group:'',q:'',template:0,text:templates[0][1],opened:new Set()}
function startNotice(i=''){
 draft.group=String(i);draft.q='';go(4)
}
function matchName(name,q){
 const clean=x=>x.normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().trim()
 return clean(name).includes(clean(q))
}
function selectedPeople(){
 return db.students.map((s,j)=>({...s,j})).filter(s=>matchName(s.name,draft.q)&&
 (draft.group===''||(draft.group==='birthday'?s.birth?.slice(5,7)===today().slice(5,7):s.ids.includes(+draft.group))))
 .sort((a,b)=>a.name.localeCompare(b.name,'pt-BR'))
}
function recipients(){
 const rows=selectedPeople(),ok=rows.filter(s=>brPhone(s.phone)).length
 const missing=rows.length-ok
 return `<small>${ok} com WhatsApp${missing?' · '+missing+' sem telefone válido':''} · ${rows.filter(s=>draft.opened.has(s.j)).length} conversas abertas</small>`+
 list(rows.map(s=>`<div class="row">
 <div class="fill"><b>${esc(s.name)}</b><small>${formatPhone(s.phone)}${draft.opened.has(s.j)?' · Conversa aberta':''}</small></div>
 ${brPhone(s.phone)?waButton('reviewNotice('+s.j+')',draft.opened.has(s.j)?'Reabrir':'Revisar'):'<button class="secondary sm" onclick="student('+s.j+')">Editar ficha</button>'}
 </div>`).join(''),'Nenhum aluno encontrado.')
}
function updatePeople(key,value){
 draft[key]=value;$('#recipients').innerHTML=recipients()
}
function changeDraft(value){
 draft.opened.clear()
 draft.text=value;$('#draftError').textContent=''
 $('#recipients').innerHTML=recipients()
}
function applyTemplate(index){
 if(draft.text.trim()&&draft.text!==templates[draft.template][1]&&!confirm('Substituir o texto que você editou?')){$('#template').value=draft.template;return}
 draft.template=+index;$('#msg').value=templates[index][1];changeDraft($('#msg').value)
}
function validDraft(){
 if(!draft.text.trim()||draft.text.trim()===templates[0][1].trim()||draft.text.includes('[dia e hora]')){
  $('#draftError').textContent='Complete a mensagem antes de continuar.'
  $('#msg').focus();return false
 }
 return true
}
function copyGroup(){
 if(validDraft())copyText(draft.text.replaceAll('{nome}','pessoal'),'Texto copiado para o grupo')
}
function reviewNotice(j){
 if(!validDraft())return
 previewMessage(j,draft.text.replaceAll('{nome}',()=>firstName(db.students[j])),'Revisar aviso')
}
function noticesView(){
 return title('Avisos pelo WhatsApp')+`<div class="columns">
 <section class="panel compose"><h2>Escreva o aviso</h2>
 <label class="field">Modelo<select id="template" onchange="applyTemplate(this.value)">${templates.map(([label],i)=>`<option value="${i}" ${draft.template===i?'selected':''}>${label}</option>`).join('')}</select></label>
 <label class="field">Mensagem<textarea id="msg" rows="7" maxlength="1000" oninput="changeDraft(this.value)">${esc(draft.text)}</textarea></label>
 <small>Use <b>{nome}</b> para incluir o primeiro nome de cada aluno.</small>
 <div class="error" role="alert" id="draftError"></div>
 <div class="actions end"><button class="secondary sm" onclick="copyGroup()">Copiar para o grupo</button></div>
 </section>
 <section class="panel"><h2>Escolha os destinatários</h2>
 <label class="field">Turma<select id="group" onchange="updatePeople('group',this.value)"><option value="">Todos os alunos</option><option value="birthday" ${draft.group==='birthday'?'selected':''}>Aniversariantes do mês</option>${db.sports.map((x,i)=>x.active?`<option value="${i}" ${draft.group===String(i)?'selected':''}>${esc(x.name)}</option>`:'').join('')}</select></label>
 <input type="search" aria-label="Buscar destinatário" placeholder="Buscar por nome" value="${esc(draft.q)}" oninput="updatePeople('q',this.value)">
 <div id="recipients">${recipients()}</div>
 <small>Abra uma conversa por vez e confirme no WhatsApp. Abertura não confirma envio. O rascunho fica nesta aba até recarregar.</small>
 </section></div>`
}
