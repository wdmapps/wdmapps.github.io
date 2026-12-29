const $=s=>document.querySelector(s), modal=$('dialog')
const esc=v=>String(v??'').replace(/[&<>"']/g,x=>'&#'+x.charCodeAt(0)+';')
const today=()=>new Date().toLocaleDateString('sv-SE',{timeZone:'America/Sao_Paulo'}), money=n=>n.toLocaleString('pt-BR',{style:'currency',currency:'BRL'})
const positions=['3.8% 30.65%','36.75% 30.65%','67.15% 30.65%','3.8% 84.8%','36.75% 84.8%']
let tabs=['Início','Alunos','Modalidades','Mensalidades','Mural']
let page=2,clock,toastTimer
function seed(){
 const sports=['Jiu-jítsu','Muay Thai','Defesa pessoal','MMA','Ginástica'].map((name,i)=>({name,active:true,time:['19:00','20:00','17:00','21:00','08:00'][i],teacher:'',days:[],max:20}))
 return {sports,students:[],roll:{}}
}
let db=seed(), isOwner=false, notices=[]
function stopIntro(){clearTimeout(clock);$('.intro').hidden=true}
function intro(){stopIntro();$('.intro').hidden=false;clock=setTimeout(stopIntro,matchMedia('(prefers-reduced-motion: reduce)').matches?1250:2480)}
document.addEventListener('keydown',e=>{if(e.key==='Escape')stopIntro()})
function save(msg){window.persist(msg)}
function pop(title,html,action,submit='Salvar'){
 modal.setAttribute('aria-label',title)
 modal.innerHTML='<div class="row"><h2>'+esc(title)+'</h2><button class="close" aria-label="Fechar" onclick="modal.close()">×</button></div><form>'+html+'<div class="error" role="alert"></div>'+(action?'<div class="actions end"><button type="button" class="secondary" onclick="modal.close()">Cancelar</button><button class="cta">'+submit+'</button></div>':'')+'</form>'
 modal.querySelector('form').onsubmit=e=>{e.preventDefault();const err=action?.(new FormData(e.target));if(err)modal.querySelector('.error').textContent=err}
 if(!modal.open)modal.showModal();modal.scrollTop=0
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
 gallery.innerHTML='<div class="row"><h2>Biblioteca de imagens</h2><button class="close" aria-label="Voltar ao cadastro" onclick="gallery.close()">×</button></div><p class="muted">Escolha uma ilustração para o cartão.</p><div class="choices">'+[...pictures,'Usar iniciais'].map((label,j)=>{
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
function title(name,button=''){return '<div class="title"><h1>'+name+'</h1>'+button+'</div>'}
function list(rows,empty='Nenhum registro.'){return rows?'<div class="list">'+rows+'</div>':'<p class="empty">'+empty+'</p>'}
function go(p){if(!isOwner && p>1)return;page=p;render();window.scrollTo(0,0)}
const days=['Dom','Seg','Ter','Qua','Qui','Sex','Sáb']
function render(){
 window.unsubscribeWall?.()
 $('nav').innerHTML=tabs.map((t,i)=>'<button class="'+(page===i?'on':'')+'" onclick="go('+i+')">'+t+'</button>').join('')
 $('#local').textContent=isOwner?'WDM Fight • Administração':'WDM Fight • Área do aluno'
 $('main').innerHTML=isOwner?[home,students,sports,fees,wall][page]():[myClasses,wall][page]()
 if(page===(isOwner?4:1))loadWall()
}
function sports(){
 let active='',inactive=''
 db.sports.forEach((s,i)=>{
 if(s.active) active+='<article class="tile"><button class="open" onclick="detail('+i+')">'+art(i)+'<span class="label">'+esc(s.name)+'</span></button><button class="dots" aria-label="Editar '+esc(s.name)+'" onclick="editSport('+i+')">•••</button></article>'
 else inactive+='<div class="row"><div>'+esc(s.name)+'</div><button class="secondary" onclick="editSport('+i+')">Editar e reativar</button></div>'
 })
 return title('Modalidades',add('Nova<span class="addlong"> modalidade</span>','editSport()'))+'<div class="grid">'+active+'<button class="tile new" onclick="editSport()"><b>+</b>Nova modalidade</button></div>'+(inactive?'<h3>Desativadas</h3>'+list(inactive):'')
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
 pop(s.name,'<p>'+esc(s.teacher||'Sem professor definido')+' • '+s.time+'</p><small>'+(s.days.map(d=>days[d]).join(', ')||'Dias a definir')+' • '+m.length+' de '+s.max+' vagas ocupadas</small><div class="actions" style="margin-top:18px"><button type="button" class="cta" onclick="roll('+i+')">Fazer chamada</button><button type="button" class="secondary" onclick="editSport('+i+')">Editar turma</button></div><h3>Alunos</h3>'+list(m.map(x=>'<div class="row"><div>'+esc(x.name)+(i===0?'<small>'+esc(x.rank||'Sem faixa definida')+'</small>':'')+'</div><button type="button" onclick="student('+x.j+')">Ficha</button></div>').join(''),'Nenhum aluno nesta turma.')+'<div class="end actions">'+add('Novo aluno','student(null,'+i+')')+'</div>')
}
function roll(i,date=today()){
 const m=members(i),k=i+'|'+date
 if(!m.length){pop('Turma sem alunos','<p>Matricule um aluno para fazer a chamada.</p><div class="actions end">'+add('Novo aluno','student(null,'+i+')')+'</div>');return}
 pop('Chamada • '+db.sports[i].name,field('Data da aula','date',date,'date','required max="'+today()+'" onchange="if(this.value && this.validity.valid)roll('+i+',this.value)"')+'<p class="muted">Marque os presentes. Quem ficar desmarcado recebe falta.</p><fieldset><legend>'+db.sports[i].time+'</legend>'+m.map(x=>check('present',x.j,db.roll[k]?.includes(x.j),x.name+(notified(i,x.email,date)?' • Avisou que vai faltar':''))).join('')+'</fieldset>',f=>{
 if(f.get('date')!==date)return 'Confira a data da chamada.'
 db.roll[k]=f.getAll('present').map(Number);save('Chamada salva')
 },'Salvar chamada')
}
function count(j,id,from=''){return Object.entries(db.roll).filter(([k,v])=>k.startsWith(id+'|')&&k.split('|')[1]>=from&&v.includes(j)).length}
function students(){
 return title('Alunos',add('Novo aluno','student()'))+list(db.students.map((s,j)=>'<div class="row"><div>'+esc(s.name)+'<small>'+s.ids.map(i=>esc(db.sports[i].name)+' ('+count(j,i)+')').join(' • ')+'</small></div><button class="secondary" onclick="student('+j+')">Ficha</button></div>').join(''))+'<p class="muted" style="margin-top:14px">Os números entre parênteses indicam as presenças em cada modalidade.</p>'
}
function student(j,id){
 const s=db.students[j]||{ids:id==null?[]:[id],fee:120,due:10,paid:[],rank:'',since:today()}
 pop(j==null?'Novo aluno':'Ficha do aluno',field('Nome do aluno','name',s.name)+field('E-mail de acesso do aluno','email',s.email,'email','required maxlength=150')+'<fieldset onchange="toggleRank()"><legend>Modalidades do plano</legend>'+db.sports.map((x,i)=>x.active||s.ids.includes(i)?check('ids',i,s.ids.includes(i),x.name+(x.active?'':' (inativa)')):'').join('')+'</fieldset><div id="rank">'+field('Faixa e grau • '+db.sports[0].name,'rank',s.rank,'text','maxlength="40" placeholder="Ex. Azul, 1º grau"')+'<small>'+count(j,0,s.since)+' treinos desde o registro da graduação</small></div><div class="split">'+field('Total mensal (R$)','fee',s.fee,'number','min="0" max="99999" step=".01" required')+field('Dia do vencimento','due',s.due,'number','min="1" max="31" required')+'</div>',f=>{
 const name=f.get('name').trim(),ids=f.getAll('ids').map(Number),rank=f.get('rank').trim()
 if(!name||!ids.length)return 'Informe o nome e escolha pelo menos uma modalidade.'
 if(ids.some(i=>!s.ids.includes(i)&&members(i).length>=db.sports[i].max))return 'Uma das turmas escolhidas está lotada.'
 const email=f.get('email').trim().toLowerCase()
 if(email.includes('/')||db.students.some((v,n)=>v.email===email&&n!==j))return 'Use um e-mail exclusivo por aluno.'
 db.students[j??db.students.length]={...s,name,email,ids,rank,since:rank===s.rank?s.since:today(),fee:+f.get('fee'),due:+f.get('due')};save('Matrícula salva')
 })
 toggleRank()
}
function toggleRank(){$('#rank').hidden=!$('input[name=ids][value="0"]')?.checked}
const month=()=>today().slice(0,7)
function feeStatus(s){
 const d=new Date(today()+'T12:00:00'),due=Math.min(s.due,new Date(d.getFullYear(),d.getMonth()+1,0).getDate())
 return s.paid.includes(month())?'Pago':due<d.getDate()?'Em atraso':'Em aberto'
}
function stats(fin=false){
 const sum=paid=>money(db.students.reduce((n,s)=>n+((feeStatus(s)==='Pago')===paid?s.fee:0),0))
 return '<div class="stats"><div>'+(fin?'Total previsto':'Alunos cadastrados')+'<b>'+(fin?money(db.students.reduce((n,s)=>n+s.fee,0)):db.students.length)+'</b></div><div>Recebido no mês<b class="good">'+sum(true)+'</b></div><div>A receber no mês<b>'+sum(false)+'</b></div></div>'
}
function fees(){
 return title('Mensalidades')+stats(true)+'<h3>'+new Date().toLocaleDateString('pt-BR',{month:'long',year:'numeric'})+'</h3><p class="muted" style="margin-bottom:14px">Controle manual. Nenhum valor será cobrado ou transferido.</p>'+list(db.students.map((s,j)=>'<div class="row"><div class="fill">'+esc(s.name)+'<small>Dia '+s.due+' • <span class="'+(feeStatus(s)==='Pago'?'good':feeStatus(s)==='Em atraso'?'late':'')+'">'+feeStatus(s)+'</span></small></div><b>'+money(s.fee)+'</b><button class="secondary" onclick="pay('+j+')">'+(feeStatus(s)==='Pago'?'Desfazer':'Receber')+'</button></div>').join(''))
}
function pay(j){
 const s=db.students[j],m=month(),done=s.paid.includes(m)
 pop(done?'Desfazer registro?':'Registrar recebimento?','<p>'+esc(s.name)+' • '+money(s.fee)+'</p><p class="muted">O registro será salvo no controle da academia.</p>',()=>{s.paid=done?s.paid.filter(x=>x!==m):[...s.paid,m];save('Mensalidade atualizada')},'Confirmar')
}
function home(){
 const d=new Date(today()+'T12:00:00'),schedule=db.sports.map((x,i)=>({...x,i})).filter(x=>x.active&&x.days.includes(new Date(today()+'T12:00:00').getDay())).sort((a,b)=>a.time.localeCompare(b.time))
 return title('Início',add('Novo aluno','student()'))+stats()+noticeList()+'<h3>Aulas de hoje • '+d.toLocaleDateString('pt-BR',{weekday:'long',day:'numeric',month:'long'})+'</h3>'+list(schedule.map(x=>'<div class="row">'+art(x.i,true)+'<div class="fill"><b>'+x.time+' • '+esc(x.name)+'</b><small>'+esc(x.teacher||'Professor a definir')+' • '+members(x.i).length+'/'+x.max+' vagas ocupadas</small></div><button class="secondary" onclick="roll('+x.i+')">Chamada</button></div>').join(''),'Nenhuma turma programada para hoje.')+'<div class="actions end"><button class="secondary" onclick="go(2)">Ver modalidades</button></div>'
}
