import {initializeApp} from 'https://www.gstatic.com/firebasejs/12.11.0/firebase-app.js'
import {getAuth,browserLocalPersistence,browserSessionPersistence,setPersistence,signInWithEmailAndPassword,createUserWithEmailAndPassword,sendEmailVerification,sendPasswordResetEmail,signOut,onAuthStateChanged,updatePassword,reauthenticateWithCredential,EmailAuthProvider} from 'https://www.gstatic.com/firebasejs/12.11.0/firebase-auth.js'
import {getFirestore,doc,getDoc,getDocFromServer,collection,onSnapshot,getDocs,runTransaction,query,orderBy,limit,serverTimestamp,writeBatch,updateDoc} from 'https://www.gstatic.com/firebasejs/12.11.0/firebase-firestore.js'
const app=initializeApp({apiKey:'AIzaSyAbeQNhLP0pLh8D8pVy9dnX-qJdmx_OywI',authDomain:'wdm-fight-dirceu.firebaseapp.com',projectId:'wdm-fight-dirceu',appId:'1:773178905318:web:769ac59f142f777c54a127'})
const auth=getAuth(app),fs=getFirestore(app),state=doc(fs,'private','academy'),passwordRef=uid=>doc(fs,'passwordFlags',uid)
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
 return 'Não foi possível concluir. Tente novamente.'
}
const stamp=()=>({by:auth.currentUser.uid,at:serverTimestamp()})
const items=(i,...path)=>collection(fs,'groups',String(i),...path)
const DEFAULT_RESULT='Acesso exclusivo da administração do CT Dirceu Sanches.'
let account='',prior=null,rev=0,saving=false,unsub=[]
let authRun=0,authNotice=''
function oops(e){console.warn(e?.code||'Falha');toast('Operação não concluída. Confira sua conexão e permissão.')}
function clearSubs(){rollStops.forEach(stop=>stop());rollStops=[];unsub.forEach(stop=>stop());unsub=[]}
window.leave=async()=>{document.body.classList.add('locked');clearSubs();await signOut(auth);location.reload()}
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
 pop('Primeiro acesso','<p class="muted">Use o e-mail autorizado para administrar a academia e crie uma senha pessoal com pelo menos 10 caracteres. Depois de criar a conta, enviaremos um link de confirmação para o seu e-mail.</p>'
  +mailField('E-mail','regEmail','email',$('#email').value.trim().toLowerCase(),'username')
  +pwField('Senha','regSecret','password','new-password','minlength="10" maxlength="128"')
  +pwField('Confirmar senha','regConfirm','confirm','new-password','minlength="10" maxlength="128"')
  +'<p class="muted">Somente administradores autorizados podem abrir o painel.</p>',f=>{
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
  normalizeStudent(s)
  if(typeof s.phone!=='string')s.phone=''
  if(typeof s.birth!=='string')s.birth=''
  if(typeof s.emergency!=='string')s.emergency=''
  if(typeof s.since!=='string'||!s.since)s.since=today()
  if(!s.payLog||typeof s.payLog!=='object')s.payLog={}
 })
}
let forceBusy=false
function resetSessionUi(){
 clearSubs()
 document.body.classList.add('locked')
 isOwner=false
 $('#access')?.classList.remove('force')
 const el=$('#force');if(el){el.hidden=true;el.innerHTML=''}
}
function forceScreen(user){
 const el=$('#force');if(!el)return
 let changed=false
 el.innerHTML='<img src="logod.webp" alt="Centro de Treinamento Dirceu Sanches" width="1005" height="390"><h1>Crie uma nova senha</h1>'
  +'<p class="muted">Você entrou com uma senha temporária. Para continuar no painel, defina uma senha pessoal com pelo menos 10 caracteres.</p>'
  +'<form id="forceForm" method="post">'
  +pwField('Senha atual (temporária)','forceCurrent','current','current-password')
  +pwField('Nova senha','forceNext','next','new-password','minlength="10" maxlength="128"')
  +pwField('Confirmar nova senha','forceConfirm','confirm','new-password','minlength="10" maxlength="128"')
  +'<p class="error" id="forceError" role="alert"></p>'
  +'<button class="cta" type="submit" id="forceSave">Salvar nova senha e entrar</button></form>'
  +'<div class="actions"><button type="button" class="secondary" id="forceOut">Sair</button></div>'
 el.hidden=false
 $('#access').classList.add('force')
 document.body.classList.add('locked')
 el.querySelector('#forceOut').onclick=()=>window.leave()
 el.querySelector('#forceForm').onsubmit=async e=>{
  e.preventDefault()
  const error=el.querySelector('#forceError'),btn=el.querySelector('#forceSave')
  if(btn.disabled)return
  const cur=el.querySelector('#forceCurrent').value,next=el.querySelector('#forceNext').value,conf=el.querySelector('#forceConfirm').value
  error.textContent=''
  if(!changed){
   if(!cur){error.textContent='Informe a senha atual.';return}
   if(next.length<10){error.textContent='Escolha uma nova senha com pelo menos 10 caracteres.';return}
   if(next!==conf){error.textContent='As duas senhas novas precisam ser iguais.';return}
   if(next===cur){error.textContent='A nova senha precisa ser diferente da senha atual.';return}
  }
  if(!auth.currentUser||auth.currentUser.uid!==user.uid){location.reload();return}
  forceBusy=true;authBusy=true;btn.disabled=true;const label=btn.textContent;btn.textContent='Salvando…'
  try{
   if(!changed){
    await reauthenticateWithCredential(user,EmailAuthProvider.credential(user.email,cur))
    await updatePassword(user,next)
    changed=true
   }
   await updateDoc(passwordRef(user.uid),{mustChange:false,clearedAt:serverTimestamp()})
   forceBusy=false;authBusy=false
   toast('Nova senha salva')
   await loadPanel(user)
  }catch(e2){
   forceBusy=false;authBusy=false;btn.disabled=false;btn.textContent=label
   error.textContent=changed?'Sua senha já foi alterada, mas não foi possível concluir. Toque em “Salvar nova senha e entrar” novamente.':(['auth/wrong-password','auth/invalid-credential','auth/invalid-login-credentials'].includes(e2?.code)?'A senha atual está incorreta.':authError(e2,'password'))
  }
 }
 el.querySelector('#forceCurrent')?.focus()
}
async function loadPanel(user){
 const run=++authRun
 resetSessionUi()
 account=user.email.toLowerCase();buttons(true);result('Carregando painel…')
 try{
  const flag=await getDocFromServer(passwordRef(user.uid))
  if(run!==authRun)return
  if(flag.exists()&&flag.data().mustChange===true){forceScreen(user);return}
  const snap=await getDocFromServer(state)
  if(run!==authRun)return
  isOwner=true
  db=snap.exists()?JSON.parse(snap.data().payload):seed()
  normalizeDb()
  rev=snap.data()?.rev||0;prior=structuredClone(db)
  tabs=ADMIN_TABS.slice();page=0;$('#history').hidden=false
  await migrateLegacyRoll()
  if(run!==authRun)return
  watchRolls()
  unsub.push(onSnapshot(state,s=>{if(s.metadata.hasPendingWrites||saving||!s.exists()||s.data().rev<=rev)return
   if(modal.open){if(gallery.open)gallery.close();modal.close();toast('Dados atualizados em outro aparelho. Reabra a ficha para continuar.')}
   rev=s.data().rev;db=JSON.parse(s.data().payload);normalizeDb();prior=structuredClone(db);watchRolls();render()},e=>{if(e.code==='permission-denied')leave();else oops(e)}))
  document.body.classList.remove('locked');render()
 }catch(e){
  if(run!==authRun)return
  isOwner=false;authNotice=e.code==='permission-denied'?'Acesso restrito à administração.':'O painel está indisponível. Confira a conexão e tente novamente.';await signOut(auth)
 }
}
onAuthStateChanged(auth,async user=>{
 if(forceBusy)return
 if(!user){++authRun;resetSessionUi();account='';$('main').replaceChildren();rollCache={};db=seed();prior=null;if(!authBusy&&modal.open)modal.close();buttons(false);$('#history').hidden=false;result(authNotice||DEFAULT_RESULT);authNotice='';return}
 if(!user.emailVerified){++authRun;resetSessionUi();buttons(false);result(DEFAULT_RESULT);return}
 await loadPanel(user)
})

