import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';

const read = file => fs.readFileSync(new URL(file,import.meta.url),'utf8');
const flush = () => new Promise(resolve => setImmediate(resolve));
const account = {username:'demo', password:'demo', iptv_provider:'playnow', server:'0'};
function storage(data={}) {
    return {getItem:k=>data[k] ?? null,setItem:(k,v)=>data[k]=String(v),removeItem:k=>delete data[k]};
}
class Element {
    children=[]; value=''; events={}; style={}; dataset={}; parentElement={};
    classList={toggle(){},add(){},remove(){}};
    append(...nodes){this.children.push(...nodes)}
    appendChild(node){this.append(node);return node}
    replaceChildren(...nodes){this.children=nodes}
    addEventListener(k,f){(this.events[k]??=[]).push(f)}
    emit(k){return Promise.all((this.events[k]||[]).map(f=>f({preventDefault(){},stopPropagation(){}})))}
    click(){this.onclick?.();return this.emit('click')}
    add(node){this.append(node)}
    get options(){return this.children}
    querySelector(q){return this[q]??=new Element()}
    querySelectorAll(){return []}
    before(){} after(){} setAttribute(){} removeAttribute(){} scrollIntoView(){} load(){}
    canPlayType(){return 'maybe'}
    play(){this.onloadedmetadata?.();return Promise.resolve()}
}
async function page(name, data={}, local=storage({...account}), session=storage()) {
    const html=read(name+'.html');
    const doc=new Element(), ids={};
    for(const match of html.matchAll(/\bid="([^"]+)"/g)) ids[match[1]]=new Element();
    doc.getElementById=k=>ids[k]??null;
    doc.head=new Element();
    doc.createElement=doc.createDocumentFragment=()=>new Element();
    doc.createTextNode=s=>s;
    doc.querySelector=q=>q==='.wd-account'&&!html.includes('wd-account')?null:(doc[q]??=new Element());
    const location={pathname:'/iptv/'+name+'.html',search:'',replace(href){this.href=href}};
    const timers={};
    const fetch=async value=>{
        const url=new URL(value), query=url.searchParams;
        const key=query.get('action')||url.pathname.slice(1);
        const result=data[key]??(key==='auth'?{ok:true,providerLabel:'PlayNow',exp:'2027-01-02',server:0}:[]);
        return Response.json(typeof result==='function'?await result(query):result);
    };
    const context=vm.createContext({document:doc,location,localStorage:local,sessionStorage:session,fetch,console,
        setTimeout:(cb,ms)=>{timers[ms]=cb;return ms},clearTimeout:id=>delete timers[id],
        setInterval:(cb,ms)=>timers[ms]=cb,requestAnimationFrame:()=>{},addEventListener:()=>{},
        queueMicrotask,URLSearchParams,AbortController,TextDecoder,atob,performance,Option:class{constructor(label,value){Object.assign(this,{label,value})}}});
    context.window=context;
    const run=code=>vm.runInContext(code,context);
    for (const [,src,inline] of html.matchAll(/<script(?: src="([^"]+)")?>([\s\S]*?)<\/script>/g)) {
        if(src?.startsWith('http'))continue;
        run(src?read(src.split('?')[0]):inline);
    }
    await doc.emit('DOMContentLoaded');
    await flush();
    return {ids,local,session,doc,location,run,timers};
}

