const originalKey='wdm.contash.sonhos.1', rosterKey='wdm.contash.jogadores.1';
function newPlayer(name=''){
 return {name,stop:0,stars:[0,0,0],coins:0,owned:[0],hat:0,sound:true,variants:[0,1,2],score:0,...baseLook()}
}
const readLocal=k=>{try{return JSON.parse(localStorage.getItem(k))}catch{return null}};
let book=readLocal(rosterKey)||{active:0,players:[]},data=book.players[book.active];
if(!data){
 const old=readLocal(originalKey);
 data=Object.assign(newPlayer(),old||{});
 if(old&&!Number.isInteger(old.stop))delete data.stop;
 if(old)data.score=Math.max(10*data.stars.reduce((a,b)=>a+b,0),2*(data.coins+data.owned.reduce((a,b)=>a+([0,15,25,40][b]||0),0)));
}
function save(){
 try{if(data.name)localStorage.setItem(rosterKey,JSON.stringify(book));else localStorage.setItem(originalKey,JSON.stringify(data))}
 catch{tell('Sem espaço para salvar. O progresso vale nesta sessão.')}
}
const safe=t=>String(t).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;');
const head=p=>'<span class="portrait">'+doll(p,true)+'</span>';
function popup(content,closeText='Fechar'){
 $('inside').innerHTML=content;
 $('close').textContent=closeText;
 if(!$('modal').open)$('modal').showModal();
 $('modal').scrollTop=0
}
function updateHeader(){
 $('player').innerHTML=head(data)+'<span>'+safe(data.name||'Meu perfil')+'</span>';
 $('player').setAttribute('aria-label',data.name?'Editar personagem de '+data.name:'Criar personagem');
 $('wallet').innerHTML=coin+data.coins;
 $('wallet').setAttribute('aria-label',data.coins+' moedas. Abrir loja');
}
function pickPlayer(i){
 book.active=i;data=book.players[i];save();if(!data.sound)pauseAudio();else audio();$('modal').close();map()
}
function ranking(){
 const order=book.players.map((p,i)=>({p,i})).sort((a,b)=>b.p.score-a.p.score);
 let last=-1,rank=0;
 popup('<h2>🏆 Ranking</h2><p>Neste aparelho • 10 pontos por acerto</p><div class="board">'+(order.map(({p,i},j)=>{
 if(last!==p.score){rank=j+1;last=p.score}
 return '<button data-user="'+i+'" class="'+(data===p?'selected':'')+'"><b>'+rank+'º</b>'+head(p)+'<span>'+safe(p.name)+'</span><strong>'+p.score+' pts</strong></button>'
 }).join('')||'<p>Crie seu personagem para entrar no ranking!</p>')+'</div>'+(order.length?'<p>Toque num nome para trocar de jogador.</p>':'')+'<button class="gold central" id="create">Novo jogador</button>');
 $('create').onclick=()=>edit(true);
 document.querySelectorAll('[data-user]').forEach(b=>b.onclick=()=>pickPlayer(+b.dataset.user))
}
function edit(adding=false,after=null){
 let draft={...(adding&&data.name?newPlayer():data)};
 const swatch=(id,colors,names)=>'<div class="colors">'+colors.map((c,i)=>'<button type="button" aria-label="'+names[i]+'" style="--sw:'+c+'" data-key="'+id+'" data-pick="'+i+'"></button>').join('')+'</div>';
 const select=(id,names)=>'<select id="'+id+'">'+names.map((n,i)=>'<option value="'+i+'" '+(draft[id]===i?'selected':'')+'>'+n+'</option>').join('')+'</select>';
 popup('<form id="creator"><h2>'+(draft.name?'Meu personagem':'Quem vai jogar?')+'</h2><div class="tabs"><button type="button" data-boy="0">Menina</button><button type="button" data-boy="1">Menino</button></div><div class="createBox"><div id="model"></div><div><label>Nome ou apelido<input autocomplete="off" id="nick" maxlength="16" required placeholder="Seu nome" value="'+safe(draft.name)+'"></label><label>Penteado'+select('cut',cuts)+'</label></div></div>'+
 '<div class="tone">Pele'+swatch('skin',skinColors,palette)+'</div><div class="tone">Cabelo'+swatch('hair',hairColors,shades)+'</div><div class="tone">Olhos'+swatch('eyes',eyes,['Castanhos','Azuis','Verdes','Escuros'])+'</div>'+
 '<div class="extra"><label><input type="checkbox" id="glasses" '+(draft.glasses?'checked':'')+'> Óculos</label><label><input type="checkbox" id="beard" '+(draft.beard?'checked':'')+'> Barba</label></div><div class="outfit"><label>Roupa '+select('suit',looks.map(l=>l[0]))+'</label></div><div id="warn" role="alert"></div><button class="gold central" type="submit">'+(after!==null?'Salvar e jogar':'Salvar personagem')+'</button></form>'+
 (data.name&&!adding?'<button id="switcher">Trocar ou criar jogador</button>':'')+
 (!data.name&&data.score?'<p>O primeiro jogador fica com o progresso que já está neste aparelho.</p>':''),'Cancelar');
 for(const opt of [...$('suit').options])if(!draft.closet.includes(+opt.value))opt.remove();
 const refresh=()=>{
 $('model').innerHTML=doll(draft);
 document.querySelectorAll('[data-boy]').forEach(b=>{b.classList.toggle('selected',+b.dataset.boy===draft.boy);b.setAttribute('aria-pressed',String(+b.dataset.boy===draft.boy))});
 document.querySelectorAll('[data-pick]').forEach(b=>b.setAttribute('aria-pressed',String(draft[b.dataset.key]===+b.dataset.pick)))
 };
 refresh();
 document.querySelectorAll('[data-pick]').forEach(b=>b.onclick=()=>{draft[b.dataset.key]=+b.dataset.pick;refresh()});
 document.querySelectorAll('[data-boy]').forEach(b=>b.onclick=()=>{
 const male=+b.dataset.boy;if(draft.boy===male)return;draft.boy=male;
 if([0,1].includes(draft.cut)){draft.cut=male?1:0;$('cut').value=draft.cut}
 refresh()
 });
 for(const id of ['cut','suit','glasses','beard'])$(id).onchange=e=>{draft[id]=(id==='glasses'||id==='beard')?Number(e.target.checked):Number(e.target.value);refresh()};
 if($('switcher'))$('switcher').onclick=ranking;
 $('creator').onsubmit=e=>{
 e.preventDefault();draft.name=$('nick').value.normalize('NFC').trim().replace(/\s+/g,' ');
 if(!draft.name){$('warn').textContent='Digite seu nome ou apelido.';return}
 if(book.players.some(p=>(adding||p!==data)&&p.name.toLocaleLowerCase('pt-BR')===draft.name.toLocaleLowerCase('pt-BR'))){
 $('warn').textContent='Esse nome já está no ranking. Escolha outro apelido.';return}
 if(adding||!data.name){book.active=book.players.length;book.players.push(draft)}else book.players[book.active]=draft;
 pickPlayer(book.active);fx('good');if(after!==null)start(after)
 }
}
let category='suit',tryOn=0;
function openShop(){
 if(!data.name){edit();return}
 audio();category='suit';tryOn=data.suit;wardrobe()
}
function wardrobe(){
 const suits=category==='suit',list=suits?looks:items.map(([symbol,name,c])=>[name,c]),owned=suits?data.closet:data.owned;
 const [label,cost]=list[tryOn],have=owned.includes(tryOn),using=data[category]===tryOn;
 const candidate={...data,[category]:tryOn};
 popup('<div class="closetTop"><h2>Guarda-roupa</h2><b>'+coin+' '+data.coins+'</b></div><div id="fitting">'+doll(candidate)+'</div><div class="tabs"><button data-tab="suit" class="'+(suits?'selected':'')+'">Roupas</button><button data-tab="hat" class="'+(!suits?'selected':'')+'">Acessórios</button></div><div class="rack">'+list.map(([text,price],i)=>'<button aria-pressed="'+(tryOn===i)+'" class="'+(tryOn===i?'selected':'')+'" data-try="'+i+'">'+(suits?'<i style="--a:'+looks[i][2]+';--b:'+looks[i][3]+'"></i>':items[i][0]||'☆')+'<span>'+text+'</span><b>'+(i===data[category]?'Em uso':owned.includes(i)?'Meu':coin+' '+price)+'</b></button>').join('')+'</div><button id="wear" class="gold central" '+(using||!have&&cost>data.coins?'disabled':'')+'>'+(using?'Em uso':have?'Vestir':cost>data.coins?'Faltam '+(cost-data.coins)+' moedas':'Comprar e vestir • '+cost+' moedas')+'</button>');
 document.querySelectorAll('[data-tab]').forEach(b=>b.onclick=()=>{category=b.dataset.tab;tryOn=data[category];wardrobe()});
 document.querySelectorAll('[data-try]').forEach(b=>b.onclick=()=>{tryOn=+b.dataset.try;wardrobe();fx('tap')});
 $('wear').onclick=()=>{
 if(!have){if(cost>data.coins)return;data.coins-=cost;owned.push(tryOn)}
 data[category]=tryOn;save();map();wardrobe();fx('reward')
 }
}
