const $=s=>document.querySelector(s), modal=$('dialog')
modal.addEventListener('close',()=>{window.requestToApprove=''})
const esc=v=>String(v??'').replace(/[&<>"']/g,x=>'&#'+x.charCodeAt(0)+';')
const today=()=>new Date().toLocaleDateString('sv-SE',{timeZone:'America/Sao_Paulo'})
const money=n=>Number(n||0).toLocaleString('pt-BR',{style:'currency',currency:'BRL'})
const WHATSAPP='5511943872854'
const GRAD_GOAL=40
function waLink(phone,text){
 let d=String(phone||'').replace(/\D/g,'')
 if(!d)return ''
 if(d.length<=11)d='55'+d
 return 'https://wa.me/'+d+(text?'?text='+encodeURIComponent(text):'')
}
const positions=['3.8% 30.65%','36.75% 30.65%','67.15% 30.65%','3.8% 84.8%','36.75% 84.8%']
const ADMIN_TABS=['Início','Alunos','Modalidades','Mensalidades','Avisos','Mural']
let tabs=ADMIN_TABS.slice(), page=2, clock, toastTimer
function toast(text){const el=$('.notice');if(!el)return;el.textContent=text;clearTimeout(toastTimer);toastTimer=setTimeout(()=>el.textContent='',4000)}
const ICONS={
 home:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3 10.5 12 3l9 7.5"/><path d="M5 9.5V21h14V9.5"/><path d="M9.5 21v-6h5v6"/></svg>',
 users:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="9" cy="8" r="3.2"/><path d="M2.8 20c.5-3.4 3-5.3 6.2-5.3s5.7 1.9 6.2 5.3"/><path d="M16 5.2a3 3 0 0 1 0 5.8M18.2 14.9c1.8.6 2.8 2.2 3 4.6"/></svg>',
 grid:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linejoin="round" aria-hidden="true"><rect x="3.5" y="3.5" width="7" height="7" rx="1.6"/><rect x="13.5" y="3.5" width="7" height="7" rx="1.6"/><rect x="3.5" y="13.5" width="7" height="7" rx="1.6"/><rect x="13.5" y="13.5" width="7" height="7" rx="1.6"/></svg>',
 card:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="2.5" y="5" width="19" height="14" rx="2.5"/><path d="M2.5 9.5h19M6 15h4"/></svg>',
 megaphone:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 10v4a1 1 0 0 0 1 1h2l9 4V5L7 9H5a1 1 0 0 0-1 1Z"/><path d="M19 9.5a3.5 3.5 0 0 1 0 5"/></svg>',
 photo:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="3" y="4.5" width="18" height="15" rx="2.5"/><circle cx="8.5" cy="9.5" r="1.6"/><path d="m4 17 5.2-4.6 3.6 3 2.7-2.3L20 17"/></svg>'
}
function tabIcon(t){return t==='Alunos'?ICONS.users:t==='Modalidades'?ICONS.grid:t==='Mensalidades'?ICONS.card:t==='Avisos'?ICONS.megaphone:t==='Mural'?ICONS.photo:ICONS.home}
function seed(){
 const sports=['Jiu-jítsu','Muay Thai','Defesa pessoal','MMA','Ginástica'].map((name,i)=>({name,active:true,time:['19:00','20:00','17:00','21:00','08:00'][i],teacher:'',days:[],max:20}))
 return {sports,students:[],roll:{},pix:{key:'',holder:''}}
}
let db=seed(), isOwner=false, notices=[], requestsCache=[], academyNotices=[], rollCache={}
let feeMonth=today().slice(0,7), studentQuery='', studentMod='', studentLate=false, wallLimit=6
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

function add(label,fn){return '<button type="button" class="cta" onclick="'+fn+'"><span class="plus">+</span>'+label+'</button>'}
function title(name,button=''){return '<div class="title"><h1>'+name+'</h1>'+(button?'<div class="actions">'+button+'</div>':'')+'</div>'}
function list(rows,empty='Nenhum registro.'){return rows?'<div class="list">'+rows+'</div>':'<p class="empty">'+empty+'</p>'}
function go(p){if(!isOwner && p>1)return;page=p;render();window.scrollTo(0,0)}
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
 while(m<=to&&guard++<240){out.push(m);m=shiftMonth(m,1)}
 return out
}
function firstFeeMonth(s){
 const since=/^\d{4}-\d{2}-\d{2}$/.test(s.since||'')?s.since:today(),m=since.slice(0,7)
 return Number(since.slice(8,10))<=Math.min(s.due||1,lastDay(m))?m:shiftMonth(m,1)
}
function feeStatusFor(s,m){
 if((s.paid||[]).includes(m))return 'Pago'
 if(m<firstFeeMonth(s))return 'Em aberto'
 const cur=month()
 if(m<cur)return 'Em atraso'
 if(m===cur){
  const d=new Date(today()+'T12:00:00')
  return Math.min(s.due,lastDay(m))<d.getDate()?'Em atraso':'Em aberto'
 }
 return 'Em aberto'
}
function feeStatus(s){return feeStatusFor(s,month())}
function isLate(s){
 const cur=month()
 if(monthRange(firstFeeMonth(s),shiftMonth(cur,-1)).some(m=>!(s.paid||[]).includes(m)))return true
 return feeStatusFor(s,cur)==='Em atraso'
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
function copyPix(){const k=$('#pixKey')?.textContent?.trim();if(k)copyText(k,'Chave Pix copiada')}
function copyPixData(key,holder){copyText(key+(holder?' — '+holder:''),'Chave Pix copiada')}

function render(){
 window.unsubscribeWall?.()
 $('nav').innerHTML=tabs.map((t,i)=>'<button type="button" class="'+(page===i?'on':'')+'" data-tab="'+esc(t)+'" onclick="go('+i+')"><span class="ico">'+tabIcon(t)+'</span><span class="lbl">'+esc(t)+'</span></button>').join('')
 $('#local').textContent=isOwner?'CT Dirceu Sanches • Administração':'CT Dirceu Sanches • Área do aluno'
 $('main').innerHTML=isOwner?[home,students,sports,fees,noticesView,wall][page]():[myClasses,wall][page]()
 if(!isOwner&&page===0)window.afterRender?.()
 if(page===(isOwner?5:1))loadWall()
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
 pop(s.name,'<p>'+esc(s.teacher||'Sem professor definido')+' • '+s.time+'</p><small>'+(s.days.map(d=>days[d]).join(', ')||'Dias a definir')+' • '+m.length+' de '+s.max+' vagas ocupadas</small><div class="actions" style="margin-top:18px"><button type="button" class="cta" onclick="roll('+i+')">Fazer chamada</button><button type="button" class="secondary" onclick="editSport('+i+')">Editar turma</button></div><h3>Alunos</h3>'+list(m.map(x=>'<div class="row"><div>'+esc(x.name)+(i===0?'<small>'+esc(x.rank||'Sem faixa definida')+'</small>':'')+'</div><button type="button" class="secondary" onclick="student('+x.j+')">Ficha</button></div>').join(''),'Nenhum aluno nesta turma.')+'<div class="end actions">'+add('Novo aluno','student(null,'+i+')')+'</div>')
}
async function roll(i,date=today()){
 const m=members(i)
 if(!m.length){pop('Turma sem alunos','<p>Matricule um aluno para fazer a chamada.</p><div class="actions end">'+add('Novo aluno','student(null,'+i+')')+'</div>');return}
 if(!(i+'|'+date in rollCache)&&window.loadRoll)await window.loadRoll(i,date)
 const present=rollCache[i+'|'+date]||[]
 const key=i+'|'+date
 pop('Chamada • '+db.sports[i].name,field('Data da aula','date',date,'date','required max="'+today()+'" onchange="if(this.value && this.validity.valid)roll('+i+',this.value)"')+'<p class="muted">Marque os presentes. Quem ficar desmarcado recebe falta.</p><fieldset><legend>'+db.sports[i].time+'</legend>'+m.map(x=>check('present',x.j,present.includes(x.j),x.name+(notified(i,x.email,date)?' • Avisou que vai faltar':''))).join('')+'</fieldset>',f=>{
  if(f.get('date')!==date)return 'Confira a data da chamada.'
  const list=f.getAll('present').map(Number)
  window.saveRoll?.(i,date,list)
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
   const hit=name.includes(query)||email.includes(query)||(qDigits.length>=3&&phone.includes(qDigits))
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
  const extra=[s.phone?esc(s.phone):'',s.birth?'Nasc. '+birthLabel(s.birth):''].filter(Boolean).join(' • ')
  return '<div class="row"><div><b>'+esc(s.name)+'</b><small>'+s.ids.map(i=>esc(db.sports[i].name)+' ('+count(s.j,i)+')').join(' • ')+'</small>'+(extra?'<small>'+extra+'</small>':'')+(isLate(s)?' <span class="pill late">Em atraso</span>':'')+'</div><div class="actions"><button type="button" class="secondary" onclick="student('+s.j+')">Ficha</button></div></div>'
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
function student(j,id,prefill){
 const base={ids:id==null?[]:[id],fee:120,due:10,paid:[],rank:'',since:today(),phone:'',birth:'',emergency:''}
 const s=db.students[j]||{...base,...(prefill||{})}
 const history=j!=null&&s.paid?.length?'<p class="muted">Pagamentos registrados: '+s.paid.slice().sort().map(m=>esc(monthLabel(m))).join(', ')+'</p>':''
 pop(j==null?'Novo aluno':'Ficha do aluno',field('Nome do aluno','name',s.name)+field('E-mail de acesso do aluno','email',s.email,'email','required maxlength="150"')+'<div class="split">'+field('Telefone / WhatsApp','phone',s.phone,'tel','maxlength="24" inputmode="tel" autocomplete="off" placeholder="(11) 99999-0000"')+field('Data de nascimento','birth',s.birth,'date','max="'+today()+'"')+'</div>'+field('Contato de emergência','emergency',s.emergency,'text','maxlength="120" placeholder="Nome e telefone"')+'<fieldset onchange="toggleRank()"><legend>Modalidades do plano</legend><div class="checks">'+db.sports.map((x,i)=>x.active||s.ids.includes(i)?check('ids',i,s.ids.includes(i),x.name+(x.active?'':' (inativa)')):'').join('')+'</div></fieldset><div id="rank">'+field('Faixa e grau • '+db.sports[0].name,'rank',s.rank,'text','maxlength="40" placeholder="Ex. Azul, 1º grau"')+'<small>'+count(j,0,s.since)+' treinos desde o registro da graduação</small></div><div class="split">'+field('Total mensal (R$)','fee',s.fee,'number','min="0" max="99999" step=".01" required')+field('Dia do vencimento','due',s.due,'number','min="1" max="31" required')+'</div>'+history,f=>{
  const name=f.get('name').trim(),ids=f.getAll('ids').map(Number),rank=f.get('rank').trim()
  if(!name||!ids.length)return 'Informe o nome e escolha pelo menos uma modalidade.'
  if(ids.some(i=>!s.ids.includes(i)&&members(i).length>=db.sports[i].max))return 'Uma das turmas escolhidas está lotada.'
  const email=f.get('email').trim().toLowerCase()
  if(!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)||email.length>150)return 'Confira o e-mail do aluno.'
  if(db.students.some((v,n)=>v.email===email&&n!==j))return 'Use um e-mail exclusivo por aluno.'
  const phone=f.get('phone').trim(),pd=phone.replace(/\D/g,'')
  if(phone&&(pd.length<10||pd.length>13))return 'Confira o telefone: informe DDD e número.'
  const birth=f.get('birth').trim()
  if(birth&&!/^\d{4}-\d{2}-\d{2}$/.test(birth))return 'Confira a data de nascimento.'
  if(birth&&birth>today())return 'A data de nascimento não pode estar no futuro.'
  const emergency=f.get('emergency').trim()
  if(emergency.length>120)return 'Resuma o contato de emergência.'
  const prev=db.students[j]||s
  db.students[j??db.students.length]={...prev,name,email,phone,birth,emergency,ids,rank,since:rank===(prev.rank||'')?(prev.since||today()):today(),fee:+f.get('fee'),due:+f.get('due')};save('Matrícula salva')
 })
 toggleRank()
}
function toggleRank(){const r=$('#rank');if(r)r.hidden=!$('input[name=ids][value="0"]')?.checked}
function stats(fin=false,m=feeMonth){
 const cur=m||month()
 const students=db.students
 if(!fin)return '<div class="stats"><div><small>Alunos cadastrados</small><b>'+students.length+'</b></div><div><small>Em atraso</small><b class="late">'+students.filter(isLate).length+'</b></div><div><small>Aniversariantes do mês</small><b>'+students.filter(s=>s.birth&&s.birth.slice(5,7)===today().slice(5,7)).length+'</b></div></div>'
 const total=students.reduce((n,s)=>n+s.fee,0)
 let received=0,late=0,open=0
 students.forEach(s=>{const st=feeStatusFor(s,cur);if(st==='Pago')received+=s.fee;else if(st==='Em atraso')late+=s.fee;else open+=s.fee})
 return '<div class="stats four"><div><small>Total previsto</small><b>'+money(total)+'</b></div><div><small>Recebido</small><b class="good">'+money(received)+'</b></div><div><small>Em aberto</small><b class="warn">'+money(open)+'</b></div><div><small>Em atraso</small><b class="late">'+money(late)+'</b></div></div>'
}
function fees(){
 if(!feeMonth)feeMonth=month()
 const m=feeMonth,pix=cleanPix(db.pix)
 const sorted=db.students.map((s,j)=>({...s,j})).sort((a,b)=>a.name.localeCompare(b.name,'pt-BR'))
 const rows=sorted.map(s=>{
  const st=feeStatusFor(s,m),paid=st==='Pago',hist=s.payLog?.[m]
  const msg='Olá, '+String(s.name).split(' ')[0]+'! Passando para lembrar da mensalidade de '+monthLabel(m)+' do CT Dirceu Sanches: '+money(s.fee)+', vencimento dia '+s.due+'.'+(pix.key?' Pix: '+pix.key+(pix.holder?' ('+pix.holder+')':''):'')+' Obrigado!'
  const wa=s.phone?waLink(s.phone,msg):''
  return '<div class="row"><div class="fill"><b>'+esc(s.name)+'</b><small>Vence dia '+s.due+' • '+statusPill(st)+(hist?' • Pago em '+dateLabelBR(hist):'')+'</small></div><b>'+money(s.fee)+'</b><button type="button" class="secondary" onclick="pay('+s.j+')">'+(paid?'Desfazer':'Receber')+'</button>'+(wa&&!paid?'<a class="secondary sm" target="_blank" rel="noopener" href="'+esc(wa)+'">Cobrar</a>':'')+'</div>'
 }).join('')
 const pixBox=pix.key?'<div class="card" style="margin-bottom:14px"><h3>Pix da academia</h3><b id="pixKey">'+esc(pix.key)+'</b><small>'+esc(pix.holder||'')+'</small></div>':'<p class="muted" style="margin-bottom:14px">Pix ainda não configurado. Toque em “Configurar Pix” para exibir a chave aos alunos.</p>'
 const monthNav='<div class="toolbar"><button type="button" class="secondary sm" aria-label="Mês anterior" onclick="stepFeeMonth(-1)">‹ Anterior</button><input type="month" id="feeMonth" aria-label="Mês de competência" value="'+esc(m)+'" onchange="setFeeMonth(this.value)" style="flex:0 1 190px"><button type="button" class="secondary sm" aria-label="Próximo mês" onclick="stepFeeMonth(1)">Próximo ›</button><span class="pill">'+esc(monthLabel(m))+'</span></div>'
 return title('Mensalidades','<button type="button" class="secondary sm" onclick="pixForm()">Configurar Pix</button>')+stats(true,m)+'<h3>Competência: '+esc(monthLabel(m))+'</h3>'+monthNav+pixBox+'<p class="muted" style="margin-bottom:14px">Controle manual por mês de referência. Nenhum valor será cobrado ou transferido.</p>'+list(rows,'Nenhum aluno cadastrado ainda.')
}
function setFeeMonth(v){if(/^\d{4}-\d{2}$/.test(v)){feeMonth=v;render()}}
function stepFeeMonth(n){setFeeMonth(shiftMonth(feeMonth||month(),n))}
function pay(j){
 const s=db.students[j],m=feeMonth||month(),done=(s.paid||[]).includes(m)
 const hist=(s.paid||[]).slice().sort().reverse()
 const html='<p><b>'+esc(s.name)+'</b> • '+money(s.fee)+' • '+esc(monthLabel(m))+'</p><p class="muted">O registro será salvo no controle da academia.</p>'+(hist.length?'<h3 style="margin:16px 0 6px">Histórico de pagamentos</h3><div class="list">'+hist.map(x=>'<div class="row"><div>'+esc(monthLabel(x))+'</div><small>'+(s.payLog?.[x]?'Pago em '+dateLabelBR(s.payLog[x]):'Registrado')+'</small></div>').join('')+'</div>':'<p class="muted" style="margin-top:12px">Nenhum pagamento registrado ainda.</p>')
 pop(done?'Desfazer registro?':'Registrar recebimento?',html,()=>{
  const paid=new Set(s.paid||[]),log={...(s.payLog||{})}
  if(done){paid.delete(m);delete log[m]}else{paid.add(m);log[m]=today()}
  s.paid=[...paid].sort();s.payLog=log;save('Mensalidade atualizada')
 },'Confirmar')
}
function pixForm(){
 const pix=cleanPix(db.pix)
 pop('Configurar Pix', '<p class="muted">A chave e o recebedor aparecem na área do aluno e nos lembretes de mensalidade.</p>'+field('Chave Pix','key',pix.key,'text','required maxlength="140" autocomplete="off" placeholder="CPF/CNPJ, e-mail, telefone ou chave aleatória"')+field('Nome do recebedor','holder',pix.holder,'text','required maxlength="80" autocomplete="off"'),f=>{
  const key=f.get('key').trim(),holder=f.get('holder').trim()
  if(!key||!holder)return 'Informe a chave Pix e o nome do recebedor.'
  db.pix={key,holder};save('Pix atualizado')
 })
}
function noticesView(){
 const arg=id=>esc(encodeURIComponent(id).replace(/'/g,'%27'))
 const rows=academyNotices.map(n=>'<div class="row"><div class="fill"><b>'+esc(n.title)+'</b><small>'+(n.at?.toDate?.().toLocaleString('pt-BR')||'Agora')+'</small><p style="margin-top:6px;white-space:pre-wrap">'+esc(n.body)+'</p></div><div class="actions"><button type="button" class="secondary" onclick="editNotice(decodeURIComponent(\''+arg(n.id)+'\'))">Editar</button><button type="button" class="secondary" onclick="deleteNotice(decodeURIComponent(\''+arg(n.id)+'\'))">Excluir</button></div></div>').join('')
 return title('Avisos',add('Novo aviso','editNotice()'))+'<p class="muted">Comunicados em texto exibidos na área do aluno. Não use para dados sensíveis.</p><div style="margin-top:14px">'+list(rows,'Nenhum aviso publicado.')+'</div>'
}
function editNotice(id){
 const n=academyNotices.find(x=>x.id===id)||{title:'',body:''}
 pop(id?'Editar aviso':'Novo aviso',field('Título','title',n.title,'text','required maxlength="80"')+area('Mensagem','body',n.body,'required maxlength="1000" rows="5" placeholder="Ex.: Não haverá aula no feriado..."')+'<small>O aviso aparece imediatamente na área do aluno.</small>',f=>{
  const title=f.get('title').trim(),body=f.get('body').trim()
  if(!title||!body)return 'Informe o título e a mensagem do aviso.'
  window.saveNotice?.(id||'',title,body)
 },'Publicar')
}
function deleteNotice(id){
 pop('Excluir aviso?','<p>O comunicado deixará de aparecer para os alunos.</p>',()=>{modal.close();window.removeNotice?.(id)},'Excluir')
}
function noticeList(){
 if(!notices.length)return ''
 const t=today()
 const label=n=>n.date?dateLabelBR(n.date).slice(0,5):''
 const render=n=>{const st=db.students.find(x=>x.email===n.email);const date=n.date||''
  return '<div class="row"><div>'+esc(st?.name||'Aluno')+' • '+esc(db.sports[n.i]?.name||'Turma')+'<small>'+(date?(date===t?'Hoje':label(n)):'Hoje')+'</small></div></div>'}
 const todayList=notices.filter(n=>!n.date||n.date===t).sort((a,b)=>a.email.localeCompare(b.email))
 const future=notices.filter(n=>n.date&&n.date>t).sort((a,b)=>(a.date+a.i+a.email).localeCompare(b.date+b.i+b.email))
 return (todayList.length?'<h3>Avisos de falta de hoje</h3>'+list(todayList.map(render).join('')):'')+(future.length?'<h3>Próximos avisos de falta</h3>'+list(future.map(render).join('')):'')
}
function requestList(){
 if(!requestsCache.length)return ''
 const arg=id=>esc(encodeURIComponent(id).replace(/'/g,'%27'))
 const rows=requestsCache.map(r=>'<div class="row"><div class="fill"><b>'+esc(r.name||'Interessado')+'</b><small>'+esc(r.email||r.id||'')+(r.phone?' • '+esc(r.phone):'')+'</small>'+(r.message?'<small>'+esc(r.message)+'</small>':'')+'</div><div class="actions"><button type="button" class="cta sm" onclick="approveRequest(decodeURIComponent(\''+arg(r.id)+'\'))">Aprovar</button><button type="button" class="secondary sm" onclick="rejectRequest(decodeURIComponent(\''+arg(r.id)+'\'))">Recusar</button></div></div>').join('')
 return '<h3>Solicitações de acesso</h3>'+list(rows)
}
function approveRequest(email){
 const r=requestsCache.find(x=>x.id===email)||{id:email,email}
 window.requestToApprove=email
 student(null,undefined,{name:r.name||'',email:r.email||email,phone:r.phone||''})
}
function rejectRequest(email){
 pop('Recusar solicitação?','<p>O pedido de acesso de <b>'+esc(email)+'</b> será removido.</p>',()=>{modal.close();window.deleteRequest?.(email)},'Recusar')
}
function download(name,content,type){
 const blob=new Blob([content],{type}),url=URL.createObjectURL(blob),a=document.createElement('a')
 a.href=url;a.download=name;document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),1500)
}
function exportJson(){
 const data={exportedAt:new Date().toISOString(),academy:{...db,roll:{}},calls:Object.fromEntries(Object.entries(rollCache).map(([k,v])=>[k,v])),notices:academyNotices.map(n=>({title:n.title,body:n.body,at:n.at?.toDate?.().toISOString?.()||''}))}
 download('ct-dirceu-sanches-backup-'+today()+'.json',JSON.stringify(data,null,2),'application/json')
 toast('Backup JSON gerado')
}
function csvCell(v){return '"'+String(v??'').replace(/"/g,'""')+'"'}
function exportCsv(){
 const head=['Nome','E-mail','Telefone','Nascimento','Contato de emergencia','Modalidades','Mensalidade','Vencimento','Faixa','Pago desde','Meses pagos']
 const lines=db.students.slice().sort((a,b)=>a.name.localeCompare(b.name,'pt-BR')).map(s=>[s.name,s.email,s.phone||'',s.birth||'',s.emergency||'',s.ids.map(i=>db.sports[i]?.name||'').join(' | '),money(s.fee).replace(/\s/g,' '),s.due,s.rank||'',s.since||'',(s.paid||[]).slice().sort().join(' ')].map(csvCell).join(';'))
 download('ct-dirceu-sanches-alunos-'+today()+'.csv','\ufeff'+[head.map(csvCell).join(';'),...lines].join('\r\n'),'text/csv;charset=utf-8')
 toast('CSV gerado')
}
function home(){
 const d=new Date(today()+'T12:00:00'),schedule=db.sports.map((x,i)=>({...x,i})).filter(x=>x.active&&x.days.includes(d.getDay())).sort((a,b)=>a.time.localeCompare(b.time))
 return title('Início',add('Novo aluno','student()'))+stats()+requestList()+noticeList()+'<h3>Aulas de hoje • '+d.toLocaleDateString('pt-BR',{weekday:'long',day:'numeric',month:'long'})+'</h3>'+list(schedule.map(x=>'<div class="row">'+art(x.i,true)+'<div class="fill"><b>'+x.time+' • '+esc(x.name)+'</b><small>'+esc(x.teacher||'Professor a definir')+' • '+members(x.i).length+'/'+x.max+' vagas ocupadas</small></div><button type="button" class="secondary" onclick="roll('+x.i+')">Chamada</button></div>').join(''),'Nenhuma turma programada para hoje.')+'<div class="actions end"><button type="button" class="secondary" onclick="go(2)">Ver modalidades</button></div>'
}
if('serviceWorker' in navigator&&location.protocol==='https:')window.addEventListener('load',()=>{const v=[...document.querySelectorAll('link[rel=stylesheet][href*="?v="],script[src*="?v="]')].map(e=>new URL(e.getAttribute('href')||e.getAttribute('src'),location.href).searchParams.get('v')).filter(Boolean).join('-');navigator.serviceWorker.register('sw.js'+(v?'?v='+v:''),{updateViaCache:'none'}).catch(()=>{})})