test('Login guarda a lista escolhida e o vencimento retornado',async()=>{
    const local=storage();
    const {ids,location}=await page('player',{servers:{ok:true,providers:[{id:'playnow',label:'PlayNow',servers:[{id:0,label:'DNS 1'}]}]}},local);
    ids.username.value='demo';ids.password.value='demo';ids.server.value='auto';
    await ids.formLogin.emit('submit');
    assert.equal(location.href,'painel.html');
    assert.equal(JSON.parse(local.getItem('wdm_account')).exp,'2027-01-02');
    const panel=await page('painel',{get_vod_streams:[{name:'Teste',stream_id:1}]},local);
    assert.equal(panel.doc['.wd-account'].strong.textContent,'PlayNow');
    assert.equal(panel.doc['.wd-account'].span.textContent,'Vencimento 02/01/2027');
    panel.run('efetuarLogout()');
    assert.equal(local.getItem('wdm_account'),null);
});
test('Data civil, segundos, milissegundos e vencimentos inválidos',async()=>{
    const {run}=await page('filmes');
    for(const n of [Date.UTC(2027,0,2,1),Date.UTC(2027,0,2,1)/1000])assert.equal(run('Wdm.dateLabel('+n+')'),'01/01/2027');
    assert.equal(run('Wdm.dateLabel("2027-01-02")'),'02/01/2027');
    for(const n of ['2027-02-30','0',null,'inválido'])assert.equal(run('Wdm.dateLabel('+JSON.stringify(n)+')'),'');
});
test('Troca de lista não conserva data nem histórico alheios',async()=>{
    const local=storage({...account});
    const first=await page('series',{},local);
    first.run('Wdm.remember({kind:"movie",id:"4",time:89})');
    local.setItem('iptv_provider','rextv');local.setItem('server','3');
    const other=await page('series',{auth:{ok:true,providerLabel:'RexTV',exp:null}},local);
    assert.equal(other.run('Wdm.history().length'),0);
    assert.equal(other.doc['.wd-account'].span.textContent,'Vencimento não informado');
    assert.equal(other.doc['.wd-account'].strong.textContent,'RexTV');
});
test('Primeiros itens disponíveis antes da recuperação das categorias, sem duplicar',async()=>{
    const {run}=await page('filmes');
    const state=await run('(async()=>{'+
      'let received=false; apiFetch=async(_,p)=>({ok:true,json:async()=>p.action==="cats"?[{category_id:1},{category_id:2}]:p.category_id?[{stream_id:2,category_id:2},{stream_id:1,category_id:1}]:[{stream_id:1,category_id:1}]});'+
      'const result=await loadCompleteCatalog("a","b","cats","items","stream_id",()=>{},v=>{if(v.items.length===1)received=true});'+
      'return [received,result.items.length,result.categories[1].count]})()');
    assert.deepEqual([...state],[true,2,1]);
});
test('Canal seguinte e anterior na mesma tela, EPG e progresso',async()=>{
    const t=Math.floor(Date.now()/1000);
    const data={get_live_streams:[{name:'Um',stream_id:1,category_id:1},{name:'Dois',stream_id:2,category_id:1}],
        get_short_epg:{epg_listings:[{title:btoa('Show'),start_timestamp:t-60,stop_timestamp:t+60},{title:'Depois das 8',start_timestamp:t+60,stop_timestamp:t+800}]}};
    const catalog=await page('canais',data);
    await catalog.ids.grid.children[0].children[0].children[0].click();
    assert.equal(catalog.location.href,'ver_canal.html');
    const live=await page('ver_canal',data,catalog.local,catalog.session);
    await live.ids.next.click();
    assert.equal(live.ids['canal-nome'].textContent,'Dois');
    await live.timers[350]();
    assert.match(live.ids.now.textContent,/Show/);
    assert.match(live.ids.later.textContent,/Depois/);
    assert.ok(live.ids.elapsed.value>0 && live.ids.elapsed.value<1);
    await live.ids.prev.click();
    assert.equal(live.ids['canal-nome'].textContent,'Um');
});
test('Filme abre detalhes, toca só ao clicar e permite retomar',async()=>{
    const m={name:'Filme',plot:'Sinopse',genre:'Ação',cast:'Elenco',rating:8};
    const data={get_vod_streams:[{...m,stream_id:8,category_id:1}],get_vod_info:{info:m,movie_data:{container_extension:'mp4'}}};
    const {ids,local,location}=await page('filmes',data);
    await ids.grid.children[0].children[0].children[0].click();
    assert.equal(location.href,'ver_filme.html');
    const film=await page('ver_filme',data,local);
    const video=film.ids['movie-player'];
    assert.equal(video.src,undefined);
    assert.equal(film.ids.plot.textContent,m.plot);
    assert.equal(film.ids.meta.children.length,2);
    await film.ids.start.click();
    assert.match(video.src,/8\.mp4$/);
    video.currentTime=121;
    await video.emit('pause');
    const again=await page('ver_filme',data,local);
    await again.ids.resume.click();
    assert.equal(again.ids['movie-player'].currentTime,121);
    again.ids['movie-player'].onended();
    assert.equal(again.run('Wdm.history().length'),0);
});
test('Próximo episódio atravessa temporadas sem perder a lista',async()=>{
    const data={get_series:[{series_id:2,name:'Série',category_id:3}],
        get_series_info:{info:{name:'Série'},episodes:{1:[{id:20,episode_num:1}],2:[{id:30,episode_num:1}]}}};
    const list=await page('series',data);
    await list.ids.grid.children[0].children[0].children[0].click();
    const {ids}=await page('ver_serie',data,list.local);
    await ids.eps.children[0].click();
    assert.match(ids['serie-player'].src,/20\.mp4$/);
    await ids.nextEp.click();
    assert.match(ids['serie-player'].src,/30\.mp4$/);
    assert.equal(ids.nextEp.hidden,true);
    assert.equal(ids.eps.children.length,1);
});

