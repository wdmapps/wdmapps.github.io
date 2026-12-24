// api.js - helpers para falar com o Worker (servidor oculto)
const API = CONFIG.worker || "";

function apiUrl(endpoint, params) {
    const qs = new URLSearchParams(params);
    // O catálogo sempre acompanha a sessão, mesmo com outros usuários online.
    if (endpoint === "mcp" && !qs.has("server")) qs.set("server", String(getServer()));

    // As telas antigas pediam limites de 2.000/5.000 itens e cortavam catálogos
    // grandes. Mantemos limites pequenos (ex.: Home com 30 itens), mas pedidos
    // de catálogo completo seguem sem `limit`, deixando o provedor devolver tudo.
    if (endpoint === "mcp") {
        const requestedLimit = Number(qs.get("limit") || "0");
        if (requestedLimit >= 1000) qs.delete("limit");
    }

    return `${API}/${endpoint}?${qs.toString()}`;
}

// wrapper de fetch JSON (nunca trava: timeout de 25s e erro tratado)
async function api(endpoint, params) {
    const ctrl = new AbortController();
    const timer = setTimeout(() => ctrl.abort(), 25000);
    try {
        const r = await fetch(apiUrl(endpoint, params), { signal: ctrl.signal, cache: "no-store" });
        return await r.json();
    } catch (e) {
        console.error("Falha de rede no API:", e);
        return { ok: false, message: "Falha de conexão. Tente novamente." };
    } finally {
        clearTimeout(timer);
    }
}

// fetch genérico com timeout maior para catálogos grandes.
async function apiFetch(endpoint, params) {
    const ctrl = new AbortController();
    const timer = setTimeout(() => ctrl.abort(), endpoint === "mcp" ? 60000 : 30000);
    try {
        return await fetch(apiUrl(endpoint, params), { signal: ctrl.signal, cache: "no-store" });
    } catch (e) {
        console.error("Falha de rede no apiFetch:", e);
        throw e;
    } finally {
        clearTimeout(timer);
    }
}

// credenciais da sessão
function getCred() {
    return {
        user: localStorage.getItem("username") || "",
        pass: localStorage.getItem("password") || "",
    };
}

function precisaLogin() {
    const { user, pass } = getCred();
    return !user || !pass || user === "null" || pass === "null";
}

// URL de mídia oculta via worker (/m/...)
function mUrl(rel) {
    const clean = String(rel).replace(/^\/+/, "");
    return `${API}/m/${clean}`;
}

// índice do servidor pinado na última autenticação (/auth devolve `server`)
function getServer() {
    const s = Number(localStorage.getItem("server") || "0");
    return Number.isSafeInteger(s) && s >= 0 ? s : 0;
}

// URL de stream ao vivo (playlist + segmentos fixados no mesmo servidor)
function liveUrl(streamId) {
    const { user, pass } = getCred();
    return mUrl(`${getServer()}/live/${encodeURIComponent(user)}/${encodeURIComponent(pass)}/${streamId}.m3u8`);
}

// Fluxo MPEG-TS contínuo: mantém o mesmo request/IP no proxy e evita que
// os tokens HLS sejam invalidados entre um segmento e outro.
function liveTsUrl(streamId) {
    const { user, pass } = getCred();
    return mUrl(`${getServer()}/live/${encodeURIComponent(user)}/${encodeURIComponent(pass)}/${streamId}.ts`);
}

// URL de filme (vê qual extensão)
function vodUrl(streamId, ext) {
    const { user, pass } = getCred();
    return mUrl(`${getServer()}/movie/${encodeURIComponent(user)}/${encodeURIComponent(pass)}/${streamId}.${ext || "mp4"}`);
}

// URL de episódio de série
// ATENÇÃO: este painel (dbonline) serve episódios pelo caminho /movie/<user>/<pass>/<ep_id>.<ext>,
// não pelo /series/... padrão (que retorna 404)
function serieUrl(serieId, epId, ext) {
    const { user, pass } = getCred();
    return mUrl(`${getServer()}/movie/${encodeURIComponent(user)}/${encodeURIComponent(pass)}/${epId}.${ext || "mp4"}`);
}

// O catálogo progressivo é carregado explicitamente nas três páginas de catálogo.

/* Catalogo autorizado: recupera categorias ausentes na resposta global, sem limite local. */
async function loadCompleteCatalog(user, pass, categoryAction, itemAction, idField, onProgress = () => {}, onReady = () => {}) {
    const read = async (action, categoryId) => {
        const params = {username:user,password:pass,action};
        if (action === categoryAction) params.counts = 0;
        if (categoryId != null) params.category_id = categoryId;
        const response = await apiFetch("mcp", params);
        if (!response.ok) throw new Error("HTTP " + response.status);
        const data = await response.json();
        const values = Array.isArray(data) ? data : data && typeof data === "object" && !data.error && Object.values(data).every(x => x && typeof x === "object" && !Array.isArray(x)) ? Object.values(data) : null;
        const field = action === categoryAction ? "category_id" : idField;
        if (!values || values.some(x => !x || x[field] == null)) throw new Error("Resposta de catálogo inválida.");
        return values;
    };
    const [categoryResult, itemResult] = await Promise.allSettled([
        read(categoryAction),
        read(itemAction).then(values => {
            if (values.length) onReady({items:values, categories:[]});
            return values;
        })
    ]);
    if (categoryResult.status === "rejected" && itemResult.status === "rejected") throw new Error("Não foi possível obter o catálogo.");
    const cats = new Map(), items = new Map(), counts = new Map();
    const warnings = [];
    if (categoryResult.status === "rejected") warnings.push("categorias");
    if (categoryResult.status === "fulfilled") for (const c of categoryResult.value) cats.set(String(c.category_id), c);
    function add(item) {
        const key = String(item[idField]);
        if (items.has(key)) return;
        items.set(key,item);
        const cid = String(item.category_id ?? "");
        counts.set(cid,(counts.get(cid)||0)+1);
        if (!cats.has(cid)) cats.set(cid,{category_id:cid,category_name:item.category_name || (cid ? "Categoria "+cid : "Sem categoria")});
    }
    if (itemResult.status === "fulfilled") for (const item of itemResult.value) add(item);
    const missing = [...cats.values()].filter(c => {
        const cid=String(c.category_id), found=counts.get(cid)||0;
        return cid && (itemResult.status === "rejected" || found===0 || Number(c.count)>found);
    });
    const snapshot = () => ({
        items: [...items.values()],
        categories: [...cats.values()].map(c => ({...c, count:counts.get(String(c.category_id)) || 0})),
        warnings
    });
    if (missing.length && items.size) onReady(snapshot());
    let next=0, completed=0;
    onProgress(items.size,completed,missing.length);
    async function recover() {
        while(next < missing.length) {
            const c=missing[next++];
            try { for (const item of await read(itemAction,String(c.category_id))) add(item); }
            catch { warnings.push(String(c.category_name || c.category_id)); }
            if (!completed && items.size && itemResult.status === "rejected") onReady(snapshot());
            onProgress(items.size,++completed,missing.length);
        }
    }
    await Promise.all(Array.from({length:Math.min(3,missing.length)},recover));
    if (itemResult.status === "rejected") warnings.push("consulta global");
    return snapshot();
}
