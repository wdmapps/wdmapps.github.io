(()=>{
'use strict'
const $=id=>document.getElementById(id),icon=s=>'<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">'+s+'</svg>',
play=icon('<path d="M4 4Q4 0 8 2L21 10Q24 12 21 14L8 22Q4 24 4 20Z"/>'),
cup=icon('<path d="M6 5H2Q2 13 9 13M18 5H22Q22 13 15 13M12 13V19M7 21H17" fill="none" stroke="#ae5c09" stroke-width="2.6" stroke-linecap="round"/><path d="M5 2H19Q19 15 12 15T5 2" fill="#ffba02" stroke="#c36500" stroke-width="1.6"/><path d="M8 4L9 9" stroke="#fff8a9" stroke-width="2"/>')
const coin=icon('<circle cx="12" cy="12" r="11" fill="#ffbd12" stroke="#b45b06" stroke-width="1.6"/><circle cx="12" cy="12" r="8" fill="#ffac00" stroke="#ffed77" stroke-width="2"/><path fill="#fff59b" d="m12 5 2 4 5 1-4 3 .9 5-4-2-4 2 1-5-4-3 5-1Z"/>')
const shopIcon=icon('<path d="M5 20h14l3-11H2Z" fill="#ee9c32" stroke="#894415" stroke-width="2" stroke-linejoin="round"/><path d="M6 9Q12-5 18 9M2 10H22" stroke="#ae5217" stroke-width="2.5" fill="none" stroke-linecap="round"/><path fill="#d82049" d="M12 18Q4 12 12 13Q20 12 12 18"/>')
const medal=icon('<path fill="#368bef" d="M1 1H8L15 12H8ZM23 1H16L9 12H16Z"/><circle cx="12" cy="15" r="8" fill="#ffbd0a" stroke="#c96a03" stroke-width="1.5"/><path d="M12 9L14 13L18 14L15 16L16 20L12 18L8 20L9 16L6 14L10 13Z" fill="#fff4aa"/>')
// The arc scales independently of the orchard, so its ends stay visible in portrait.
function rainbow(){
 const bands=['#ff535c','#ff9831','#ffeb48','#67e974','#32dafd','#5f85ff','#bb70f5']
 const arc=(r,color,w)=>'<path d="M'+(250-r)+' 229A'+r+' '+r+' 0 0 1 '+(250+r)+' 229" stroke="'+color+'" stroke-width="'+w+'" fill="none"/>'
 return `<svg id="rainbow" viewBox="0 0 500 260" aria-hidden="true">
 <defs>
  <linearGradient id="cloud" x2="0" y2="1"><stop stop-color="#fff"/><stop offset=".55" stop-color="#fff"/><stop offset="1" stop-color="#caedff"/></linearGradient>
  <g id="puff"><path fill="url(#cloud)" d="M-45 9C-59 9-59-13-42-14Q-39-31-22-27C-14-58 29-52 30-22Q48-25 49-8C68-4 59 10 47 10Q1 17-45 9Z"/><ellipse cx="-41" cy="17" rx="15" ry="2.5" fill="white" opacity=".67"/></g>
 </defs>
 ${arc(188,'#ffffff77',78)}
 ${bands.map((color,i)=>arc(218-i*10,color,10.8)).join('')}
 ${arc(220,'#fff6',3)}
 <use href="#puff" transform="translate(62 222)"/><use href="#puff" transform="translate(438 222) scale(-1 1)"/>
 ${[[99,92,1],[123,72,.48],[387,51,.8],[410,74,.4],[57,165,.6],[329,34,.52]].map(([x,y,k],i)=>`<g transform="translate(${x} ${y}) scale(${k})"><path class="glint" style="animation-delay:-${i*.65}s" fill="white" d="M0-15Q1-1 11 0Q1 1 0 15Q-1 1-11 0Q-1-1 0-15Z"/></g>`).join('')}
 </svg>`
}
$('game').innerHTML=`
<div id="dusk"></div><div id="night"><i></i></div>
${rainbow()}
<section id="home"><img class="logo" src="./logo.webp" alt="Cestinha da Helena">
<button id="start" class="big">${play} JOGAR</button><div id="actions"><button id="rank">${cup} Ranking</button><button id="store">${shopIcon} Loja</button><button id="medals">${medal} Medalhas</button></div></section>
<div id="tools"><button id="install" class="round" aria-label="Instalar jogo" title="Instalar jogo">${icon('<path d="M12 2V15M7 10L12 15L17 10M3 15V20H21V15" stroke="currentColor" stroke-width="2.7" fill="none" stroke-linejoin="round" stroke-linecap="round"/>')}</button><button id="sound" class="round"></button></div>
<a id="brand" href="../" aria-label="Voltar ao WDM Jogos">WDM JOGOS</a>
<div id="field" hidden><canvas id="screen" aria-label="Mova a cesta com o dedo, mouse ou setas"></canvas><div id="hud"><span id="score">0</span><span id="life"></span><button class="round" id="pause" aria-label="Pausar">${icon('<rect x="5" y="4" width="5" height="16" rx="2"/><rect x="14" y="4" width="5" height="16" rx="2"/>')}</button></div>
<div id="stats"><span id="wallet"></span><span id="combo" hidden></span><span id="mag" hidden></span></div><div id="toast" role="status" hidden></div></div>
<section id="box" hidden></section>
<div id="turn" role="alert" hidden>${icon('<rect x="5" y="1" width="14" height="22" rx="3" stroke="white" fill="none" stroke-width="1.6"/><circle cx="12" cy="20" r="1"/>')}<h2>Vire o celular para jogar em pé</h2>Seu jogo fica esperando por você.</div>`
const read=(k,d)=>{try{return JSON.parse(localStorage.getItem('wdm-cestinha-'+k))??d}catch{return d}},save=(k,v)=>{try{localStorage.setItem('wdm-cestinha-'+k,JSON.stringify(v))}catch{}}
const box=$('box'),field=$('field'),canvas=$('screen'),music=new Audio('./festa.mp3'),pop=new Audio('./pop.mp3'),boom=new Audio('./boom.mp3')
let c=canvas.getContext('2d')
music.loop=true;music.volume=.32;pop.volume=.58;boom.volume=.65
let finishDelay=0,scene='home',muted=read('mute',false),name=read('name',''),points=0,lives=3,inv=0,elapsed=0,next=0,items=[],fx=[],x=200,dir=0,last=0,frame=0,installPrompt,offline=false,hit=0
const mobile=()=>matchMedia('(pointer:coarse)').matches||navigator.maxTouchPoints>0&&/Android|iPhone|iPad|Mobile|Macintosh/i.test(navigator.userAgent)
const blocked=()=>mobile()&&innerWidth>innerHeight&&!(scene==='name'&&(document.activeElement===$('player')||screen.orientation?.type?.startsWith('portrait')||window.orientation===0))
function sound(){
 $('sound').innerHTML=icon('<path d="M2 8H6L12 3V21L6 16H2Z"/><path d="'+(muted?'M16 9L22 15M16 15L22 9':'M15 8Q19 12 15 16M18 4Q26 12 18 20')+'" stroke="currentColor" fill="none" stroke-width="2.4" stroke-linecap="round"/>')
 $('sound').title=muted?'Ativar som':'Desativar som';$('sound').setAttribute('aria-label',$('sound').title)
 if(muted||scene!=='play')music.pause();else music.play().catch(()=>{})
}
$('sound').onclick=()=>{muted=!muted;save('mute',muted);sound()}
function effect(a){if(!muted){a.currentTime=0;a.play().catch(()=>{})}}
function show(page,html=''){
 scene=page;cancelAnimationFrame(frame);dir=0;clearPapers();box.scrollTop=0
 if(page!=='play')$('game').dataset.phase='0'
 $('game').classList.toggle('playing',page==='play')
 $('home').hidden=$('brand').hidden=page!=='home';field.hidden=page!=='play';box.hidden=!html;box.innerHTML=html
 $('tools').hidden=!['home','pause'].includes(page);$('install').hidden=page!=='home'||standalone()
 sound()
}
function home(){show('home')}
function modal(page,title,inner,back=home){
 show(page,'<h2>'+title+'</h2>'+inner+'<div><button class="plain" id="back">Voltar</button></div>')
 $('back').onclick=back
}
const standalone=()=>['fullscreen','standalone','minimal-ui'].some(m=>matchMedia('(display-mode:'+m+')').matches)||navigator.standalone
addEventListener('beforeinstallprompt',e=>{e.preventDefault();installPrompt=e})
addEventListener('appinstalled',()=>{$('install').hidden=true;installPrompt=null})
$('install').onclick=async()=>{
 if(installPrompt){const p=installPrompt;installPrompt=null;try{await p.prompt();if((await p.userChoice).outcome==='accepted')return}catch{}}
 modal('install','Instalar o jogo','<p>No Android, abra o menu do Chrome e escolha <b>Adicionar à tela inicial</b> e depois <b>Instalar</b>, se disponível.</p><p>No iPhone, abra no Safari, toque em Compartilhar e escolha <b>Adicionar à Tela de Início</b>.</p><p id="cache">'+cacheStatus+'</p>')
}
let cacheStatus='Preparando o jogo para usar sem internet…'
function reportCache(message){
 cacheStatus=message
 if($('cache'))$('cache').textContent=message
 $('install').title='Instalar jogo • '+message
}
const unavailable=()=>reportCache('O modo offline ainda não está disponível. Tente recarregar com internet.')
if('serviceWorker' in navigator){
 navigator.serviceWorker.register('./sw.js',{updateViaCache:'none'}).then(reg=>{
  reg.installing?.addEventListener('statechange',e=>{if(e.target.state==='redundant'&&!reg.active)unavailable()})
  return navigator.serviceWorker.ready
 }).then(()=>{offline=true;reportCache('Jogo pronto para usar sem internet.')}).catch(unavailable)
}else unavailable()
const designs=[
 ['Clássica',0,'#e48a2c','#ffc15a','#f5393f','#e31332'],
 ['Mirtilo',12,'#5436ae','#9474eb','#6736cc','#ffe024'],
 ['Melancia',30,'#13985d','#86db50','#ff4d6a','#ff335a'],
 ['Oceano',60,'#0871b9','#2fd5ef','#1269cf','#fff'],
 ['Arco-íris',100,'#ee5688','#ff96b5','#9c4af0','#ffbe0b']
]
const awards=[
 ['Primeira colheita','Pegue uma fruta.',1,'total'],
 ['Mãos rápidas','Pegue 5 frutas seguidas.',5,'chain'],
 ['Tesouro do pomar','Pegue 3 frutas douradas.',3,'gold'],
 ['Superímã','Use o ímã 3 vezes.',3,'magnets'],
 ['Chuva de pontos','Faça 500 pontos em uma partida.',500,'best'],
 ['Coleção completa','Desbloqueie as 5 cestas.',5,'collection']
]
const splat=new Audio('./splat.mp3');splat.volume=.8
let profile,streak=0,magnet=0,spawn=0,earned=0,newAwards=[],previousBest=0,notice=0
const keyFor=()=> 'player-'+name.toLowerCase()
function loadPlayer(){
 profile={coins:0,owned:[0],skin:0,total:0,chain:0,gold:0,magnets:0,best:0,...read(keyFor(),{})}
 const known=top(local).find(o=>o.name.toLowerCase()===name.toLowerCase())
 profile.best=Math.max(known?.score||0,profile.best)
}
function savePlayer(){save(keyFor(),profile)}
function progress(a){return a[3]==='collection'?profile.owned.length:profile[a[3]]}
function announce(text){
 $('toast').textContent=text
 $('toast').hidden=false
 notice=1.65
}
function updateStats(fn){
 const before=awards.map(a=>progress(a)>=a[2])
 fn()
 awards.forEach((a,i)=>{
  if(!before[i]&&progress(a)>=a[2]){
   newAwards.push(a[0])
   announce('Medalha! '+a[0])
  }
 })
 savePlayer()
}
function openPage(page){
 if(!name)return identify(page)
 loadPlayer()
 page==='shop'?shop():badges()
}
function account(){
 return '<div class="account"><strong id="nick"></strong><span>'+coin+profile.coins+'</span><button class="plain" id="switch">Trocar</button></div>'
}
function accountEvents(page){
 $('nick').textContent=name
 $('switch').onclick=()=>identify(page)
}
function shop(message='Cada fruta rende uma moeda.'){
 const cards=designs.map(([title,cost],i)=>{
  const selected=i===profile.skin,owned=profile.owned.includes(i)
  return `<article><canvas width="300" height="162" id="skin${i}" aria-hidden="true"></canvas><strong>${title}</strong>
  <button data-id="${i}" ${selected?'disabled':''} aria-label="${selected?'Em uso':owned?'Usar':'Desbloquear'} ${title}${owned?'':' por '+cost+' moedas'}">${selected?'Em uso':owned?'Usar':coin+cost}</button></article>`
 }).join('')
 modal('shop','Loja de cestas',account()+'<p id="message" role="status"></p><div class="cards">'+cards+'</div><p class="device">Suas cestas e moedas ficam neste aparelho.</p>')
 accountEvents('shop')
 $('message').textContent=message
 designs.forEach((_,i)=>{
  const ctx=$('skin'+i).getContext('2d')
  ctx.setTransform(2.5,0,0,2.5,150,28)
  const orig=c;c=ctx;baskets[i]();c=orig
 })
 box.querySelectorAll('[data-id]').forEach(b=>b.onclick=()=>{
  const i=Number(b.dataset.id),[title,cost]=designs[i],owned=profile.owned.includes(i)
  if(!owned&&profile.coins<cost){
   const left=cost-profile.coins
   $('message').textContent=left===1?'Falta só uma moeda!':'Faltam '+left+' moedas para a cesta '+title+'.'
   return
  }
  const scroll=box.scrollTop
  if(!owned){profile.coins-=cost;profile.owned.push(i)}
  profile.skin=i;savePlayer();effect(pop)
  shop(!owned&&profile.owned.length===designs.length?'Medalha! Coleção completa.':'Cesta '+title+' em uso!')
  box.scrollTop=scroll
 })
}
function badges(){
 const count=awards.filter(a=>progress(a)>=a[2]).length
 modal('badges','Medalhas',account()+'<p>'+count+' de '+awards.length+' conquistas neste aparelho</p><div class="badges">'+awards.map(a=>{
  const n=Math.min(progress(a),a[2])
  return '<div class="'+(n===a[2]?'won':'locked')+'">'+medal+'<div><strong>'+a[0]+'</strong><small>'+a[1]+'</small></div><b>'+n+'/'+a[2]+'</b></div>'
 }).join('')+'</div>')
 accountEvents('badges')
}
$('store').onclick=()=>openPage('shop')
$('medals').onclick=()=>openPage('badges')
function confetti(){
 if(matchMedia('(prefers-reduced-motion: reduce)').matches)return
 const colors=['#fe3b68','#ffd225','#37df91','#2bcbff','#a356fd','#ff8429']
 for(let j=0;j<70;j++){
  const p=document.createElement('i')
  p.className='paper'
  p.style.cssText='left:'+Math.random()*100+'%;background:'+colors[j%6]
  $('game').append(p)
  const a=p.animate([{transform:'translateY(-5vh)'},{transform:'translate('+(Math.random()*220-110)+'px,110dvh) rotate('+Math.random()*1200+'deg) rotateX(850deg)'}],{duration:1700+Math.random()*1350,delay:Math.random()*650})
  a.onfinish=()=>p.remove()
 }
}
function clearPapers(){document.querySelectorAll('.paper').forEach(p=>p.remove())}
const mult=()=>streak>=10?3:streak>=5?2:1
const fruitTypes=[0,1,2,3,5,6,7,8]
const isFruit=t=>t!==4&&t!==10&&t!==11
function nextType(level){
 spawn++
 // Recurring bonuses guarantee a chance at each one during short games.
 const slot=spawn%15
 if(slot===6)return 9
 if(slot===10)return 11
 if((slot===0||slot===5)&&lives<3)return 10
 if(spawn>6&&items.at(-1)?.t!==4&&Math.random()<.17+level*.10)return 4
 return fruitTypes[Math.floor(Math.random()*fruitTypes.length)]
}
function collect(o,base){
 let label
 if(o.t===10){
  if(lives<3){lives++;label='+1 ♥'}else{label='+1';profile.coins++;earned++;savePlayer()}
 }else if(o.t===11){
  magnet=5;label='Ímã!'
  updateStats(()=>profile.magnets++)
 }else{
  streak++
  const value=(o.t===9?50:10)*mult()
  points+=value;earned++
  label='+'+value
  updateStats(()=>{
   profile.coins++;profile.total++
   profile.chain=Math.max(profile.chain,streak)
   profile.best=Math.max(profile.best,points)
   if(o.t===9)profile.gold++
  })
 }
 fx.push({x:o.x,y:base-33,age:0,label})
 effect(pop);hud()
}
function status(dt){
 if(notice>0){notice-=dt;if(notice<=0)$('toast').hidden=true}
 const m=Math.ceil(magnet)
 $('mag').hidden=!m
 if(m&&$('mag').textContent!=='Ímã '+m+' s')$('mag').textContent='Ímã '+m+' s'
 const phase=Math.floor(elapsed/22)%3
 if($('game').dataset.phase!==String(phase))$('game').dataset.phase=String(phase)
}
$('start').onclick=()=>identify('play')
function identify(page){
 const playing=page==='play'
 modal('name',playing?'Quem vai jogar?':'Seu apelido',`<form id="form"><input id="player" aria-label="Seu apelido" maxlength="14" placeholder="Seu apelido" required autocomplete="off" spellcheck="false"><p id="hint">${playing?'Seu apelido e seu recorde ficam só neste navegador.':'Use o mesmo apelido da partida para ver suas moedas e medalhas.'}</p>
 ${playing?`<p>Mova a cesta com o dedo, mouse ou setas. Perde uma vida se deixar cair uma fruta ou pegar uma bomba.</p>
 <div class="guide"><span><b>10</b> por fruta</span><span><b>50</b> pela dourada</span><span><b>♥</b> +1 vida</span><span>Ímã por 5 s</span></div>
 <p>5 frutas seguidas dão pontos em dobro. Com 10, valem o triplo!</p>`:''}
 <button class="big">${playing?play+' Começar':'Continuar'}</button></form>`)
 $('player').value=name
 $('form').onsubmit=e=>{e.preventDefault();let v=$('player').value.normalize('NFC').trim().replace(/ +/g,' ')
 if(!/^\p{L}[\p{L}0-9 _-]{0,13}$/u.test(v)){$('hint').textContent='Comece com uma letra. Use até 14 letras, números, espaços, hífens ou sublinhados.';return}
 name=v;save('name',v);$('player').blur()
 if(playing)start();else openPage(page)}
}
function top(list){
 const m=new Map();for(const r of list){let key=r.name.toLowerCase();if(!m.has(key)||m.get(key).score<r.score)m.set(key,r)}
 return [...m.values()].sort((a,b)=>b.score-a.score)
}
let local=read('local',[])
function record(){
 if(!points)return
 local=top([...local,...read('local',[]),{name,score:points}]).slice(0,100)
 save('local',local)
}
function ranking(){
 modal('ranking','Ranking','<p id="note"></p><ol id="results"></ol>',scene==='over'?endMenu:home)
 const rows=top([...local,...read('local',[])]).slice(0,10)
 rows.forEach((r,i)=>{const li=document.createElement('li');for(const [tag,v] of [['b',i+1],['span',r.name],['strong',r.score]]){let node=document.createElement(tag);node.textContent=v;li.append(node)}$('results').append(li)})
 $('note').textContent=rows.length?'Os 10 melhores deste navegador':'Pegue uma fruta para entrar no ranking deste navegador!'
}
$('rank').onclick=ranking
function endMenu(celebrate=false){
 const best=points>previousBest
 modal('over',best?'Novo recorde!':'Fim de jogo!',`<p id="final"></p>
 <div class="summary"><span>${coin} +${earned}</span><span>${cup} ${profile.best}</span></div>
 ${newAwards.length?'<p class="earned">'+medal+' '+newAwards.join(' • ')+'</p>':''}
 <button id="retry" class="big">Jogar de novo</button>
 <div class="links"><button id="list">${cup} Ranking</button><button id="spend">${shopIcon} Loja</button></div>`)
 $('final').textContent=name+' fez '+points+' pontos!'
 $('retry').onclick=start;$('list').onclick=ranking;$('spend').onclick=()=>openPage('shop')
 if(best&&celebrate===true)confetti()
}
function pause(){
 if(scene!=='play')return
 if(!lives){endMenu(true);return}
 modal('pause','Pausa','<p>'+points+' pontos</p><button class="big" id="resume">Continuar</button>',()=>{record();endMenu(true)})
 $('resume').onclick=resume;$('back').textContent='Encerrar partida'
}
$('pause').onclick=pause
let previousBase=0
const baseAt=h=>h-Math.max(82,h*.135)
function fit(){
 $('turn').hidden=!blocked()
 if(blocked())pause()
 if(scene==='play'){
 const scale=Math.min(devicePixelRatio||1,2)
 canvas.width=field.clientWidth*scale;canvas.height=field.clientHeight*scale
 const base=baseAt(400*canvas.height/canvas.width)
 if(previousBase&&base!==previousBase){
  for(const o of items)o.y=(o.y+40)*(base+27)/(previousBase+27)-40
  for(const f of fx)f.y+=base-previousBase
 }
 previousBase=base
 }
}
addEventListener('resize',fit);screen.orientation?.addEventListener?.('change',fit)
document.addEventListener('visibilitychange',()=>{if(document.hidden)pause()})
addEventListener('blur',()=>{dir=0;if(scene==='play')pause()})
async function lock(){
 if(!mobile())return
 try{if(!standalone()&&!document.fullscreenElement)await document.documentElement.requestFullscreen?.()}catch{}
 try{await screen.orientation?.lock?.('portrait-primary')}catch{}
}
function start(){
 loadPlayer();previousBest=profile.best
 earned=magnet=streak=spawn=notice=0;newAwards=[]
 $('mag').hidden=$('toast').hidden=true
 finishDelay=0;$('pause').hidden=false
 lives=3;points=elapsed=next=inv=hit=0;items=[];fx=[];x=200;music.currentTime=Math.random()<.5?0:31.65
 hud();resume()
}
function resume(){
 if(blocked()){show('play');fit();return}
 show('play');fit();lock();last=performance.now();frame=requestAnimationFrame(loop)
}
function hud(){
 $('wallet').innerHTML=coin+earned
 $('combo').hidden=streak<2
 $('combo').textContent=mult()>1?'Combo ×'+mult()+' · '+streak:streak+'/5'
 $('score').textContent=points
 $('score').setAttribute('aria-label',points+' pontos')
 $('life').setAttribute('aria-label',lives+(lives===1?' vida':' vidas'))
 $('life').innerHTML=[0,1,2].map(i=>icon('<path fill="'+(i<lives?'#f22949':'#e4caba')+'" d="M12 22C-10 8 6 -4 12 5C18 -4 34 8 12 22Z"/><path d="M5 8Q5 6 7 6" stroke="#fff9" stroke-width="2.2" stroke-linecap="round"/>')).join('')
}
const clamp=v=>Math.max(52,Math.min(348,v))
function move(e){if(scene!=='play'||!lives||e.target!==canvas||e.isPrimary===false)return;const b=canvas.getBoundingClientRect();x=clamp((e.clientX-b.left)*400/b.width)}
canvas.onpointerdown=e=>{canvas.setPointerCapture(e.pointerId);move(e)};canvas.onpointermove=move
addEventListener('keydown',e=>{
 if(scene==='pause'&&!e.repeat&&e.key===' '&&document.activeElement?.tagName!=='BUTTON'){e.preventDefault();resume();return}
 if(scene!=='play')return
 if(e.key==='Escape'||e.key===' '){e.preventDefault();pause()}
 if(['ArrowLeft','ArrowRight'].includes(e.key)){e.preventDefault();dir=e.key==='ArrowLeft'?-1:1}
})
addEventListener('keyup',e=>{if(e.key==='ArrowLeft'||e.key==='ArrowRight')dir=0})

function circle(a,b,r,col,ry=r,rot=0){c.fillStyle=col;c.beginPath();c.ellipse(a,b,r,ry,rot,0,Math.PI*2);c.fill()}
function path(d,col,w=0){const p=new Path2D(d);if(w){c.strokeStyle=col;c.lineWidth=w;c.lineCap='round';c.stroke(p)}else{c.fillStyle=col;c.fill(p)}}
function rect(a,b,w,h,col,r=3){c.beginPath();c.roundRect(a,b,w,h,r);c.fillStyle=col;c.fill()}
function ball(a,b,r,colors){
 const g=c.createRadialGradient(a-r*.33,b-r*.45,1,a,b,r)
 colors.forEach((s,i)=>g.addColorStop(i/(colors.length-1),s));circle(a,b,r,g)
 circle(a-r*.39,b-r*.55,r*.24,'#fff9',r*.11,-.65)
}
function fruit(t){
 if(t>4)return extra(t)
 if(t===4){
 path('M5 -18Q6 -35 21 -27','#482529',4)
 for(let a=0;a<8;a++){c.save();c.translate(21,-27);c.rotate(a*Math.PI/4);path('M0 -4V-10','#ff7700',2.7);c.restore()}
 circle(21,-27,5,'#fff44e')
 rect(-6,-24,17,12,'#383546')
 ball(0,2,22,['#74788c','#3d3953','#120f26'])
 path('M-9 -3L-3 1M9 -3L3 1M-5 11Q0 5 5 11','#fff',2.6);return
 }
 path('M0 -14Q2 -22 -4 -29','#823809',4)
 path('M0 -19Q2 -34 20 -30Q16 -16 0 -19','#288b17')
 path('M1 -20Q7 -32 20 -30Z','#86e02c')
 const colors=[['#ff8071','#ff313b','#be001b'],['#ffec70','#ffac12','#ed5b00'],['#f0ff77','#b1ea12','#55a500'],['#eeabff','#b04ce2','#6620ac']][t]
 if(t===3){
 for(const [u,v] of [[0,15],[-9,6],[10,6],[0,-9],[-13,-6],[13,-6],[0,0]])ball(u,v,11,colors)
 }else if(t===1)ball(0,2,22,colors)
 else{const shape='M0 -16C-28 -29 -31 6 -13 21Q-8 25 0 22Q9 26 14 20C31 1 25 -27 0 -16'
 let g=c.createRadialGradient(-9,-10,2,0,2,25);colors.forEach((s,i)=>g.addColorStop(i/2,s));path(shape,g);circle(-13,-10,5,'#fffd',2.5,-.65)}
 face()
}
function face(y=0){
 c.save();c.translate(0,y)
 for(const i of [-1,1]){circle(i*9,1,3.15,'#32172a',4.5);circle(i*9-.6,-1,1.2,'white');circle(i*13,7,4,'#ff7898ac',2)}
 path('M-4 5 Q0 12 4 5','#391526',2.4)
 c.restore()
}
function extra(t){
 if(t===5){
  // Watermelon slice
  path('M-28 -12Q0 -29 28 -12Q28 25 0 25T-28 -12','#197e2e')
  path('M-26 -12Q0 -28 26 -12Q24 19 0 20T-26 -12','#cbfa88')
  path('M-24 -12Q0 -28 24 -12Q20 15 0 16T-24 -12','#ff4459')
  for(const a of [-14,-5,6,14])circle(a,-10+Math.abs(a)*.18,1.45,'#571b26',2.5,a/25)
  face(1)
 }else if(t===6){
  path('M0 26C-10 26-37-15-12-19Q0-22 12-19C37-15 10 26 0 26','#c71031')
  path('M0 23C-10 22-34-16-12-18Q0-21 12-18C34-16 10 22 0 23','#ff3551')
  for(const [a,b] of [[-15,-7],[15,-7],[-5,-8],[5,-8],[-8,12],[8,12],[0,17]])circle(a,b,1.25,'#ffe58d',2)
  path('M0-18Q-14-29-21-16L-10-16L-14-10L-4-14L0-9L5-14L15-10L11-16L21-17Q14-27 2-18L5-29L0-28Z','#409313')
  face()
 }else if(t===7){
  path('M-26-9Q-6 8 15-17L17-26L24-24L22-15C29 16-15 38-28-5Z','#c57500')
  path('M-27-8Q-4 9 16-16L21-16C25 16-16 33-27-8','#ffda16')
  path('M-24-5Q0 9 18-15Q8 8-18 4Z','#fff186')
  path('M17-25L23-24M-27-8L-25-6','#60361a',4)
  c.save();c.scale(.76,.76);face(8);c.restore()
 }else if(t===8){
  path('M0-12Q-7-25-19-27L-7-26L-12-37L-3-30L2-41L6-29L17-36L11-26L20-27L5-12Z','#247c24')
  path('M0-13L-7-31L1-23L9-33L5-17Z','#88d631')
  circle(0,2,20,'#d97204',24);circle(0,1,19,'#ffbd19',22)
  for(const x of [-10,0,10])for(const y of [-12,10])path('M'+(x-4)+' '+y+'l4 4 4-4','#ef8b06',2)
  face()
 }else if(t===9){
  for(let i=0;i<8;i++){c.rotate(Math.PI/4);path('M0-25L0-32','#fff58e',2.4)}
  path('M0-14Q2-22-4-29','#a35905',4)
  path('M0-19Q2-34 20-30Q16-16 0-19','#ffb500')
  circle(0,2,24,'#fff4a2')
  ball(0,2,22,['#fffcb2','#ffd419','#ea7700'])
  face()
  path('M-16-23L-13-16L-6-14L-13-12L-16-5L-18-12L-25-14L-18-16Z','#fff')
 }else if(t===10){
  const shape='M0 23C-48-9-16-35 0-16C16-35 48-9 0 23'
  path(shape,'#fff',6);path(shape,'#d81745')
  path('M0 18C-42-12-14-29 0-11C14-29 42-12 0 18','#ff4966')
  circle(-13,-12,6,'#ffebee',2,-.7)
  path('M0-7V7M-7 0H7','#fff',5)
 }else{
  const u='M-15-19V3A15 15 0 0 0 15 3V-19'
  path(u,'#fff',19);path(u,'#941543',14);path(u,'#ff3557',11)
  for(const x of [-15,15]){rect(x-7,-25,14,13,'#2462b8');rect(x-6,-24,12,6,'#77dfff')}
  path('M1-24L-6-8H-1L-3 3L6-13H1L5-24Z','#ffe422')
 }
}
function basket(id){
 const [,,dark,light,ribbon,heart]=designs[id]
 circle(0,46,52,'#44350036',7);circle(0,0,52,'#82401a',11);circle(0,-2,47,'#472016',8)
 c.save();const b=new Path2D('M-51 0L-42 35Q-38 46 0 46T42 35L51 0Q0 12 -51 0');c.fillStyle='#9d4515';c.fill(b);c.clip(b)
 for(let j=0;j<4;j++)for(let i=-3;i<=3;i++){
 let u=i*21+(j%2)*10-10,v=7+j*10-Math.pow(u/26,2)
 rect(u,v,20,9.6,id===4?['#ff535f','#ffb51e','#65d653','#21baef','#aa69ff'][(i+3+j)%5]:i%2?dark:light);rect(u+1,v+1,17,2,'#fff8')
 }c.restore()
 path('M-50 0Q0 13 50 0','#a12c20',14);path('M-50 -2Q0 12 50 -2','#ffedca',12)
 for(let i=-5;i<=5;i++)rect(i*9-3,0-i*i*.26,6,12,ribbon,1)
 path('M0 22C-9 9 -21 24 0 37C21 24 9 9 0 22',heart);circle(-5,21,2,'#ffaeac')
}

function sprite(draw,w,h,x,y){
 const layer=document.createElement('canvas'),orig=c
 layer.width=w*3;layer.height=h*3;c=layer.getContext('2d')
 c.scale(3,3);c.translate(x,y);draw();c=orig
 return ()=>c.drawImage(layer,-x,-y,w,h)
}
const fruits=Array.from({length:12},(_,i)=>sprite(()=>fruit(i),80,86,40,45))
const baskets=designs.map((_,i)=>sprite(()=>basket(i),120,76,60,17))
// Skin, flesh and juice colors for red apples, oranges, green apples and grapes.
const palettes=[
 ['#dd1532','#fff3ba','#ff4546'],['#fa7206','#ffe366','#ffab04'],
 ['#6aaa0c','#feffbc','#aeed1f'],['#7723af','#efc3ff','#bf45e4'],null,
 ['#239737','#ff4567','#ed153e'],['#c11031','#ff809a','#ff2042'],
 ['#f8bb07','#ffffbd','#ffd532'],['#cf7b0c','#ffe248','#f6ab0a'],['#e99600','#fff281','#ffcf00']
]
function shatter(o,ground){
 effect(splat)
 const parts=Array.from({length:17},(_,i)=>{
  const side=i%2?1:-1
  return {vx:side*(48+Math.random()*140),vy:-(125+Math.random()*210),
    spin:side*(3+Math.random()*9),size:i<6?8+Math.random()*5:1.7+Math.random()*2.6}
 })
 fx.push({x:o.x,y:ground,age:0,bad:true,type:o.t,parts})
}
function drawBreak(f){
 const [skin,pulp,juice]=palettes[f.type],t=f.age
 c.save();c.translate(f.x,f.y)
 circle(0,1,Math.min(39,14+t*210),juice+'b8',6)
 for(let i=0;i<f.parts.length;i++){
  const p=f.parts[i],r=p.size,gravity=910
  const land=-2*p.vy/gravity,bounce=Math.max(0,t-land)
  const y=t<land?t*(p.vy+gravity*t/2):Math.min(0,bounce*(p.vy*.26+gravity*bounce/2))
  c.save()
  c.translate(p.vx*(Math.min(t,land)+bounce*.18),y-r*.55)
  c.rotate(p.spin*(Math.min(t,land)+bounce*.18)+i)
  if(i<6){
   if(f.type===3)ball(0,0,r*.8,[pulp,juice,skin])
   else{
    c.scale(r/10,r/10)
    path('M-11 -5L2 -10L12 4Q-1 15-11 -5Z',skin)
    path('M-10 -5L2 -10L11 2Q-1 10-10 -5Z',pulp)
    path('M-6 -4L1 -7L7 0Q0 4-6 -4Z',f.type===1?juice:'#fffbe4')
    if(i%2===0)circle(1,-4,1.2,f.type===1?'#fff5bc':'#9a521b',2.4,.5)
   }
  }else if(i===6){
   path('M-9 4Q-6 -10 10 -6Q7 7 -9 4','#55ad18')
   path('M-9 4L7 -5','#b1f359',1.5)
  }else circle(0,0,r,juice,r*1.45)
  c.restore()
 }
 c.restore()
}
function loseLife(){
 streak=0;lives--;hud()
 if(!lives){
  record()
  music.pause()
  $('pause').hidden=true
  dir=0
  finishDelay=.94
 }
}
function loop(now){
 if(scene!=='play')return
 if(blocked()){fit();return}
 const dt=Math.min(.10,Math.max(0,(now-last)/1000));last=now
 const H=400*canvas.height/canvas.width,base=baseAt(H)
 c.setTransform(canvas.width/400,0,0,canvas.width/400,0,0);c.clearRect(0,0,400,H)
 const ground=base+47
 if(!lives){
  finishDelay-=dt
  if(finishDelay<=0){endMenu(true);return}
 }else{
  elapsed+=dt;next-=dt;inv-=dt;hit-=dt;x=clamp(x+dir*dt*500)
  magnet=Math.max(0,magnet-dt);status(dt)
 }
 const level=Math.min(1,elapsed/100)
 if(lives&&next<=0){
 const type=nextType(level)
 items.push({x:elapsed<.5?200:31+Math.random()*338,y:-40,t:type,a:Math.random()*6})
 next=1.04-.50*level
 }
 for(const o of items){
 if(lives){
  const prev=o.y
  o.y+=dt*(base+40)*(.35+.30*level)
  if(magnet>0&&isFruit(o.t)&&prev<base-13){
   const pull=Math.max(0,(o.y/base-.35)/.65)
   o.x+=(x-o.x)*(1-Math.exp(-dt*pull*12))
   if(o.y>=base-13)o.x=x
   if(pull>.24){
    c.save();c.strokeStyle='#fff6';c.lineWidth=2;c.setLineDash([4,9]);c.beginPath()
    c.moveTo(o.x,o.y);c.quadraticCurveTo(o.x,(base+o.y)/2,x,base);c.stroke();c.restore()
   }
  }
  const caught=prev<base-13&&o.y>=base-13&&Math.abs(o.x-x)<54
  if(caught){
   o.done=true
   if(o.t===4){
    if(inv>0)continue
    inv=1.45;loseLife();effect(boom)
    fx.push({x:o.x,y:base-33,age:0,bad:true})
   }else collect(o,base)
   hit=.22
   continue
  }
  // Only fruit hits the turf. Avoided bombs pass harmlessly out of view.
  if(isFruit(o.t)&&o.y+23>=ground){
   o.done=true
   shatter(o,ground)
   loseLife()
   continue
  }
 }
 c.save();c.translate(o.x,o.y);c.rotate(Math.sin(elapsed*3+o.a)*.20)
 c.shadowColor='#49300040';c.shadowBlur=4;c.shadowOffsetY=3;fruits[o.t]();c.restore()
 }
 items=items.filter(o=>!o.done&&o.y<H+40)
 c.save();c.translate(x,base+Math.max(0,hit)*18);if(magnet>0){c.shadowColor='#8fffff';c.shadowBlur=22;circle(0,16,61,'#89f7ff6b',39)}
 if(inv>0&&Math.sin(inv*20)<0)c.globalAlpha=.55;baskets[profile.skin]();c.restore()
 for(const f of fx){
 f.age+=dt;const a=f.age
 c.globalAlpha=f.parts?Math.min(1,Math.max(0,(.9-a)*4)):Math.max(0,1-a*1.55)
 if(f.parts)drawBreak(f)
 else for(let i=0;i<9;i++)circle(f.x+Math.cos(i*2.8)*a*100,f.y+Math.sin(i*2.8)*a*80-20*a,3,i%2?'#fff':'#ffd318')
 c.font='bold 26px Doce,sans-serif';c.textAlign='center';c.lineWidth=5;c.strokeStyle=f.bad?'#bb1233':'#33821b';c.fillStyle='white'
 const s=f.bad?'−1 ♥':f.label,u=Math.max(43,Math.min(357,f.x));c.strokeText(s,u,f.y-(f.parts?62:0)-90*a);c.fillText(s,u,f.y-(f.parts?62:0)-90*a)
 }
 c.globalAlpha=1;fx=fx.filter(f=>f.age<(f.parts ? .90 : .65))
 frame=requestAnimationFrame(loop)
}
home();fit()
})()