test('Cache exibe somente a mesma conta e não grava links de reprodução',async()=>{
    const {run}=await page('filmes');
    const result=await run('(async()=>{'+
      'let stored;const req=result=>{const r={result};queueMicrotask(()=>r.onsuccess());return r};'+
      'const mock={transaction:()=>({objectStore:()=>({put:v=>stored=v,get:()=>req(stored)})}),close(){}};'+
      'globalThis.indexedDB={open:()=>req(mock)};'+
      'await catalogCache("x",{items:[{stream_id:10,name:"Teste",direct_source:"privado",password:"privado"}],categories:[]});'+
      'const saved=await catalogCache("x");const fields=Object.keys(saved.items[0]);stored.scope="outra";'+
      'return [fields.join(","),await catalogCache("x")]})()');
    assert.deepEqual([...result],['name,stream_id',undefined]);
});

test('Favoritos continuam disponíveis na busca sem acentos',async()=>{
    const data={get_vod_streams:[{name:'Ação',stream_id:20,category_id:1},{name:'Drama',stream_id:30,category_id:1}]};
    const film=await page('filmes',data);
    film.ids.search.value='acao';
    film.run('buscar()');
    const cards=film.ids.grid.children[0].children[0].children;
    assert.equal(cards.length,1);
    await cards[0].children[0].click();
    assert.equal(film.run('JSON.parse(localStorage.getItem("wdm_favorites_v1:"+JSON.stringify(["playnow","demo","0","filmes.html"])))[0].stream_id'),20);
});

test('Canais: 982 na consulta geral, 1.100 após conferir categorias parcialmente preenchidas',async()=>{
    const all=Array.from({length:1100},(_,i)=>({stream_id:i+1,category_id:1+i%5,name:'Canal '+(i+1)}));
    const data={
        get_live_categories:Array.from({length:5},(_,i)=>({category_id:i+1,category_name:'Grupo '+(i+1)})),
        get_live_streams:q=>q.has('category_id') ? all.filter(c=>c.category_id===Number(q.get('category_id'))) : all.slice(0,982)
    };
    const list=await page('canais',data);
    assert.equal(list.run('todosCanais.length'),1100);
    assert.equal(list.run('categorias.every(c=>c.count===220)'),true);
    list.ids.search.value='Canal 1100';
    list.run('buscar()');
    assert.equal(list.ids.grid.children[0].children[0].children.length,1);
});
test('Canais: mesmo ID em dois grupos aparece nos dois e uma só vez em Todos',async()=>{
    const a={name:'A',stream_id:8,category_id:1};
    const b={...a,category_id:2};
    const list=await page('canais',{
        get_live_categories:[{category_id:1,category_name:'Grupo'},{category_id:2,category_name:'Adultos'}],
        get_live_streams:q=>q.get('category_id')==='2'?[b]:[a]
    });
    assert.equal(list.run('todosCanais.length'),1);
    assert.equal(list.run('categorias.find(c=>c.category_name==="Adultos").count'),1);
    list.run('selectCat("2")');
    assert.equal(list.ids.grid.children[0].children[0].children.length,1);
});

test('Canais: falha em uma categoria não apaga a lista nem passa como verificada',async()=>{
    const panel=await page('canais',{
        get_live_categories:[{category_id:'1',category_name:'Notícias'},{category_id:2,category_name:'Adultos'}],
        get_live_streams:q=>q.get('category_id')==='2'?{error:'indisponível'}:[{stream_id:30,category_id:1,name:'Canal 30'}]
    });
    assert.equal(panel.run('todosCanais.length'),1);
    assert.match(panel.run('catalogStatus.textContent'),/parcial/);
    assert.match(panel.ids.channelStats.textContent,/conferir: Adultos/);
});

