import test from 'node:test';
import assert from 'node:assert/strict';

globalThis.Deno = { env: { get: () => undefined } };
const { handleRequest } = await import('./main.ts');
const originalFetch = globalThis.fetch;
test.afterEach(() => { globalThis.fetch = originalFetch; });
const request = (path) => handleRequest(new Request('https://proxy.example' + path));
const authData = { user_info: { auth: 1, status: 'Active', username: 'test-user' } };
const response = (data, url, options = {}) => {
    const res = new Response(typeof data === 'string' ? data : JSON.stringify(data), options);
    if (url) Object.defineProperty(res, 'url', { value: String(url) });
    return res;
};

test('Menu oferece os cinco serviços e seus DNS sem endereços no payload', async () => {
    const data = await (await request('/servers')).json();
    assert.deepEqual(data.providers.map((p) => [p.id, p.label, p.servers.length]), [['playnow', 'PlayNow', 3], ['rextv', 'RexTV', 12], ['alien', 'Alien', 2], ['slimtv', 'SlimTV', 3], ['solucoesdigital', 'Soluções Digital', 3]]);
    assert.deepEqual(data.providers[0].servers.map((s) => s.label), ['DNS 1', 'DNS 2', 'DNS 3']);
    assert.deepEqual(data.providers[1].servers.map((s) => s.label), [
        'Rex Max', 'Rex Plus', 'T-REX', 'RexTitanium', 'RexOn', 'RexX',
        'RexBoom', 'RexImperial', 'RexRaptor', 'RexPrestige', 'Rex Platinum', 'Rex Dracco',
    ]);
    assert.equal(JSON.stringify(data).includes('http://'), false);
});

test('PlayNow automático tenta somente os DNS da PlayNow', async () => {
    const calls = [];
    globalThis.fetch = async (url) => { calls.push(new URL(url).hostname); return response(calls.length < 3 ? {} : authData); };
    const result = await (await request('/auth?username=test&password=test&provider=playnow&server=auto')).json();
    assert.deepEqual(calls, ['dns1.prontonline.com', 'pnow.space', 'nowplay.sbs']);
    assert.equal(result.server, 2);
    assert.equal(result.provider, 'playnow');
});

test('RexTV automático percorre somente o pool RexTV', async () => {
    const expected = [
        'rexmax.sbs', 'rexplus.sbs', 't-rex.fun', 'rextitanium.site', 'rexon.fun',
        'rexx.sbs', 'rexboom.sbs', 'reximperial.lol', 'rexraptor.sbs', 'surohcdn.top', 'pltinun.fun', 'dracco.fun',
    ];
    const calls = [];
    globalThis.fetch = async (url) => {
        calls.push(new URL(url).hostname);
        return response(calls.length < expected.length ? {} : authData);
    };
    const result = await (await request('/auth?username=test&password=test&provider=rextv&server=auto')).json();
    assert.deepEqual(calls, expected);
    assert.equal(result.server, 22);
    assert.equal(result.provider, 'rextv');
});

test('Escolha manual nunca tenta outro DNS e rejeita índices/serviços incompatíveis', async () => {
    const calls = [];
    globalThis.fetch = async (url) => { calls.push(new URL(url).hostname); return response({}); };
    const result = await (await request('/auth?username=test&password=test&provider=playnow&server=1')).json();
    assert.equal(result.ok, false);
    assert.deepEqual(calls, ['pnow.space']);
    for (const query of ['provider=playnow&server=3', 'provider=rextv&server=0', 'provider=unknown&server=auto', 'server=-1', 'server=0garbage', 'server=99', 'server=']) {
        assert.equal((await request('/auth?username=test&password=test&' + query)).status, 400);
    }
    assert.equal(calls.length, 1);
});

