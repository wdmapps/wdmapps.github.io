// Lista local independente do histórico e dos favoritos.
const WatchLater = (() => {
    const key = 'wdm_later_v1:' + Wdm.scope;
    const $ = id => document.getElementById(id);
    const shelf = $('laterShelf'), toggle = $('saveLater'), notice = $('laterNotice');
    let selected;
    const matches = (a,b) => a.kind === b.kind && a.id === b.id;
    function items() {
        const data = Wdm.read(key,[]);
        return Array.isArray(data) ? data.filter(row => row?.id && row.title &&
            (row.kind === 'movie' || row.kind === 'series')) : [];
    }
    function write(list) {
        try {
            localStorage.setItem(key,JSON.stringify(list));
            return true;
        } catch {
            notice.textContent = 'Não foi possível atualizar a lista. Confira o armazenamento do navegador.';
            return false;
        }
    }
    function remove(item) {
        if (!write(items().filter(row => !matches(row,item)))) return;
        render();
        notice.textContent = 'Removido de Assistir mais tarde.';
    }
    function render() {
        const list = items();
        if (selected && toggle) {
            const saved = list.some(row => matches(row,selected));
            toggle.hidden = false;
            toggle.setAttribute('aria-pressed', String(saved));
            toggle.textContent = saved ? '✓ Salvo para mais tarde' : '＋ Assistir mais tarde';
            toggle.title = saved ? 'Remover de Assistir mais tarde' : 'Salvar para assistir mais tarde';
        }
        if (!shelf) return;
        shelf.hidden = !list.length;
        $('laterCount').textContent = String(list.length);
        const rail = $('laterList');
        rail.replaceChildren();
        for (const row of list) {
            const card = Wdm.el('div','wd-later-card');
            const open = Wdm.el('button','wd-later-open');
            const label = row.kind === 'movie' ? 'Filme' : 'Série';
            const cover = Wdm.el('span','wd-later-cover',label);
            if (row.image && /^https:\/\//i.test(row.image)) {
                const img = Wdm.el('img');
                img.loading = 'lazy';
                img.alt = '';
                img.referrerPolicy = 'no-referrer';
                img.onerror = () => img.remove();
                img.src = row.image;
                cover.append(img);
            }
            const meta = Wdm.el('span','wd-later-meta');
            meta.append(Wdm.el('strong','',row.title), Wdm.el('span','',[label,row.year].filter(Boolean).join(' · ')));
            open.title = row.title;
            open.append(cover,meta);
            open.onclick = () => Wdm.open(row.kind,row.id);
            const del = Wdm.el('button','wd-later-remove','×');
            del.title = 'Remover de Assistir mais tarde';
            del.setAttribute('aria-label','Remover '+row.title+' de Assistir mais tarde');
            del.onclick = () => remove(row);
            card.append(open,del);
            rail.append(card);
        }
    }
    function bind({kind,id,title,year,image}) {
        if (!toggle) return;
        selected = {kind,id:String(id),title:String(title),year:year || ''};
        if (typeof image === 'string' && /^https:\/\/[^/?#@]+\/[^?#]*$/i.test(image)) selected.image = image;
        toggle.onclick = () => {
            const list = items();
            if (list.some(row => matches(row,selected))) return remove(selected);
            if (!write([selected,...list])) return;
            render();
            notice.textContent = 'Salvo em Assistir mais tarde na tela inicial.';
        };
        render();
    }
    function sync() { notice.textContent = ''; render(); }
    window.addEventListener('pageshow', e => { if (e.persisted) sync(); });
    window.addEventListener('storage', e => { if (e.key === key || e.key === null) sync(); });
    render();
    return {bind};
})();
