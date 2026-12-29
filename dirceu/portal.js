import {initializeApp} from 'https://www.gstatic.com/firebasejs/12.11.0/firebase-app.js'
import {getAuth,browserSessionPersistence,setPersistence,signInWithEmailAndPassword,createUserWithEmailAndPassword,sendEmailVerification,sendPasswordResetEmail,signOut,onAuthStateChanged} from 'https://www.gstatic.com/firebasejs/12.11.0/firebase-auth.js'
import {getFirestore,doc,getDoc,collection,onSnapshot,getDocs,addDoc,setDoc,deleteDoc,runTransaction,query,where,orderBy,limit,serverTimestamp,Timestamp} from 'https://www.gstatic.com/firebasejs/12.11.0/firebase-firestore.js'
const app=initializeApp({apiKey:'AIzaSyAbeQNhLP0pLh8D8pVy9dnX-qJdmx_OywI',authDomain:'wdm-fight-dirceu.firebaseapp.com',projectId:'wdm-fight-dirceu',appId:'1:773178905318:web:769ac59f142f777c54a127'})
const auth=getAuth(app),fs=getFirestore(app),state=doc(fs,'private','academy')
const SITE='https://wdmapps.com.br/dirceu/'
const mailLink={url:SITE,handleCodeInApp:false}
const result=(t,error=false)=>{const el=$('#result');el.textContent=t;el.classList.toggle('error',error)}
const buttons=busy=>document.querySelectorAll('#login button:not(.eye)').forEach(b=>b.disabled=busy)
const validEmail=value=>!!value&&!value.includes('/')&&/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value)
let authBusy=false
modal.addEventListener('cancel',e=>{if(authBusy)e.preventDefault()})
modal.addEventListener('close',()=>{authBusy=false})
function resetSecret(){
 const input=$('#secret'),b=document.querySelector('#login .eye[data-eye="secret"]')
 if(!input)return
 input.value='';input.type='password'
 if(b){b.setAttribute('aria-pressed','false');b.setAttribute('aria-label','Mostrar senha');b.title='Mostrar senha'}
}
const eyeIcon='<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path class="on" d="M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7-10-7-10-7Z"/><circle class="on" cx="12" cy="12" r="3"/><path class="off" d="M3 3l18 18M10.6 5.2A10.9 10.9 0 0 1 12 5c6.4 0 10 7 10 7a17.7 17.7 0 0 1-3.2 4.2M6.3 6.6C3.8 8.2 2 12 2 12s3.6 7 10 7c1.6 0 3-.4 4.2-1"/><path class="off" d="M9.9 9.9a3 3 0 0 0 4.2 4.2"/></svg>'
const eyeButton=id=>'<button type="button" class="eye" data-eye="'+id+'" aria-label="Mostrar senha" aria-pressed="false" title="Mostrar senha">'+eyeIcon+'</button>'
const pwField=(label,id,name,autocomplete,extra='')=>'<div class="field"><label for="'+id+'">'+esc(label)+'</label><div class="pw"><input type="password" id="'+id+'" name="'+name+'" autocomplete="'+autocomplete+'" required '+extra+'>'+eyeButton(id)+'</div></div>'
const mailField=(label,id,name,value,autocomplete)=>'<div class="field"><label for="'+id+'">'+esc(label)+'</label><input type="email" id="'+id+'" name="'+name+'" autocomplete="'+autocomplete+'" inputmode="email" autocapitalize="none" spellcheck="false" maxlength="180" value="'+esc(value)+'" required></div>'
document.addEventListener('click',e=>{
 const b=e.target.closest?.('.eye');if(!b)return
 const input=document.getElementById(b.dataset.eye);if(!input)return
 const show=input.type==='password'
 input.type=show?'text':'password'
 b.setAttribute('aria-pressed',String(show))
 const label=show?'Ocultar senha':'Mostrar senha'
 b.setAttribute('aria-label',label);b.title=label
})
function authError(e,kind){
 const code=e?.code||''
 if(code==='auth/too-many-requests')return 'Muitas tentativas. Aguarde alguns minutos e tente novamente.'
 if(code==='auth/network-request-failed')return 'Sem conexão com o Firebase. Confira sua internet e tente novamente.'
 if(kind==='login'){
  if(['auth/invalid-credential','auth/wrong-password','auth/user-not-found','auth/invalid-login-credentials'].includes(code))return 'E-mail ou senha incorretos.'
  if(code==='auth/invalid-email')return 'Confira o e-mail informado.'
  if(code==='auth/user-disabled')return 'Esta conta está desativada. Fale com a academia.'
  return 'Não foi possível entrar. Confira o e-mail, a senha e a conexão.'
 }
 if(kind==='new'){
  if(code==='auth/email-already-in-use')return 'Este e-mail já possui uma conta. Entre com sua senha ou use Esqueci a senha.'
  if(code==='auth/invalid-email')return 'Confira o e-mail informado.'
  if(code==='auth/weak-password')return 'Escolha uma senha mais forte, com pelo menos 10 caracteres.'
  if(code==='auth/operation-not-allowed')return 'O cadastro por e-mail está indisponível no momento.'
  return 'Não foi possível criar a conta agora. Tente novamente.'
 }
 if(kind==='reset'){
  if(code==='auth/invalid-email')return 'Confira o e-mail informado.'
  return 'Não foi possível enviar o link agora. Tente novamente.'
 }
 return 'Não foi possível concluir. Tente novamente.'
}
const todayStamp=()=>Timestamp.fromDate(new Date(today()+'T00:00:00Z'))
const stamp=()=>({by:auth.currentUser.uid,at:serverTimestamp()})
const ref=(i,...path)=>doc(fs,'groups',String(i),...path)
const items=(i,...path)=>collection(fs,'groups',String(i),...path)
let account,profile,prior,rev=0,saving=false,unsub=[],feedStop,selected
window.unsubscribeWall=()=>{feedStop?.();feedStop=null}
function toast(text){$('.notice').textContent=text;clearTimeout(toastTimer);toastTimer=setTimeout(()=>$('.notice').textContent='',4000)}
function oops(e){console.warn(e.code||'Falha');toast('Operação não concluída. Confira sua conexão e permissão.')}
window.leave=async()=>{document.body.classList.add('locked');unsub.forEach(stop=>stop());unsub=[];watch.forEach(stop=>stop());watch=[];feedStop?.();feedStop=null;await signOut(auth);location.reload()}
async function login(){
 const email=$('#email').value.trim().toLowerCase(),pass=$('#secret').value
 if(!validEmail(email)){result('Confira o e-mail informado.',true);$('#email').focus();return}
 if(!pass){result('Informe sua senha.',true);$('#secret').focus();return}
 buttons(true);result('Entrando…')
 try{
  const {user}=await signInWithEmailAndPassword(auth,email,pass)
  resetSecret()
  if(!user.emailVerified){
   let sent=true,extra=''
   try{await sendEmailVerification(user,mailLink)}catch(e){sent=false;if(e?.code==='auth/too-many-requests')extra=' Aguarde alguns minutos para tentar novamente.';console.warn(e?.code||'Falha ao enviar confirmação')}
   try{await signOut(auth)}catch(e){console.warn(e?.code||'Falha ao sair')}
   result(sent?'Enviamos um link de confirmação para '+user.email+'. Confirme e depois entre com sua senha. Confira também o spam.':'Seu e-mail ainda não foi confirmado. Não foi possível enviar um novo link agora.'+extra+' Confira a caixa de entrada e o spam.')
   buttons(false)
  }
 }catch(e){result(authError(e,'login'),true);buttons(false)}
}
function openRegister(){
 authBusy=false
 pop('Primeiro acesso','<p class="muted">Use o e-mail cadastrado pela academia. Crie uma senha pessoal com pelo menos 10 caracteres.</p>'
  +mailField('E-mail','regEmail','email',$('#email').value.trim().toLowerCase(),'username')
  +pwField('Senha','regSecret','password','new-password','minlength="10" maxlength="128"')
  +pwField('Confirmar senha','regConfirm','confirm','new-password','minlength="10" maxlength="128"')
  +'<p class="muted">Depois de criar a conta, enviaremos um link de confirmação para o seu e-mail.</p>',f=>{
  const email=String(f.get('email')||'').trim().toLowerCase(),pass=String(f.get('password')||''),confirm=String(f.get('confirm')||'')
  if(!validEmail(email))return 'Confira o e-mail informado.'
  if(pass.length<10)return 'Escolha uma senha com pelo menos 10 caracteres.'
  if(pass!==confirm)return 'As duas senhas precisam ser iguais.'
  createAccount(email,pass)
 },'Criar conta')
 modal.querySelector('#regEmail')?.focus()
}
async function createAccount(email,pass){
 const btn=modal.querySelector('.cta'),error=modal.querySelector('.error');if(!btn||!error||btn.disabled)return
 const busy=on=>{authBusy=on;modal.querySelectorAll('button:not(.eye)').forEach(b=>b.disabled=on);btn.textContent=on?'Criando conta…':'Criar conta'}
 error.textContent='';busy(true)
 try{
  const {user}=await createUserWithEmailAndPassword(auth,email,pass)
  let sent=true
  try{await sendEmailVerification(user,mailLink)}catch(e){sent=false;console.warn(e?.code||'Falha ao enviar confirmação')}
  try{await signOut(auth)}catch(e){console.warn(e?.code||'Falha ao sair')}
  authBusy=false;modal.close();resetSecret();$('#email').value=email
  result(sent?'Conta criada. Enviamos um link de confirmação para '+email+'. Confirme e depois entre com sua senha. Confira também o spam.':'Conta criada, mas o e-mail de confirmação não pôde ser enviado agora. Entre com seu e-mail e senha para receber um novo link.')
 }catch(e){
  if(modal.open){error.textContent=authError(e,'new');busy(false);authBusy=false}
 }
}
function openRecover(){
 authBusy=false
 pop('Recuperar senha','<p class="muted">Informe o e-mail da sua conta. Enviaremos um link para você criar uma nova senha.</p>'
  +mailField('E-mail','recEmail','email',$('#email').value.trim().toLowerCase(),'username'),f=>{
  const email=String(f.get('email')||'').trim().toLowerCase()
  if(!validEmail(email))return 'Confira o e-mail informado.'
  recoverPassword(email)
 },'Enviar link')
 modal.querySelector('#recEmail')?.focus()
}
async function recoverPassword(email){
 const btn=modal.querySelector('.cta'),error=modal.querySelector('.error');if(!btn||!error||btn.disabled)return
 const busy=on=>{authBusy=on;modal.querySelectorAll('button:not(.eye)').forEach(b=>b.disabled=on);btn.textContent=on?'Enviando…':'Enviar link'}
 const done=()=>{authBusy=false;modal.close();$('#email').value=email;resetSecret();result('Se houver uma conta para '+email+', enviaremos um link para redefinir a senha. Confira a caixa de entrada e o spam. Depois de redefinir, volte e entre com a nova senha.')}
 error.textContent='';busy(true)
 try{await sendPasswordResetEmail(auth,email,mailLink);done()}
 catch(e){
  if(e?.code==='auth/user-not-found'){done();return}
  if(modal.open){error.textContent=authError(e,'reset');busy(false);authBusy=false}
 }
}
$('#login').onsubmit=e=>{e.preventDefault();login()}
$('#register').onclick=openRegister
$('#recover').onclick=openRecover
try{await setPersistence(auth,browserSessionPersistence)}catch(e){console.warn(e?.code||'Persistência de sessão indisponível')}
buttons(false);result('Entre com seu e-mail e senha. No primeiro acesso, use Primeiro acesso para criar sua conta.')
let authRun=0
onAuthStateChanged(auth,async user=>{
 const run=++authRun
 if(!user){document.body.classList.add('locked');buttons(false);return}
 if(!user.emailVerified){document.body.classList.add('locked');buttons(false);return}
 account=user.email.toLowerCase()
 buttons(true);result('Carregando painel…')
 try{
 let snap
 try{snap=await getDoc(state);isOwner=true}catch(e){if(e.code!=='permission-denied')throw e;isOwner=false}
 if(run!==authRun)return
 if(isOwner){
 db=snap.exists()?JSON.parse(snap.data().payload):seed();rev=snap.data()?.rev||0;prior=structuredClone(db)
 watchAbsences()
 unsub.push(onSnapshot(state,s=>{if(s.metadata.hasPendingWrites||saving||!s.exists()||s.data().rev<=rev)return
 if(modal.open){toast('Alteração em outro aparelho. Reabra antes de editar.');return}
 rev=s.data().rev;db=JSON.parse(s.data().payload);prior=structuredClone(db);watchAbsences();render()},oops))
 }else{
 const mine=doc(fs,'members',account),m=await getDoc(mine)
 if(run!==authRun)return
 if(!m.exists()){result('E-mail confirmado. Peça à academia para vincular sua matrícula.',true);await signOut(auth);return}
 profile=m.data();tabs=['Minhas aulas','Mural'];page=0;$('#history').hidden=true
 unsub.push(onSnapshot(mine,s=>{if(!s.exists())return leave();profile=s.data();render()},()=>leave()))
 }
 document.body.classList.remove('locked');render();if(!matchMedia('(prefers-reduced-motion: reduce)').matches)intro()
 }catch(e){if(run!==authRun)return;result('O painel está indisponível. Confira a conexão e tente novamente.',true);await signOut(auth)}
})
function memberData(s,j){
 const ids=s.ids.filter(i=>db.sports[i].active)
 return {name:s.name,fee:s.fee,due:s.due,paid:s.paid,groups:ids.map(String),classes:ids.map(i=>({i,...db.sports[i],picture:picId(i),rank:i===0?s.rank:'',attendance:count(j,i)}))}
}
const logRef=()=>doc(collection(fs,'audit'))
window.persist=async msg=>{
 if(!isOwner||saving)return
 saving=true;modal.close();document.querySelector('body').inert=true
 const payload=JSON.stringify(db),v=rev+1
 try{
 const changes=db.students.map(memberData),previous=prior.students
 await runTransaction(fs,async tx=>{
 const current=await tx.get(state)
 if((current.data()?.rev||0)!==rev)throw Error('stale')
 if(new Blob([payload]).size>920000)throw Error('size')
 tx.set(state,{payload,rev:v,...stamp()})
 previous.forEach(x=>{if(!db.students.some(s=>s.email===x.email))tx.delete(doc(fs,'members',x.email))})
 changes.forEach((data,j)=>{if(!previous[j]||previous[j].email!==db.students[j].email||JSON.stringify(data)!==JSON.stringify(project(prior,j)))tx.set(doc(fs,'members',db.students[j].email),data)})
 tx.set(logRef(),{action:msg,...stamp()})
 })
 prior=structuredClone(db);rev=v;watchAbsences();toast(msg)
 }catch(e){db=structuredClone(prior);if(e.message==='stale'){alert('O outro administrador alterou o cadastro. A página será atualizada. Refaça sua última alteração.');location.reload()}else if(e.message==='size')toast('Limite do cadastro atingido. Alteração não salva.');else oops(e)}
 finally{saving=false;document.body.inert=false;render()}
}
function project(data,j){const actual=db;try{db=data;return memberData(data.students[j],j)}finally{db=actual}}
window.historyList=async()=>{
 try{const r=await getDocs(query(collection(fs,'audit'),orderBy('at','desc'),limit(30)))
 pop('Últimas alterações',list(r.docs.map(d=>{const x=d.data();return '<div class="row"><div>'+esc(x.action)+'<small>'+esc(x.at?.toDate().toLocaleString('pt-BR'))+' • '+(x.by===auth.currentUser.uid?'Você':'Outro administrador')+'</small></div></div>'}).join('')))}catch(e){oops(e)}
}
let watch=[]
function watchAbsences(){
 watch.forEach(stop=>stop());watch=[];notices=[]
 db.sports.forEach((s,i)=>{if(!s.active)return
 watch.push(onSnapshot(query(items(i,'absences'),where('day','==',todayStamp())),snap=>{
 notices=notices.filter(n=>n.i!==i).concat(snap.docs.map(d=>({...d.data(),i})))
 if(page===0&&!modal.open)render()
 },oops))})
}
window.notified=(i,email,date)=>date===today()&&notices.some(n=>n.i===i&&n.email===email)
window.noticeList=()=>notices.length?'<h3>Avisos de falta de hoje</h3>'+list(notices.map(n=>'<div class="row"><div>'+esc(db.students.find(x=>x.email===n.email)?.name||'Aluno')+' • '+esc(db.sports[n.i].name)+'</div></div>').join('')):''
const absentRef=i=>ref(i,'absences',auth.currentUser.uid)
window.myClasses=()=>{
 const d=new Date(today()+'T12:00:00').getDay()
 return title('Minhas aulas')+'<h2>'+esc(profile.name)+'</h2><p class="muted">Mensalidade • '+money(profile.fee)+' • '+feeStatus(profile)+' • Vencimento dia '+profile.due+'</p><h3>Minhas turmas</h3>'+list(profile.classes.map(c=>{
 const show=c.days.includes(d)
 if(show)getDoc(absentRef(c.i)).then(x=>{const b=$('#miss'+c.i);if(!b)return;const yes=x.data()?.day?.isEqual(todayStamp());b.textContent=yes?'Cancelar aviso':'Hoje não vou';b.onclick=()=>absence(c.i,yes,b);b.disabled=false}).catch(oops)
 return '<div class="row">'+picture(c.picture,c.name,true)+'<div class="fill"><b>'+esc(c.name)+'</b><small>'+c.days.map(x=>days[x]).join(', ')+' • '+c.time+' • '+esc(c.teacher)+'</small><small>'+c.attendance+' presenças '+esc(c.rank)+'</small></div>'+(show?'<button class="secondary" id="miss'+c.i+'" disabled>Consultando…</button>':'')+'</div>'
 }).join(''),'Não há turmas ativas.')
}
async function absence(i,cancel,b){b.disabled=true;try{if(cancel)await deleteDoc(absentRef(i));else await setDoc(absentRef(i),{day:todayStamp(),at:serverTimestamp(),email:account});render();toast(cancel?'Aviso cancelado':'Aviso enviado ao professor')}catch(e){b.disabled=false;oops(e)}}
function groups(){return isOwner?db.sports.map((x,i)=>({...x,i})).filter(x=>x.active):profile.classes}
window.wall=()=>{
 const options=groups()
 if(!options.some(x=>x.i===selected))selected=options[0]?.i
 return title('Mural',isOwner&&options.length?add('Publicar foto','newPhoto()'):'')+(options.length?'<select aria-label="Turma" id="group" onchange="selectGroup(this.value)">'+options.map(s=>'<option value="'+s.i+'" '+(s.i===selected?'selected':'')+'>'+esc(s.name)+'</option>').join('')+'</select><div id="posts">Carregando…</div>':'Sem turmas ativas.')
}
window.selectGroup=v=>{selected=Number(v);render()}
window.loadWall=()=>{
 feedStop?.()
 const area=$('#posts'),i=selected;if(!area)return
 feedStop=onSnapshot(query(items(i,'posts'),orderBy('at','desc'),limit(10)),r=>{
 area.innerHTML=r.empty?'<p class="empty">Ainda não há fotos nesta turma.</p>':''
 for(const d of r.docs){
 const p=d.data(),item=document.createElement('article')
 item.className='post'
 item.innerHTML='<b>CT Dirceu Sanches</b><small>'+esc(p.at?.toDate().toLocaleDateString('pt-BR')||'Agora')+'</small><img class="photo" alt="Foto da turma"><p>'+esc(p.caption)+'</p><div class="row"><button disabled>♡</button></div>'
 const img=item.querySelector('img');if(/^data:image\/(webp|jpeg|png);base64,/.test(p.image))img.src=p.image
 const b=item.querySelector('button'),likes=collection(d.ref,'likes')
 if(isOwner){
 getDocs(likes).then(q=>b.textContent='♥ '+q.size+' curtida'+(q.size===1?'':'s')).catch(oops)
 const remove=document.createElement('button');remove.textContent='Excluir foto';remove.onclick=()=>pop('Excluir foto?','<p>Esta publicação sairá do mural da turma.</p>',()=>{modal.close();removePhoto(d.ref)},'Excluir');item.querySelector('.row').append(remove)
 }else{
 const like=doc(likes,auth.currentUser.uid)
 const toggle=liked=>{b.disabled=false;b.className=liked?'heart':'';b.textContent=liked?'♥ Curtido':'♡ Curtir';b.onclick=async()=>{b.disabled=true;try{if(liked)await deleteDoc(like);else await setDoc(like,{at:serverTimestamp()});toggle(!liked)}catch(e){b.disabled=false;oops(e)}}}
 getDoc(like).then(x=>toggle(x.exists())).catch(oops)
 }
 area.append(item)
 }
 },()=>{area.textContent='Não foi possível carregar o mural.'})
}
async function removePhoto(r){try{await runTransaction(fs,async tx=>{tx.delete(r);tx.set(logRef(),{...stamp(),action:'Foto removida'})});toast('Foto removida')}catch(e){oops(e)}}
window.newPhoto=()=>{
 const i=selected
 pop('Publicar em '+db.sports[i].name,'<p>Escolha uma foto autorizada para os alunos desta turma.</p><input type="file" name="pic" required accept="image/jpeg,image/webp,image/png">'+field('Legenda','caption','','text','maxlength="220"')+'<small>O mural exibe as dez publicações mais recentes da turma.</small>',f=>{publishPhoto(i,f.get('pic'),f.get('caption'))},'Publicar')
}
async function publishPhoto(i,file,caption){
 const button=modal.querySelector('.cta');button.disabled=true
 try{
 if(!['image/jpeg','image/png','image/webp'].includes(file.type)||file.size>15*1024*1024)throw Error('photo')
 const bitmap=await createImageBitmap(file),cv=document.createElement('canvas')
 let image=''
 for(const size of [1280,1000,800,640,480]){
 const scale=Math.min(1,size/Math.max(bitmap.width,bitmap.height))
 cv.width=Math.max(1,Math.round(bitmap.width*scale));cv.height=Math.max(1,Math.round(bitmap.height*scale))
 cv.getContext('2d').drawImage(bitmap,0,0,cv.width,cv.height)
 image=cv.toDataURL('image/jpeg',.76)
 if(image.length<320000)break
 }
 bitmap.close()
 if(image.length>=320000)throw Error('photo')
 await runTransaction(fs,async tx=>{tx.set(doc(items(i,'posts')),{image,caption,...stamp()});tx.set(logRef(),{action:'Foto publicada',...stamp()})})
 modal.close();toast('Foto publicada')
 }catch(e){modal.querySelector('.error').textContent=e.code?'Não foi possível publicar. Confira sua conexão.':'Escolha outra imagem JPG, PNG ou WebP de até 15 MB.'}finally{button.disabled=false}
}