test('Um login RexTV não muda o catálogo, as imagens ou as contagens de uma sessão PlayNow', async () => {
    const calls = [];
    globalThis.fetch = async (url) => {
        const target = new URL(url); calls.push(target);
        const action = target.searchParams.get('action');
        if (!action) return response(authData);
        if (action === 'get_vod_categories') return response([{ category_id: '7', cover: 'http://pnow.space/a.jpg' }]);
        return response([{ category_id: '7' }, { category_id: '7' }]);
    };
    await request('/auth?username=rex&password=test&provider=rextv&server=auto');
    const data = await (await request('/mcp?username=play&password=test&server=1&action=get_vod_categories&category_id=7')).json();
    assert.deepEqual(calls.slice(1).map((url) => url.hostname), ['pnow.space', 'pnow.space']);
    assert.equal(calls[1].searchParams.get('category_id'), '7');
    assert.equal(data[0].count, 2);
    assert.equal(data[0].cover, 'https://proxy.example/m/1/a.jpg');
});

test('Falha de catálogo ou mídia fixados não troca silenciosamente de serviço', async () => {
    const calls = [];
    globalThis.fetch = async (url) => { calls.push(new URL(url).hostname); return response('offline', undefined, { status: 503 }); };
    assert.equal((await request('/mcp?username=test&password=test&server=3&action=get_vod_streams')).status, 502);
    assert.equal((await request('/m/1/movie/user/pass/12.mp4')).status, 503);
    assert.deepEqual(calls, ['rexmax.sbs', 'pnow.space']);
    assert.equal((await request('/m/999/movie/user/pass/12.mp4')).status, 400);
});

test('Importação por link retorna a lista original e resolve redirects pela URL final', async () => {
    const original = '#EXTM3U\n#EXTINF:-1,Canal\n../live/1.m3u8';
    globalThis.fetch = async () => response(original, 'https://cdn.example/lists/all.m3u', { headers: { 'content-type': 'audio/x-mpegurl' } });
    const encoded = Buffer.from('http://video.example/get.php?username=test&password=test').toString('base64url');
    const result = await (await request('/m/0/x/' + encoded + '?playlist=1')).json();
    assert.equal(result.text, original);
    assert.equal(result.baseUrl, 'https://cdn.example/lists/all.m3u');
});

test('HLS externo reescreve variantes, chaves e segmentos relativos pelo proxy', async () => {
    const hls = '#EXTM3U\n#EXT-X-KEY:METHOD=AES-128,URI="key.bin?token=1"\n#EXTINF:8,\nsegment-without-extension?token=2\n//other.example/chunk.ts';
    globalThis.fetch = async () => response(hls, 'https://cdn.example/live/index.m3u8', { headers: { 'content-type': 'application/vnd.apple.mpegurl', 'content-length': String(hls.length) } });
    const encoded = Buffer.from('https://cdn.example/live/index.m3u8').toString('base64url');
    const res = await request('/m/2/x/' + encoded);
    const output = await res.text();
    for (const target of ['https://cdn.example/live/key.bin?token=1', 'https://cdn.example/live/segment-without-extension?token=2', 'https://other.example/chunk.ts']) {
        assert.ok(output.includes('/m/2/x/' + Buffer.from(target).toString('base64url')));
    }
    assert.equal(res.headers.get('content-length'), null);
});

test('Login informa o nome público e aceita as duas formas de vencimento', async () => {
    for (const [exp_ts, exp_date, expected] of [
        [1800000000, '1810000000', 1800000000], [null, '1810000000', '1810000000'],
        ['0', '2027-01-13', '2027-01-13'], [undefined, null, null],
        ['inválido', '0', null]
    ]) {
        globalThis.fetch = async () => response({ user_info: { ...authData.user_info, exp_ts, exp_date } });
        const data = await (await request('/auth?username=test&password=test&provider=playnow&server=0')).json();
        assert.equal(data.exp, expected);
        assert.equal(data.providerLabel, 'PlayNow');
    }
});
test('Catálogo progressivo não repete a consulta completa no proxy', async () => {
    for (const action of ['get_vod_categories', 'get_series_categories']) {
        const calls = [];
        globalThis.fetch = async url => { calls.push(new URL(url)); return response([{category_id: '1'}]); };
        await request('/mcp?username=test&password=test&server=0&counts=0&action=' + action);
        assert.equal(calls.length, 1);
        assert.equal(calls[0].searchParams.has('counts'), false);
    }
});

