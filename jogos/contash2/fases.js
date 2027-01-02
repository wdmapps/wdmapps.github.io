'use strict';
const PHASES=40, PER_PHASE=3, TOTAL=PHASES*PER_PHASE;
const nextPhase=i=>Math.min(PHASES-1,Math.floor(data.stars[i]/PER_PHASE));
const completed=i=>Math.floor(data.stars[i]/PER_PHASE);
const earned=i=>data.stars[i]===TOTAL;

// Antes cada lugar tinha somente três questões. Elas formam a primeira
// fase. Os caminhos já abertos continuam valendo para aquele perfil.
function migrate(){
 if(data.campaign===2)return;
 data.pass=[true,data.stars[0]>=3,data.stars[1]>=3];
 data.campaign=2;
 data.finished=false;
 if(!Number.isInteger(data.stop))data.stop=0;
 save()
}
function phaseMenu(){
 const i=selected;
 const count=completed(i),current=nextPhase(i);
 const cells=Array.from({length:PHASES},(_,n)=>{
  const done=n<count,locked=n>current;
  const title='Fase '+(n+1)+(done?', concluída':locked?', bloqueada':', disponível');
  return '<button class="'+(done?'won':locked?'shut':'ready')+'" aria-label="'+title+'" data-phase="'+n+'" '+(locked?'disabled':'')+'>'+(n+1)+(done?'<small>★</small>':locked?icon('lock'):'')+'</button>'
 }).join('');
 popup('<h2>'+titles[i]+'</h2><p class="phaseTotal">'+count+' de '+PHASES+' fases concluídas</p><div class="phaseGrid">'+cells+'</div>');
 document.querySelectorAll('[data-phase]').forEach(b=>b.onclick=()=>{
  const n=Number(b.dataset.phase);
  if(n>current)return;
  $('modal').close();
  if(!data.name){edit(true,i);return}
  audio();openLevel(i,n)
 });
 const first=$('inside').querySelector('.ready')||$('inside').querySelector('.won');
 first?.focus({preventScroll:true});
 if(first)first.scrollIntoView({block:'nearest'})
}
const chapters=[
 ['A feira das frutas','Hora do troco','Ofertas do dia','Lista de compras'],
 ['Dia de colheita','Cestas e caixas','A festa das frutas','A grande entrega'],
 ['Chaves do portão','A torre das estrelas','O salão dos cristais','O baú real']
];
const chapter=(i,p)=>chapters[i][Math.floor(p/10)];
const tile=(glyph,n,unit='')=>'<div class="tile"><span>'+glyph+'</span><b>'+n+'</b>'+(unit?'<small>'+unit+'</small>':'')+'</div>';
const cluster=(n,s)=>n<=8?pic(n,0,s):tile(s==='apple'?icon(s):s,n);
const pair=(x,y,sign='+')=>x+op(sign)+y;
const priceTag=(n,label)=>tile('💵',reais(n),label);
const fruitList=['maçãs','laranjas','bananas','uvas'];
const symbols=['apple','🍊','🍌','🍇'];
function market(p){
 const i=p%4,j=(i+1)%4,t=Math.floor(p/10),k=p%10;
 const a=2+t*4+k%5,b=3+t*3+Math.floor(k/5)*3+(k*3)%5;
 const budget=a+b+2+(k*5+t)%9;
 const paid=t===0?(k<6?10:15):t===1?20:t===2?30:50;
 const price=2+k+5*t;
 const count=(t===3?5:2)+(p%3),cost=2+t+(k*3)%7;
 const basket=pair(item(i,a),item(j,b));
 const sum=['Quanto custam as duas frutas juntas?',basket,a+b,'Some '+reais(a)+' e '+reais(b)+'.',reais(a)+' + '+reais(b)];
 const change=['Helena pagou com '+reais(paid)+'. Quanto recebe de troco?',pair(item(j,price),priceTag(paid,'Pagou'),'→'),paid-price,'Conte do preço da fruta até '+reais(paid)+'.',reais(paid)+' − '+reais(price)];
 const left=['Com '+reais(budget)+', quanto sobra após comprar as duas frutas?',basket,budget-a-b,'Some os preços e tire o total de '+reais(budget)+'.',reais(budget)+' − ('+reais(a)+' + '+reais(b)+')'];
 const gap=['Quanto a fruta mais cara custa a mais?',basket,Math.abs(a-b),'Tire o preço menor do maior.',reais(Math.max(a,b))+' − '+reais(Math.min(a,b))];
 const packs=['Cada pacote custa '+reais(cost)+'. Quanto custam '+count+' pacotes?',pair(tile('📦',count,'pacotes'),item(i,cost),'×'),count*cost,'Some '+reais(cost)+' um total de '+count+' vezes.',count+' × '+reais(cost)];
 const offer=['O desconto é de '+reais(a-1)+'. Quanto custa agora?',pair(item(j,a+b),tile('🏷️',reais(a-1),'Desconto'),'−'),b+1,'Tire o desconto do preço inicial.',reais(a+b)+' − '+reais(a-1)];
 const wallet=count*cost+3+(k*7)%13;
 const bulk=['Cada pacote custa '+reais(cost)+'. Quanto sobra de '+reais(wallet)+' ao comprar '+count+' pacotes?',pair(tile('📦',count,'pacotes'),priceTag(cost,'Cada'),'×'),wallet-cost*count,'Calcule o preço dos pacotes e desconte do dinheiro de Helena.',reais(wallet)+' − '+count+' × '+reais(cost)];
 if(t===0)return [sum,change,left];
 if(t===1)return [k%2?offer:sum,change,a===b||k%2===0?left:gap];
 if(t===2)return [offer,packs,k%2?left:change];
 return [k%2?change:sum,k%2?offer:packs,bulk]
}
function orchard(p){
 const t=Math.floor(p/10),k=p%10,i=p%4,f=fruitList[i],s=symbols[i];
 const a=2+k%5+4*t,b=3+(k*3)%5+Math.floor(k/5)*3+5*t;
 const boxes=2+k%4,each=2+t+(k*3)%5,total=boxes*each;
 const lost=2+(k*3)%7+t;
 const count=a+b+lost;
 const addition=['Helena colheu '+a+' '+f+' de manhã e '+b+' à tarde. Quantas colheu?',pair(cluster(a,s),cluster(b,s)),a+b,'Junte as duas colheitas.',a+' + '+b];
 const give=['Das '+count+' '+f+', Helena deu '+lost+'. Quantas sobraram?',count<=14?pic(count,lost,s):pair(cluster(count,s),cluster(lost,s),'−'),count-lost,'Tire do total as frutas que ela deu.',count+' − '+lost];
 const target=a+b+2+k%7;
 const missing=['Uma cesta comporta '+target+' '+f+'. Já há '+b+' nela. Quantas faltam?',pair(cluster(b,s),tile('🧺',target,'Capacidade'),'→'),target-b,'Conte de '+b+' até '+target+'.',target+' − '+b];
 const group=['Há '+boxes+' cestas com '+each+' '+f+' em cada uma. Quantas frutas são?',pair(tile('🧺',boxes,'cestas'),cluster(each,s),'×'),total,'Some '+each+' uma vez por cesta.',boxes+' × '+each];
 const share=['Divida '+total+' '+f+' igualmente em '+boxes+' caixas. Quantas ficam em cada caixa?',pair(cluster(total,s),tile('📦',boxes,'caixas'),'÷'),each,'Qual número multiplicado por '+boxes+' dá '+total+'?',total+' ÷ '+boxes];
 const compare=['Uma árvore tem '+(a+b)+' '+f+' e outra tem '+a+'. Quantas a primeira tem a mais?',pair(tile('🌳',a+b),tile('🌳',a),'−'),b,'Encontre a diferença entre as duas árvores.',(a+b)+' − '+a];
 const extra=2+(k*2)%9;
 const delivery=['Helena levou '+boxes+' caixas com '+each+' '+f+' em cada uma e mais '+extra+' soltas. Quantas levou?',pair(tile('📦',boxes+' × '+each),cluster(extra,s)),total+extra,'Multiplique e depois acrescente as frutas soltas.',boxes+' × '+each+' + '+extra];
 if(t===0)return [addition,give,missing];
 if(t===1)return [compare,k%2?addition:give,group];
 if(t===2)return [k%2?group:compare,missing,share];
 return [k%2?give:share,compare,delivery]
}
function castle(p){
 const t=Math.floor(p/10),k=p%10;
 const a=3+k%5+t*2,b=2+(k*3)%7+t,groups=2+Math.floor(k/3)+2*t,each=2+k%3+t+(k===1?3:0);
 const total=groups*each,n=a+b+3+Math.floor(k/5)*3;
 const keys=['Cada um dos '+groups+' baús guarda '+each+' chaves. Quantas são ao todo?',pair(tile('🧰',groups,'baús'),cluster(each,'🔑'),'×'),total,'Conte de '+each+' em '+each+', uma vez por baú.',groups+' × '+each];
 const stars=['Das '+n+' estrelas, '+b+' se apagaram. Quantas ainda brilham?',n<=15?pic(n,b,'⭐'):pair(cluster(n,'⭐'),cluster(b,'⭐'),'−'),n-b,'Subtraia as estrelas apagadas do total.',n+' − '+b];
 const gold=10+3*t+k;
 const money=['O tesouro tem '+gold+' moedas de ouro e '+a+' de prata. Quantas moedas são?',pair(tile('🟡',gold),cluster(a,'⚪')),gold+a,'Junte as moedas das duas cores.',gold+' + '+a];
 const divide=['Há '+total+' cristais para repartir igualmente entre '+groups+' guardiões. Quantos ganha cada um?',pair(tile('💎',total),tile('🛡️',groups),'÷'),each,'Pense na tabuada do '+groups+'.',total+' ÷ '+groups];
 const next=['Cada degrau vale mais '+b+' pontos. Qual é o próximo número?', '<div class="sequence">'+[a,a+b,a+2*b,'?'].map(v=>'<b>'+v+'</b>').join('')+'</div>',a+3*b,'Some '+b+' ao último número conhecido.',(a+2*b)+' + '+b];
 const cost=2+t+k%4;
 const tower=['São '+groups+' andares com '+each+' tochas em cada um. Se '+cost+' apagarem, quantas ficam acesas?',pair(tile('🏰',groups+' × '+each),tile('🔥',cost),'−'),total-cost,'Conte as tochas dos andares e tire as apagadas.',groups+' × '+each+' − '+cost];
 const bonus=3+(k*5)%11;
 const treasure=['Há '+total+' moedas divididas igualmente em '+groups+' baús. Você pega um baú e ganha mais '+bonus+'. Quantas moedas tem?',pair(tile('🪙',total+' ÷ '+groups),tile('🎁',bonus)),each+bonus,'Descubra quanto há em um baú e some o presente.',total+' ÷ '+groups+' + '+bonus];
 if(t===0)return [money,stars,keys];
 if(t===1)return [next,k%2?keys:money,divide];
 if(t===2)return [stars,k%2?divide:next,tower];
 return [k%2?next:keys,tower,treasure]
}
function make(i,p){
 if(p===0)return firstQuestions(i);
 return [market,orchard,castle][i](p)
}
function optionsFor(res){
 const step=res<8?1:res<20?2:5;
 const pool=[res+1,res-1,res+step,res-step,res+step+1,res+2];
 const choices=[res];
 while(choices.length<3){
  const v=pool.splice(Math.floor(Math.random()*pool.length),1)[0];
  if(v>=0&&!choices.includes(v))choices.push(v)
 }
 for(let i=2;i>0;i--){const j=Math.floor(Math.random()*(i+1));[choices[i],choices[j]]=[choices[j],choices[i]]}
 return choices
}
