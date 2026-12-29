import {initializeApp} from 'https://www.gstatic.com/firebasejs/12.11.0/firebase-app.js'
import {getAuth,browserLocalPersistence,browserSessionPersistence,setPersistence,signInWithEmailAndPassword,createUserWithEmailAndPassword,sendEmailVerification,sendPasswordResetEmail,signOut,onAuthStateChanged,updatePassword,reauthenticateWithCredential,EmailAuthProvider} from 'https://www.gstatic.com/firebasejs/12.11.0/firebase-auth.js'
import {getFirestore,doc,getDoc,collection,onSnapshot,getDocs,addDoc,setDoc,deleteDoc,updateDoc,runTransaction,query,where,orderBy,limit,serverTimestamp,Timestamp,writeBatch} from 'https://www.gstatic.com/firebasejs/12.11.0/firebase-firestore.js'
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
 if(kind==='password'){
  if(['auth/wrong-password','auth/invalid-credential','auth/invalid-login-credentials'].includes(code))return 'A senha atual está incorreta.'
  if(code==='auth/weak-password')return 'Escolha uma nova senha com pelo menos 10 caracteres.'
  if(code==='auth/requires-recent-login')return 'Por segurança, saia, entre novamente e altere a senha.'
  return 'Não foi possível alterar a senha agora. Tente novamente.'
 }
 if(kind==='request'){
  if(code==='permission-denied')return 'Não foi possível registrar a solicitação. Saia, entre novamente e tente outra vez.'
  if(code==='auth/network-request-failed')return 'Sem conexão. Confira sua internet e tente novamente.'
  return 'Não foi possível enviar a solicitação agora. Tente novamente.'
 }
 return 'Não foi possível concluir. Tente novamente.'
}
const todayStampFor=date=>Timestamp.fromDate(new Date(date+'T00:00:00Z'))
const todayStamp=()=>todayStampFor(today())
const stamp=()=>({by:auth.currentUser.uid,at:serverTimestamp()})
const ref=(i,...path)=>doc(fs,'groups',String(i),...path)
const items=(i,...path)=>collection(fs,'groups',String(i),...path)
const addDays=(iso,n)=>{const d=new Date(iso+'T00:00:00Z');d.setUTCDate(d.getUTCDate()+n);return d.toISOString().slice(0,10)}
const weekdayOf=iso=>new Date(iso+'T12:00:00').getDay()
const nowHM=()=>new Date().toLocaleTimeString('en-GB',{timeZone:'America/Sao_Paulo',hour:'2-digit',minute:'2-digit'})
const DEFAULT_RESULT='Entre com seu e-mail e senha. Primeiro acesso? Use “Primeiro acesso” para criar sua senha.'
let account='',profile=null,prior=null,rev=0,saving=false,unsub=[],feedStop,likeStops=[],selected,memberJson={}
let authRun=0,pendingUser=null,pendingTimer=null,authNotice=''
window.unsubscribeWall=()=>{feedStop?.();feedStop=null;likeStops.forEach(f=>f());likeStops=[]}
function stopPending(){if(pendingTimer){clearInterval(pendingTimer);pendingTimer=null}}
function oops(e){console.warn(e?.code||'Falha');toast('Operação não concluída. Confira sua conexão e permissão.')}
function clearSubs(){stopPending();unsub.forEach(stop=>stop());unsub=[];watch.forEach(stop=>stop());watch=[];window.unsubscribeWall?.()}
window.leave=async()=>{document.body.classList.add('locked');$('#access').classList.remove('pending');clearSubs();await signOut(auth);location.reload()}
async function login(){
 const email=$('#email').value.trim().toLowerCase(),pass=$('#secret').value
 if(!validEmail(email)){result('Confira o e-mail informado.',true);$('#email').focus();return}
 if(!pass){result('Informe sua senha.',true);$('#secret').focus();return}
 buttons(true);result('Entrando…')
 try{
  await setPersistence(auth,$('#keep')?.checked?browserLocalPersistence:browserSessionPersistence)
  const {user}=await signInWithEmailAndPassword(auth,email,pass)
  resetSecret()
  if(!user.emailVerified){
   let sent=true,extra=''
   try{await sendEmailVerification(user,mailLink)}catch(e){sent=false;if(e?.code==='auth/too-many-requests')extra=' Aguarde alguns minutos para tentar novamente.';console.warn(e?.code||'Falha ao enviar confirmação')}
   const msg=sent?'Enviamos um link de confirmação para '+user.email+'. Confirme e depois entre com sua senha. Confira também o spam.':'Seu e-mail ainda não foi confirmado. Não foi possível enviar um novo link agora.'+extra+' Confira a caixa de entrada e o spam.'
   authNotice=msg
   try{await signOut(auth)}catch(e){console.warn(e?.code||'Falha ao sair')}
   result(msg)
   buttons(false)
  }
 }catch(e){result(authError(e,'login'),true);buttons(false)}
}
function openRegister(){
 authBusy=false
 pop('Primeiro acesso','<p class="muted">Use o e-mail que você informou à academia e crie uma senha pessoal com pelo menos 10 caracteres. Depois de criar a conta, enviaremos um link de confirmação para o seu e-mail.</p>'
  +mailField('E-mail','regEmail','email',$('#email').value.trim().toLowerCase(),'username')
  +pwField('Senha','regSecret','password','new-password','minlength="10" maxlength="128"')
  +pwField('Confirmar senha','regConfirm','confirm','new-password','minlength="10" maxlength="128"')
  +'<p class="muted">Ainda não tem matrícula? Crie a conta, confirme o e-mail e peça acesso pela própria tela de login.</p>',f=>{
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
  const msg=sent?'Conta criada. Enviamos um link de confirmação para '+email+'. Confirme e depois entre com sua senha. Confira também o spam.':'Conta criada, mas o e-mail de confirmação não pôde ser enviado agora. Entre com seu e-mail e senha para receber um novo link.'
  authNotice=msg
  try{await signOut(auth)}catch(e){console.warn(e?.code||'Falha ao sair')}
  authBusy=false;modal.close();resetSecret();$('#email').value=email
  result(msg)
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
buttons(false);result(DEFAULT_RESULT)

/* Solicitação de acesso para e-mail confirmado sem matrícula */
function renderPending(r){
 const el=$('#pending');if(!el)return
 el.innerHTML='<img src="logod.webp" alt="Centro de Treinamento Dirceu Sanches" width="1005" height="390"><h1>Solicitar acesso</h1><p class="muted">O e-mail <b>'+esc(account)+'</b> está confirmado, mas ainda não está vinculado a uma matrícula. Envie seus dados para a academia liberar seu acesso.</p>'
  +(r?'<p class="muted" role="status">Solicitação registrada. Aguarde a aprovação da academia — você pode atualizar os dados abaixo.</p>':'')
  +'<form id="pendingForm"><label class="field">Nome completo<input name="name" required maxlength="120" autocomplete="name" value="'+esc(r?.name||'')+'"></label><label class="field">Telefone / WhatsApp<input name="phone" type="tel" inputmode="tel" required maxlength="24" autocomplete="tel" placeholder="(11) 99999-0000" value="'+esc(r?.phone||'')+'"></label><label class="field">Mensagem (opcional)<textarea name="message" maxlength="400" rows="3">'+esc(r?.message||'')+'</textarea></label><p class="error" id="pendingError" role="alert"></p><div class="actions"><button type="submit" class="cta" id="pendingSend">'+(r?'Atualizar solicitação':'Enviar solicitação')+'</button></div></form><div class="actions" style="margin-top:12px"><button type="button" class="secondary" id="pendingCheck" onclick="location.reload()">Verificar novamente</button><button type="button" class="secondary" id="pendingOut" onclick="leave()">Sair</button></div>'
 el.querySelector('#pendingForm').onsubmit=async e=>{
  e.preventDefault();const f=new FormData(e.target),name=String(f.get('name')||'').trim(),phone=String(f.get('phone')||'').trim(),message=String(f.get('message')||'').trim()
  const err=el.querySelector('#pendingError'),btn=el.querySelector('#pendingSend');err.textContent=''
  if(!name){err.textContent='Informe seu nome completo.';return}
  const digits=phone.replace(/\D/g,'')
  if(digits.length<10||digits.length>13){err.textContent='Confira o telefone: informe DDD e número.';return}
  if(message.length>400){err.textContent='A mensagem deve ter até 400 caracteres.';return}
  btn.disabled=true;const old=btn.textContent;btn.textContent='Enviando…'
  try{
   await setDoc(doc(fs,'requests',account),{name,phone,message,email:account,by:pendingUser.uid,at:serverTimestamp()})
   renderPending({name,phone,message})
  }catch(e2){console.warn(e2?.code||'Falha');err.textContent=authError(e2,'request');btn.disabled=false;btn.textContent=old}
 }
}
async function requestAccess(user){
 pendingUser=user;account=user.email.toLowerCase()
 document.body.classList.add('locked');$('#access').classList.add('pending')
 let existing=null
 try{const s=await getDoc(doc(fs,'requests',account));if(s.exists())existing=s.data()}catch(e){console.warn(e?.code||'Solicitação indisponível')}
 if(auth.currentUser?.uid!==user.uid)return
 renderPending(existing)
 stopPending()
 pendingTimer=setInterval(async()=>{
  if(auth.currentUser?.uid!==user.uid){stopPending();return}
  try{const s=await getDoc(doc(fs,'members',account));if(s.exists()){stopPending();location.reload()}}catch(e){}
 },6000)
}

/* Conta e senha */
function openAccount(){
 const email=auth.currentUser?.email||account||''
 authBusy=false
 pop('Minha conta','<p class="muted">Conectado como <b>'+esc(email)+'</b></p>'
  +pwField('Senha atual','accCurrent','current','current-password')
  +pwField('Nova senha','accSecret','next','new-password','maxlength="128"')
  +pwField('Confirmar nova senha','accConfirm','confirm','new-password','maxlength="128"')
  +'<p class="muted">Use pelo menos 10 caracteres. Você continuará conectado neste aparelho.</p>',f=>{
  const cur=String(f.get('current')||''),next=String(f.get('next')||''),conf=String(f.get('confirm')||'')
  if(!cur)return 'Informe sua senha atual.'
  if(next.length<10)return 'Escolha uma nova senha com pelo menos 10 caracteres.'
  if(next!==conf)return 'As duas senhas novas precisam ser iguais.'
  if(next===cur)return 'A nova senha precisa ser diferente da atual.'
  changePassword(cur,next)
 },'Alterar senha')
 modal.querySelector('#accCurrent')?.focus()
}
async function changePassword(current,next){
 const btn=modal.querySelector('.cta'),error=modal.querySelector('.error');if(!btn||!error||btn.disabled)return
 const busy=on=>{authBusy=on;modal.querySelectorAll('button:not(.eye)').forEach(b=>b.disabled=on);btn.textContent=on?'Alterando…':'Alterar senha'}
 error.textContent='';busy(true)
 try{
  const user=auth.currentUser
  await reauthenticateWithCredential(user,EmailAuthProvider.credential(user.email,current))
  await updatePassword(user,next)
  authBusy=false;modal.close();toast('Senha alterada')
 }catch(e){
  if(modal.open){error.textContent=authError(e,'password');busy(false);authBusy=false}
 }
}
window.openAccount=openAccount

/* Sessão */
function normalizeDb(){
 if(!db||typeof db!=='object')db=seed()
 if(!db.roll||typeof db.roll!=='object')db.roll={}
 if(!Array.isArray(db.students))db.students=[]
 db.pix=cleanPix(db.pix)
 db.students.forEach(s=>{
  if(!Array.isArray(s.paid))s.paid=[]
  if(typeof s.phone!=='string')s.phone=''
  if(typeof s.birth!=='string')s.birth=''
  if(typeof s.emergency!=='string')s.emergency=''
  if(typeof s.since!=='string'||!s.since)s.since=today()
  if(!s.payLog||typeof s.payLog!=='object')s.payLog={}
 })
}
onAuthStateChanged(auth,async user=>{
 const run=++authRun
 clearSubs()
 if(!user){account='';profile=null;isOwner=false;pendingUser=null;document.body.classList.add('locked');$('#access').classList.remove('pending');buttons(false);$('#history').hidden=false;result(authNotice||DEFAULT_RESULT);authNotice='';return}
 if(!user.emailVerified){document.body.classList.add('locked');$('#access').classList.remove('pending');buttons(false);result(DEFAULT_RESULT);return}
 account=user.email.toLowerCase();pendingUser=null;$('#access').classList.remove('pending');buttons(true);result('Carregando painel…')
 try{
  let snap
  try{snap=await getDoc(state);isOwner=true}catch(e){if(e.code!=='permission-denied')throw e;isOwner=false}
  if(run!==authRun)return
  if(isOwner){
   db=snap.exists()?JSON.parse(snap.data().payload):seed()
   normalizeDb()
   rev=snap.data()?.rev||0;prior=structuredClone(db)
   tabs=ADMIN_TABS.slice();page=2;$('#history').hidden=false
   memberJson={}
   try{const known=await getDocs(collection(fs,'members'));known.forEach(d=>{memberJson[d.id]=JSON.stringify(d.data())})}catch(e){console.warn(e?.code||'Alunos espelhados indisponíveis')}
   if(run!==authRun)return
   await migrateLegacyRoll()
   if(run!==authRun)return
   watchAbsences();watchRolls();watchNotices();watchRequests()
   unsub.push(onSnapshot(state,s=>{if(s.metadata.hasPendingWrites||saving||!s.exists()||s.data().rev<=rev)return
    if(modal.open){toast('Alteração em outro aparelho. Reabra antes de editar.');return}
    rev=s.data().rev;db=JSON.parse(s.data().payload);normalizeDb();prior=structuredClone(db);watchAbsences();render()},oops))
  }else{
   const mine=doc(fs,'members',account),m=await getDoc(mine)
   if(run!==authRun)return
   if(!m.exists()){await requestAccess(user);return}
   profile=m.data();tabs=['Início','Mural'];page=0;$('#history').hidden=true
   watchNotices()
   unsub.push(onSnapshot(mine,s=>{if(!s.exists())return leave();profile=s.data();render()},()=>leave()))
  }
  document.body.classList.remove('locked');render()
  if(!matchMedia('(prefers-reduced-motion: reduce)').matches)intro(true)
 }catch(e){
  if(run!==authRun)return
  result('O painel está indisponível. Confira a conexão e tente novamente.',true);await signOut(auth)
 }
})

/* Dados espelhados do aluno */
function memberData(s,j){
 const ids=s.ids.filter(i=>db.sports[i].active)
 const since=s.since||today()
 return {
  name:s.name,fee:s.fee,due:s.due,paid:s.paid||[],groups:ids.map(String),
  classes:ids.map(i=>({i,...db.sports[i],picture:picId(i),rank:i===0?s.rank||'':'',attendance:count(j,i)})),
  phone:s.phone||'',birth:s.birth||'',emergency:s.emergency||'',pix:cleanPix(db.pix),payLog:s.payLog||{},
  rank:s.rank||'',since,gradCount:ids.includes(0)?count(j,0,since):0
 }
}
const logRef=()=>doc(collection(fs,'audit'))
window.persist=async msg=>{
 if(!isOwner||saving)return
 const reqEmail=window.requestToApprove||''
 saving=true;modal.close();document.querySelector('body').inert=true
 const payload=JSON.stringify(db),v=rev+1
 const changes=db.students.map(memberData),nextJson={...memberJson},removed=[]
 try{
  await runTransaction(fs,async tx=>{
   const current=await tx.get(state)
   if((current.data()?.rev||0)!==rev)throw Error('stale')
   if(new Blob([payload]).size>920000)throw Error('size')
   tx.set(state,{payload,rev:v,...stamp()})
   prior.students.forEach(x=>{if(!db.students.some(s=>s.email===x.email)){tx.delete(doc(fs,'members',x.email));removed.push(x.email)}})
   changes.forEach((data,j)=>{
    const email=db.students[j].email,json=JSON.stringify(data)
    if(memberJson[email]!==json){tx.set(doc(fs,'members',email),data);nextJson[email]=json}
   })
   tx.set(logRef(),{action:msg,...stamp()})
   if(reqEmail)tx.delete(doc(fs,'requests',reqEmail))
  })
  removed.forEach(email=>delete nextJson[email])
  memberJson=nextJson
  if(reqEmail)window.requestToApprove=''
  prior=structuredClone(db);rev=v;toast(msg)
 }catch(e){db=structuredClone(prior);window.requestToApprove='';if(e.message==='stale'){alert('O outro administrador alterou o cadastro. A página será atualizada. Refaça sua última alteração.');location.reload()}else if(e.message==='size')toast('Limite do cadastro atingido. Alteração não salva.');else oops(e)}
 finally{saving=false;document.body.inert=false;render()}
}
window.historyList=async()=>{
 try{const r=await getDocs(query(collection(fs,'audit'),orderBy('at','desc'),limit(30)))
 pop('Últimas alterações',list(r.docs.map(d=>{const x=d.data();return '<div class="row"><div>'+esc(x.action)+'<small>'+esc(x.at?.toDate?.().toLocaleString('pt-BR')||'Agora')+' • '+(x.by===auth.currentUser.uid?'Você':'Outro administrador')+'</small></div></div>'}).join('')))}catch(e){oops(e)}
}

/* Chamadas em subcoleção groups/{g}/roll/{data} */
let rollStops=[]
function watchRolls(){
 rollStops.forEach(stop=>stop());rollStops=[]
 db.sports.forEach((s,i)=>{if(!s.active)return
  rollStops.push(onSnapshot(items(i,'roll'),snap=>{
   for(const k of Object.keys(rollCache))if(k.startsWith(i+'|'))delete rollCache[k]
   snap.docs.forEach(d=>{rollCache[i+'|'+d.id]=Array.isArray(d.data().present)?d.data().present:[]})
  },e=>console.warn(e.code||'Chamadas indisponíveis')))
 })
 unsub.push(()=>{rollStops.forEach(stop=>stop());rollStops=[]})
}
window.loadRoll=async(i,date)=>{
 try{
  const s=await getDoc(doc(items(i,'roll'),date))
  rollCache[i+'|'+date]=s.exists()&&Array.isArray(s.data().present)?s.data().present:[]
 }catch(e){console.warn(e.code||'Chamada indisponível');rollCache[i+'|'+date]=[]}
}
window.saveRoll=async(i,date,present)=>{
 if(!isOwner||saving)return
 try{
  const list=[...new Set(present)].sort((a,b)=>a-b)
  await setDoc(doc(items(i,'roll'),date),{present:list,by:auth.currentUser.uid,at:serverTimestamp()})
  rollCache[i+'|'+date]=list
  await persist('Chamada salva')
 }catch(e){oops(e)}
}
async function migrateLegacyRoll(){
 const entries=Object.entries(db.roll||{}).filter(([k,v])=>Array.isArray(v))
 if(!entries.length)return
 const valid=[]
 for(const [k,v] of entries){
  const [i,date]=k.split('|')
  if(!/^\d+$/.test(i||'')||!/^\d{4}-\d{2}-\d{2}$/.test(date||'')||!db.sports[Number(i)])continue
  valid.push([k,Number(i),date,v])
 }
 try{
  for(let n=0;n<valid.length;n+=400){
   const batch=writeBatch(fs)
   for(const [k,i,date,v] of valid.slice(n,n+400)){
    const present=[...new Set(v)].sort((a,b)=>a-b)
    rollCache[k]=present
    batch.set(doc(fs,'groups',String(i),'roll',date),{present,by:auth.currentUser.uid,at:serverTimestamp()})
   }
   await batch.commit()
  }
  db.roll={}
  await window.persist('Histórico de chamadas migrado')
 }catch(e){console.warn(e?.code||'Falha ao migrar chamadas')}
}

/* Avisos de ausência (hoje e próximos dias) e solicitações */
let watch=[],noticeStop=null,requestStop=null
function watchAbsences(){
 watch.forEach(stop=>stop());watch=[];notices=[]
 db.sports.forEach((s,i)=>{if(!s.active)return
  const start=todayStamp(),limitMs=start.toMillis()+16*86400000
  watch.push(onSnapshot(query(items(i,'absences'),where('day','>=',start)),snap=>{
   const docs=snap.docs.filter(d=>d.data().day&&d.data().day.toMillis()<=limitMs).map(d=>{const x=d.data();return {...x,i,date:x.date||new Date(x.day.toMillis()).toISOString().slice(0,10)}})
   notices=notices.filter(n=>n.i!==i).concat(docs)
   if(page===0&&!modal.open&&!document.body.classList.contains('locked'))render()
  },e=>console.warn(e.code||'Avisos de falta indisponíveis')))
 })
}
function watchNotices(){
 noticeStop?.();noticeStop=null
 noticeStop=onSnapshot(query(collection(fs,'notices'),orderBy('at','desc'),limit(40)),snap=>{
  academyNotices=snap.docs.map(d=>({id:d.id,...d.data()}))
  if(!modal.open&&!document.body.classList.contains('locked')&&((isOwner&&page===4)||(!isOwner&&page===0)))render()
 },e=>console.warn(e.code||'Avisos indisponíveis'))
 unsub.push(()=>{noticeStop?.();noticeStop=null})
}
function watchRequests(){
 requestStop?.();requestStop=null
 requestStop=onSnapshot(query(collection(fs,'requests'),orderBy('at','desc'),limit(40)),snap=>{
  requestsCache=snap.docs.map(d=>({id:d.id,...d.data()}))
  if(page===0&&!modal.open&&!document.body.classList.contains('locked'))render()
 },e=>console.warn(e.code||'Solicitações indisponíveis'))
 unsub.push(()=>{requestStop?.();requestStop=null})
}
window.notified=(i,email,date)=>notices.some(n=>n.i===i&&n.email===email&&(n.date||'')===date)
window.deleteRequest=async email=>{if(!isOwner)return;try{await deleteDoc(doc(fs,'requests',email));toast('Solicitação recusada')}catch(e){oops(e)}}
window.saveNotice=async(id,title,body)=>{
 if(!isOwner)return
 try{
  if(id)await updateDoc(doc(fs,'notices',id),{title,body,by:auth.currentUser.uid,at:serverTimestamp()})
  else await addDoc(collection(fs,'notices'),{title,body,by:auth.currentUser.uid,at:serverTimestamp()})
  modal.close();toast('Aviso salvo')
 }catch(e){oops(e)}
}
window.removeNotice=async id=>{if(!isOwner)return;try{await deleteDoc(doc(fs,'notices',id));toast('Aviso excluído')}catch(e){oops(e)}}

/* Avisos de falta do aluno */
const absentRef=(i,uid,date)=>doc(fs,'groups',String(i),'absences',uid+'_'+date)
const legacyAbsentRef=(i,uid)=>doc(fs,'groups',String(i),'absences',uid)
async function syncTodayAbsence(i){
 const b=$('#miss'+i);if(!b||!auth.currentUser)return
 try{
  const uid=auth.currentUser.uid,date=today()
  let s=await getDoc(absentRef(i,uid,date))
  if(!s.exists())s=await getDoc(legacyAbsentRef(i,uid))
  const yes=s.exists()
  b.textContent=yes?'Cancelar aviso':'Hoje não vou';b.disabled=false
  b.onclick=()=>toggleTodayAbsence(i,yes,b)
 }catch(e){b.disabled=false;b.textContent='Hoje não vou';b.onclick=()=>oops(e)}
}
async function toggleTodayAbsence(i,cancel,b){
 const uid=auth.currentUser.uid,date=today();b.disabled=true
 try{
  if(cancel){
   await deleteDoc(absentRef(i,uid,date))
   try{await deleteDoc(legacyAbsentRef(i,uid))}catch(e){}
  }else{
   await setDoc(absentRef(i,uid,date),{email:account,day:todayStampFor(date),date,at:serverTimestamp()})
  }
  render();toast(cancel?'Aviso cancelado':'Aviso enviado ao professor')
 }catch(e){b.disabled=false;oops(e)}
}
function absenceDates(c,count=8){
 const out=[];for(let n=0;n<15&&out.length<count;n++){const d=addDays(today(),n);if(c.days.includes(weekdayOf(d)))out.push(d)}
 return out
}
function dateNice(iso){
 const n=iso===today()?0:iso===addDays(today(),1)?1:-1
 const wd=['Domingo','Segunda','Terça','Quarta','Quinta','Sexta','Sábado'][weekdayOf(iso)]
 return (n===0?'Hoje':n===1?'Amanhã':wd)+' • '+iso.slice(8,10)+'/'+iso.slice(5,7)
}
window.openAbsence=async i=>{
 const c=profile.classes.find(x=>x.i===i);if(!c)return
 const dates=absenceDates(c)
 if(!dates.length){toast('Esta turma não tem dias definidos.');return}
 const uid=auth.currentUser.uid,existing=new Set()
 try{
  const checks=await Promise.all(dates.map(d=>getDoc(absentRef(i,uid,d)).then(s=>[d,s.exists()]).catch(()=>[d,false])))
  checks.forEach(([d,ok])=>{if(ok)existing.add(d)})
 }catch(e){}
 pop('Avisar falta • '+c.name,'<p class="muted">Marque os dias em que você não vai treinar. O professor verá o aviso na chamada e no painel.</p><fieldset><legend>'+esc(c.time)+'</legend>'+dates.map(d=>'<label class="check"><input type="checkbox" name="absent" value="'+d+'"'+(existing.has(d)?' checked':'')+'><span>'+esc(dateNice(d))+'</span></label>').join('')+'</fieldset>',f=>{
  const picked=new Set(f.getAll('absent'))
  window.saveAbsences?.(i,dates,existing,picked)
 },'Salvar avisos')
}
window.saveAbsences=async(i,dates,existing,picked)=>{
 if(saving)return
 const uid=auth.currentUser.uid
 try{
  for(const d of dates){
   if(picked.has(d))await setDoc(absentRef(i,uid,d),{email:account,day:todayStampFor(d),date:d,at:serverTimestamp()})
   else if(existing.has(d))await deleteDoc(absentRef(i,uid,d))
  }
  if(modal.open)modal.close();render();toast('Avisos atualizados')
 }catch(e){oops(e)}
}
window.afterRender=()=>{
 if(isOwner||!profile)return
 const d=weekdayOf(today())
 profile.classes.forEach(c=>{if(c.days.includes(d))syncTodayAbsence(c.i)})
}

/* Área do aluno */
function nextTraining(classes){
 const now=nowHM(),t=today()
 for(let n=0;n<8;n++){
  const d=addDays(t,n),w=weekdayOf(d)
  const options=classes.filter(c=>c.days.includes(w)&&(n>0||c.time>now)).sort((a,b)=>a.time.localeCompare(b.time))
  if(options.length)return {date:d,day:n,time:options[0].time,name:options[0].name,teacher:options[0].teacher}
 }
 return null
}
window.myClasses=()=>{
 const classes=profile.classes||[]
 const next=nextTraining(classes)
 const nextLabel=d=>d===0?'Hoje':d===1?'Amanhã':['Domingo','Segunda','Terça','Quarta','Quinta','Sexta','Sábado'][weekdayOf(next.date)]
 const nextCard='<div class="card"><h3>Próximo treino</h3>'+(next?'<div class="big">'+nextLabel(next.day)+' • '+esc(next.time)+'</div><p>'+esc(next.name)+(next.teacher?' • '+esc(next.teacher):'')+'</p><small>'+dateLabelBR(next.date)+'</small>':'<p class="muted">Sem treinos programados para os próximos dias.</p>')+'</div>'
 const st=feeStatus(profile),pix=cleanPix(profile.pix)
 const paid=(profile.paid||[]).slice().sort().reverse()
 const feeCard='<div class="card"><h3>Mensalidade • '+esc(monthLabel(month()))+'</h3><div class="big">'+money(profile.fee)+'</div><p>'+statusPill(st)+' <small style="display:inline">Vencimento dia '+profile.due+'</small></p><small>'+(paid.length?'Últimos pagamentos: '+paid.slice(0,4).map(x=>esc(monthLabel(x))).join(', '):'Nenhum pagamento registrado ainda.')+'</small>'+(pix.key?'<div class="pix-box"><small>Pix da academia</small><b id="pixKey">'+esc(pix.key)+'</b><small>'+esc(pix.holder)+'</small></div><div class="copy-row"><button type="button" class="secondary sm" onclick="copyPix()">Copiar chave Pix</button></div>':'<p class="muted" style="margin-top:10px">A academia ainda não cadastrou uma chave Pix.</p>')+'</div>'
 const jiu=classes.find(c=>c.i===0)
 const gc=Number(profile.gradCount||0)
 const gradCard=jiu?'<div class="card"><h3>Graduação • '+esc(jiu.name)+'</h3><div class="big">'+esc(profile.rank||jiu.rank||'Sem faixa definida')+'</div><small>'+gc+' treino'+(gc===1?'':'s')+' desde a última graduação'+(profile.since?' • desde '+dateLabelBR(profile.since):'')+'</small><div class="progress" role="progressbar" aria-label="Progresso de graduação" aria-valuemin="0" aria-valuemax="'+GRAD_GOAL+'" aria-valuenow="'+Math.min(gc,GRAD_GOAL)+'"><i style="width:'+Math.min(100,Math.round(gc/GRAD_GOAL*100))+'%"></i></div><small style="margin-top:6px">'+(gc>=GRAD_GOAL?'Pronto para avaliação de graduação':'Meta de referência: '+GRAD_GOAL+' treinos por grau')+'</small></div>':''
 const noticesHtml=academyNotices.length?'<h3>Avisos da academia</h3>'+academyNotices.map(n=>'<div class="notice-item"><b>'+esc(n.title)+'</b><small>'+(n.at?.toDate?.().toLocaleString('pt-BR')||'Agora')+'</small><p>'+esc(n.body)+'</p></div>').join(''):''
 const todayIdx=weekdayOf(today())
 const week='<h3>Visão semanal</h3><div class="week">'+[1,2,3,4,5,6,0].map(d=>{
  const list=classes.filter(c=>c.days.includes(d)).sort((a,b)=>a.time.localeCompare(b.time))
  return '<div class="day'+(d===todayIdx?' today':'')+'"><b>'+days[d]+(d===todayIdx?' • hoje':'')+'</b>'+(list.length?list.map(c=>'<span class="slot"><b style="display:inline;color:inherit;font:inherit">'+esc(c.time)+'</b> '+esc(c.name)+'</span>').join(''):'<span class="free">Livre</span>')+'</div>'
 }).join('')+'</div>'
 const classRows=classes.map(c=>{
  const show=c.days.includes(todayIdx)
  return '<div class="row">'+picture(c.picture,c.name,true)+'<div class="fill"><b>'+esc(c.name)+'</b><small>'+c.days.map(x=>days[x]).join(', ')+' • '+esc(c.time)+(c.teacher?' • '+esc(c.teacher):'')+'</small><small>'+c.attendance+' presenças'+(c.i===0&&c.rank?' • '+esc(c.rank):'')+'</small></div><div class="actions">'+(show?'<button type="button" class="secondary" id="miss'+c.i+'" disabled>Consultando…</button>':'')+'<button type="button" class="secondary" onclick="openAbsence('+c.i+')">Avisar falta</button></div></div>'
 }).join('')
 return title('Minhas aulas')+'<h2>Olá, '+esc(profile.name||'aluno')+'!</h2>'+noticesHtml+'<h3>Resumo</h3><div class="cards">'+nextCard+feeCard+gradCard+'</div>'+week+'<h3>Minhas turmas</h3>'+list(classRows,'Não há turmas ativas.')
}

/* Mural */
function groups(){return isOwner?db.sports.map((x,i)=>({...x,i})).filter(x=>x.active):profile.classes}
window.wall=()=>{
 const options=groups()
 if(!options.some(x=>x.i===selected))selected=options[0]?.i
 return title('Mural',isOwner&&options.length?add('Publicar foto','newPhoto()'):'')+(options.length?'<select aria-label="Turma" id="group" onchange="selectGroup(this.value)">'+options.map(s=>'<option value="'+s.i+'" '+(s.i===selected?'selected':'')+'>'+esc(s.name)+'</option>').join('')+'</select><div id="posts">Carregando…</div><button type="button" class="secondary roll-more" id="morePosts" hidden onclick="morePosts()">Ver mais</button>':'Sem turmas ativas.')
}
window.selectGroup=v=>{selected=Number(v);wallLimit=6;render()}
window.morePosts=()=>{wallLimit+=6;window.loadWall()}
function stopLikes(){likeStops.forEach(f=>f());likeStops=[]}
window.unsubscribeWall=()=>{feedStop?.();feedStop=null;stopLikes()}
window.loadWall=()=>{
 feedStop?.();feedStop=null;stopLikes()
 const area=$('#posts'),i=selected;if(!area)return
 feedStop=onSnapshot(query(items(i,'posts'),orderBy('at','desc'),limit(wallLimit)),r=>{
  stopLikes()
  area.innerHTML=r.empty?'<p class="empty">Ainda não há fotos nesta turma.</p>':''
  const more=$('#morePosts');if(more)more.hidden=r.docs.length<wallLimit
  for(const d of r.docs){
   const p=d.data(),item=document.createElement('article');item.className='post'
   item.innerHTML='<b>CT Dirceu Sanches</b><small>'+esc(p.at?.toDate?.().toLocaleDateString('pt-BR')||'Agora')+'</small><img class="photo" alt="Foto da turma"><p>'+esc(p.caption)+'</p><div class="row"><button type="button" disabled>♡</button></div>'
   const img=item.querySelector('img');if(/^data:image\/(webp|jpeg|png);base64,/.test(p.image))img.src=p.image
   const b=item.querySelector('.row button'),likes=collection(d.ref,'likes')
   likeStops.push(onSnapshot(likes,q=>{
    const n=q.size
    if(isOwner){b.disabled=true;b.textContent='♥ '+n+' curtida'+(n===1?'':'s');return}
    const mine=auth.currentUser?.uid&&q.docs.some(x=>x.id===auth.currentUser.uid)
    b.disabled=false;b.className=mine?'heart':'';b.textContent=(mine?'♥ Curtido':'♡ Curtir')+' • '+n
    b.onclick=async()=>{
     b.disabled=true
     const like=doc(likes,auth.currentUser.uid)
     try{if(mine)await deleteDoc(like);else await setDoc(like,{at:serverTimestamp()})}catch(e){b.disabled=false;oops(e)}
    }
   },e=>console.warn(e.code||'Curtidas indisponíveis')))
   if(isOwner){
    const remove=document.createElement('button');remove.type='button';remove.className='secondary';remove.textContent='Excluir foto'
    remove.onclick=()=>pop('Excluir foto?','<p>Esta publicação sairá do mural da turma.</p>',()=>{modal.close();removePhoto(d.ref)},'Excluir')
    item.querySelector('.row').append(remove)
   }
   area.append(item)
  }
 },()=>{area.textContent='Não foi possível carregar o mural.'})
}
async function removePhoto(r){try{await runTransaction(fs,async tx=>{tx.delete(r);tx.set(logRef(),{...stamp(),action:'Foto removida'})});toast('Foto removida')}catch(e){oops(e)}}
window.newPhoto=()=>{
 const i=selected
 pop('Publicar em '+db.sports[i].name,'<p>Escolha uma foto autorizada para os alunos desta turma.</p><input type="file" name="pic" required accept="image/jpeg,image/webp,image/png">'+field('Legenda','caption','','text','maxlength="220"')+'<small>As fotos são otimizadas em WebP (até 900 px). O mural exibe as publicações mais recentes da turma.</small>',f=>{publishPhoto(i,f.get('pic'),f.get('caption'))},'Publicar')
}
async function publishPhoto(i,file,caption){
 const button=modal.querySelector('.cta');button.disabled=true
 try{
  if(!['image/jpeg','image/png','image/webp'].includes(file.type)||file.size>15*1024*1024)throw Error('photo')
  const bitmap=await createImageBitmap(file),cv=document.createElement('canvas')
  let image=''
  for(const size of [900,760,640,520]){
   const scale=Math.min(1,size/Math.max(bitmap.width,bitmap.height))
   cv.width=Math.max(1,Math.round(bitmap.width*scale));cv.height=Math.max(1,Math.round(bitmap.height*scale))
   cv.getContext('2d').drawImage(bitmap,0,0,cv.width,cv.height)
   image=cv.toDataURL('image/webp',.72)
   if(!image.startsWith('data:image/webp'))image=cv.toDataURL('image/jpeg',.72)
   if(image.length<150000)break
  }
  bitmap.close()
  if(image.length>=320000)throw Error('photo')
  await runTransaction(fs,async tx=>{tx.set(doc(items(i,'posts')),{image,caption,...stamp()});tx.set(logRef(),{action:'Foto publicada',...stamp()})})
  modal.close();toast('Foto publicada')
 }catch(e){modal.querySelector('.error').textContent=e.code?'Não foi possível publicar. Confira sua conexão.':'Escolha outra imagem JPG, PNG ou WebP de até 15 MB.'}finally{button.disabled=false}
}
