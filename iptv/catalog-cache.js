// Uma cópia por seção, sem credenciais nem links de reprodução.
async function catalogCache(section, payload) {
    const scope = Wdm.scope;
    let db;
    try {
        db = await new Promise((resolve, reject) => {
            const req = indexedDB.open('wdm-list-v1', 1);
            req.onupgradeneeded = () => req.result.createObjectStore('catalogs');
            req.onsuccess = () => resolve(req.result);
            req.onerror = () => reject(req.error);
        });
        const key = section;
        if (payload) {
            const keep = (row,fields) => Object.fromEntries(fields.filter(k => row[k] != null).map(k => [k,row[k]]));
            const items = payload.items.map(row => keep(row, [
                'category_id','category_ids','name','year','stream_id','series_id','cover','stream_icon','container_extension'
            ]));
            const categories = payload.categories.map(row => keep(row,['category_id','category_name','count']));
            db.transaction('catalogs','readwrite').objectStore('catalogs').put({scope,at:Date.now(),items,categories,summary:payload.summary},key);
            return;
        }
        const saved = await new Promise((resolve,reject) => {
            const req = db.transaction('catalogs').objectStore('catalogs').get(key);
            req.onsuccess = () => resolve(req.result);
            req.onerror = () => reject(req.error);
        });
        if (saved?.scope === scope && Date.now() - saved.at < 24*3600*1000) return saved;
    } catch { /* A rede continua funcionando mesmo sem cache. */ }
    finally { db?.close(); }
}

async function updateCatalog(categoryAction, itemAction, idField, display, force) {
    if (precisaLogin()) { location.replace('player.html'); return; }
    const request = ++catalogRequest;
    const {user,pass} = getCred();
    const active = () => request === catalogRequest;
    let fresh = false;
    let visible = false;
    let first;
    function paint(result, source) {
        if (!active()) return;
        if (source === 'network') fresh = true;
        visible = true;
        const sameItems = first && first.length === result.items.length && first[0] === result.items[0];
        first = result.items;
        display(result, sameItems);
    }
    catalogMessage('Carregando catálogo…');
    if (!force) catalogCache(itemAction).then(saved => {
        if (!saved || !active() || fresh) return;
        paint(saved, 'cache');
        catalogMessage('Catálogo salvo · atualizando…');
    });
    try {
        const result = await loadCompleteCatalog(user,pass,categoryAction,itemAction,idField,
            (count,done,total) => {
                if (active() && total) catalogMessage(count.toLocaleString('pt-BR')+' itens · conferindo '+done+'/'+total);
            },
            part => {
                if (!active() || (visible && !part.categories.length)) return;
                paint(part, 'network');
            });
        if (!active()) return;
        paint(result, 'network');
        catalogMessage(result.items.length.toLocaleString('pt-BR')+' itens · '+result.categories.length+' categorias'+
            (result.warnings.length ? ' · lista parcial, tente atualizar' : ''));
        if (result.items.length && !result.warnings.length) catalogCache(itemAction, result);
    } catch {
        if (active()) catalogMessage(visible ? 'Sem atualização · exibindo a última lista' : 'Falha ao carregar. Toque em ⟳ para tentar de novo.');
    }
}
