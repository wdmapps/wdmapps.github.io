// A resposta geral pode conter apenas parte dos canais de cada categoria.
// Confira os grupos informados para a mesma conta e DNS, sem bloquear a grade.
let liveRequest;
function belongsToChannelGroup(item, group) {
    return group === 'todos' || String(item.category_id ?? '') === String(group) ||
        item.category_ids?.includes(String(group));
}

async function updateLiveChannels(force, display) {
    if (precisaLogin()) { location.replace('player.html'); return; }
    liveRequest?.abort();
    const request = liveRequest = new AbortController();
    const {user,pass} = getCred();
    const server = getServer();
    const active = () => !request.signal.aborted && server === getServer() &&
        user === getCred().user && pass === getCred().pass;
    const section = 'live-checked-v1';
    const info = document.getElementById('channelReport');
    const report = document.getElementById('channelStats');
    const fmt = n => n.toLocaleString('pt-BR');
    const status = (n,extra) => catalogMessage(fmt(n)+' canais · '+extra);
    info.hidden = true;
    catalogMessage('Consultando canais…');
    if (!force) {
        const saved = await Promise.race([catalogCache(section),new Promise(resolve=>setTimeout(resolve,120))]);
        if (!active()) return;
        if (saved?.items?.length && Date.now()-saved.at < 3*60*1000 && saved.at <= Date.now()) {
            display(saved);
            status(saved.items.length,'conferidos recentemente · ⟳ para atualizar');
            report.textContent = saved.summary || '';
            info.hidden = !saved.summary;
            return;
        }
    }
    const groups = new Map(), channels = new Map(), failures = new Set();
    let invalid = 0;
    function group(id,name) {
        if (!groups.has(id)) groups.set(id,{category_id:id,category_name:name || (id ? 'Categoria '+id : 'Sem categoria'),count:0});
        const row = groups.get(id);
        if (name) row.category_name = name;
        return row;
    }
    function merge(rows, fallback) {
        for (const row of rows) {
            const key = String(row?.stream_id ?? '').trim();
            if (!key) { invalid++; continue; }
            let item = channels.get(key);
            if (!item) {
                item = {...row,category_ids:[]};
                channels.set(key,item);
            }
            const ids = new Set([row.category_id,...(Array.isArray(row.category_ids)?row.category_ids:[])]
                .filter(v => v != null && String(v).trim()).map(v=>String(v).trim()));
            if (!ids.size) ids.add(fallback || '');
            for (const id of ids) {
                if (item.category_ids.includes(id)) continue;
                item.category_ids.push(id);
                group(id).count++;
            }
        }
    }
    const snapshot = () => ({items:[...channels.values()],categories:[...groups.values()]});
    let stop = false;
    async function read(action, category) {
        if (!active()) throw new Error('Cancelado');
        const params = {username:user,password:pass,server,action};
        if (category != null) params.category_id = category;
        const controller = new AbortController();
        const abort = () => controller.abort();
        request.signal.addEventListener('abort',abort,{once:true});
        const timer = setTimeout(abort, category == null ? 60000 : 15000);
        try {
            const response = await fetch(apiUrl('mcp',params),{signal:controller.signal,cache:'no-store'});
            if ([401,403,429].includes(response.status)) stop = true;
            if (!response.ok) throw new Error('Falha ao consultar lista');
            const raw = await response.json();
            if (Array.isArray(raw)) return raw;
            if (raw && typeof raw === 'object' && !raw.error && Object.values(raw).every(x=>x && typeof x==='object' && !Array.isArray(x))) return Object.values(raw);
            throw new Error('Resposta inválida');
        } finally {
            clearTimeout(timer);
            request.signal.removeEventListener('abort',abort);
        }
    }

    let received = 0;
    const [categories,globalList] = await Promise.allSettled([
        read('get_live_categories'),
        read('get_live_streams').then(rows => {
            if (!active()) return;
            received = rows.length;
            merge(rows);
            if (channels.size) {
                display(snapshot());
                status(channels.size,'consultando categorias…');
            }
        })
    ]);
    if (!active()) return;
    if (categories.status === 'rejected' && globalList.status === 'rejected') {
        catalogMessage('Falha ao consultar canais. Toque em ⟳ para tentar novamente.');
        return;
    }
    const base = channels.size;
    const advertised = new Map();
    if (categories.status === 'fulfilled') {
        for (const row of categories.value) {
            const id = String(row?.category_id ?? '').trim();
            if (!id) { invalid++; continue; }
            group(id,row.category_name);
            advertised.set(id, Number(row.count));
        }
    }
    // Não inventar IDs de categoria nem sondar grupos que a operadora não listou.
    const order = [...advertised.keys()];
    order.sort((a,b) => groups.get(a).count - groups.get(b).count);
    display(snapshot());
    let next = 0, done = 0, consecutiveFailures = 0;
    let lastPaint = Date.now(), dirty = false;
    function progress() {
        if (order.length) status(channels.size,'conferindo '+done+'/'+order.length+' categorias');
    }
    progress();
    async function worker() {
        while (active() && !stop && next < order.length) {
            const id = order[next++];
            try {
                const rows = await read('get_live_streams',id);
                if (!active()) return;
                merge(rows,id);
                dirty = true;
                consecutiveFailures = 0;
            } catch {
                if (!active()) return;
                failures.add(id);
                if (++consecutiveFailures >= 3) stop = true;
            }
            done++;
            progress();
            if (dirty && Date.now()-lastPaint > 1200 && done < order.length) {
                display(snapshot());
                lastPaint = Date.now();
                dirty = false;
            }
        }
    }
    await Promise.all(Array.from({length:Math.min(2,order.length)},worker));
    if (!active()) return;
    for (const [id,expected] of advertised) if (expected > groups.get(id).count) failures.add(id);
    for (const id of order.slice(next)) failures.add(id);
    const incomplete = failures.size;
    const empty = order.filter(id => !failures.has(id) && !groups.get(id).count);
    const groupNames = ids => ids.map(id => groups.get(id).category_name).join(', ');
    const warnings = [];
    if (globalList.status === 'rejected') warnings.push('consulta geral indisponível');
    if (!order.length) warnings.push('sem categorias para conferir');
    if (incomplete) warnings.push('Não foi possível conferir: '+groupNames([...failures])+'.');
    if (invalid) warnings.push(invalid+' registro(s) inválido(s)');
    const added = channels.size - base;
    const summary = [
        'Consulta geral: '+fmt(received)+' registros, '+fmt(base)+' canais únicos.',
        'Por categoria: '+fmt(added)+' canais adicionais.',
        'Cada canal aparece uma vez em Todos e pode aparecer em vários grupos.',
        ...warnings,
        ...(empty.length ? ['Sem canais retornados: '+groupNames(empty)+'.'] : [])
    ].join(' ');
    const final = {...snapshot(),summary};
    display(final);
    status(channels.size,warnings.length ? 'conferência parcial · tente ⟳' :
        fmt(order.length)+' categorias conferidas'+(added ? ' · +'+fmt(added)+' canais' : ''));
    report.textContent = summary;
    info.hidden = false;
    if (!warnings.length && channels.size) catalogCache(section,final);
}
