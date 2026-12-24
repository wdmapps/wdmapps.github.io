// Identidade e preferências separadas por lista, conta e DNS.
const Wdm = (() => {
    const id = localStorage.getItem('iptv_provider') || 'playnow';
    const scope = JSON.stringify([id, getCred().user, getServer()]);
    const labels = { playnow:'PlayNow', rextv:'RexTV', alien:'Alien', slimtv:'SlimTV', solucoesdigital:'Soluções Digital' };
    function read(key, fallback = null) {
        try { return JSON.parse(localStorage.getItem(key)) ?? fallback; } catch { return fallback; }
    }
    function save(key, value) {
        try { localStorage.setItem(key, JSON.stringify(value)); } catch { /* armazenamento indisponível */ }
    }
    function dateLabel(raw) {
        const s = String(raw ?? '').trim();
        if (/^\d{9,10}$|^\d{12,13}$/.test(s)) {
            const date = new Date(Number(s) * (s.length <= 10 ? 1000 : 1));
            if (date.getUTCFullYear() < 2000 || date.getUTCFullYear() > 2200) return '';
            return date.toLocaleDateString('pt-BR', { timeZone:'America/Sao_Paulo' });
        }
        const iso = s.replace(/^(\d\d)\/(\d\d)\/(\d{4})$/, '$3-$2-$1');
        const parts = /^(20\d\d|21\d\d)-(\d\d)-(\d\d)(?:[T ][\d:.Z+-]+)?$/.exec(iso);
        if (!parts) return '';
        const day = new Date(iso.slice(0,10) + 'T00:00:00Z');
        if (isNaN(day) || day.toISOString().slice(0,10) !== iso.slice(0,10)) return '';
        if (iso.length > 10 && /Z$|[+-]\d\d:?\d\d$/.test(iso)) {
            const time = Date.parse(iso);
            return Number.isFinite(time) ? dateLabel(time) : '';
        }
        return [parts[3],parts[2],parts[1]].join('/');
    }
    const account = document.querySelector('.wd-account');
    function show(info, loading = false) {
        if (!account) return;
        const date = dateLabel(info?.exp);
        account.querySelector('strong').textContent = info?.name || labels[id] || id;
        account.querySelector('span').textContent = date ? 'Vencimento ' + date :
            loading ? 'Consultando vencimento…' : 'Vencimento não informado';
    }
    async function refresh() {
        if (!account || precisaLogin()) return;
        const old = read('wdm_account');
        const valid = old?.scope === scope ? old : null;
        const stale = !valid || Date.now() - valid.checked > 15 * 60 * 1000;
        show(valid, stale);
        if (!stale) return;
        const { user, pass } = getCred();
        const server = getServer();
        const data = await api('auth', { username:user, password:pass, provider:id, server });
        if (getCred().user !== user || getServer() !== server ||
            (localStorage.getItem('iptv_provider') || 'playnow') !== id) return;
        if (!data?.ok) { show({name:valid?.name}); return; }
        const updated = { scope, name:data.providerLabel || valid?.name || labels[id], exp:data.exp, checked:Date.now() };
        save('wdm_account', updated);
        show(updated);
    }
    function checkAccount() {
        if (JSON.stringify([localStorage.getItem('iptv_provider') || 'playnow', getCred().user, getServer()]) !== scope || precisaLogin()) {
            location.replace('player.html');
            return;
        }
        refresh();
    }
    if (account) {
        checkAccount();
        window.addEventListener('storage', event => {
            if (['username','iptv_provider','server','password'].includes(event.key)) checkAccount();
        });
        window.addEventListener('pageshow', event => { if (event.persisted) checkAccount(); });
        setInterval(() => { if (!document.hidden) checkAccount(); }, 16 * 60 * 1000);
    }
    function el(tag, className, text) {
        const node = document.createElement(tag);
        if (className) node.className = className;
        if (text != null) node.textContent = text;
        return node;
    }
    const historyKey = 'wdm_watch:' + scope;
    const history = () => read(historyKey, []);
    function remember(entry, remove = false) {
        const list = history().filter(row => row.kind !== entry.kind || row.id !== entry.id);
        if (!remove) list.unshift(entry);
        save(historyKey, list.slice(0,60));
    }
    function clock(seconds) {
        return [Math.floor(seconds / 3600), Math.floor(seconds / 60) % 60, Math.floor(seconds) % 60]
            .map(n => String(n).padStart(2,'0')).join(':');
    }
    function open(kind, value) {
        const movie = kind === 'movie';
        localStorage.setItem(movie ? 'chosen_stream_id' : 'chosen_serie_id', value);
        location.href = movie ? 'ver_filme.html' : 'ver_serie.html';
    }
    const shelf = document.getElementById('watchList');
    if (shelf) {
        const feedback = document.getElementById('watchFeedback');
        const notice = document.getElementById('watchNotice');
        const undo = document.getElementById('watchUndo');
        let timer;
        function clearNotice() {
            clearTimeout(timer);
            feedback.hidden = true;
            undo.hidden = true;
            undo.onclick = null;
            notice.textContent = '';
        }
        function inform(text, restore) {
            clearNotice();
            feedback.hidden = false;
            notice.textContent = text;
            undo.hidden = !restore;
            if (restore) {
                undo.onclick = restore;
                undo.focus?.({preventScroll:true});
            }
            timer = setTimeout(clearNotice, 10000);
        }
        // O X afeta somente a faixa. Se voltar a assistir, o próximo
        // progresso gravado por remember() substitui a marca de remoção.
        function setHidden(item, hidden) {
            const rows = history();
            const row = rows.find(r => r.kind === item.kind && r.id === item.id);
            if (!row || Boolean(row.hidden) === hidden) {
                clearNotice();
                renderShelf();
                return;
            }
            if (hidden) row.hidden = true;
            else delete row.hidden;
            try { localStorage.setItem(historyKey, JSON.stringify(rows)); }
            catch {
                inform('Não foi possível atualizar Continuar assistindo neste navegador.');
                return;
            }
            renderShelf();
            if (hidden) inform('“' + row.title + '” saiu de Continuar assistindo.', () => setHidden(item,false));
            else inform('“' + row.title + '” voltou à lista.');
        }
        function renderShelf() {
            const items = history().filter(item => !item.hidden).slice(0,8);
            shelf.parentElement.hidden = !items.length;
            const left = shelf.scrollLeft;
            shelf.replaceChildren();
            for (const item of items) {
                const card = el('div','wd-continue-card');
                const button = el('button','wd-continue');
                button.type = 'button';
                button.title = item.title;
                button.append(el('strong','',item.title),el('span','',(item.episode || 'Filme') + ' · ' + clock(item.time)));
                button.onclick = () => open(item.kind,item.id);
                const remove = el('button','wd-continue-remove','×');
                remove.type = 'button';
                remove.title = 'Remover de Continuar assistindo';
                remove.setAttribute('aria-label','Remover ' + item.title + ' de Continuar assistindo');
                remove.onclick = () => setHidden(item,true);
                card.append(button,remove);
                shelf.append(card);
            }
            shelf.scrollLeft = left;
        }
        renderShelf();
        window.addEventListener('pageshow', renderShelf);
        window.addEventListener('storage', event => {
            if (event.key === historyKey || event.key === null) renderShelf();
        });
    }
    return {scope,read,save,el,history,remember,open,clock,dateLabel};
})();
