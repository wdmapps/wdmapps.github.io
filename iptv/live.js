(() => {
    const $ = id => document.getElementById(id);
    if (!canal || precisaLogin()) { iniciar(); return; }
    let zap;
    try { zap = JSON.parse(sessionStorage.getItem('wdm_zap')); } catch {}
    const list = zap?.scope === Wdm.scope && Array.isArray(zap.list) ? zap.list : [];
    let index = list.findIndex(row => String(row[0]) === String(canal.stream_id));
    const enabled = list.length > 1 && index >= 0;
    $('prev').hidden = $('next').hidden = !enabled;
    function step(direction) {
        if (!enabled) return;
        clearTimeout(timerReconexao);
        falhas = 0;
        index = (index + direction + list.length) % list.length;
        const [stream_id,name] = list[index];
        canal = {stream_id,name};
        Wdm.save('canal_atual',canal);
        tune();
    }
    $('prev').onclick = () => step(-1);
    $('next').onclick = () => step(1);
    document.addEventListener('keydown', event => {
        if (event.repeat || event.altKey || event.ctrlKey || event.metaKey || event.target === video) return;
        if (['ChannelUp','PageUp','ChannelDown','PageDown'].includes(event.key)) {
            event.preventDefault();
            step(event.key.endsWith('Up') ? 1 : -1);
        }
    });
    function decodeTitle(raw) {
        const title = String(raw || '').trim();
        if (!title) return 'Sem título';
        if (/^[a-z\d+/]{4,}={0,2}$/i.test(title)) {
            try {
                const bytes = Uint8Array.from(atob(title),c => c.charCodeAt(0));
                const text = new TextDecoder('utf-8',{fatal:true}).decode(bytes);
                if (text && !/[\x00-\x1f\x7f]/.test(text)) return text;
            } catch {}
        }
        return title;
    }
    function timestamp(value) {
        if (/^\d{10,13}$/.test(String(value))) return Number(value) * (Number(value)<1e11 ? 1000 : 1);
        return Date.parse(String(value || '').replace(' ','T'));
    }
    let guide = [], guideId = 0, guideTimer;
    function showGuide() {
        const now = Date.now();
        const current = guide.find(p => p.start <= now && now < p.end);
        const next = guide.find(p => p.start >= (current?.end || now));
        const time = ms => new Date(ms).toLocaleTimeString('pt-BR',{hour:'2-digit',minute:'2-digit'});
        $('now').textContent = current ? 'Agora · '+current.title+' · '+time(current.start)+' – '+time(current.end) : 'Programação atual indisponível';
        $('later').textContent = next ? 'A seguir · '+time(next.start)+' · '+next.title : '';
        $('elapsed').hidden = !current;
        if (current) $('elapsed').value = (now-current.start)/(current.end-current.start);
    }
    async function fetchGuide() {
        const request = ++guideId;
        const {user,pass} = getCred();
        const data = await api('mcp',{username:user,password:pass,action:'get_short_epg',stream_id:canal.stream_id});
        if (request !== guideId) return;
        const rows = Array.isArray(data?.epg_listings) ? data.epg_listings : [];
        guide = rows.filter(Boolean).map(p => ({
            title:decodeTitle(p.title), start:timestamp(p.start_timestamp || p.start),
            end:timestamp(p.stop_timestamp || p.end_timestamp || p.end || p.stop)
        })).filter(p => p.end > p.start).sort((a,b) => a.start-b.start);
        showGuide();
    }
    let stalls = 0, rate = '', lastBytes, lastTime;
    function tune() {
        guideId++;
        guide = [];
        clearTimeout(guideTimer);
        $('now').textContent = 'Consultando programação…';
        $('elapsed').hidden = true;
        $('later').textContent = '';
        $('quality').textContent = 'Aguardando vídeo…';
        stalls = 0; rate = ''; lastBytes = undefined;
        iniciar();
        guideTimer = setTimeout(fetchGuide,350);
    }
    video.addEventListener('waiting', () => { if (video.currentTime > 0 && !video.seeking) stalls++; });
    function quality() {
        const bytes = video.webkitVideoDecodedByteCount;
        const now = performance.now();
        if (bytes > 0 && lastBytes > 0 && bytes > lastBytes && now > lastTime)
            rate = ((bytes - lastBytes)*8/(now-lastTime)/1000).toFixed(1).replace('.',',')+' Mb/s de vídeo (estimativa)';
        lastBytes = bytes; lastTime = now;
        const state = video.paused ? 'Pausado' : video.readyState < 3 ? 'Carregando' : 'Reproduzindo';
        const size = video.videoWidth ? video.videoWidth+' × '+video.videoHeight : '';
        const bitrate = rate || (hls?.levels?.[hls.currentLevel]?.bitrate ?
            (hls.levels[hls.currentLevel].bitrate/1e6).toFixed(1)+' Mb/s (perfil)' : 'Taxa indisponível');
        $('quality').textContent = [size,state,bitrate,'Interrupções: '+stalls].filter(Boolean).join(' · ');
    }
    setInterval(quality,3000);
    setInterval(showGuide,30000);
    setInterval(() => { if (!document.hidden) fetchGuide(); },300000);
    tune();
})();