test('Canais: categoria vazia, canal em vários grupos, item inválido e mesma conta em todas as consultas',async()=>{
    const requests=[];
    const panel=await page('canais',{
        get_live_categories:[{category_id:4},{category_id:5},{category_id:6,category_name:'Vazia'}],
        get_live_streams:q=>{
            requests.push(q);
            return q.has('category_id')?[]:[{stream_id:'31',category_ids:[4,5],name:'Canal 31'},null];
        }
    });
    assert.equal(panel.run('todosCanais.length'),1);
    assert.equal(panel.run('categorias.filter(c=>c.count===1).length'),2);
    assert.match(panel.ids.channelStats.textContent,/Sem canais retornados: Vazia/);
    assert.match(panel.ids.channelStats.textContent,/inválido/);
    assert.equal(requests.length,4);
    assert.ok(requests.every(q=>q.get('server')==='0'&&q.get('username')==='demo'&&!q.has('limit')));
});

test('Canais: a conferência manual substitui a anterior mesmo com respostas fora de ordem',async()=>{
    const panel=await page('canais');
    await panel.run('(async()=>{'+
      'let release; const delayed = new Promise(resolve=>{release=resolve});'+
      'let runs=0; fetch=async url=>{if(url.includes("get_live_categories"))return {ok:true,json:async()=>[]};'+
      'runs++;const old=runs===1;if(old)await delayed;return {ok:true,json:async()=>[{stream_id:old?10:20,name:"Teste"}]}};'+
      'const first=init(true);await init(true);release();await first;})()');
    assert.equal(panel.run('todosCanais[0].stream_id'),20);
});

test('Assistir mais tarde separa filme e série com o mesmo ID e abre a ficha sem tocar', async()=>{
    const local=storage({...account,chosen_stream_id:'22',chosen_serie_id:'22'});
    const data={get_vod_info:{info:{name:'Filme A',movie_image:'https://example.org/a.jpg'}},
        get_series_info:{info:{name:'Série B'},episodes:[{id:12}]},get_vod_streams:[{name:'Filme A',stream_id:22}]};
    const film=await page('ver_filme',data,local);
    await film.ids.saveLater.click();
    assert.equal(film.ids['movie-player'].src,undefined);
    assert.match(film.ids.saveLater.textContent,/Salvo/);
    const series=await page('ver_serie',data,local);
    await series.ids.saveLater.click();
    const home=await page('painel',data,local);
    assert.equal(home.ids.laterCount.textContent,'2');
    assert.equal(home.ids.laterShelf.hidden,false);
    assert.equal(home.run('Wdm.history().length'),0);
    await home.ids.laterList.children[0].children[0].click();
    assert.equal(home.location.href,'ver_serie.html');
    await home.ids.laterList.children[0].children[1].click();
    assert.equal(home.ids.laterCount.textContent,'1');
    await home.ids.laterList.children[0].children[0].click();
    assert.equal(home.location.href,'ver_filme.html');
    const again=await page('ver_filme',data,local);
    assert.match(again.ids.saveLater.textContent,/Salvo/);
    await again.ids.saveLater.click();
    assert.equal((await page('painel',data,local)).ids.laterShelf.hidden,true);
});
test('Assistir mais tarde separa as contas e não altera favoritos ou histórico',async()=>{
    const local=storage({...account,chosen_stream_id:'17',favoritos:'[1]'});
    const data={get_vod_info:{info:{name:'Teste'}}, get_vod_streams:[{stream_id:'17'}]};
    const film=await page('ver_filme',data,local);
    await film.ids.saveLater.click();
    assert.equal(local.getItem('favoritos'),'[1]');
    assert.equal(film.run('Wdm.history().length'),0);
    local.setItem('username','outro');
    assert.equal((await page('painel',data,local)).ids.laterShelf.hidden,true);
    local.setItem('username','demo');
    assert.equal((await page('painel',data,local)).ids.laterCount.textContent,'1');
});
test('Assistir mais tarde avisa se não conseguiu salvar',async()=>{
    const local=storage({...account,chosen_stream_id:'17'});
    const film=await page('ver_filme',{get_vod_info:{info:{name:'Filme'}}},local);
    local.setItem=()=>{throw Error('sem espaço')};
    await film.ids.saveLater.click();
    assert.match(film.ids.laterNotice.textContent,/armazenamento/);
    assert.doesNotMatch(film.ids.saveLater.textContent,/Salvo/);
});

