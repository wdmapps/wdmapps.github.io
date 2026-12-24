// Catálogos grandes: mantém TODOS os itens disponíveis, mas cria os cards em
// blocos conforme o usuário rola. Assim RexTV/PlayNow não são truncados e PCs
// antigos não precisam desenhar milhares de capas de uma vez.
(() => {
    const page = location.pathname.split('/').pop().toLowerCase();
    const supported = new Set(['canais.html', 'filmes.html', 'series.html']);
    if (!supported.has(page) || window.wdmCatalogInitialized) return;
    window.wdmCatalogInitialized = true;

    document.addEventListener('DOMContentLoaded', () => {
        const grid = document.getElementById('grid');
        const scroller = document.querySelector('.content-area');
        if (!grid || !scroller) return;

        const batchSize = page === 'canais.html' ? 240 : page === 'filmes.html' ? 180 : 160;
        let current = [];
        let shown = 0;
        let generation = 0;
        let favoritesMode = false;
        const idField = page === 'series.html' ? 'series_id' : 'stream_id';
        const storageKey = 'wdm_favorites_v1:' + JSON.stringify([
            localStorage.getItem('iptv_provider') || 'playnow',
            localStorage.getItem('username') || '',
            localStorage.getItem('server') || '0',
            page
        ]);
        function readList(key) {
            try {
                const value = JSON.parse(localStorage.getItem(key) || '[]');
                return Array.isArray(value) ? value.filter(x => x && x[idField] != null) : [];
            } catch { return []; }
        }
        let favorites = readList(storageKey);
        if (page === 'canais.html' && localStorage.getItem(storageKey) === null) {
            const legacy = readList('favoritos');
            if (legacy.length) {
                try {
                    localStorage.setItem(storageKey, JSON.stringify(legacy));
                    localStorage.removeItem('favoritos');
                    favorites = legacy;
                } catch { favorites = legacy; }
            }
        }
        const idOf = item => String(item[idField]);
        const favoriteIds = new Set(favorites.map(idOf));
        const style = document.createElement('style');
        style.textContent = `
            #wdmFavorites{display:block;width:100%;margin:8px 0;padding:10px 8px;border:1px solid #315477;border-radius:9px;background:#132a45;color:#eef6ff;font:inherit;font-weight:650;cursor:pointer;text-align:center}
            #wdmFavorites[aria-pressed=true]{background:#245780;border-color:#ffc94a;color:#ffd76a}
            .wdm-favorite-star{position:absolute;top:8px;right:8px;z-index:6;display:grid;place-items:center;width:40px;height:40px;border:1px solid #7891aa;border-radius:50%;background:rgba(6,14,26,.9);color:#fff;font-size:25px;line-height:1;cursor:pointer;padding:0}
            .wdm-favorite-star[aria-pressed=true]{color:#ffd34e;border-color:#ffd34e;background:#1e2530}
            .wdm-favorite-star:focus-visible,#wdmFavorites:focus-visible{outline:3px solid #57bfff;outline-offset:2px}
            #wdmFavoriteNotice{color:#a9bfd3;font-size:12px;min-height:1em;text-align:center;overflow-wrap:anywhere}
        `;
        document.head.appendChild(style);
        const cats = document.getElementById('cats');
        const oldButton = document.querySelector('button[onclick="renderizarEspecial(\'favoritos\')"]');
        const favoriteButton = oldButton || document.createElement('button');
        favoriteButton.id = 'wdmFavorites';
        favoriteButton.type = 'button';
        favoriteButton.removeAttribute('onclick');
        favoriteButton.setAttribute('aria-pressed', 'false');
        if (!oldButton) cats.before(favoriteButton);
        const notice = document.createElement('div');
        notice.id = 'wdmFavoriteNotice';
        notice.setAttribute('role', 'status');
        notice.setAttribute('aria-live', 'polite');
        favoriteButton.after(notice);
        let noticeTimer;
        function notify(message) {
            clearTimeout(noticeTimer);
            notice.textContent = message;
            noticeTimer = setTimeout(() => { notice.textContent = ''; }, 4000);
        }
        function updateFavoriteButton() {
            favoriteButton.textContent = '★ Favoritos (' + favorites.length + ')';
            favoriteButton.setAttribute('aria-pressed', String(favoritesMode));
        }
        function setStar(star, item) {
            const active = favoriteIds.has(idOf(item));
            star.textContent = active ? '★' : '☆';
            star.title = active ? 'Remover dos favoritos' : 'Adicionar aos favoritos';
            star.setAttribute('aria-label', star.title + ': ' + (item.name || 'Item'));
            star.setAttribute('aria-pressed', String(active));
        }
        function toggle(item) {
            if (!item || item[idField] == null) return;
            const id = idOf(item), active = favoriteIds.has(id);
            const snapshot = { [idField]: item[idField], name: item.name || '', category_id: item.category_id };
            for (const field of ['stream_icon','cover','year','stream_type','container_extension','tv_archive','tv_archive_duration','epg_channel_id']) {
                if (item[field] != null) snapshot[field] = item[field];
            }
            const next = active ? favorites.filter(x => idOf(x) !== id) : [...favorites, snapshot];
            try { localStorage.setItem(storageKey, JSON.stringify(next)); }
            catch { notify('Não foi possível salvar os favoritos neste navegador.'); return; }
            favorites = next;
            if (active) favoriteIds.delete(id); else favoriteIds.add(id);
            updateFavoriteButton();
            notify(active ? 'Removido dos favoritos.' : 'Adicionado aos favoritos.');
            if (favoritesMode) window.renderizar(favorites);
            else for (const star of grid.querySelectorAll('.wdm-favorite-star')) {
                if (star.dataset.favoriteId === id) setStar(star, item);
            }
        }
        function addStar(card, item) {
            if (item[idField] == null) return;
            const star = document.createElement('button');
            star.type = 'button';
            star.className = 'wdm-favorite-star';
            star.dataset.favoriteId = idOf(item);
            setStar(star, item);
            star.addEventListener('click', event => { event.stopPropagation(); toggle(item); });
            card.appendChild(star);
        }
        favoriteButton.addEventListener('click', () => {
            if (typeof precisaLogin === 'function' && precisaLogin()) return;
            window.wdmRecentes = false;
            favoritesMode = true;
            document.querySelectorAll('.cat-head').forEach(h => h.classList.remove('ativo'));
            document.getElementById('search').value = '';
            updateFavoriteButton();
            window.renderizar(favorites);
        });
        function leaveFavorites() {
            if (!favoritesMode) return;
            favoritesMode = false;
            document.getElementById('search').value = '';
            updateFavoriteButton();
        }
        cats.addEventListener('click', leaveFavorites, true);
        document.querySelector('.refresh-btn')?.addEventListener('click', leaveFavorites, true);
        document.querySelector('button[onclick="renderizarEspecial(\'recentes\')"]')?.addEventListener('click', leaveFavorites, true);
        updateFavoriteButton();

        let progress = document.getElementById('catalogProgress');
        if (!progress) {
            progress = document.createElement('div');
            progress.id = 'catalogProgress';
            progress.style.cssText = 'padding:16px 4px 6px;text-align:center;color:#94a3b8;font-size:12px;';
            scroller.appendChild(progress);
        }

        function updateSidebarTotal() {
            const totalEl = document.querySelector('#cats .cat-head:first-child .num');
            if (!totalEl) return;

            if (page === 'filmes.html' && typeof filmes !== 'undefined' && String(catAtiva) === '0') {
                totalEl.textContent = Number(filmes.length || 0).toLocaleString('pt-BR');
            } else if (page === 'series.html' && typeof series !== 'undefined' && String(catAtiva) === '0') {
                totalEl.textContent = Number(series.length || 0).toLocaleString('pt-BR');
            }
        }

        function makeImage(src, className) {
            if (!src) return null;
            const img = document.createElement('img');
            if (className) img.className = className;
            img.src = src;
            img.loading = 'lazy';
            img.referrerPolicy = 'no-referrer';
            img.alt = '';
            img.onerror = () => img.remove();
            return img;
        }

        function appendChannel(ch) {
            const card = document.createElement('div');
            card.tabIndex = 0;
            card.onkeydown = event => {
                if (event.target === card && event.key === 'Enter') card.click();
            };
            card.className = 'canal';

            addStar(card, ch);

            const image = makeImage(ch.stream_icon, 'art');
            if (image) card.appendChild(image);
            else {
                const fallback = document.createElement('div');
                fallback.className = 'art';
                fallback.style.cssText = 'display:flex;align-items:center;justify-content:center;font-size:3rem;';
                fallback.textContent = '📺';
                card.appendChild(fallback);
            }

            const grad = document.createElement('div');
            grad.className = 'grad';
            const name = document.createElement('div');
            name.className = 'nome';
            name.textContent = ch.name || 'Canal';
            const info = document.createElement('div');
            info.className = 'info';
            const dot = document.createElement('span');
            dot.className = 'live-dot';
            info.append(dot, document.createTextNode('AO VIVO'));
            grad.append(name, info);
            card.appendChild(grad);
            card.addEventListener('click', () => openChannel(ch));
            grid.appendChild(card);
        }

        function openChannel(ch) {
            if (precisaLogin()) return;
            const start = current.findIndex(x => idOf(x) === idOf(ch));
            // Salva a seleção da busca, favoritos ou categoria desta aba.
            const rows = current.map(x => [x.stream_id,x.name]);
            const store = list => sessionStorage.setItem('wdm_zap', JSON.stringify({scope:Wdm.scope, list}));
            try { store(rows); } catch {
                try { store(rows.slice(Math.max(0,start-150),start+151)); } catch { sessionStorage.removeItem('wdm_zap'); }
            }
            localStorage.setItem('canal_atual', JSON.stringify(ch));
            location.href = 'ver_canal.html';
        }

        function appendMovie(f) {
            const card = document.createElement('div');
            card.tabIndex = 0;
            card.onkeydown = event => {
                if (event.target === card && event.key === 'Enter') card.click();
            };
            card.className = 'filme';
            addStar(card, f);
            const image = makeImage(f.stream_icon);
            if (image) card.appendChild(image);
            const grad = document.createElement('div');
            grad.className = 'grad';
            const name = document.createElement('div');
            name.className = 'nome';
            name.textContent = f.name || 'Filme';
            const year = document.createElement('div');
            year.className = 'ano';
            year.textContent = f.year || 'Filme';
            grad.append(name, year);
            card.appendChild(grad);
            const details = Wdm.el('button','wd-detail','Detalhes');
            details.onclick = event => { event.stopPropagation(); Wdm.open('movie',f.stream_id); };
            grad.append(details);
            card.addEventListener('click', () => Wdm.open('movie',f.stream_id));
            grid.appendChild(card);
        }

        function appendSeries(s) {
            const card = document.createElement('div');
            card.tabIndex = 0;
            card.onkeydown = event => {
                if (event.target === card && event.key === 'Enter') card.click();
            };
            card.className = 'serie';
            addStar(card, s);
            const image = makeImage(s.cover);
            if (image) card.appendChild(image);
            const grad = document.createElement('div');
            grad.className = 'grad';
            const name = document.createElement('div');
            name.className = 'nome';
            name.textContent = s.name || 'Série';
            const year = document.createElement('div');
            year.className = 'info';
            year.textContent = s.year || 'Série';
            grad.append(name, year);
            card.appendChild(grad);
            card.addEventListener('click', () => {
                localStorage.setItem('chosen_serie_id', s.series_id);
                location.href = 'ver_serie.html';
            });
            grid.appendChild(card);
        }

        const appendItem = page === 'canais.html' ? appendChannel : page === 'filmes.html' ? appendMovie : appendSeries;

        function normalizeSearch(value) {
            return String(value || '')
                .normalize('NFD')
                .replace(/[\u0300-\u036f]/g, '')
                .toLowerCase()
                .trim();
        }

        const more = document.createElement('button');
        more.type = 'button'; more.textContent = 'Carregar mais'; more.className = 'refresh-btn';
        more.style.cssText = 'display:block;margin:8px auto 16px;width:auto;padding:10px 20px;';
        more.hidden = true; more.style.display = 'none';
        scroller.appendChild(more);
        more.onclick = () => appendNext(generation);
        function updateProgress() {
            more.hidden = shown >= current.length;
            more.style.display = more.hidden ? 'none' : 'block';
            if (!current.length) {
                progress.textContent = '';
                return;
            }
            progress.textContent = shown < current.length
                ? `Mostrando ${shown.toLocaleString('pt-BR')} de ${current.length.toLocaleString('pt-BR')} · role para carregar mais`
                : `${current.length.toLocaleString('pt-BR')} itens carregados`;
        }

        function appendNext(expectedGeneration = generation) {
            if (expectedGeneration !== generation || shown >= current.length) return;
            const end = Math.min(shown + batchSize, current.length);
            const fragment = document.createDocumentFragment();
            const holder = document.createElement('div');
            holder.style.display = 'contents';
            fragment.appendChild(holder);

            // appendItem escreve no grid; durante o lote redirecionamos appendChild
            // para um fragmento para reduzir repaints em máquinas mais antigas.
            const originalAppend = grid.appendChild.bind(grid);
            grid.appendChild = (node) => holder.appendChild(node);
            try {
                for (let i = shown; i < end; i++) appendItem(current[i]);
            } finally {
                grid.appendChild = originalAppend;
            }
            grid.appendChild(fragment);
            shown = end;
            updateProgress();

            requestAnimationFrame(() => {
                if (expectedGeneration !== generation || shown >= current.length) return;
                if (scroller.scrollHeight <= scroller.clientHeight + 180) appendNext(expectedGeneration);
            });
        }

        window.renderizar = function renderizarCompleto(lista, preserve = false) {
            if (preserve && favoritesMode) return;
            if (preserve && shown && lista.length >= shown &&
                current.slice(0,shown).every((item,index) => item === lista[index])) {
                current = lista;
                updateProgress();
                if (shown < current.length && scroller.scrollTop + scroller.clientHeight >= scroller.scrollHeight - 700) appendNext();
                return;
            }
            generation++;
            const localGeneration = generation;
            if (favoritesMode) {
                const q = normalizeSearch(document.getElementById('search').value);
                current = favorites.filter(item => normalizeSearch(item.name).includes(q));
            } else current = Array.isArray(lista) ? lista : [];
            shown = 0;
            grid.replaceChildren();
            scroller.scrollTop = 0;
            updateSidebarTotal();

            if (!current.length) {
                const empty = document.createElement('p');
                empty.style.color = '#94a3b8';
                empty.textContent = favoritesMode ? (favorites.length ? 'Nenhum favorito corresponde à busca.' : 'Nenhum favorito ainda. Toque na estrela de um item para adicionar.') : page === 'canais.html' ? 'Nenhum canal encontrado.' : page === 'filmes.html' ? 'Nenhum filme encontrado.' : 'Nenhuma série encontrada.';
                grid.appendChild(empty);
                updateProgress();
                return;
            }
            appendNext(localGeneration);
        };

        // Retira também o corte da busca dos canais (antes limitava a 300).
        if (page === 'canais.html') {
            window.buscar = function buscarCatalogoCompleto(preserve = false) {
                const q = normalizeSearch(document.getElementById('search').value);
                window.renderizar((window.wdmRecentes ? Wdm.read('recentes',[]) : todosCanais).filter(ch => normalizeSearch(ch.name).includes(q) && (q || window.wdmRecentes || belongsToChannelGroup(ch,catAtiva))), preserve);
            };
        } else if (page === 'filmes.html') {
            window.buscar = function buscarCatalogoCompleto() {
                const q = normalizeSearch(document.getElementById('search').value);
                window.renderizar(filmes.filter(f => normalizeSearch(f.name).includes(q) && (q || String(catAtiva) === '0' || String(f.category_id??'') === String(catAtiva))));
            };
        } else {
            window.buscar = function buscarCatalogoCompleto() {
                const q = normalizeSearch(document.getElementById('search').value);
                window.renderizar(series.filter(s => normalizeSearch(s.name).includes(q) && (q || String(catAtiva) === '0' || String(s.category_id??'') === String(catAtiva))));
            };
        }

        scroller.addEventListener('scroll', () => {
            if (shown >= current.length) return;
            if (scroller.scrollTop + scroller.clientHeight >= scroller.scrollHeight - 700) appendNext(generation);
        }, { passive: true });

        if (new URLSearchParams(location.search).get('favoritos') === '1') favoriteButton.click();
    }, { once: true });
})();
