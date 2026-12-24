(() => {
    const $ = id => document.getElementById(id);
    const {el,clock} = Wdm;
    const film = !!$('movie-player');
    const kind = film ? 'movie' : 'series';
    const video = $('movie-player') || $('serie-player');
    const id = localStorage.getItem(film ? 'chosen_stream_id' : 'chosen_serie_id');
    if (precisaLogin()) { location.replace('player.html'); return; }
    if (!id) { location.replace(film ? 'filmes.html' : 'series.html'); return; }
    const saved = Wdm.history().find(row => row.kind === kind && row.id === id);
    let active, episodes = [], lastUpdate = 0;
    const label = ep => 'T' + ep.season + ' · Ep ' + ep.episode_num;
    function storePosition() {
        if (!active || video.ended || video.currentTime < 5 || !Number.isFinite(video.currentTime)) return;
        Wdm.remember({...active,time:Math.floor(video.currentTime)});
        lastUpdate = Date.now();
    }
    video.addEventListener('timeupdate', () => {
        if (Date.now() - lastUpdate > 8000) storePosition();
    });
    video.addEventListener('pause', storePosition);
    window.addEventListener('pagehide', storePosition);
    video.onended = () => {
        if (active) Wdm.remember(active,true);
        active = null;
        $('resume').hidden = true;
    };
    video.onerror = () => { $('playStatus').textContent = 'Não foi possível reproduzir este vídeo. Confira a conexão ou tente outro título.'; };
    function play(ep, time = 0) {
        storePosition();
        const entry = { id,kind,title:$('title').textContent,episode:film ? '' : label(ep),epId:film ? '' : String(ep.id) };
        active = null;
        $('resume').hidden = true;
        $('playStatus').textContent = '';
        $('playingTitle').textContent = film ? entry.title : label(ep) + ' · ' + (ep.title || entry.title);
        video.onloadedmetadata = () => {
            active = entry;
            if (time > 0 && (!Number.isFinite(video.duration) || time < video.duration)) video.currentTime = time;
        };
        video.src = film ? vodUrl(id,ep.container_extension) : serieUrl(id,ep.id,ep.container_extension);
        video.style.display = 'block';
        if (!film) {
            const next = episodes[episodes.indexOf(ep) + 1];
            $('nextEp').hidden = !next;
            $('nextEp').onclick = () => { if (next) play(next); };
            seasonList(ep.season,ep.id);
        }
        video.play().catch(error => {
            if (error.name === 'NotAllowedError') $('playStatus').textContent = 'Use o botão de reprodução do vídeo para iniciar.';
        });
        video.scrollIntoView({block:'center',behavior:'smooth'});
    }
    function seasonList(season, current) {
        for (const b of $('temporadas').children) b.classList.toggle('ativo', b.dataset.season === season);
        $('eps').replaceChildren();
        for (const ep of episodes.filter(x => x.season === season)) {
            const b = el('button','ep', 'Ep ' + ep.episode_num + (ep.title ? ' · ' + ep.title : ''));
            b.classList.toggle('selected',String(ep.id) === String(current));
            b.onclick = () => play(ep);
            $('eps').append(b);
        }
    }
    function parseEpisodes(raw) {
        const list = Array.isArray(raw) ? raw : Object.entries(raw || {}).flatMap(([season,items]) =>
            Array.isArray(items) ? items.map(ep => ({...ep,season:ep?.season ?? season})) : []);
        return list.filter(ep => ep?.id != null)
            .map((ep,i) => ({...ep,season:String(ep.season ?? 1),episode_num:ep.episode_num ?? (i+1)}))
            .sort((a,b) => a.season.localeCompare(b.season,'pt-BR',{numeric:true}) || Number(a.episode_num)-Number(b.episode_num));
    }
    function details(info) {
        $('title').textContent = info.name || info.title || (film ? 'Filme' : 'Série');
        $('plot').textContent = info.plot || info.description || 'Sinopse não disponível.';
        const image = info.movie_image || info.cover || info.stream_icon;
        if (image) {
            $('poster').onerror = () => { $('poster').parentElement.hidden = true; };
            $('poster').src = image;
            $('poster').alt = $('title').textContent;
        } else $('poster').parentElement.hidden = true;
        const year = info.year || String(info.releasedate || info.releaseDate || '').match(/\b(?:19|20)\d{2}\b/)?.[0];
        const duration = info.duration || (Number(info.duration_secs) > 0 && Math.round(info.duration_secs/60)+' min') ||
            (Number(info.episode_run_time)>0 && info.episode_run_time+' min/ep');
        if (typeof WatchLater !== "undefined") WatchLater.bind({kind,id,title:$('title').textContent,year,image});
        const age = info.age_rating || info.certification || info.mpaa_rating || info.age;
        const stars = Number(info.rating) || (Number(info.rating_5based) * 2);
        for (const value of [year,info.genre,duration,age && 'Classificação '+age,
            stars > 0 && stars <= 10 && '★ '+stars.toLocaleString('pt-BR',{maximumFractionDigits:1})+'/10']) {
            if (value) $('meta').append(el('span','',value));
        }
        for (const [name,value] of [['Direção',info.director],['Elenco',info.cast || info.actors]]) {
            if (value) {
                const row = el('p','credit');
                row.append(el('strong','',name+' · '),document.createTextNode(value));
                $('credits').append(row);
            }
        }
    }
    async function load() {
        const {user,pass} = getCred();
        const params = film ? {action:'get_vod_info',vod_id:id} : {action:'get_series_info',series_id:id};
        const data = await api('mcp',{username:user,password:pass,...params});
        if (!data?.info && !data?.movie_data) {
            $('title').textContent = 'Detalhes indisponíveis';
            $('plot').textContent = 'Tente novamente em instantes.';
            $('retry').hidden = false;
            $('poster').parentElement.hidden = true;
            return;
        }
        details({...data.movie_data,...data.info});
        let resumeItem;
        if (film) {
            resumeItem = data.movie_data || data.info;
            $('start').hidden = false;
            $('start').textContent = saved ? 'Assistir do início' : '▶ Assistir';
            $('start').onclick = () => play(resumeItem);
        } else {
            episodes = parseEpisodes(data.episodes);
            if (!episodes.length) episodes = parseEpisodes(data.info?.episodes);
            if (!episodes.length) { $('playStatus').textContent = 'A lista não enviou os episódios desta série.'; return; }
            for (const num of new Set(episodes.map(ep => ep.season))) {
                const b = el('button','temp-btn','Temporada '+num);
                b.dataset.season = num;
                b.onclick = () => seasonList(num,active?.epId);
                $('temporadas').append(b);
            }
            resumeItem = episodes.find(ep => String(ep.id) === saved?.epId);
            seasonList(resumeItem?.season ?? episodes[0].season,resumeItem?.id);
        }
        if (saved && resumeItem) {
            $('resume').hidden = false;
            $('resume').textContent = '▶ Continuar '+ (saved.episode || '')+' · '+clock(saved.time);
            $('resume').onclick = () => play(resumeItem,saved.time);
        }
    }
    load();
})();