test('Vitrine filtra antes de limitar, mantém o servidor e não muda o catálogo normal', async()=>{
    const categories = [{category_id:1,category_name:'Adultos +18'}, {category_id:2,category_name:'Filmes | Comédia'}];
    const films = [
        ...Array.from({length:40},(_,i)=>({stream_id:300+i,category_id:1,name:'Restrito',year:'2026'})),
        ...Array.from({length:20},(_,i)=>({stream_id:i+1,category_id:2,name:'Título '+i,year:2026,is_adult:'0',stream_icon:'http://pnow.space/a.jpg'})),
        {stream_id:222,name:'Antigo',year:2023,category_id:2,added:'1798100000'}
    ];
    const calls=[];
    globalThis.fetch = async value=>{
        const url = new URL(value);
        calls.push(url);
        return response(url.searchParams.get('action')==='get_vod_categories'?categories:films);
    };
    const path='/mcp?username=test&password=test&server=1&action=';
    const res=await (await request(path+'wdm_releases_2026')).json();
    assert.equal(res.shelf,'releases-2026');
    assert.equal(res.items.length,15);
    assert.ok(res.items.every(i=>i.name.startsWith('Título') && i.year===2026 && i.stream_icon==='https://proxy.example/m/1/a.jpg'));
    assert.ok(calls.every(url=>url.hostname==='pnow.space'));
    assert.equal((await (await request(path+'get_vod_streams')).json()).length,films.length);
});
test('Vitrine prioriza a categoria de 2026, ordena por estreia e ignora conteúdo restrito ou incerto',async()=>{
    const {releases2026}=await import('./releases.ts');
    const groups=[
        {category_id:1,category_name:'Lançamentos 2026'},
        {category_id:2,category_name:'Adultos Only Fans'},
        {category_id:3,category_name:'Filmes',parent_id:2},
        {category_id:4,category_name:'Filmes'}
    ];
    const variants=[
        {name:'Cinema A',release_date:'2026-01-30'}, {name:'Cinema B',releasedate:'15/11/2026'},
        {name:'Cinema C'}, {name:'Restrito',is_adult:1}, {age_rating:'18'}, {category_id:3},
        {category_ids:[1,2]}, {category_id:90}, {name:'Antigo (2025)'}, {year:'2025'},
        {name:'Futuro',releaseDate:'2026-12-28'}, {name:'OnlyFans'}, {category_id:4},
        {name:'Adultos'}, {category_id:4,name:'Filme D (2026)'}, {stream_icon:'https://example.org/xxx/cover.jpg'},
        {name:'Inconsistente',year:2026,releaseDate:'2024-12-01'}, {category_id:null},
        {name:'Cinema E',is_adult:'false',category_id:4,year:'2026'}
    ];
    const items=await releases2026(async(action,category)=>{
        if(action==='get_vod_categories')return groups;
        assert.equal(category,'1');
        return variants.map((v,i)=>({stream_id:i+1,category_id:1,name:'Exemplo',...v}));
    },'2026-12-24');
    assert.deepEqual(items.map(i=>i.name),['Cinema B','Cinema A','Cinema C','Cinema E','Filme D (2026)']);
});
test('Vitrine vazia quando só há categorias adultas ou sem identificação',async()=>{
    const {releases2026}=await import('./releases.ts');
    for(const groups of [[],[{category_id:1,category_name:'Filmes +18'}],[{category_id:2,category_name:'Only Fans 2026'}],null]) {
        const items=await releases2026(async action=>{assert.equal(action,'get_vod_categories');return groups},'2026-12-24');
        assert.deepEqual(items,[]);
    }
});
