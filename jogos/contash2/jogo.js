'use strict';
const $=id=>document.getElementById(id), icon=id=>'<svg aria-hidden="true"><use href="#'+id+'"/></svg>', coin='<span class="coin" aria-hidden="true">★</span>';
let timer, install, ctx, level, phase, num, questions, selected, locked=false;
function tell(t){clearTimeout(timer);$('notice').textContent=t;timer=setTimeout(()=>$('notice').textContent='',3200)}
const titles=['Mercadinho','Pomar','Castelo'],items=[['','Sem acessório',0],['🎀','Laço de fita',15],['🎩','Cartola mágica',25],['👑','Coroa real',40]];
const levels=['Ajude a Helena a comprar frutas e conferir o troco.','Conte a colheita e encha a cesta de maçãs.','Encontre as chaves e abra o baú do tesouro.'];
const buddy=()=>'<span aria-hidden="true" class="star"><img alt="" src="estrela.svg"><span class="hat">'+items[data.hat][0]+'</span></span>';
function fx(type){
 if(!data.sound||!ctx)return;
 let o=ctx.createOscillator(),g=ctx.createGain(),now=ctx.currentTime;
 let [start,end,t]=type==='good'?[570,1400,.25]:type==='again'?[310,220,.15]:type==='reward'?[450,1800,.42]:[420,650,.095];
 o.type='sine';o.connect(g);g.connect(ctx.destination);o.frequency.setValueAtTime(start,now);o.frequency.exponentialRampToValueAtTime(end,now+t*.72);g.gain.setValueAtTime(.001,now);g.gain.linearRampToValueAtTime(.078,now+.012);g.gain.exponentialRampToValueAtTime(.001,now+t);o.start(now);o.stop(now+t+.01)
}
function soundUI(){$('sound').innerHTML=icon(data.sound?'volume':'quiet');$('sound').setAttribute('aria-label',data.sound?'Desligar som':'Ligar som')}
function toggle(){data.sound=!data.sound;save();if(!data.sound)pauseAudio();else audio();soundUI();if($('s2'))$('s2').innerHTML=$('sound').innerHTML,$('s2').setAttribute('aria-label',$('sound').getAttribute('aria-label'))}
$('sound').onclick=toggle;
function burst(){
 for(let i=0;i<26;i++){
 let p=document.createElement('i');p.setAttribute('aria-hidden','true');p.className='spark';p.textContent=i%2?'✦':'★';p.style.cssText='left:49%;top:51%;color:'+['gold','#80fafe','#ff97eb','#fff'][i%4]+';--dx:'+(Math.random()*540-270)+'px;--dy:'+(Math.random()*550-330)+'px;font-size:'+(16+Math.random()*16)+'px';document.querySelector('main').append(p);setTimeout(()=>p.remove(),1450)
 }
}
// A posição pertence ao jogador. As estrelas guardam as conquistas, mesmo em uma revanche.
// Coordenadas na imagem original (1024 × 1536), na altura dos pés.
// Cada trecho termina sobre a estrada, e não na placa do destino.
const spots=[[548,1157],[663,848],[342,426]];
const trails=[
 'M548 1157 C699 1137 893 1112 883 989 C878 914 783 896 725 872 Q687 850 663 848',
 'M663 848 C578 843 453 841 446 797 C440 763 502 750 482 716 C450 665 179 672 172 599 C164 540 351 529 415 484 Q463 450 342 426'
];
let walking=false;
function unlocked(i){
 return Number.isInteger(i)&&i>=0&&i<spots.length&&(data.pass[i]||earned(i-1))
}
function currentStop(){
 if(unlocked(data.stop))return data.stop;
 // Perfis da versão anterior podem ter recebido estrelas antes de ganhar um personagem.
 return 0;
}
function placeWalker(x,y){
 const w=$('walker');w.style.left=x/10.24+'%';w.style.top=y/15.36+'%'
}
function travel(to,playOnArrival=false){
 if(walking||!unlocked(to))return;
 const from=currentStop();
 if(from===to){if(playOnArrival)openLevel(to);return}
 const w=$('walker'),path=document.createElementNS('http://www.w3.org/2000/svg','path');
 // Ao caminhar de ponta a ponta, passe pela ponte antes de prosseguir.
 const stop=from+Math.sign(to-from);
 const reverse=stop<from;
 path.setAttribute('d',trails[Math.min(from,stop)]);
 const distance=path.getTotalLength();
 const reduced=matchMedia('(prefers-reduced-motion: reduce)').matches;
 const duration=reduced?1250:distance*4.35;
 data.pendingStop=to;
 data.playOnArrival=playOnArrival;
 save();
 walking=true;
 w.className='march';$('world').classList.add('moving');
 $('panel').inert=$('places').inert=true;
 $('play').textContent='A caminho…';
 $('places').setAttribute('aria-busy','true');
 const status=$('routeStatus');status.textContent='Indo ao '+titles[stop];status.hidden=false;
 let elapsed=0,last,previousX=spots[from][0];
 // Use o relógio, não a contagem de quadros. Pause em segundo plano.
 function resetClock(){last=undefined}
 document.addEventListener('visibilitychange',resetClock);
 function step(t){
  if(!document.hidden&&last!==undefined)elapsed+=Math.max(0,t-last);
  last=t;
  const k=Math.min(1,elapsed/duration);
  const u=reduced?Math.floor(k*8)/8:k;
  const point=path.getPointAtLength(distance*(reverse?1-u:u));
  placeWalker(point.x,point.y);
  if(previousX!==point.x)w.style.setProperty('--turn',point.x<previousX?-1:1);
  previousX=point.x;
  if(k<1){requestAnimationFrame(step);return}
  document.removeEventListener('visibilitychange',resetClock);
  w.className='';w.style.removeProperty('--turn');$('world').classList.remove('moving');
  placeWalker(...spots[stop]);data.stop=stop;data.finished=false;
  if(stop===to){delete data.pendingStop;delete data.playOnArrival}
  save();
  status.textContent='Chegou ao '+titles[stop]+'!';fx('good');
  setTimeout(()=>{
   status.hidden=true;$('places').removeAttribute('aria-busy');
   walking=false;
   // O mapa retoma o próximo trecho se o destino ainda estiver adiante.
   map();
   if(stop===to&&playOnArrival)openLevel(to)
  },550);
 }
 requestAnimationFrame(step)
}
function map(){
 if(walking)return;
 $('challenge').hidden=true;$('challenge').innerHTML='';$('panel').inert=$('places').inert=$('world').inert=false;locked=false;updateHeader();soundUI();
 migrate();
 selected=currentStop();
 const finished=data.stars.every(n=>n===TOTAL)&&selected===2;
 const again=earned(selected);
 const caption=finished?'Jogar de novo':again?'Rejogar':data.stars[selected]?'Continuar':'Jogar';
 $('places').innerHTML=titles.map((s,i)=>{
  const label=unlocked(i)?completed(i)+' de '+PHASES+' fases concluídas':'bloqueado';
  return '<button class="stop '+(i===selected?'active':earned(i)?'done':'')+'" data-place="'+i+'" aria-label="'+s+', '+label+'"><i>'+(earned(i)?'✓':unlocked(i)?i+1:icon('lock'))+'</i>'+s+'</button>'
 }).join('');
 $('story').innerHTML=buddy()+'<h2>'+(finished?'Tesouro encontrado!':titles[selected])+'</h2><p>'+(finished?'Escolha uma fase para jogar outra vez.':levels[selected])+'</p>';
 $('actions').innerHTML='<button class="round" id="dress" aria-label="Loja de roupas">👕</button>'+
 '<button class="gold" id="play"><span><span class="playmark"></span>'+caption+'</span><small>'+(again?'40 de 40 concluídas':'Fase '+(nextPhase(selected)+1)+' de '+PHASES)+'</small></button>'+
 '<button id="phases" class="round" aria-label="Escolher fase" title="Escolher fase"><svg viewBox="0 0 24 24" aria-hidden="true" fill="currentColor"><rect x="2" y="2" width="9" height="9" rx="2"/><rect x="13" y="2" width="9" height="9" rx="2"/><rect x="2" y="13" width="9" height="9" rx="2"/><rect x="13" y="13" width="9" height="9" rx="2"/></svg><small>Fases</small></button>'+
 '<button class="round" id="more" aria-label="Como jogar e instalar"><b>?</b></button>';
 $('play').onclick=()=>start(finished?0:selected);$('more').onclick=info;$('dress').onclick=openShop;$('phases').onclick=phaseMenu;
 $('walker').innerHTML=doll(data);placeWalker(...spots[selected]);
 if(unlocked(data.pendingStop)&&data.pendingStop!==selected)travel(data.pendingStop,data.playOnArrival===true);
}
$('wallet').onclick=openShop;$('ranking').onclick=ranking;$('player').onclick=()=>edit();
const standalone=matchMedia('(display-mode: standalone)');
let installed=false;
function installUI(){
 const hide=installed||standalone.matches||navigator.standalone===true;
 $('install').hidden=hide;
 $('panel').classList.toggle('installable',!hide)
}
function installationHelp(){
 const ios=/iPad|iPhone|iPod/.test(navigator.userAgent)||(navigator.platform==='MacIntel'&&navigator.maxTouchPoints>1);
 const android=/Android/i.test(navigator.userAgent);
 const mobile=ios?'No Safari, toque em Compartilhar e escolha “Adicionar à Tela de Início”. Confirme em “Adicionar”.':'No Chrome, abra o menu ⋮ e toque em “Adicionar à tela inicial”. Escolha “Instalar” ou confirme o atalho.';
 const desktop='No Chrome ou Edge, procure o ícone de instalação na barra de endereços ou a opção de instalar o site no menu do navegador.';
 return '<h2>Instalar ContasH 2</h2><p>'+(ios||android?mobile:desktop)+'</p><p>Se a opção não aparecer, abra o jogo diretamente no navegador e confira se ele já está instalado.</p>'
}
$('install').onclick=async()=>{
 if(!install){popup(installationHelp());return}
 const request=install;
 install=null;
 try{
  await request.prompt();
  const choice=await request.userChoice;
  if(choice.outcome==='accepted'){installed=true;installUI()}
 }catch{if(!installed)popup(installationHelp())}
};
window.addEventListener('beforeinstallprompt',e=>{
 e.preventDefault();install=e;installUI()
});
window.addEventListener('appinstalled',()=>{
 installed=true;install=null;installUI();tell('ContasH 2 instalado!')
});
standalone.addEventListener?.('change',installUI);
installUI();
$('close').onclick=()=>$('modal').close();
function info(){
 popup('<h2>Como jogar</h2><p>Toque no Mercadinho. Cada lugar tem 40 fases de três desafios. Termine as 40 para abrir o caminho. Seu personagem vai pela estrada. Ao chegar, toque em Jogar. Use Fases para repetir uma etapa. Para mudar de lugar, toque na placa dele.</p><p>Se precisar de ajuda, toque em Dica. Você pode tentar de novo sem perder moedas.</p><p>Cada acerto vale 10 pontos e 5 moedas. Toque na camiseta para provar roupas. Comprar não tira pontos do ranking. Use o troféu para trocar de jogador. Os perfis ficam neste navegador.</p>'+($('install').hidden?'':'<p>Para instalar, toque em Instalar no mapa.</p>'))
}
$('places').onclick=e=>{let b=e.target.closest('button');if(b)start(+b.dataset.place)};
function start(i){
 if(walking)return;
 audio();if(!unlocked(i)){tell('Termine as 40 fases do '+titles[i-1]+' para abrir o caminho.');fx('again');return}
 if(!data.name){edit(true,i);return}
 tell('');travel(i,true)
}
function openLevel(i,p=earned(i)?0:nextPhase(i)){
 if(!unlocked(i)||!Number.isInteger(p)||p<0||p>nextPhase(i))return;
 level=i;phase=p;
 num=completed(i)===p?data.stars[i]%PER_PHASE:0;
 questions=make(i,phase);$('world').inert=$('panel').inert=true;$('challenge').hidden=false;show();fx('tap')
}
const fruits=['apple','🍊','🍌','🍇'],names=['Maçã','Laranja','Banana','Uva'];
const fruit=i=>i===0?icon('apple'):'<span class="fruit">'+fruits[i]+'</span>';
const reais=new Intl.NumberFormat('pt-BR',{style:'currency',currency:'BRL',minimumFractionDigits:2,maximumFractionDigits:2}).format;
const item=(i,p)=>'<div class="object">'+fruit(i)+'<span class="price">'+names[i]+'<br>'+reais(p)+'</span></div>';
const pic=(a,b=0,s='apple')=>'<div class="dotsbox" aria-hidden="true">'+Array.from({length:a},(_,i)=>'<span class="'+(i>=a-b?'cross':'')+'">'+(s==='apple'?icon(s):s)+'</span>').join('')+'</div>';
const op=t=>'<span class="op">'+t+'</span>';
function firstQuestions(i){
 let k=data.variants[i]%3,a=2+k,b=3+k,c=a+b;
 if(!i)return [
 ['Quanto custam a maçã e a laranja juntas?',item(0,a)+op('+')+item(1,b),c,'Comece com '+reais(a)+' e some '+reais(b)+'.',reais(a)+' + '+reais(b)],
 ['Helena pagou a banana com '+reais(10)+'. Quanto recebe de troco?',item(2,b)+op('→')+'<b>Pagou<br>'+reais(10)+'</b>',10-b,'Conte de '+reais(b)+' até '+reais(10)+', de real em real.',reais(10)+' − '+reais(b)],
 ['Helena tem '+reais(12)+'. Quanto sobra depois de comprar as duas frutas?',item(3,b)+op('+')+item(0,a),12-c,'As frutas custam '+reais(c)+'. Tire esse valor de '+reais(12)+'.',reais(12)+' − ('+reais(b)+' + '+reais(a)+')']];
 if(i===1)return [
 ['Quantas maçãs há nos dois grupos?',pic(a)+op('+')+pic(b),c,'Conte as maçãs de um grupo e continue no outro.',a+' + '+b],
 ['Helena tinha 9 maçãs e deu '+a+'. Quantas sobraram?',pic(9,a),9-a,'Conte só as maçãs vermelhas.','9 − '+a],
 ['Na cesta cabem 12 maçãs. Já tem '+c+'. Quantas faltam?',pic(c),12-c,'Conte do '+c+' até 12, marcando os passos nos dedos.','12 − '+c]];
 return [
 ['Há '+b+' chaves em cada baú. Quantas há no total?',pic(b,0,'🔑')+op('+')+pic(b,0,'🔑'),2*b,'Junte os dois grupos de chaves.',b+' + '+b],
 ['Das 14 estrelas do castelo, '+(b+1)+' se apagaram. Quantas brilham?',pic(14,b+1,'⭐'),13-b,'Conte só as estrelas que estão acesas.','14 − '+(b+1)],
 ['O tesouro tem 10 moedas de ouro e '+c+' de prata. Quantas moedas são?',pic(10,0,'🟡')+op('+')+pic(c,0,'⚪'),10+c,'Comece em 10 e conte as moedas de prata.','10 + '+c]]
}
function show(){
 locked=false;let [q,art,res,hint,eq]=questions[num], options=optionsFor(res);
 $('challenge').innerHTML='<div class="card"><div class="mini">'+head(data)+'<b>'+safe(data.name)+'</b><span id="points">'+data.score+' pts</span></div><div class="top"><button id="back" aria-label="Voltar ao mapa">'+icon('home')+'</button><b>'+titles[level]+'<small>Fase '+(phase+1)+' de '+PHASES+' · Conta '+(num+1)+'/3</small></b><button id="s2" aria-label="'+$('sound').getAttribute('aria-label')+'">'+$('sound').innerHTML+'</button></div><div class="dots">'+[0,1,2].map(i=>'<i class="'+(i<num?'lit':'')+'"></i>').join('')+'</div><div class="objects">'+art+'</div><h2 tabindex="-1" id="question">'+q+'</h2><div class="choices'+(level===0?' cash':'')+'">'+options.map(v=>'<button data-val="'+v+'">'+(level===0?reais(v):v)+'</button>').join('')+'</div><div class="feedback" id="answer" role="status"><button class="help" id="help">Dica</button></div><button class="gold" hidden id="next">'+(num===2?'Ver conquista':'Próximo desafio')+'</button></div>';
 $('challenge').scrollTop=0;$('back').onclick=map;$('s2').onclick=toggle;$('help').onclick=()=>{$('answer').textContent=hint;fx('tap')};
 document.querySelectorAll('[data-val]').forEach(btn=>btn.onclick=()=>{
 if(locked)return;
 if(+btn.dataset.val!==res){btn.classList.add('retry');btn.disabled=true;$('answer').textContent='Tente de novo! '+hint;fx('again');return}
 locked=true;btn.classList.add('right');document.querySelectorAll('[data-val]').forEach(b=>b.disabled=true);
 document.querySelectorAll('.dots i')[num].classList.add('lit');data.coins+=5;data.score+=10;const before=data.stars[level];
 data.stars[level]=Math.max(before,phase*PER_PHASE+num+1);
 if(before<TOTAL&&earned(level)&&level<2&&!data.stars.every(n=>n===TOTAL))data.pendingStop=level+1;
 save();updateHeader();$('points').textContent=data.score+' pts';fx('good');burst();$('answer').innerHTML='<span>Muito bem! '+eq+' = '+(level===0?reais(res):res)+' </span><span>+10 pts &nbsp; +5 '+coin+'</span>';$('next').hidden=false;$('next').scrollIntoView({block:'nearest'})
 });
 $('next').onclick=()=>{if(++num<PER_PHASE)show();else won()}
}
function won(){
 fx('reward');burst();
 const n=phase+1,last=n===PHASES,travelNext=Number.isInteger(data.pendingStop);
 const final=last&&data.stars.every(v=>v===TOTAL);
 const title=final?'O tesouro é seu!':last?titles[level]+' concluído!':'Fase '+n+' concluída!';
 const message=final?'Você concluiu as 120 fases da aventura!':travelNext?'Caminho liberado para o '+titles[level+1]+'!':last?'Você completou todas as fases deste lugar.':n%10===0?'Novo capítulo · '+chapter(level,n):chapter(level,phase);
 const button=travelNext?'Ir ao '+titles[level+1]:last?'Voltar ao mapa':'Jogar fase '+(n+1);
 $('challenge').innerHTML='<div class="card medal">'+doll(data)+'<h2>'+title+'</h2><div class="goldStars">★ ★ ★</div><p>'+message+'</p>'+
 '<p class="stageCount">'+titles[level]+' · '+completed(level)+' de '+PHASES+'</p><progress max="'+PHASES+'" value="'+completed(level)+'" aria-label="Fases concluídas"></progress>'+
 '<p>'+coin+' '+data.coins+' moedas</p><button class="gold" id="return">'+button+'</button>'+
 (!last?'<button class="help" id="leave">Voltar ao mapa</button>':'')+'</div>';
 $('challenge').scrollTop=0;
 $('return').onclick=()=>last?map():openLevel(level,n);
 if($('leave'))$('leave').onclick=map
}
$('lights').innerHTML=Array.from({length:36},(_,i)=>'<i style="top:'+Math.random()*96+'%;left:'+Math.random()*98+'%;animation-delay:-'+Math.random()*4+'s;font-size:'+(6+Math.random()*13)+'px">✦</i>').join('');
map();
if('serviceWorker'in navigator)navigator.serviceWorker.register('./sw.js').catch(()=>{});