test('A tela inicial só cria capas para a seleção de 2026 e abre a ficha',async()=>{
    const shelf={shelf:'releases-2026',items:[
        {stream_id:'71',name:'Novo',year:2026,stream_icon:'https://example.org/novo.jpg'},
        {stream_id:'72',name:'Velho',year:2025,stream_icon:'https://example.org/velho.jpg'}
    ]};
    const panel=await page('painel',{wdm_releases_2026:shelf});
    assert.equal(panel.ids.releases2026.hidden,false);
    assert.equal(panel.ids.carouselTrack.children.length,1);
    const card=panel.ids.carouselTrack.children[0];
    assert.equal(card.children[0].src,'https://example.org/novo.jpg');
    await card.click();
    assert.equal(panel.local.getItem('chosen_stream_id'),'71');
    assert.equal(panel.location.href,'ver_filme.html');
});
test('A vitrine não volta aos últimos adicionados quando a consulta falha',async()=>{
    for (const value of [{error:true},[{stream_id:'2',name:'Outro título',year:2026}],{shelf:'releases-2026',items:[]}]) {
        const panel=await page('painel',{wdm_releases_2026:value});
        assert.equal(panel.ids.carouselTrack.children.length,0);
    }
});

test('Continuar assistindo: X remove só o filme, preserva a série, o progresso e as demais listas',async()=>{
    const local=storage({...account,chosen_stream_id:'31',favoritos:'[31]'});
    const page1=await page('painel',{},local);
    page1.run('Wdm.remember({id:"31",kind:"series",title:"Série",episode:"T1 Ep2",time:20})');
    page1.run('Wdm.remember({id:"31",kind:"movie",title:"Filme",time:810})');
    const film=await page('ver_filme',{get_vod_info:{info:{name:'Filme'}}},local);
    await film.ids.saveLater.click();
    const panel=await page('painel',{},local);
    const shelf=panel.ids.watchList;
    assert.equal(shelf.children.length,2);
    await shelf.children[0].children[1].click();
    assert.equal(panel.location.href,undefined);
    assert.equal(shelf.children.length,1);
    assert.equal(shelf.children[0].children[0].children[0].textContent,'Série');
    const reload=await page('painel',{},local);
    assert.equal(reload.ids.watchList.children.length,1);
    assert.equal(reload.ids.laterCount.textContent,'1');
    assert.equal(local.getItem('favoritos'),'[31]');
    const details=await page('ver_filme',{get_vod_info:{info:{name:'Filme'}}},local);
    assert.match(details.ids.resume.textContent,/00:13:30/);
    await panel.ids.watchUndo.click();
    assert.equal(shelf.children.length,2);
    await shelf.children[0].children[0].click();
    assert.equal(panel.location.href,'ver_filme.html');
});
test('Último item: desfazer continua acessível, expira e assistir novamente restaura o título',async()=>{
    const local=storage({...account});
    const start=await page('painel',{},local);
    start.run('Wdm.remember({id:"1",kind:"movie",title:"Único",time:77})');
    const {ids,timers,run}=await page('painel',{},local);
    await ids.watchList.children[0].children[1].click();
    assert.equal(ids.watchList.parentElement.hidden,true);
    assert.equal(ids.watchFeedback.hidden,false);
    assert.equal(ids.watchUndo.hidden,false);
    await ids.watchUndo.click();
    assert.equal(ids.watchList.parentElement.hidden,false);
    await ids.watchList.children[0].children[1].click();
    timers[10000]();
    assert.equal(ids.watchFeedback.hidden,true);
    run('Wdm.remember({id:"1",kind:"movie",title:"Único",time:89})');
    assert.equal((await page('painel',{},local)).ids.watchList.children.length,1);
});
test('Falha de gravação não remove título nem apresenta confirmação enganosa',async()=>{
    const local=storage({...account});
    const first=await page('painel',{},local);
    first.run('Wdm.remember({id:"1",kind:"series",title:"Série",time:88})');
    const panel=await page('painel',{},local);
    local.setItem=()=>{throw new Error('cheio')};
    await panel.ids.watchList.children[0].children[1].click();
    assert.match(panel.ids.watchNotice.textContent,/Não foi possível/);
    assert.equal(panel.ids.watchList.children.length,1);
    assert.equal(panel.ids.watchUndo.hidden,true);
});