const logRef=()=>doc(collection(fs,'audit'))
window.persist=async msg=>{
 if(!isOwner||saving)return
 const sportsChanged=JSON.stringify(db.sports)!==JSON.stringify(prior.sports)
 saving=true;modal.close();document.querySelector('body').inert=true
 const payload=JSON.stringify(db),v=rev+1
 try{
  await runTransaction(fs,async tx=>{
   const current=await tx.get(state)
   if((current.data()?.rev||0)!==rev)throw Error('stale')
   if(new Blob([payload]).size>920000)throw Error('size')
   tx.set(state,{payload,rev:v,...stamp()})
   tx.set(logRef(),{action:msg,...stamp()})
  })
  if(sportsChanged)watchRolls()
  prior=structuredClone(db);rev=v;toast(msg)
 }catch(e){db=structuredClone(prior);if(e.message==='stale'){alert('O outro administrador alterou o cadastro. A página será atualizada. Refaça sua última alteração.');location.reload()}else if(e.message==='size')toast('Limite do cadastro atingido. Alteração não salva.');else oops(e)}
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
 db.sports.forEach((s,i)=>{
  rollStops.push(onSnapshot(items(i,'roll'),snap=>{
   for(const k of Object.keys(rollCache))if(k.startsWith(i+'|'))delete rollCache[k]
   snap.docs.forEach(d=>{rollCache[i+'|'+d.id]=Array.isArray(d.data().present)?d.data().present:[]})
   if(!modal.open&&page===1&&!document.activeElement?.matches('input,select'))render()
  },e=>console.warn(e.code||'Chamadas indisponíveis')))
 })

}
window.loadRoll=async(i,date)=>{
 try{
  const s=await getDoc(doc(items(i,'roll'),date))
  rollCache[i+'|'+date]=s.exists()&&Array.isArray(s.data().present)?s.data().present:[]
 }catch(e){oops(e);return false}
}
window.saveRoll=async(i,date,present,before)=>{
 if(!isOwner||saving)return
 try{
  const list=[...new Set(present)].sort((a,b)=>a-b)
  const key=doc(items(i,'roll'),date)
  document.body.inert=true;saving=true
  await runTransaction(fs,async tx=>{
   const current=await tx.get(key)
   if(JSON.stringify(current.data()?.present||[])!==JSON.stringify(before))throw Error('stale')
   tx.set(key,{present:list,...stamp()})
   tx.set(logRef(),{action:'Chamada salva · '+date,...stamp()})
  })
  rollCache[i+'|'+date]=list
  modal.close();toast('Chamada salva');render()
 }catch(e){if(e.message==='stale'){modal.close();toast('Chamada alterada. Abra novamente.')}else oops(e)}finally{document.body.inert=false;saving=false}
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
