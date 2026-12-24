// Seleção exclusiva para a vitrine. O catálogo normal não usa estes filtros.
type Row = Record<string, unknown>;
const text = (v:unknown) => String(v ?? "").trim();
const norm = (v:unknown) => text(v).normalize("NFD").replace(/[\u0300-\u036f]/g,"").toLowerCase();
const adult = /adult|(?:^|\D)18\s*(?:\+|anos)|only[\s._-]*fans|fansly|privacy|priv[eê]|\+[\s_-]*18|18\s*\+|(?:^|[^a-z0-9])(?:18\s*anos|xxx+|nsfw|sex[oy]?|sexy|sexuais?|erotic[oa]s?|hot|hentai|playboy|brasileirinhas|redtube|xvideos|penthouse|sextreme|nc-17)(?:[^a-z0-9]|$)|porn|erotismo|sex\s*hot/;
const cinema = /\b(filmes?|cinema|lancamentos?|estreias?|novidades?|movies?|acao|aventura|animacao|anime|drama|familia|infanti[ls]|comedia|ficcao|documentarios?|romance|suspense|fantasia|musical|nacionais|terror|thriller|kids|2026)\b/;
const flag = (v:unknown) => !["", "0", "false", "no", "nao", "null"].includes(norm(v));
function restricted(row:Row) {
  if ([row.is_adult,row.adult,row.isAdult,row.is_nsfw,row.nsfw,row.is_explicit].some(flag)) return true;
  if ([row.age,row.age_rating,row.certification,row.mpaa_rating,row.parental_rating,row.classification].some(v =>
    /(^|\D)18(\D|$)|^x$|nc-?17|adult|xxx/.test(norm(v)))) return true;
  return [row.category_name,row.name,row.title,row.genre,row.group_title,row.tags,row.stream_icon,row.cover,row.movie_image]
    .some(v => v && adult.test(norm(v)));
}
function rows(value:unknown):Row[] {
  if (!value || typeof value!=="object") return [];
  return (Array.isArray(value) ? value : Object.values(value)).filter(
    (row):row is Row => !!row && typeof row==="object" && !Array.isArray(row)
  );
}
function releaseKey(row:Row,groupNames:string[],today:string) {
  // "added" e stream_id refletem a entrada na operadora, não a estreia.
  const dates = [row.release_date,row.releaseDate,row.releasedate,row.premiere_date,row.year,row.release_year]
    .map(text).filter(Boolean);
  let found = false, date = "";
  for (const raw of dates) {
    const s = raw.replace(/^(\d{2})[/-](\d{2})[/-](\d{4})$/, "$3-$2-$1").replaceAll("/","-");
    const year = s.match(/^((?:19|20)\d\d)(?:\D|$)/)?.[1];
    if (!year) continue;
    if (year !== "2026") return "";
    found = true;
    const day = s.match(/^2026-\d\d-\d\d/)?.[0];
    if (day) {
      const parsed = new Date(day+"T00:00:00Z");
      if (!Number.isFinite(parsed.getTime()) || parsed.toISOString().slice(0,10)!==day || day>today) return "";
      date = day;
    }
  }
  const title = text(row.name || row.title);
  const yearTag = title.match(/[(\[]((?:19|20)\d{2})[)\]]|\s((?:19|20)\d{2})$/);
  const tag = yearTag?.[1] || yearTag?.[2];
  if (tag && tag!=="2026") return "";
  if (!found && !tag && !groupNames.some(name=>/\b2026\b/.test(name) && /\b(lancamentos?|estreias?|filmes?|cinema|movies?)\b/.test(name))) return "";
  return date || "2026";
}

export async function releases2026(read:(action:string,category?:string)=>Promise<unknown>,today:string) {
  const groups = new Map<string,Row>(), blocked = new Set<string>();
  for (const row of rows(await read("get_vod_categories"))) {
    const id = text(row.category_id);
    if (!id) continue;
    groups.set(id,row);
    if (restricted(row)) blocked.add(id);
  }
  function allowed(id:string, seen = new Set<string>()):boolean {
    const group = groups.get(id);
    if (!group || !text(group.category_name) || seen.has(id) || blocked.has(id) || seen.size>12) return false;
    const parent = text(group.parent_id);
    if (!parent || parent==="0" || parent==="-1") return true;
    seen.add(id);
    return allowed(parent,seen);
  }
  const safe = new Map<string,string>();
  for (const [id,row] of groups) if (allowed(id)) safe.set(id,norm(row.category_name).replaceAll("_"," "));
  if (![...safe.values()].some(name=>cinema.test(name))) return [];
  const focus = [...safe].find(([,name])=>/\b2026\b/.test(name) && /lancamento|estreia|filmes?|cinema/.test(name));
  const movies = new Map<string,{stream_id:string;name:string;stream_icon:string;date:string;year:number}>();
  const denied = new Set<string>();
  function select(list:unknown) {
    for (const row of rows(list)) {
      const id = text(row.stream_id);
      if (!/^\d+$/.test(id) || denied.has(id)) continue;
      const ids = [...new Set([row.category_id,...(Array.isArray(row.category_ids)?row.category_ids:[])].map(text).filter(Boolean))];
      if (!ids.length) continue;
      if (restricted(row) || ids.some(cid => !safe.has(cid))) {
        denied.add(id);
        movies.delete(id);
        continue;
      }
      const names = ids.map(cid=>safe.get(cid)!);
      if (!names.some(name=>cinema.test(name))) continue;
      const name = text(row.name || row.title);
      if (!name) continue;
      const date = releaseKey(row,names,today);
      if (!date) continue;
      const image = text(row.stream_icon || row.movie_image || row.cover);
      movies.set(id,{stream_id:id,name,year:2026,date,stream_icon:/^https?:\/\//i.test(image)?image:""});
    }
  }
  if (focus) {
    try { select(await read("get_vod_streams",focus[0])); }
    catch { /* A consulta geral ainda pode trazer os lançamentos. */ }
  }
  if (!movies.size) select(await read("get_vod_streams"));
  return [...movies.values()].sort((a,b)=>b.date.localeCompare(a.date)||a.name.localeCompare(b.name,"pt-BR")).slice(0,15);
}
