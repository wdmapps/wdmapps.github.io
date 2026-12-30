const $=s=>document.querySelector(s), modal=$('dialog')
const esc=v=>String(v??'').replace(/[&<>"']/g,x=>'&#'+x.charCodeAt(0)+';')
const localDay=new Intl.DateTimeFormat('sv-SE',{timeZone:'America/Sao_Paulo'})
const today=()=>localDay.format(new Date())
const money=n=>Number(n||0).toLocaleString('pt-BR',{style:'currency',currency:'BRL'})
const positions=['3.8% 30.65%','36.75% 30.65%','67.15% 30.65%','3.8% 84.8%','36.75% 84.8%']
const ADMIN_TABS=['Início','Alunos','Modalidades','Mensalidades','Avisos']
let tabs=ADMIN_TABS.slice(), page=0, clock, toastTimer
function toast(text){const el=$('.notice');if(!el)return;el.textContent=text;clearTimeout(toastTimer);toastTimer=setTimeout(()=>el.textContent='',4000)}
const ICONS={
 home:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3 10.5 12 3l9 7.5"/><path d="M5 9.5V21h14V9.5"/><path d="M9.5 21v-6h5v6"/></svg>',
 users:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="9" cy="8" r="3.2"/><path d="M2.8 20c.5-3.4 3-5.3 6.2-5.3s5.7 1.9 6.2 5.3"/><path d="M16 5.2a3 3 0 0 1 0 5.8M18.2 14.9c1.8.6 2.8 2.2 3 4.6"/></svg>',
 grid:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linejoin="round" aria-hidden="true"><rect x="3.5" y="3.5" width="7" height="7" rx="1.6"/><rect x="13.5" y="3.5" width="7" height="7" rx="1.6"/><rect x="3.5" y="13.5" width="7" height="7" rx="1.6"/><rect x="13.5" y="13.5" width="7" height="7" rx="1.6"/></svg>',
 card:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="2.5" y="5" width="19" height="14" rx="2.5"/><path d="M2.5 9.5h19M6 15h4"/></svg>',
 megaphone:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 10v4a1 1 0 0 0 1 1h2l9 4V5L7 9H5a1 1 0 0 0-1 1Z"/><path d="M19 9.5a3.5 3.5 0 0 1 0 5"/></svg>'
}
function tabIcon(t){return t==='Alunos'?ICONS.users:t==='Modalidades'?ICONS.grid:t==='Mensalidades'?ICONS.card:t==='Avisos'?ICONS.megaphone:ICONS.home}
function seed(){
 const sports=['Jiu-jítsu','Muay Thai','Defesa pessoal','MMA','Ginástica'].map((name,i)=>({name,active:true,time:['19:00','20:00','17:00','21:00','08:00'][i],teacher:'',days:[],max:20}))
 return {sports,students:[],roll:{},pix:{key:'',holder:''}}
}
let db=seed(), isOwner=false, rollCache={}
let feeMonth=today().slice(0,7), studentQuery='', studentMod='', studentLate=false
function stopIntro(){clearTimeout(clock);$('.intro').hidden=true}
function intro(auto=false){
 if(auto&&sessionStorage.getItem('dirceuIntroSeen'))return
 stopIntro();sessionStorage.setItem('dirceuIntroSeen','1');$('.intro').hidden=false
 clock=setTimeout(stopIntro,matchMedia('(prefers-reduced-motion: reduce)').matches?1250:2480)
}
document.addEventListener('keydown',e=>{if(e.key==='Escape')stopIntro()})
function save(msg){window.persist(msg)}
function pop(title,html,action,submit='Salvar'){
 modal.setAttribute('aria-label',title)
 modal.innerHTML='<div class="dlg-head"><h2>'+esc(title)+'</h2><button type="button" class="close" aria-label="Fechar" onclick="modal.close()">×</button></div><form><div class="dlg-body">'+html+'</div>'+(action?'<div class="dlg-foot"><div class="error" role="alert"></div><div class="actions end"><button type="button" class="secondary" onclick="modal.close()">Cancelar</button><button class="cta">'+submit+'</button></div></div>':'')+'</form>'
 modal.querySelector('form').onsubmit=e=>{e.preventDefault();const err=action?.(new FormData(e.target));if(typeof err==='string'&&err)modal.querySelector('.error').textContent=err}
 if(!modal.open)modal.showModal();modal.scrollTop=0
 const body=modal.querySelector('.dlg-body');if(body)body.scrollTop=0
}
const pictures=['Jiu-jítsu','Muay Thai','Defesa pessoal','MMA','Ginástica','Boxe','Judô','Karatê','Taekwondo','Capoeira','Kickboxing','Musculação','Yoga','Treino funcional']
const picId=i=>db.sports[i]?.picture??(i<5?i:-1)
function picture(id,name,mini=false){
 const extra=id>=5,initials=id<0,n=id-5
 const pos=extra?([0.45,50,99.55][n%3]+'% '+[2.1,48.7,95.8][Math.floor(n/3)]+'%'):positions[id]
 return '<span aria-hidden="true" class="art '+(mini?'mini ':'')+(initials?'custom':extra?'extra':'')+'" style="--pos:'+pos+'">'+(initials?esc(name.trim().slice(0,2).toUpperCase())||'＋':'')+'</span>'
}
function art(i,mini=false){return picture(picId(i),db.sports[i].name,mini)}
const field=(label,name,value='',type='text',attrs='')=>'<label class="field">'+esc(label)+'<input type="'+type+'" name="'+name+'" value="'+esc(value)+'" '+attrs+'></label>'
const area=(label,name,value='',attrs='')=>'<label class="field">'+esc(label)+'<textarea name="'+name+'" '+attrs+'>'+esc(value)+'</textarea></label>'
const check=(name,value,checked,label)=>'<label class="check"><input type="checkbox" name="'+name+'" value="'+esc(value)+'"'+(checked?' checked':'')+'><span>'+esc(label)+'</span></label>'
const members=i=>db.students.map((s,j)=>({...s,j})).filter(s=>s.ids.includes(i))
function chooser(i){
 return '<input type="hidden" name="picture" value="'+picId(i)+'"><div class="previewCard"><div id="cardPic"></div><div class="fill"><small>Prévia do cartão</small><b id="cardName"></b><button type="button" onclick="showPics()" id="pickBtn"></button></div></div>'
}
function refreshCard(){
 const f=modal.querySelector('form').elements,id=Number(f.picture.value),name=f.namedItem('name').value.trim()
 $('#cardPic').innerHTML=picture(id,name)
 $('#cardName').textContent=name||pictures[id]||'Nova modalidade'
 $('#pickBtn').textContent=id<0?'Escolher imagem':'Trocar imagem'
}
const gallery=document.createElement('dialog')
gallery.setAttribute('aria-label','Biblioteca de imagens')
gallery.id='gallery'
document.body.append(gallery)
function showPics(){
 const f=modal.querySelector('form').elements,selected=Number(f.picture.value)
 gallery.innerHTML='<div class="row"><h2>Biblioteca de imagens</h2><button type="button" class="close" aria-label="Voltar ao cadastro" onclick="gallery.close()">×</button></div><p class="muted">Escolha uma ilustração para o cartão.</p><div class="choices">'+[...pictures,'Usar iniciais'].map((label,j)=>{
 const id=j===pictures.length?-1:j
 return '<button type="button" aria-pressed="'+(id===selected)+'" onclick="setPic('+id+')">'+picture(id,f.namedItem('name').value)+'<span>'+label+'</span></button>'
 }).join('')+'</div>'
 gallery.showModal();gallery.scrollTop=0
}
function setPic(id){
 const f=modal.querySelector('form').elements
 f.picture.value=id
 if(!f.namedItem('name').value.trim()&&id>=0)f.namedItem('name').value=pictures[id]
 refreshCard();gallery.close()
}

function add(label,fn){return '<button type="button" class="cta" onclick="'+fn+'"><span aria-hidden="true" class="plus">+</span>'+label+'</button>'}
function title(name,button=''){return '<div class="title"><h1>'+name+'</h1>'+(button?'<div class="actions">'+button+'</div>':'')+'</div>'}
function list(rows,empty='Nenhum registro.'){return rows?'<div class="list">'+rows+'</div>':'<p class="empty">'+empty+'</p>'}
function go(p){if(!isOwner)return;page=p;render();window.scrollTo(0,0)}
const days=['Dom','Seg','Ter','Qua','Qui','Sex','Sáb']
const MONTHS=['janeiro','fevereiro','março','abril','maio','junho','julho','agosto','setembro','outubro','novembro','dezembro']
const month=()=>today().slice(0,7)
function monthLabel(m){
 const [y,mo]=String(m||'').split('-');const i=Number(mo)-1
 return i>=0&&i<12?MONTHS[i]+' de '+y:m
}
function shiftMonth(m,n){
 const [y,mo]=m.split('-').map(Number);const d=new Date(Date.UTC(y,mo-1+n,1))
 return d.toISOString().slice(0,7)
}
function lastDay(m){const [y,mo]=m.split('-').map(Number);return new Date(Date.UTC(y,mo,0)).getUTCDate()}
function dateLabelBR(iso){if(!iso)return '';const [y,m,d]=iso.split('-');return d+'/'+m+'/'+y}
function birthLabel(iso){if(!iso)return '';const [,m,d]=iso.split('-');return d+'/'+m}
function monthRange(from,to){
 const out=[];if(!from)return out
 let m=from.slice(0,7);let guard=0
 while(m<=to&&guard++<1200){out.push(m);m=shiftMonth(m,1)}
 return out
}
function statusPill(st){return '<span class="pill '+(st==='Pago'?'good':st==='Em atraso'?'late':'warn')+'">'+st+'</span>'}
function cleanPix(p){return {key:String(p?.key||'').trim(),holder:String(p?.holder||'').trim()}}
function copyText(text,ok='Copiado!'){
 const done=()=>toast(ok)
 if(navigator.clipboard?.writeText){navigator.clipboard.writeText(text).then(done,()=>fallbackCopy(text,done))}else fallbackCopy(text,done)
}
function fallbackCopy(text,done){
 const t=document.createElement('textarea');t.value=text;t.style.position='fixed';t.style.opacity='0';document.body.append(t);t.select()
 try{document.execCommand('copy');done()}catch(e){toast('Não foi possível copiar. Selecione e copie manualmente.')}
 t.remove()
}
function render(){
 const many=tabs.length>1
 document.body.classList.toggle('no-tabs',!many)
 $('nav').innerHTML=many?tabs.map((t,i)=>'<button type="button" class="'+(page===i?'on':'')+'" data-tab="'+esc(t)+'" onclick="'+(i===3?'showMoney()':'go('+i+')')+'"><span class="ico">'+tabIcon(t)+'</span><span class="lbl">'+esc(t)+'</span></button>').join(''):''
 $('#local').textContent='Administração'
 $('main').innerHTML=[home,students,sports,fees,noticesView][page]()
}
function sports(){
 let active='',inactive=''
 db.sports.forEach((s,i)=>{
 if(s.active) active+='<article class="tile"><button type="button" class="open" onclick="detail('+i+')">'+art(i)+'<span class="label">'+esc(s.name)+'</span></button><button type="button" class="dots" aria-label="Editar '+esc(s.name)+'" onclick="editSport('+i+')">•••</button></article>'
 else inactive+='<div class="row"><div>'+esc(s.name)+'</div><button type="button" class="secondary" onclick="editSport('+i+')">Editar e reativar</button></div>'
 })
 return title('Modalidades',add('Nova<span class="addlong"> modalidade</span>','editSport()'))+'<div class="grid">'+active+'<button type="button" class="tile new" onclick="editSport()"><b>+</b>Nova modalidade</button></div>'+(inactive?'<h3>Desativadas</h3>'+list(inactive):'')
}
function editSport(i){
 const s=db.sports[i]||{active:true,days:[],time:'18:00',max:20}
 pop(i==null?'Nova modalidade':'Editar modalidade',field('Nome','name',s.name)+chooser(i)+field('Professor','teacher',s.teacher,'text','maxlength="48" placeholder="Opcional"')+'<div class="split">'+field('Horário','time',s.time,'time')+field('Vagas','max',s.max,'number','required min="1" max="999"')+'</div><fieldset><legend>Dias da turma</legend><div class="actions">'+[1,2,3,4,5,6,0].map(d=>check('days',d,s.days.includes(d),days[d])).join('')+'</div></fieldset>'+check('active',1,s.active,'Modalidade ativa'),f=>{
 let name=f.get('name').trim();if(!name||db.sports.some((x,j)=>i!==j&&x.name.toLowerCase()===name.toLowerCase()))return 'Use um nome diferente para a modalidade.'
 if(i!=null&&members(i).length>+f.get('max'))return 'Há mais alunos matriculados do que vagas.'
 db.sports[i??db.sports.length]={name,picture:Number(f.get("picture")),time:f.get('time'),teacher:f.get('teacher').trim(),days:f.getAll('days').map(Number),max:+f.get('max'),active:f.has('active')};save('Modalidade salva')
 })
 modal.querySelector('input[name=name]').oninput=refreshCard;refreshCard()
}
function detail(i){
 const s=db.sports[i],m=members(i)
 pop(s.name,'<p>'+esc(s.teacher||'Sem professor definido')+' • '+s.time+'</p><small>'+(s.days.map(d=>days[d]).join(', ')||'Dias a definir')+' • '+m.length+' de '+s.max+' vagas ocupadas</small><div class="actions" style="margin-top:18px"><button type="button" class="cta" onclick="roll('+i+')">Fazer chamada</button><button type="button" class="secondary" onclick="editSport('+i+')">Editar turma</button>'+waButton('modal.close();startNotice('+i+')','Avisar turma')+'</div><h3>Alunos</h3>'+list(m.map(x=>'<div class="row"><div>'+esc(x.name)+(i===0?'<small>'+esc(x.rank||'Sem faixa definida')+'</small>':'')+'</div><button type="button" class="secondary" onclick="studentCard('+x.j+')">Ficha</button></div>').join(''),'Nenhum aluno nesta turma.')+'<div class="end actions">'+add('Novo aluno','student(null,'+i+')')+'</div>')
}
async function roll(i,date=today()){
 const m=members(i)
 if(!m.length){pop('Turma sem alunos','<p>Matricule um aluno para fazer a chamada.</p><div class="actions end">'+add('Novo aluno','student(null,'+i+')')+'</div>');return}
 if(!(i+'|'+date in rollCache)&&window.loadRoll&&await window.loadRoll(i,date)===false)return
 const present=rollCache[i+'|'+date]||[]
 pop('Chamada • '+db.sports[i].name,field('Data da aula','date',date,'date','required max="'+today()+'" onchange="if(this.value && this.validity.valid)roll('+i+',this.value)"')+'<p class="muted">Marque os presentes. Quem ficar desmarcado recebe falta.</p><fieldset><legend>'+db.sports[i].time+'</legend>'+m.map(x=>check('present',x.j,present.includes(x.j),x.name)).join('')+'</fieldset>',f=>{
  if(f.get('date')!==date)return 'Confira a data da chamada.'
  const list=f.getAll('present').map(Number)
  window.saveRoll?.(i,date,list,present)
 },'Salvar chamada')
}
function count(j,id,from=''){
 let n=0
 for(const [k,v] of Object.entries(rollCache)){const [g,d]=k.split('|');if(g===String(id)&&d>=from&&v.includes(j))n++}
 for(const [k,v] of Object.entries(db.roll||{})){const [g,d]=k.split('|');if(g===String(id)&&d>=from&&v.includes(j)&&!(k in rollCache))n++}
 return n
}
function students(){
 if(!feeMonth)feeMonth=month()
 const query=studentQuery.trim().toLowerCase(),qDigits=query.replace(/\D/g,'')
 const rows=db.students.map((s,j)=>({...s,j})).filter(s=>{
  if(query){
   const name=s.name.toLowerCase(),email=(s.email||'').toLowerCase(),phone=(s.phone||'').replace(/\D/g,'')
   const hit=matchName(name,query)||email.includes(query)||(qDigits.length>=3&&(phone.includes(qDigits)||brPhone(s.phone).includes(qDigits)))
   if(!hit)return false
  }
  if(studentMod!==''&&!s.ids.includes(Number(studentMod)))return false
  if(studentLate&&!isLate(s))return false
  return true
 }).sort((a,b)=>a.name.localeCompare(b.name,'pt-BR'))
 const cm=today().slice(5,7)
 const bdays=db.students.map((s,j)=>({...s,j})).filter(s=>s.birth&&s.birth.slice(5,7)===cm).sort((a,b)=>a.birth.slice(8).localeCompare(b.birth.slice(8)))
 const bdayCard=bdays.length?'<div class="card" style="margin-top:14px"><h3>Aniversariantes do mês</h3><div class="bday-list">'+bdays.map(s=>'<span>🎂 '+esc(s.name)+' • dia '+Number(s.birth.slice(8))+'</span>').join('')+'</div></div>':''
 const toolbar='<div class="toolbar"><input type="search" id="studentSearch" placeholder="Buscar por nome, e-mail ou telefone" aria-label="Buscar alunos" value="'+esc(studentQuery)+'" oninput="setStudentFilter(\'q\',this.value)">'
  +'<select id="studentMod" aria-label="Filtrar por modalidade" onchange="setStudentFilter(\'mod\',this.value)"><option value="">Todas as modalidades</option>'+db.sports.map((s,i)=>'<option value="'+i+'"'+(studentMod===String(i)?' selected':'')+'>'+esc(s.name)+'</option>').join('')+'</select>'
  +'<div class="seg" role="group" aria-label="Filtrar por situação"><button type="button" aria-pressed="'+(!studentLate)+'" onclick="setStudentFilter(\'late\',\'\')">Todos</button><button type="button" aria-pressed="'+studentLate+'" onclick="setStudentFilter(\'late\',\'1\')">Em atraso</button></div></div>'
 const body=list(rows.map(s=>{
  const extra=[s.phone?esc(contactPhone(s.phone)):'',s.birth?'Nasc. '+birthLabel(s.birth):''].filter(Boolean).join(' • ')
  return '<div class="row"><div><b>'+esc(s.name)+'</b><small>'+s.ids.map(i=>esc(db.sports[i].name)+' ('+count(s.j,i)+')').join(' • ')+'</small>'+(extra?'<small>'+extra+'</small>':'')+(isLate(s)?' <span class="pill late">Em atraso</span>':'')+'</div><div class="actions">'+(isLate(s)?'<button class="secondary sm" onclick="debtList('+s.j+')">Ver atrasos</button>':'')+waButton('direct('+s.j+')')+'<button type="button" class="secondary sm" onclick="studentCard('+s.j+')">Ficha</button></div></div>'
 }).join(''),'Nenhum aluno encontrado.')
 const btns=add('Novo aluno','student()')+'<button type="button" class="secondary sm" onclick="exportCsv()">Exportar CSV</button><button type="button" class="secondary sm" onclick="exportJson()">Backup JSON</button>'
 return title('Alunos',btns)+toolbar+(db.students.length?bdayCard+body:'<p class="empty">Nenhum aluno cadastrado ainda.</p>')+'<p class="muted" style="margin-top:14px">Os números entre parênteses indicam as presenças em cada modalidade.</p>'
}
function setStudentFilter(kind,value){
 if(kind==='q'){studentQuery=value;const q=studentQuery;render();const inp=$('#studentSearch');if(inp){inp.focus();inp.setSelectionRange(q.length,q.length)}return}
 if(kind==='mod')studentMod=value
 if(kind==='late')studentLate=value==='1'
 render()
}
function studentCard(j){
 const s=db.students[j]
 if(!s)return
 const bill=invoice(s,month()),valid=!!brPhone(s.phone)
 const initials=s.name.trim().split(/\s+/).slice(0,2).map(n=>n[0]).join('').toUpperCase()
 const item=(title,value,wide=false)=>`<div class="${wide?'span':''}"><dt>${title}</dt><dd>${esc(value||'Não informado')}</dd></div>`
 const classes=s.ids.map(i=>{
  const sport=db.sports[i]
  if(!sport)return ''
  const qty=count(j,i)
  return `<div class="enrollment">${art(i,true)}<div><b>${esc(sport.name)}${sport.active?'':' (inativa)'}</b>
  <small>${esc(sport.days.map(day=>days[day]).join(', ')||'Dias a definir')}${sport.time?' · '+esc(sport.time):''}</small>
  ${i===0?'<small>Faixa e grau · '+esc(s.rank||'Não informado')+'</small>':''}</div><span>${qty} ${qty===1?'presença':'presenças'}</span></div>`
 }).join('')
 const paid=s.paid.slice().sort().reverse()
 pop('Ficha do aluno',`<div class="profile">
  <div class="profile-name"><span aria-hidden="true">${esc(initials)}</span><div><h3>${esc(s.name)}</h3><small>Matrícula em ${esc(dateLabelBR(s.enrolledOn))}</small></div></div>
  <dl>${item('Telefone / WhatsApp',contactPhone(s.phone))}${item('Nascimento',dateLabelBR(s.birth))}
  ${item('E-mail',s.email,true)}${item('Contato de emergência',emergencyContact(s.emergency),true)}</dl>
  <h3>Turmas e presenças</h3>${classes||'<small>Sem turma cadastrada.</small>'}
  <h3>Mensalidade</h3>
  <div class="profile-fee"><div><b>${money(bill?.fee??s.fee)}</b> · ${monthLabel(month())}
   <small>${bill?'Vencimento em '+dateLabelBR(bill.due):s.fee?'Vencimento no dia '+Number(s.due):'Sem mensalidade'}</small></div>
   ${bill?statusPill(bill.status):'<span class="pill">Sem cobrança</span>'}</div>
  ${paid.length?`<details><summary>Pagamentos registrados (${paid.length})</summary>${paid.map(m=>`<div class="row"><span>${esc(monthLabel(m))}</span><b>${money(invoice(s,m).fee)}</b></div>`).join('')}</details>`:'<small>Nenhum pagamento registrado.</small>'}
 </div>`)
 const foot=document.createElement('div')
 foot.className='dlg-foot profile-actions'
 foot.innerHTML=`${valid?'':'<small>Edite a ficha e informe o telefone com DDD para usar o WhatsApp.</small>'}
 <div class="actions"><button type="button" class="secondary" id="editStudent">Editar</button>
 <button type="button" class="cta wa" id="studentMessage" ${valid?'':'disabled'}>${waIcon}Mensagem no WhatsApp</button></div>`
 modal.querySelector('form').append(foot)
 $('#editStudent').onclick=()=>{
  student(j)
  modal.querySelector('.dlg-foot .secondary').onclick=()=>studentCard(j)
 }
 $('#studentMessage').onclick=()=>{
  direct(j)
  const back=document.createElement('button')
  back.type='button';back.className='link';back.textContent='‹ Voltar à ficha'
  back.onclick=()=>studentCard(j)
  modal.querySelector('.dlg-body').prepend(back)
 }
}
function student(j,id){
 const base={ids:id==null?[]:[id],fee:120,due:10,paid:[],rank:'',since:today(),phone:'',birth:'',emergency:''}
 const s=db.students[j]||base
 const history=j!=null&&s.paid?.length?'<p class="muted">Pagamentos registrados: '+s.paid.slice().sort().map(m=>esc(monthLabel(m))).join(', ')+'</p>':''
 pop(j==null?'Novo aluno':'Editar aluno',field('Nome do aluno','name',s.name,'text','required maxlength="120"')+field('Data da matrícula','enrolledOn',s.enrolledOn||today(),'date','required min="2000-01-01" max="'+today()+'"')+field('E-mail (opcional)','email',s.email,'email','maxlength="150"')+'<div class="split">'+field('Telefone / WhatsApp','phone',contactPhone(s.phone),'tel','maxlength="24" inputmode="tel" autocomplete="off" placeholder="(11) 9 9999-0000"')+field('Data de nascimento','birth',s.birth,'date','max="'+today()+'"')+'</div>'+field('Contato de emergência','emergency',emergencyContact(s.emergency),'text','maxlength="120" placeholder="Nome e telefone"')+'<fieldset onchange="toggleRank()"><legend>Modalidades do plano</legend><div class="checks">'+db.sports.map((x,i)=>x.active||s.ids.includes(i)?check('ids',i,s.ids.includes(i),x.name+(x.active?'':' (inativa)')):'').join('')+'</div></fieldset><div id="rank">'+field('Faixa e grau • '+db.sports[0].name,'rank',s.rank,'text','maxlength="40" placeholder="Ex. Azul, 1º grau"')+'<small>'+count(j,0,s.since)+' treinos desde o registro da graduação</small></div><div class="split">'+field('Total mensal (R$)','fee',s.fee,'number','min="0" max="99999" step=".01" required')+field('Dia do vencimento','due',s.due,'number','min="1" max="31" required')+'</div><small>Se o vencimento já passou na matrícula, a primeira cobrança fica para o mês seguinte. Mudanças de valor preservam os meses anteriores e os pagamentos registrados.</small>'+history,f=>{
  const name=f.get('name').trim(),ids=f.getAll('ids').map(Number),rank=f.get('rank').trim()
  if(!name||!ids.length)return 'Informe o nome e escolha pelo menos uma modalidade.'
  if(ids.some(i=>!s.ids.includes(i)&&members(i).length>=db.sports[i].max))return 'Uma das turmas escolhidas está lotada.'
  const email=f.get('email').trim().toLowerCase()
  if((email&&!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email))||email.length>150)return 'Confira o e-mail do aluno.'
  if(db.students.some((v,n)=>v.name.trim().toLowerCase()===name.toLowerCase()&&brPhone(v.phone)===brPhone(f.get('phone'))&&n!==j))return 'Já existe um aluno com este nome e telefone.'
  const phone=contactPhone(f.get('phone').trim())
  if(phone&&!brPhone(phone)&&phone!==s.phone)return 'Confira o telefone: informe DDD e número.'
  const birth=f.get('birth').trim()
  if(birth&&!/^\d{4}-\d{2}-\d{2}$/.test(birth))return 'Confira a data de nascimento.'
  if(birth&&birth>today())return 'A data de nascimento não pode estar no futuro.'
  const emergency=emergencyContact(f.get('emergency').trim())
  if(emergency.length>120)return 'Resuma o contato de emergência.'
  const prev=db.students[j]||s
  const enrolledOn=f.get('enrolledOn'),fee=+f.get('fee'),due=+f.get('due')
  if(j==null){prev.fee=fee;prev.due=due;prev.since=enrolledOn}
  if(enrolledOn!==prev.enrolledOn)prev.initialDue=due
  prev.enrolledOn=enrolledOn
  updatePlan(prev,fee,due)
  db.students[j??db.students.length]={...prev,name,email,phone,birth,emergency,ids,rank,since:rank===(prev.rank||'')?(prev.since||today()):today()};save('Matrícula salva')
 })
 const phoneInput=modal.querySelector('input[name=phone]')
 phoneInput.oninput=e=>applyPhoneMask(phoneInput,e)
 phoneInput.onblur=()=>{phoneInput.value=contactPhone(phoneInput.value)}
 const emergencyInput=modal.querySelector('input[name=emergency]')
 emergencyInput.onblur=()=>{emergencyInput.value=emergencyContact(emergencyInput.value)}
 toggleRank()
}
function toggleRank(){const r=$('#rank');if(r)r.hidden=!$('input[name=ids][value="0"]')?.checked}
function pixForm(){
 const pix=cleanPix(db.pix)
 pop('Configurar Pix', '<p class="muted">A chave e o recebedor entram nos lembretes pelo WhatsApp. Para remover, deixe os dois campos vazios.</p>'+field('Chave Pix','key',pix.key,'text','maxlength="140" autocomplete="off" placeholder="CPF/CNPJ, e-mail, telefone ou chave aleatória"')+field('Nome do recebedor','holder',pix.holder,'text','maxlength="80" autocomplete="off"'),f=>{
  const key=f.get('key').trim(),holder=f.get('holder').trim()
  if(!!key!==!!holder)return 'Informe a chave Pix e o nome do recebedor.'
  db.pix={key,holder};save('Pix atualizado')
 })
}
function download(name,content,type){
 const blob=new Blob([content],{type}),url=URL.createObjectURL(blob),a=document.createElement('a')
 a.href=url;a.download=name;document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),1500)
}
function exportJson(){
 const data={exportedAt:new Date().toISOString(),academy:{...db,roll:{}},calls:Object.fromEntries(Object.entries(rollCache).map(([k,v])=>[k,v]))}
 download('ct-dirceu-sanches-backup-'+today()+'.json',JSON.stringify(data,null,2),'application/json')
 toast('Backup JSON gerado')
}
function csvCell(v){const raw=String(v??'');return '"'+(/^[\s]*[=+@-]/.test(raw)?"'":"")+raw.replace(/"/g,'""')+'"'}
function exportCsv(){
 const head=['Nome','E-mail','Telefone','Nascimento','Contato de emergencia','Modalidades','Mensalidade','Vencimento','Faixa','Matrícula','Meses pagos']
 const lines=db.students.slice().sort((a,b)=>a.name.localeCompare(b.name,'pt-BR')).map(s=>[s.name,s.email,contactPhone(s.phone),s.birth||'',emergencyContact(s.emergency),s.ids.map(i=>db.sports[i]?.name||'').join(' | '),money(s.fee).replace(/\s/g,' '),s.due,s.rank||'',s.enrolledOn||'',(s.paid||[]).slice().sort().join(' ')].map(csvCell).join(';'))
 download('ct-dirceu-sanches-alunos-'+today()+'.csv','\ufeff'+[head.map(csvCell).join(';'),...lines].join('\r\n'),'text/csv;charset=utf-8')
 toast('CSV gerado')
}
if('serviceWorker' in navigator&&location.protocol==='https:')window.addEventListener('load',()=>{const v=[...document.querySelectorAll('link[rel=stylesheet][href*="?v="],script[src*="?v="]')].map(e=>new URL(e.getAttribute('href')||e.getAttribute('src'),location.href).searchParams.get('v')).filter(Boolean).join('-');navigator.serviceWorker.register('sw.js'+(v?'?v='+v:''),{updateViaCache:'none'}).catch(()=>{})})

function setupInstall(){
 const buttons=[$('#installApp'),$('#installPanel')].filter(Boolean)
 if(!buttons.length)return
 const standalone=window.matchMedia('(display-mode: standalone)')
 const ios=/iPhone|iPad|iPod/.test(navigator.userAgent)||(navigator.platform==='MacIntel'&&navigator.maxTouchPoints>1)
 const android=/Android/i.test(navigator.userAgent)
 let pending=null,installed=false
 function showHelp(button,visible){
  const help=document.getElementById(button.getAttribute('aria-controls'))
  button.setAttribute('aria-expanded',String(visible))
  help.hidden=!visible
  if(!visible)return
  const steps=ios?[
   'Abra este site no Safari e toque em Compartilhar.',
   'Escolha “Adicionar à Tela de Início”.',
   'Se aparecer “Abrir como App da Web”, ative a opção. Toque em Adicionar.'
  ]:android?[
   'Abra este site no Chrome e toque nos três pontos (⋮).',
   'Escolha “Instalar e criar atalho” ou “Adicionar à tela inicial”.',
   'Toque em Instalar. Se só aparecer “Criar atalho”, use essa opção para abrir o site pela tela inicial.'
  ]:[
   'No computador, abra este site no Chrome ou no Edge e procure a opção de instalação no menu ou na barra de endereço.',
   'Para instalar no celular, abra wdmapps.com.br/dirceu/ no Chrome do Android ou no Safari do iPhone.'
  ]
  help.replaceChildren(...steps.map(text=>{
   const item=document.createElement('li')
   item.textContent=text
   return item
  }))
  help.scrollIntoView({block:'nearest'})
 }
 function refresh(){
  // A disponibilidade do aviso nativo determina a ação, não a visibilidade.
  const hide=installed||standalone.matches||!!navigator.standalone
  for(const button of buttons){
   button.hidden=hide
   if(hide)showHelp(button,false)
  }
 }
 function finish(){
  installed=true
  pending=null
  refresh()
 }
 window.addEventListener('beforeinstallprompt',event=>{
  event.preventDefault()
  pending=event
  refresh()
 })
 window.addEventListener('appinstalled',finish)
 standalone.addEventListener?.('change',refresh)
 for(const button of buttons)button.addEventListener('click',async()=>{
  if(!pending){showHelp(button,button.getAttribute('aria-expanded')!=='true');return}
  const request=pending
  pending=null
  showHelp(button,false)
  try{
   await request.prompt()
   const choice=await request.userChoice
   if(choice.outcome==='accepted')finish()
   else refresh()
  }catch{
   if(!button.hidden)showHelp(button,true)
  }
 })
 refresh()
}
if(typeof window!=='undefined')setupInstall()

function direct(j){
 previewMessage(j,`Olá, ${firstName(db.students[j])}! Tudo bem? Aqui é do CT Dirceu Sanches. `)
}
function debtList(j){
 const s=db.students[j]
 pop('Pendências de '+s.name,list(overdue(s).map(m=>{
  const bill=invoice(s,m)
  return `<div class="row"><div class="fill"><b>${money(bill.fee)}</b><small>Venceu em ${dateLabelBR(bill.due)}</small></div>
  <div class="actions">${waButton("charge("+j+",'"+m+"')",'Cobrar')}
  <button type="button" class="secondary sm" onclick="modal.close();showMoney('${m}','','');pay(${j})">Receber</button></div></div>`
 }).join(''),'Nenhuma pendência.'))
}
function studentList(late=false){
 studentLate=late;studentMod='';studentQuery='';go(1)
}
function home(){
 const date=new Date(today()+'T12:00:00'),dow=date.getDay()
 const active=db.sports.map((s,i)=>({...s,i})).filter(s=>s.active).sort((a,b)=>a.time.localeCompare(b.time))
 const schedule=active.filter(x=>x.days.includes(dow))
 const unscheduled=active.filter(x=>!x.days.length)
 const classes=schedule.length?schedule:unscheduled.length?unscheduled:active
 const t=totals(invoices(month())),late=db.students.filter(isLate).length
 const birthday=db.students.map((s,j)=>({...s,j})).filter(s=>s.birth?.slice(5,7)===today().slice(5,7)).sort((a,b)=>a.birth.slice(8).localeCompare(b.birth.slice(8)))
 const percent=t.total?Math.round(t.Pago/t.total*100):0
 const rows=classes.map(s=>`<div class="row classRow">
  ${art(s.i,true)}<div class="fill"><b>${esc(s.name)}</b><small>${s.days.length?(schedule.length?'Hoje':s.days.map(i=>days[i]).join(', ')):'Dias a definir'} · ${esc(s.time||'Sem horário')}</small>
  <small>${members(s.i).length} de ${s.max} vagas ocupadas</small></div>
  <button class="secondary sm" onclick="${s.days.length?'roll':'editSport'}(${s.i})">${s.days.length?'Chamada':'Definir dias'}</button></div>`).join('')
 return `<div class="title"><div><small class="eyebrow">${date.toLocaleDateString('pt-BR',{weekday:'long',day:'numeric',month:'long'})}</small><h1>Visão geral</h1></div>
 <div class="actions">${waButton('startNotice()','Enviar aviso')}${add('Novo aluno','student()')}</div></div>
 <div class="metrics">
  <button onclick="studentList()"><span>Alunos cadastrados</span><strong>${db.students.length}</strong>${ICONS.users}</button>
  <button onclick="go(2)"><span>Turmas ativas</span><strong>${active.length}</strong>${ICONS.grid}</button>
  <button onclick="studentList(true)"><span>Alunos em atraso</span><strong class="${late?'late':''}">${late}</strong>${ICONS.card}</button>
  <button onclick="birthdayList()"><span>Aniversariantes do mês</span><strong>${birthday.length}</strong><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" aria-hidden="true"><path d="M4 21h16V10H4zM8 10V6m4 4V6m4 4V6M8 4V2m4 2V2m4 2V2M4 15q2 3 4 0t4 0 4 0 4 0"/></svg></button>
 </div>
 <div class="columns dashboard">
 <section class="panel">
 <div class="row"><h2>${schedule.length?'Aulas de hoje':unscheduled.length?'Configure os horários':'Turmas da academia'}</h2><button class="link" onclick="go(2)">Ver todas</button></div>
 ${!schedule.length?'<small>Nenhuma aula programada para hoje.</small>':''}
 ${rows||'<button class="secondary" onclick="editSport()">Cadastrar modalidade</button>'}
 </section>
 <section class="panel summary">
 <div class="row"><h2>Mensalidades</h2><span class="pill">${monthLabel(month())}</span></div>
 <small>Recebido no mês de referência</small><strong>${money(t.Pago)}</strong>
 <div class="progress"><i style="width:${percent}%"></i></div>
 <small>${percent}% de ${money(t.total)} previstos</small>
 ${['Em aberto','Em atraso'].map(k=>`<button class="row line" onclick="showMoney(month(),'${k}')"><span>${k}</span><b class="${k==='Em aberto'?'warn':'late'}">${money(t[k])} ›</b></button>`).join('')}
 <button class="secondary wide" onclick="showMoney()">Ver mensalidades</button>
 ${!db.pix.key?'<button class="link wide" onclick="pixForm()">Configurar Pix para cobranças</button>':''}
 </section></div>`
}
function birthdayList(){
 const rows=db.students.map((s,j)=>({...s,j})).filter(s=>s.birth?.slice(5,7)===today().slice(5,7)).sort((a,b)=>a.birth.slice(8).localeCompare(b.birth.slice(8)))
 pop('Aniversariantes do mês',list(rows.map(s=>`<div class="row"><div class="fill">${esc(s.name)}<small>${birthLabel(s.birth)}</small></div>${waButton('congratulate('+s.j+')','Parabenizar')}</div>`).join(''),'Nenhum aniversário cadastrado para este mês.'))
}
function congratulate(j){
 previewMessage(j,templates[4][1].replace('{nome}',()=>firstName(db.students[j])),'Feliz aniversário')
}
