import { releases2026 } from "./releases.ts";
import { PLAN_SCHEMA, LEAD_SCHEMA, validateStructured, responseEvidence } from "./squad-contract.ts";
// =====================================================================
// WDM TV - Proxy para Deno Deploy
// Porta o worker.js original da Cloudflare com duas melhorias:
//  1. Reescrita de m3u8 em STREAMING (sem bufferizar a playlist inteira
//     -> não estoura memória em playlists grandes de filme)
//  2. Fixar o servidor que gerou a playlist nos segmentos
//     (/m/<índice>/...) -> tokens dos segmentos só são válidos no
//     servidor que os gerou; sem isso a rotação causa 404 e o canal
//     reconecta a cada ~10s
// O frontend escolhe serviço e índice; o proxy mantém as URLs de origem.
// =====================================================================

const PLAYNOW_DNS = (Deno.env.get("PLAYNOW_DNS") || "http://dns1.prontonline.com,http://pnow.space,http://nowplay.sbs")
  .split(",")
  .map((s) => s.trim().replace(/\/+$/, ""))
  .filter(Boolean);

const normalizeDns = (s: string) => s.trim().replace(/\/+$/, "");
const REXTV_DEFAULTS = [
  ["Rex Max", "http://rexmax.sbs"],
  ["Rex Plus", "http://rexplus.sbs"],
  ["T-REX", "http://t-rex.fun"],
  ["RexTitanium", "http://rextitanium.site"],
  ["RexOn", "http://rexon.fun"],
  ["RexX", "http://rexx.sbs"],
  ["RexBoom", "http://rexboom.sbs"],
  ["RexImperial", "http://reximperial.lol"],
  ["RexRaptor", "http://rexraptor.sbs"],
  ["RexPrestige", "http://surohcdn.top"],
  ["Rex Platinum", "http://pltinun.fun"],
] as const;

const ALIEN_DEFAULTS = [
  ["Alien Universal", "http://alienplay.online"],
  ["Alien Parceria", "http://glove1.sbs"],
] as const;

const SLIMTV_DEFAULTS = [
  ["SlimTV Principal", "http://fragata.lat"],
  ["SlimTV XC", "http://obcgn.click"],
  ["SlimTV Portugal", "http://slimpt.site"],
] as const;

const SOLUCOES_DEFAULTS = [
  ["Soluções Digital XCIPTV", "http://solucoesdigital.sbs"],
  ["Soluções Digital Smarters", "http://solucoesdigital.cloud"],
  ["Soluções Digital NOVA", "http://ebook.solucoesdigital.cloud"],
] as const;

// Mantém o pool padrão completo e acrescenta DNS extras do ambiente, se houver.
// Assim uma variável antiga REXTV_DNS contendo apenas rexmax.sbs não esconde
// os novos servidores configurados no site.
const REXTV_EXTRA = (Deno.env.get("REXTV_DNS") || "")
  .split(",")
  .map(normalizeDns)
  .filter(Boolean);
const REXTV_DNS = [...new Set([...REXTV_DEFAULTS.map(([, dns]) => dns), ...REXTV_EXTRA])];

const ALIEN_EXTRA = (Deno.env.get("ALIEN_DNS") || "")
  .split(",")
  .map(normalizeDns)
  .filter(Boolean);
const ALIEN_DNS = [...new Set([...ALIEN_DEFAULTS.map(([, dns]) => dns), ...ALIEN_EXTRA])];

const SLIMTV_EXTRA = (Deno.env.get("SLIMTV_DNS") || "")
  .split(",")
  .map(normalizeDns)
  .filter(Boolean);
const SLIMTV_DNS = [...new Set([...SLIMTV_DEFAULTS.map(([, dns]) => dns), ...SLIMTV_EXTRA])];

const SOLUCOES_DNS = [...new Set(SOLUCOES_DEFAULTS.map(([, dns]) => normalizeDns(dns)))];

// PlayNow ocupa os primeiros índices; demais provedores mantêm seus índices.
const REX_OFFSET = PLAYNOW_DNS.length;
const ALIEN_OFFSET = REX_OFFSET + REXTV_DNS.length;
const SLIMTV_OFFSET = ALIEN_OFFSET + ALIEN_DNS.length;
const SOLUCOES_OFFSET = SLIMTV_OFFSET + SLIMTV_DNS.length;
const REX_DRACCO_DNS = "http://dracco.fun";
const DNS_LIST = [...PLAYNOW_DNS, ...REXTV_DNS, ...ALIEN_DNS, ...SLIMTV_DNS, ...SOLUCOES_DNS];
// Acrescenta ao final para preservar os índices e sessões dos provedores existentes.
const existingDracco = REXTV_DNS.indexOf(REX_DRACCO_DNS);
const REX_DRACCO_INDEX = existingDracco >= 0 ? REX_OFFSET + existingDracco : DNS_LIST.length;
if (existingDracco < 0) DNS_LIST.push(REX_DRACCO_DNS);
const PROVIDERS = [
  { id: "playnow", label: "PlayNow", servers: PLAYNOW_DNS.map((_, id) => id) },
  { id: "rextv", label: "RexTV", servers: [...new Set([...REXTV_DNS.map((_, index) => REX_OFFSET + index), REX_DRACCO_INDEX])] },
  { id: "alien", label: "Alien", servers: ALIEN_DNS.map((_, index) => ALIEN_OFFSET + index) },
  { id: "slimtv", label: "SlimTV", servers: SLIMTV_DNS.map((_, index) => SLIMTV_OFFSET + index) },
  { id: "solucoesdigital", label: "Soluções Digital", servers: SOLUCOES_DNS.map((_, index) => SOLUCOES_OFFSET + index) },
];

const DNS_LABELS = (Deno.env.get("DNS_LABELS") || "").split(",").map((s) => s.trim());
const BUILTIN_LABELS = new Map<string, string>([
  ...REXTV_DEFAULTS.map(([label, dns]) => [dns, label] as [string, string]),
  [REX_DRACCO_DNS, "Rex Dracco"],
  ...ALIEN_DEFAULTS.map(([label, dns]) => [dns, label] as [string, string]),
  ...SLIMTV_DEFAULTS.map(([label, dns]) => [dns, label] as [string, string]),
  ...SOLUCOES_DEFAULTS.map(([label, dns]) => [dns, label] as [string, string]),
]);

const CORS = {
  "Content-Type": "application/json",
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
  "Access-Control-Allow-Headers": "Content-Type, Range, X-Requested-With, Authorization",
  "Access-Control-Expose-Headers": "Content-Length, Content-Range, Content-Type",
  "Cache-Control": "no-store",
};

// Servidor padrão para rotas NÃO pinadas (/mcp e /m/ sem índice) —
// atualizado pela última autenticação. Requisições de mídia com índice
// na URL NUNCA usam esta variável.
let defaultServer = 0;

// A provedora serve o /live/ apenas para User-Agents de media player
// (UA de navegador -> 404; VLC -> 302 para a CDN tokenizada).
const UA_PLAYER = "VLC/3.0.20 LibVLC/3.0.20";
const UA_WEB = "Mozilla/5.0";
const liveAuthCache = new Map<string, number>();

function json(data: unknown, status = 200) {
  return new Response(JSON.stringify(data), { status, headers: CORS });
}

function b64urlEncode(s: string) {
  return btoa(s).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

function b64urlDecode(s: string) {
  let b = s.replace(/-/g, "+").replace(/_/g, "/");
  while (b.length % 4) b += "=";
  try {
    return atob(b);
  } catch {
    return "";
  }
}

function hostOf(u: string): string {
  try {
    return new URL(u).host;
  } catch {
    return "";
  }
}

function idxOfHost(dnsList: string[], host: string): number {
  for (let i = 0; i < dnsList.length; i++) {
    try {
      if (new URL(dnsList[i]).host === host) return i;
    } catch {
      /* segue */
    }
  }
  return -1;
}

// Reescrita de uma linha de playlist (m3u8)
// Regras:
//  - URL absoluta em DNS_LIST[i]  -> /m/<i>/<caminho>   (preserva o índice do host)
//  - URL relativa                 -> resolve contra baseUrl (URL efetiva após
//    redirects: a CDN tokenizada) e aplica a regra acima; se o host não
//    pertence ao DNS_LIST, vira /m/<idx>/x/<url> (proxy que preserva o host,
//    sem jamais descartar o hostname -> 404 incorreto)
function rewriteLine(line: string, dnsList: string[], origin: string, usedIdx: number, baseUrl?: string): string {
  // 1) hosts conhecidos (com ou sem port) -> origin/m/<índice-DO-HOST>/<caminho>
  for (let i = 0; i < dnsList.length; i++) {
    const base = dnsList[i].replace(/\/+$/, "");
    if (line.includes(base)) line = line.split(base).join(`${origin}/m/${i}`);
    let host: string;
    try {
      host = new URL(dnsList[i]).host;
    } catch {
      continue;
    }
    const esc = host.replace(/\./g, "\\.");
    line = line.replace(new RegExp(`(https?:)?//${esc}(:[0-9]+)?`, "g"), `${origin}/m/${i}`);
  }

  const fix = (u: string): string => {
    if (!u) return "";
    if (u.startsWith(origin + "/m/")) return u;
    let abs = u;
    if (!/^https?:\/\//.test(u)) {
      if (!baseUrl) return u;
      try {
        abs = new URL(u, baseUrl).href;
      } catch {
        return u;
      }
    }
    const i = idxOfHost(dnsList, hostOf(abs));
    if (i >= 0) return `${origin}/m/${i}` + abs.replace(/^https?:\/\/[^/]+/, "");
    return `${origin}/m/${usedIdx}/x/${b64urlEncode(abs)}`;
  };

  const t = line.trim();
  if (!t) return line;
  if (/^https?:\/\//.test(t) || t.startsWith("//") || t.startsWith("/")) {
    return line.replace(t, fix(t));
  }
  if (/URI="[^"]+"/.test(line)) {
    return line.replace(/URI="([^"]+)"/g, (_m, u) => `URI="${fix(u)}"`);
  }
  if (!t.startsWith("#")) {
    return line.replace(t, fix(t));
  }
  return line;
}

function liveCredentials(rel: string): { user: string; pass: string } | null {
  const parts = rel.split("?", 1)[0].replace(/^\/+/, "").split("/");
  const start = parts[0] === "live" ? 1 : 0;
  if (parts.length < start + 3) return null;
  try {
    return {
      user: decodeURIComponent(parts[start]),
      pass: decodeURIComponent(parts[start + 1]),
    };
  } catch {
    return null;
  }
}

async function ensureLiveSession(server: string, serverIdx: number, rel: string): Promise<void> {
  const cred = liveCredentials(rel);
  if (!cred) return;

  const key = `${serverIdx}:${cred.user}`;
  const now = Date.now();
  if (now - (liveAuthCache.get(key) || 0) < 20_000) return;

  const authUrl = `${server.replace(/\/+$/, "")}/player_api.php?username=${encodeURIComponent(cred.user)}&password=${encodeURIComponent(cred.pass)}`;
  try {
    const response = await fetch(authUrl, { headers: { "User-Agent": UA_WEB } });
    await response.text();
    if (response.ok) liveAuthCache.set(key, now);
  } catch {
    /* o próprio manifesto ainda pode autenticar a conta */
  }
}

function rewriteImages(obj: unknown, dnsList: string[], origin: string): void {
  const bases = dnsList.map((d) => d.replace(/\/+$/, ""));
  const KEYS = ["stream_icon", "movie_image", "cover", "icon", "backdrop", "thumbnail"];
  if (Array.isArray(obj)) {
    obj.forEach((o) => rewriteImages(o, dnsList, origin));
    return;
  }
  if (obj && typeof obj === "object") {
    const record = obj as Record<string, unknown>;
    for (const k of Object.keys(record)) {
      if (KEYS.includes(k) && typeof record[k] === "string" && record[k]) {
        const val = record[k] as string;
        for (const [i, b] of bases.entries()) {
          const host = b.split("//")[1];
          if (val.startsWith(b)) {
            record[k] = origin + "/m/" + i + "/" + val.slice(b.length).replace(/^\/+/, "");
            break;
          }
          if (val.startsWith("//" + host) || val.startsWith("http://" + host) || val.startsWith("https://" + host)) {
            const cut = val.replace(/^(https?:)?(\/\/)+[^/]+/, "");
            record[k] = origin + "/m/" + i + "/" + cut.replace(/^\/+/, "");
            break;
          }
        }
      } else if (record[k] && typeof record[k] === "object") {
        rewriteImages(record[k], dnsList, origin);
      }
    }
  }
}


const SQUAD_ADMIN_EMAIL = "williamwdm@gmail.com";
const FIREBASE_WEB_API_KEY = Deno.env.get("FIREBASE_WEB_API_KEY") || "AIzaSyBtE4QpAxbatvPvwFxtXwJ7KgNoZiHFpKY";
const OPENAI_MODEL = Deno.env.get("OPENAI_MODEL") || "gpt-5.6-luna";
const OPENAI_IMAGE_MODEL = Deno.env.get("OPENAI_IMAGE_MODEL") || "gpt-image-2.5-sunburst";

const SQUAD_AGENTS: Record<string, { name: string; role: string; web: boolean; prompt: string }> = {
  radar: {
    name: "Radar", role: "Prospecção", web: true,
    prompt: "Pesquise oportunidades comerciais e sinais de demanda para a WDM Apps. Considere o segmento e a região do cliente, presença digital dos concorrentes, lacunas locais e serviços que podem gerar valor. Entregue oportunidades priorizadas e fontes quando usar a web.",
  },
  scout: {
    name: "Scout", role: "Diagnóstico", web: true,
    prompt: "Faça uma auditoria prática da presença digital do cliente. Analise site, posicionamento local, Google, redes sociais, clareza da oferta, confiança, conversão, SEO local e gargalos. Entregue achados priorizados, evidências e ações recomendadas.",
  },
  copy: {
    name: "Copy", role: "Conteúdo", web: false,
    prompt: "Crie conteúdo comercial pronto para revisão da WDM Apps. Produza mensagens de WhatsApp, textos para Instagram/Facebook, headline, oferta e chamadas para ação coerentes com o diagnóstico e sem inventar fatos.",
  },
  studio: {
    name: "Studio", role: "Criativo", web: false,
    prompt: "Crie direção criativa para o cliente: conceito visual, headline, composição da arte, ideias de imagens, roteiro curto de vídeo e variações de campanha. Evite aparência genérica e mantenha foco local e comercial.",
  },
  web: {
    name: "Web", role: "Sites", web: false,
    prompt: "Proponha a estrutura do site ou landing page com foco em conversão e SEO local. Defina seções, CTAs, provas sociais, conteúdo, melhorias técnicas e prioridades de implementação para a WDM Apps.",
  },
  growth: {
    name: "Growth", role: "Divulgação", web: false,
    prompt: "Monte um plano de divulgação de baixo custo e mensurável usando os achados anteriores. Defina canais, calendário, ações, orçamento inicial opcional, testes e métricas. Não publique nem envie nada: deixe tudo pronto para aprovação humana.",
  },
  analyst: {
    name: "Analyst", role: "Resultados", web: false,
    prompt: "Consolide toda a missão em um resumo executivo. Liste diagnóstico, oportunidades, materiais produzidos, próximos passos, métricas a acompanhar e uma ordem prática de execução. Separe fatos de hipóteses.",
  },
  planner: {
    name: "Planner", role: "Plano de execução", web: false,
    prompt: "Transforme os resultados da missão em um plano operacional curto e acionável. Retorne SOMENTE um objeto JSON válido neste formato: {\"summary\":\"resumo do plano em até 500 caracteres\",\"tasks\":[{\"title\":\"tarefa objetiva\",\"priority\":\"Alta|Média|Baixa\",\"daysFromNow\":0,\"why\":\"motivo em até 180 caracteres\"}],\"nextMove\":\"próxima ação mais importante\"}. Gere entre 4 e 8 tarefas, sem duplicar ações, priorizando impacto comercial e execução pela WDM Apps. daysFromNow deve ser inteiro entre 0 e 30. Não use markdown, comentários ou texto fora do JSON.",
  },
};

const PROSPECTING_AGENT_PROMPTS: Record<string, string> = {
  radar: "Esta é uma missão interna de prospecção da WDM Apps. Pesquise EMPRESAS NOVAS no Brasil que possam contratar criação ou melhoria de site, app, sistema, automação ou presença digital. Não audite a WDM Apps e não use clientes já cadastrados como alvo. Priorize pequenas e médias empresas e prestadores, traga nomes reais, cidade/UF, segmento, evidências públicas, site quando existir, sinais de ausência/site fraco e fontes verificáveis.",
  scout: "Valide de forma independente os candidatos encontrados pelo Radar. O alvo são as EMPRESAS NOVAS listadas no resultado anterior, não a WDM Apps. Confirme presença digital, site oficial, qualidade/fragilidade do site, redes, contato público e sinais de oportunidade. Elimine falsos positivos e destaque os melhores leads com evidências.",
  copy: "Com base apenas nos leads novos validados pelo Scout, prepare abordagens comerciais personalizadas para a WDM Apps contatar os melhores prospects. Não escreva como se a WDM Apps fosse o cliente auditado. Gere mensagens humanas e específicas por tipo de oportunidade, prontas para revisão antes de qualquer envio.",
  studio: "Crie conceitos rápidos de apresentação/visual ou demonstração que a WDM Apps poderia usar para abordar os leads novos encontrados. Foque em mostrar valor potencial para os prospects, sem fingir que já são clientes e sem inventar dados.",
  web: "Para os melhores leads novos encontrados, proponha ideias objetivas de solução web que a WDM Apps poderia oferecer: estrutura de site/landing page, melhorias de conversão, SEO local e diferenciais. Não trate a WDM Apps como alvo da auditoria.",
  growth: "Monte um plano de prospecção e follow-up para transformar os novos leads validados em conversas comerciais da WDM Apps. Defina prioridade, canais, cadência e métricas, sem enviar mensagens automaticamente.",
  analyst: "Consolide a missão de prospecção: liste os melhores leads novos, por que são oportunidades, evidências, riscos/falsos positivos, abordagem sugerida e ordem de contato. A WDM Apps é a contratante da análise, não o alvo.",
  planner: "Transforme os resultados da prospecção em um plano operacional da WDM Apps. Retorne SOMENTE JSON válido no formato solicitado, com tarefas para revisar, priorizar e abordar os leads novos. Não crie tarefas para auditar a WDM Apps ou clientes já cadastrados.",
};

function cleanText(value: unknown, max = 5000): string {
  return String(value == null ? "" : value).slice(0, max);
}

async function verifySquadAdmin(request: Request): Promise<{ email: string }> {
  const auth = request.headers.get("authorization") || "";
  const match = auth.match(/^Bearer\s+(.+)$/i);
  if (!match) throw new Error("AUTH_REQUIRED");

  const response = await fetch(
    "https://identitytoolkit.googleapis.com/v1/accounts:lookup?key=" + encodeURIComponent(FIREBASE_WEB_API_KEY),
    {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ idToken: match[1] }),
    },
  );

  if (!response.ok) throw new Error("AUTH_INVALID");
  const data = await response.json();
  const email = cleanText(data?.users?.[0]?.email, 320).toLowerCase();
  if (email !== SQUAD_ADMIN_EMAIL.toLowerCase()) throw new Error("AUTH_FORBIDDEN");
  return { email };
}

function extractOpenAIText(payload: any): string {
  if (typeof payload?.output_text === "string" && payload.output_text.trim()) {
    return payload.output_text.trim();
  }
  const chunks: string[] = [];
  for (const item of Array.isArray(payload?.output) ? payload.output : []) {
    for (const part of Array.isArray(item?.content) ? item.content : []) {
      if (part?.type === "output_text" && typeof part.text === "string") chunks.push(part.text);
    }
  }
  return chunks.join("\n").trim();
}

async function runSquadAgentWithOpenAI(
  agentId: string,
  client: Record<string, unknown>,
  objective: string,
  previousResults: Record<string, unknown>,
  missionMode = "client",
  outputFormat = "",
  excludedCompanies: string[] = [],
  signal?: AbortSignal,
) {
  const startedAt=Date.now();
  const agent = SQUAD_AGENTS[agentId];
  if (!agent) throw new Error("AGENT_INVALID");

  const apiKey = Deno.env.get("OPENAI_API_KEY");
  if (!apiKey) throw new Error("OPENAI_KEY_MISSING");

  const prior = Object.entries(previousResults || {})
    .slice(-6)
    .map(([key, value]) => key.toUpperCase() + ":\n" + cleanText(value, 3500))
    .join("\n\n");

  const prospecting = missionMode === "prospecting";
  const contextLines = prospecting ? [
    "TIPO DE MISSÃO: PROSPECÇÃO INTERNA DA WDM APPS",
    "CONTRATANTE: WDM Apps",
    "ÁREA DE BUSCA: " + (cleanText(client?.city, 220) || "Brasil"),
    "SERVIÇOS OFERECIDOS: " + (cleanText(client?.segment, 300) || "sites, apps, sistemas, automações e presença digital"),
    "REGRA CRÍTICA: a WDM Apps NÃO é o alvo da pesquisa. Não audite wdmapps.com.br.",
    "REGRA CRÍTICA: clientes já cadastrados, como Ferrari Gesso, NÃO devem ser tratados como novos leads.",
    "OBJETIVO: descobrir e trabalhar EMPRESAS NOVAS que possam contratar a WDM Apps.",
  ] : [
    "CLIENTE:",
    "Nome: " + (cleanText(client?.name, 220) || "não informado"),
    "Segmento: " + (cleanText(client?.segment, 300) || "não informado"),
    "Região: " + (cleanText(client?.city, 220) || "não informada"),
    "Site: " + (cleanText(client?.site, 500) || "não informado"),
    "Instagram: " + (cleanText(client?.instagram, 220) || "não informado"),
    "Observações: " + (cleanText(client?.notes, 1500) || "nenhuma"),
  ];
  const agentInstruction = prospecting ? (PROSPECTING_AGENT_PROMPTS[agentId] || agent.prompt) : agent.prompt;

  const input = [
    "Você faz parte da WDM Squad, agência de IA da WDM Apps.",
    "AGENTE: " + agent.name + " · " + agent.role,
    "",
    ...contextLines,
    "",
    "OBJETIVO DA MISSÃO: " + (cleanText(objective, 12000) || "Encontrar oportunidades e preparar um plano comercial e digital acionável."),
    prior ? "\nRESULTADOS DOS AGENTES ANTERIORES:\n" + prior : "",
    "",
    "MISSÃO DESTE AGENTE:",
    agentInstruction,
    "",
    "REGRAS:",
    "- Responda em português do Brasil.",
    "- Seja prático, organizado e específico. Use respostas concisas, sem repetir o briefing nem os resultados anteriores.",
    agentId === "radar" ? "- Pesquise até 5 empresas por rodada quando o objetivo não indicar uma quantidade. Priorize evidências e fontes; declare a cobertura real da busca." : "",
    agentId === "scout" ? "- Valide os candidatos fornecidos, sem ampliar a pesquisa para novas empresas. Entregue um diagnóstico curto por empresa e sinalize o que não pôde confirmar." : "",
    "- Não invente informações sobre o cliente. Separe fatos com evidência, hipóteses e recomendações.",
    excludedCompanies.length ? "- Não prospecte empresas já cadastradas: " + excludedCompanies.map(x=>cleanText(x,180)).join("; ") : "",
    outputFormat === "leads" ? "- Retorne SOMENTE o JSON do schema leads. Ignore o formato LEAD_START/LEAD_END solicitado no briefing; use os mesmos campos no objeto JSON. Se não verificar uma informação, use NAO_CONFIRMADO ou string vazia. Ausência de um resultado de busca não comprova ausência de site. Cada empresa precisa de uma fonte pública." : "",
    "- Quando houver incerteza, sinalize como hipótese.",
    "- Não envie mensagens, não publique, não compre mídia e não execute ações externas. Prepare tudo para aprovação do administrador.",
    agentId === "planner"
      ? "- Retorne exclusivamente JSON válido, sem markdown e sem qualquer texto fora do objeto."
      : "- Termine com uma seção \"Próxima passagem\" explicando o que o próximo agente deve aproveitar.",
  ].filter(Boolean).join("\n");

  const body: Record<string, unknown> = {
    model: OPENAI_MODEL,
    input,
    max_output_tokens: outputFormat === "leads" ? 12288 : agent.web ? 8192 : agentId === "planner" ? 6144 : 4096,
  };
  if(/^gpt-[56](?:[.-]|$)/i.test(OPENAI_MODEL)){body.reasoning={effort:'low'};body.text={verbosity:'low'};}
  const structuredKind=agentId==='planner'?'planner':outputFormat==='leads'?'leads':'';
  if(structuredKind)body.text={...(body.text as Record<string,unknown>||{}),format:{type:'json_schema',name:structuredKind==='planner'?'execution_plan':'lead_candidates',strict:true,schema:structuredKind==='planner'?PLAN_SCHEMA:LEAD_SCHEMA}};
  if (agent.web){body.tools = [{ type: "web_search" }];body.include=['web_search_call.action.sources'];}

  const attempts: Array<Record<string,any>>=[];
  let payload:any=null;
  // Retry only an explicit token exhaustion: network failures have an unknown
  // outcome and must not silently duplicate a paid request.
  for(let attempt=0;attempt<2;attempt++){
    signal?.throwIfAborted();
    const attemptStartedAt=Date.now();
    const response=await fetch("https://api.openai.com/v1/responses",{
      method:"POST",headers:{Authorization:"Bearer "+apiKey,"Content-Type":"application/json"},
      body:JSON.stringify(body),
      signal:signal?AbortSignal.any([signal,AbortSignal.timeout(180000)]):AbortSignal.timeout(180000),
    });
    const raw=await response.text();
    try{payload=JSON.parse(raw);}catch{throw Error('OPENAI_INVALID_RESPONSE');}
    if(!response.ok)throw Error('OPENAI_ERROR:'+response.status+':'+cleanText(payload?.error?.message||raw,900));
    if(!payload||typeof payload!=='object')throw Error('OPENAI_INVALID_RESPONSE');
    const usage=payload.usage?{
      inputTokens:Number(payload.usage.input_tokens)||0,outputTokens:Number(payload.usage.output_tokens)||0,
      cachedTokens:Number(payload.usage.input_tokens_details?.cached_tokens)||0,
      reasoningTokens:Number(payload.usage.output_tokens_details?.reasoning_tokens)||0,
      totalTokens:Number(payload.usage.total_tokens)||0,
    }:null;
    attempts.push({responseId:payload.id||'',status:payload.status||'completed',reason:payload.incomplete_details?.reason||'',maxOutputTokens:body.max_output_tokens,usage,durationMs:Date.now()-attemptStartedAt,...responseEvidence(payload)});
    if(payload.status==='incomplete'&&payload.incomplete_details?.reason==='max_output_tokens'&&attempt===0){
      body.max_output_tokens=Math.min(24576,Number(body.max_output_tokens)*2);
      body.input=input+'\nRECUPERAÇÃO: a tentativa anterior atingiu o limite de tokens. Produza uma entrega mais concisa mantendo evidências, fontes e o formato solicitado. Não amplie o escopo da pesquisa.';
      continue;
    }
    break;
  }
  const sources=new Map<string,any>();for(const attempt of attempts)for(const source of attempt.sources)sources.set(source.url,source);
  const evidence={usedWeb:attempts.some(x=>x.usedWeb),webSearchCalls:attempts.reduce((n,x)=>n+x.webSearchCalls,0),sources:[...sources.values()].slice(0,100)};
  const usage=attempts.some(x=>x.usage)?attempts.reduce((sum,x)=>{
    for(const key of Object.keys(sum))sum[key]+=x.usage?.[key]||0;return sum;
  },{inputTokens:0,outputTokens:0,cachedTokens:0,reasoningTokens:0,totalTokens:0} as Record<string,number>):null;
  // Prices are optional deployment settings. Never present a guessed tariff as actual spend.
  const inputRate=Number(Deno.env.get('SQUAD_INPUT_USD_PER_MILLION')),outputRate=Number(Deno.env.get('SQUAD_OUTPUT_USD_PER_MILLION')),cachedRate=Number(Deno.env.get('SQUAD_CACHED_USD_PER_MILLION')),webRate=Number(Deno.env.get('SQUAD_WEB_USD_PER_CALL'));
  const priced=usage&&[inputRate,outputRate,cachedRate,webRate].every(x=>Number.isFinite(x)&&x>=0);
  const estimatedCostUsd=priced?((usage!.inputTokens-usage!.cachedTokens)*inputRate+usage!.cachedTokens*cachedRate+usage!.outputTokens*outputRate)/1e6+evidence.webSearchCalls*webRate:null;

  function fail(message:string):never{throw Object.assign(new Error(message),{telemetry:{...evidence,responseId:payload?.id||'',model:OPENAI_MODEL,usage,attempts:attempts.map(({sources,...item})=>item),durationMs:Date.now()-startedAt,estimatedCostUsd}});}
  if(payload?.status&&payload.status!=='completed')fail('OPENAI_INCOMPLETE:'+cleanText(payload?.incomplete_details?.reason||payload.status,180));
  if((payload?.output||[]).some((item:any)=>(item.content||[]).some((part:any)=>part.type==='refusal')))fail('OPENAI_REFUSAL');
  const text = extractOpenAIText(payload);
  if (!text) fail("OPENAI_EMPTY");
  let structured=null;
  try{structured=structuredKind?validateStructured(JSON.parse(text),structuredKind):null;}catch(error){fail(cleanText((error as Error).message,250));}
  if(outputFormat==='leads'&&!responseEvidence(payload).usedWeb)fail('OPENAI_WEB_NOT_USED:Não houve pesquisa web nesta validação. Tente novamente.');

  return {
    agentId,
    agentName: agent.name,
    role: agent.role,
    model: OPENAI_MODEL,
    ...evidence,
    responseId:payload.id||"",usage,attempts:attempts.map(({sources,...item})=>item),durationMs:Date.now()-startedAt,estimatedCostUsd,structured,
    text,
  };
}


function parseCreativeJson(text: string): Record<string, any> {
  let raw = String(text || "").trim();
  raw = raw.replace(/^~~~(?:json)?\s*/i, "").replace(/\s*~~~$/i, "").trim();
  raw = raw.replace(/^`{3}(?:json)?\s*/i, "").replace(/\s*`{3}$/i, "").trim();
  try {
    const parsed = JSON.parse(raw);
    if (parsed && typeof parsed === "object") return parsed;
  } catch { /* tenta extrair abaixo */ }
  const start = raw.indexOf("{");
  const end = raw.lastIndexOf("}");
  if (start >= 0 && end > start) {
    const parsed = JSON.parse(raw.slice(start, end + 1));
    if (parsed && typeof parsed === "object") return parsed;
  }
  throw new Error("CREATIVE_JSON_INVALID");
}

function creativeImageSize(format: string): string {
  if (format === "square") return "1024x1024";
  return "1024x1536";
}

async function runSquadCreativeWithOpenAI(data: any) {
  const apiKey = Deno.env.get("OPENAI_API_KEY");
  if (!apiKey) throw new Error("OPENAI_KEY_MISSING");

  const brandName = cleanText(data?.brandName, 160) || "WDM Apps";
  const site = cleanText(data?.site, 300);
  const brief = cleanText(data?.brief, 1800);
  const purpose = cleanText(data?.purpose, 80) || "divulgar serviço";
  const tone = cleanText(data?.tone, 80) || "direto";
  const format = ["square", "feed", "story"].includes(String(data?.format)) ? String(data.format) : "feed";

  if (!brief) throw new Error("CREATIVE_BRIEF_REQUIRED");

  const creativePrompt = [
    "Você é a dupla Copy + Studio da WDM Squad, agência de IA da WDM Apps.",
    "Crie UMA campanha publicitária pronta para um editor visual.",
    "",
    "MARCA: " + brandName,
    site ? "SITE: " + site : "",
    "OBJETIVO: " + purpose,
    "TOM: " + tone,
    "FORMATO: " + format,
    "BRIEFING: " + brief,
    "",
    "Retorne SOMENTE JSON válido, sem markdown, exatamente com estas chaves:",
    '{"headline":"até 70 caracteres","cta":"até 36 caracteres","caption":"legenda pronta para Instagram, em português do Brasil","hashtags":["#tag1","#tag2"],"visualDirection":"descrição curta da direção visual","imagePrompt":"prompt detalhado para gerar APENAS a imagem de fundo publicitária"}',
    "",
    "REGRAS:",
    "- A headline deve ser específica ao briefing, não uma frase genérica.",
    "- O CTA deve ser curto e acionável.",
    "- A legenda deve soar humana e comercial, sem promessas falsas.",
    "- Use de 4 a 8 hashtags relevantes.",
    "- O imagePrompt deve pedir uma imagem publicitária premium e coerente com a marca e o briefing.",
    "- O imagePrompt NÃO deve pedir textos, letras, logotipos, marcas d'água, botões ou UI legível dentro da imagem.",
    "- Deixe área visual mais limpa no terço inferior/esquerdo para o editor sobrepor headline e CTA.",
    "- Não invente fatos sobre a empresa.",
  ].filter(Boolean).join("\n");

  const response = await fetch("https://api.openai.com/v1/responses", {
    method: "POST",
    headers: {
      Authorization: "Bearer " + apiKey,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      model: OPENAI_MODEL,
      input: creativePrompt,
      max_output_tokens: 1200,
    }),
    signal: AbortSignal.timeout(180000),
  });

  const responseRaw = await response.text();
  let responsePayload: any = null;
  try { responsePayload = JSON.parse(responseRaw); } catch { /* usa texto cru abaixo */ }
  if (!response.ok) {
    const apiMessage = cleanText(responsePayload?.error?.message || responseRaw || ("HTTP " + response.status), 900);
    throw new Error("OPENAI_ERROR:" + response.status + ":" + apiMessage);
  }

  const text = extractOpenAIText(responsePayload);
  if (!text) throw new Error("OPENAI_EMPTY");
  const spec = parseCreativeJson(text);

  const headline = cleanText(spec.headline, 90);
  const cta = cleanText(spec.cta, 50);
  const caption = cleanText(spec.caption, 2200);
  const visualDirection = cleanText(spec.visualDirection, 900);
  const hashtags = Array.isArray(spec.hashtags)
    ? spec.hashtags.map((item: unknown) => cleanText(item, 80)).filter(Boolean).slice(0, 10)
    : [];
  const rawImagePrompt = cleanText(spec.imagePrompt, 2500);

  if (!headline || !cta || !caption || !rawImagePrompt) {
    throw new Error("CREATIVE_JSON_INCOMPLETE");
  }

  const imagePrompt = [
    rawImagePrompt,
    "Create only the background artwork for an advertising creative.",
    "No readable text, no letters, no logos, no watermarks, no interface screenshots with readable copy.",
    "Professional commercial art direction, strong focal subject, realistic lighting and premium finish.",
    format === "story"
      ? "Vertical composition with generous negative space for overlay copy, optimized for a 9:16 social story."
      : format === "feed"
        ? "Portrait social-media composition with generous negative space for overlay copy, optimized for a 4:5 feed post."
        : "Square social-media composition with generous negative space for overlay copy.",
  ].join("\n");

  const imageResponse = await fetch("https://api.openai.com/v1/images/generations", {
    method: "POST",
    headers: {
      Authorization: "Bearer " + apiKey,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      model: OPENAI_IMAGE_MODEL,
      prompt: imagePrompt,
      size: creativeImageSize(format),
      quality: "medium",
      output_format: "jpeg",
    }),
    signal: AbortSignal.timeout(240000),
  });

  const imageRaw = await imageResponse.text();
  let imagePayload: any = null;
  try { imagePayload = JSON.parse(imageRaw); } catch { /* usa mensagem crua abaixo */ }
  if (!imageResponse.ok) {
    const apiMessage = cleanText(imagePayload?.error?.message || imageRaw || ("HTTP " + imageResponse.status), 900);
    throw new Error("OPENAI_IMAGE_ERROR:" + imageResponse.status + ":" + apiMessage);
  }

  const b64 = cleanText(imagePayload?.data?.[0]?.b64_json, 20_000_000);
  if (!b64) throw new Error("OPENAI_IMAGE_EMPTY");

  return {
    headline,
    cta,
    caption,
    hashtags,
    visualDirection,
    imagePrompt: rawImagePrompt,
    textModel: OPENAI_MODEL,
    imageModel: OPENAI_IMAGE_MODEL,
    imageDataUrl: "data:image/jpeg;base64," + b64,
  };
}

async function handleSquadCreativeRequest(request: Request): Promise<Response> {
  if (request.method !== "POST") return json({ ok: false, error: "Método não permitido." }, 405);

  try {
    await verifySquadAdmin(request);
  } catch (error) {
    const code = String((error as Error).message || error);
    if (code === "AUTH_REQUIRED") return json({ ok: false, error: "Faça login no painel da WDM Apps." }, 401);
    if (code === "AUTH_FORBIDDEN") return json({ ok: false, error: "Usuário sem permissão para a WDM Squad." }, 403);
    return json({ ok: false, error: "Sessão inválida ou expirada." }, 401);
  }

  let data: any;
  try {
    data = await request.json();
  } catch {
    return json({ ok: false, error: "JSON inválido." }, 400);
  }

  try {
    const result = await runSquadCreativeWithOpenAI(data);
    return json({ ok: true, ...result });
  } catch (error) {
    const message = cleanText((error as Error)?.message || error, 1200);
    console.error("WDM Squad Creative:", message);
    if (message === "OPENAI_KEY_MISSING") {
      return json({ ok: false, error: "A OPENAI_API_KEY do WDM Squad não está configurada no Deno Deploy." }, 503);
    }
    if (message === "CREATIVE_BRIEF_REQUIRED") {
      return json({ ok: false, error: "Escreva o briefing antes de gerar com IA." }, 400);
    }
    if (message.startsWith("OPENAI_IMAGE_ERROR:")) {
      return json({ ok: false, error: "Texto criado, mas a geração da imagem falhou: " + message.replace(/^OPENAI_IMAGE_ERROR:\d+:/, "") }, 502);
    }
    return json({
      ok: false,
      error: message
        .replace(/^OPENAI_ERROR:\d+:/, "")
        .replace(/^OPENAI_IMAGE_ERROR:\d+:/, "")
        || "Falha ao gerar o criativo com a WDM Squad.",
    }, 502);
  }
}

async function handleSquadRequest(request: Request): Promise<Response> {
  if (request.method !== "POST") return json({ ok: false, error: "Método não permitido." }, 405);

  try {
    await verifySquadAdmin(request);
  } catch (error) {
    const code = String((error as Error).message || error);
    if (code === "AUTH_REQUIRED") return json({ ok: false, error: "Faça login no painel da WDM Apps." }, 401);
    if (code === "AUTH_FORBIDDEN") return json({ ok: false, error: "Usuário sem permissão para a WDM Squad." }, 403);
    return json({ ok: false, error: "Sessão inválida ou expirada." }, 401);
  }

  let data: any;
  try {
    data = await request.json();
  } catch {
    return json({ ok: false, error: "JSON inválido." }, 400);
  }

  const agentId = cleanText(data?.agentId, 40).toLowerCase();
  const client = data?.client && typeof data.client === "object" ? data.client : {};
  const objective = cleanText(data?.objective, 12000);
  const missionMode = cleanText(data?.missionMode, 40).toLowerCase() === "prospecting" ? "prospecting" : "client";
  const previousResults = data?.previousResults && typeof data.previousResults === "object"
    ? data.previousResults
    : {};

  if (!SQUAD_AGENTS[agentId]) return json({ ok: false, error: "Agente inválido." }, 400);
  if (!cleanText(client?.name, 220)) return json({ ok: false, error: "O cliente precisa ter um nome." }, 400);

  try {
    const result = await runSquadAgentWithOpenAI(agentId, client, objective, previousResults, missionMode, data?.outputFormat==='leads'?'leads':'',Array.isArray(data?.excludedCompanies)?data.excludedCompanies.slice(0,100):[],request.signal);
    return json({ ok: true, ...result });
  } catch (error) {
    const message = cleanText((error as Error)?.message || error, 1000);
    console.error("WDM Squad:", agentId, message);
    if (message === "OPENAI_KEY_MISSING") {
      return json({ ok: false, error: "A OPENAI_API_KEY ainda não foi configurada no Deno Deploy." }, 503);
    }
    return json({ ok: false, error: message.replace(/^OPENAI_ERROR:\d+:/, "") || "Falha ao executar o agente.",telemetry:(error as any)?.telemetry||null }, 502);
  }
}


async function handleRequest(request: Request): Promise<Response> {
  const url = new URL(request.url);
  const origin = url.origin;
  const dnsList = DNS_LIST;

  if (request.method === "OPTIONS") {
    return new Response(null, { status: 204, headers: CORS });
  }

  const path = url.pathname;
  if (path === "/squad/health") return request.method === "GET" ? json({ok:true,version:"2026-10-16.4",structuredOutputs:true,tokenRecovery:true}) : json({ok:false,error:"Método não permitido."},405);
  if (path === "/squad/agent") return handleSquadRequest(request);
  if (path === "/squad/creative") return handleSquadCreativeRequest(request);

  if (request.method !== "GET") return json({ error: "Método não permitido." }, 405);
  if (dnsList.length === 0) return json({ error: "Servidor não configurado." }, 500);
  const q = url.searchParams;
  const requested = q.get("server");
  const explicitServer = requested !== null && requested !== "auto";
  const selectedServer = explicitServer ? Number(requested) : defaultServer % dnsList.length;
  if (explicitServer && (!/^\d+$/.test(requested!) || !Number.isSafeInteger(selectedServer) || selectedServer >= dnsList.length)) {
    return json({ ok: false, message: "Servidor inválido. Escolha uma opção da lista." }, 400);
  }
  let dnsDefault = dnsList[selectedServer];

  try {
    if (path === "/servers") {
      return json({ ok: true, providers: PROVIDERS.map((provider) => ({
        id: provider.id, label: provider.label,
        servers: provider.servers.map((id, index) => ({
          id,
          label: DNS_LABELS[id] || BUILTIN_LABELS.get(DNS_LIST[id]) || `DNS ${index + 1}`,
        })),
      })) });
    }
    // ===== AUTENTICAÇÃO =====
    if (path === "/auth") {
      const user = (q.get("username") || "").trim();
      const pass = (q.get("password") || "").trim();
      if (!user || !pass) return json({ ok: false, message: "Usuário e senha obrigatórios." }, 400);

      const provider = PROVIDERS.find((item) => item.id === (q.get("provider") || "playnow"));
      if (!provider) return json({ ok: false, message: "Serviço inválido." }, 400);
      if (!provider.servers.length) return json({ ok: false, message: "O DNS deste serviço ainda não foi configurado." }, 503);
      if (explicitServer && !provider.servers.includes(selectedServer)) return json({ ok: false, message: "Este DNS não pertence ao serviço escolhido." }, 400);
      const candidates = explicitServer ? [selectedServer] : provider.servers;
      for (const i of candidates) {
        const srv = dnsList[i];
        const apiUrl = `${srv}/player_api.php?username=${encodeURIComponent(user)}&password=${encodeURIComponent(pass)}`;
        try {
          const r = await fetch(apiUrl, { headers: { "User-Agent": "Mozilla/5.0" }, signal: AbortSignal.timeout(8000) });
          if (!r.ok) continue;
          const data = await r.json();
          if (data && data.user_info && Number(data.user_info.auth) === 1) {
            if (data.user_info.status === "Active") {
              defaultServer = i;
              return json({
                ok: true,
                user: data.user_info.username,
                exp: [data.user_info.exp_ts, data.user_info.exp_date].find((v) =>
                  (typeof v === "number" || typeof v === "string") &&
                  /^(?:[1-9]\d{8,12}|\d{4}-\d{2}-\d{2}(?:[ T][0-9:+.Z-]+)?|\d{2}\/\d{2}\/\d{4})$/.test(String(v).trim())
                ) ?? null,
                providerLabel: provider.label,
                server: i,
                provider: provider.id,
              });
            }
            return json({ ok: false, message: "Esta conta encontra-se vencida ou inativa." });
          }
        } catch {
          /* tenta próximo servidor */
        }
      }
      return json({ ok: false, message: "Usuário ou senha incorretos." });
    }

    // ===== API player (catálogo) =====
    if (path === "/mcp") {
      const user = (q.get("username") || "").trim();
      const pass = (q.get("password") || "").trim();
      const action = (q.get("action") || "").trim();
      if (!user || !pass || !action) return json({ error: "Parâmetros inválidos." }, 400);

      if (action === "wdm_releases_2026") {
        if (!explicitServer) return json({error:"Selecione a lista."},400);
        const today = new Intl.DateTimeFormat("sv-SE", {timeZone:"America/Sao_Paulo"}).format(new Date());
        const items = await releases2026(async (type, category) => {
          const params = new URLSearchParams({username:user,password:pass,action:type});
          if (category) params.set("category_id",category);
          const result = await fetch(dnsDefault + "/player_api.php?" + params, {
            headers: {"User-Agent":"Mozilla/5.0"},signal:AbortSignal.timeout(20000)
          });
          if (!result.ok) throw new Error("Vitrine indisponível");
          return result.json();
        },today);
        rewriteImages(items,dnsList,origin);
        return json({shelf:"releases-2026",items});
      }

      const allow = ["category_id", "vod_id", "series_id", "stream_id"];
      const extras: string[] = [];
      for (const k of allow) {
        const v = q.get(k);
        if (v) extras.push(`${k}=${encodeURIComponent(v)}`);
      }
      let apiUrl = `${dnsDefault}/player_api.php?username=${encodeURIComponent(user)}&password=${encodeURIComponent(pass)}&action=${encodeURIComponent(action)}`;
      if (extras.length) apiUrl += "&" + extras.join("&");

      let r = await fetch(apiUrl, { headers: { "User-Agent": "Mozilla/5.0" } });
      // se o servidor ativo falhar, tenta os demais
      if (!r.ok && !explicitServer) {
        const fallbackServers = PROVIDERS.find((provider) => provider.servers.includes(selectedServer))?.servers || [selectedServer];
        for (const index of fallbackServers) {
          const sA = dnsList[index];
          const alt = `${sA}/player_api.php?username=${encodeURIComponent(user)}&password=${encodeURIComponent(pass)}&action=${encodeURIComponent(action)}${extras.length ? "&" + extras.join("&") : ""}`;
          const rr = await fetch(alt, { headers: { "User-Agent": "Mozilla/5.0" } });
          if (rr.ok) {
            r = rr;
            defaultServer = dnsList.indexOf(sA);
            dnsDefault = sA;
            break;
          }
        }
      }
      if (!r.ok) return json({ error: "O servidor selecionado está indisponível." }, 502);
      const body = await r.text();

      // Cortar listas grandes (opcional via &limit=)
      let parsed: unknown;
      try {
        parsed = JSON.parse(body);
      } catch {
        parsed = body;
      }

      if (typeof parsed === "object" && parsed !== null) {
        const limit = parseInt(q.get("limit") || "0", 10);
        if (Array.isArray(parsed) && limit > 0 && parsed.length > limit) {
          parsed = parsed.slice(0, limit);
        }
        rewriteImages(parsed, dnsList, origin);

        // Contagens reais por categoria (sem expor a lista completa)
        if (q.get("counts") !== "0" && (action === "get_vod_categories" || action === "get_series_categories")) {
          const countAction = action === "get_vod_categories" ? "get_vod_streams" : "get_series";
          const countUrl = `${dnsDefault}/player_api.php?username=${encodeURIComponent(user)}&password=${encodeURIComponent(pass)}&action=${countAction}`;
          try {
            const cr = await fetch(countUrl, { headers: { "User-Agent": "Mozilla/5.0" } });
            if (cr.ok) {
              const list = await cr.json();
              if (Array.isArray(list)) {
                const counts: Record<string, number> = {};
                for (const it of list) {
                  const cid = String(it.category_id);
                  counts[cid] = (counts[cid] || 0) + 1;
                }
                if (Array.isArray(parsed)) {
                  for (const c of parsed) {
                    if (c && c.category_id) c.count = counts[String(c.category_id)] || 0;
                  }
                }
              }
            }
          } catch {
            /* sem contagens */
          }
        }
      }

      return new Response(typeof parsed === "string" ? body : JSON.stringify(parsed), {
        status: 200,
        headers: { ...CORS, "Content-Type": "application/json; charset=utf-8" },
      });
    }

    // ===== MÍDIA (streams, m3u8, legendas, imagens) =====
    // /m/<caminho>                    -> servidor ativo
    // /m/<índice>/<caminho>           -> servidor dnsList[índice] (fixado)
    if (path.startsWith("/m/")) {
      let resto = path.slice(3);
      let pinIdx = -1;
      const mIdx = resto.match(/^(\d+)\//);
      if (mIdx) {
        pinIdx = parseInt(mIdx[1], 10);
        if (!Number.isSafeInteger(pinIdx) || pinIdx >= dnsList.length) return json({ error: "Servidor inválido." }, 400);
        resto = resto.slice(mIdx[0].length);
      }
      const rel = resto + (url.search ? url.search : "");
      // Tráfego com índice na URL usa EXATAMENTE o servidor indicado;
      // sem índice, usa o servidor padrão da última autenticação.
      const sel = (pinIdx >= 0 && pinIdx < dnsList.length) ? pinIdx : defaultServer % dnsList.length;
      let usedIdx = sel;

      // Passthrough com host preservado (CDN tokenizada fora do DNS_LIST):
      // /m/<idx>/x/<base64url da URL exata que o upstream gerou>
      if (resto.startsWith("x/")) {
        const target = b64urlDecode(resto.slice(2).split("?")[0]);
        if (!target || !/^https?:\/\//.test(target)) return json({ error: "URL inválida." }, 400);
        const headers: Record<string, string> = { "User-Agent": UA_PLAYER };
        for (const h of ["Range", "If-Range"]) {
          const v = request.headers.get(h);
          if (v) headers[h] = v;
        }
        try {
          const rr = await fetch(target, { headers, signal: q.get("playlist") === "1" ? AbortSignal.timeout(25000) : request.signal });
          if (!rr) return json({ error: "Falha no upstream." }, 502);
          // A lista mantém sua URL efetiva para resolver caminhos relativos após redirects.
          if (q.get("playlist") === "1") {
            if (!rr.ok) return json({ error: "Não foi possível carregar a lista M3U." }, rr.status);
            const text = await readPlaylist(rr);
            return json({ text, baseUrl: rr.url || target });
          }
          const isHls = /mpegurl/i.test(rr.headers.get("content-type") || "") || /\.m3u8(?:\?|$)/i.test(target);
          if (isHls && rr.ok) return playlistResponse(rr, dnsList, origin, sel, target);
          const respHeaders = new Headers(rr.headers);
          respHeaders.set("Access-Control-Allow-Origin", "*");
          respHeaders.set("Access-Control-Expose-Headers", "Content-Length, Content-Range, Content-Type");
          respHeaders.set("Cache-Control", "no-store");
          return new Response(rr.body, { status: rr.status, headers: respHeaders });
        } catch {
          return json({ error: "Falha no upstream." }, 502);
        }
      }

      const isLive = /^live\//.test(rel);
      const headers: Record<string, string> = {};
      for (const h of ["Range", "If-Range"]) {
        const v = request.headers.get(h);
        if (v) headers[h] = v;
      }
      headers["User-Agent"] = isLive ? UA_PLAYER : UA_WEB;

      if (isLive) await ensureLiveSession(dnsList[sel], sel, rel);

      let response: Response | null = null;
      try {
        response = await fetch(`${dnsList[sel]}/${rel}`, { headers });
      } catch {
        response = null;
      }

      // Segmentos tokenizados permanecem no servidor fixado. Para o
      // manifesto inicial, porém, um 404 também tenta os demais servidores.
      if (pinIdx < 0 && (!response || response.status >= 500 || (isLive && response.status === 404 && /\.m3u8(\?.*)?$/i.test(rel)))) {
        const fallbackServers = PROVIDERS.find((provider) => provider.servers.includes(sel))?.servers || [sel];
        for (const i of fallbackServers) {
          if (i === sel) continue;
          try {
            if (isLive) await ensureLiveSession(dnsList[i], i, rel);
            const rr = await fetch(`${dnsList[i]}/${rel}`, {
              headers: { "User-Agent": isLive ? UA_PLAYER : UA_WEB, ...headers },
            });
            if (rr.ok) {
              response = rr;
              usedIdx = i;
              break;
            }
          } catch {
            /* próximo */
          }
        }
      }

      if (!response) {
        return json({ error: "Servidores indisponíveis." }, 502);
      }

      const ct = response.headers.get("content-type") || "";
      const isM3u8 = /(mpegurl|vnd\.apple\.mpegurl)/i.test(ct) || /\.m3u8(\?.*)?$/i.test(rel);

      const respHeaders = new Headers(response.headers);
      respHeaders.set("Access-Control-Allow-Origin", "*");
      respHeaders.set("Cache-Control", "no-store");

      if (isM3u8) {
        return playlistResponse(response, dnsList, origin, usedIdx);
      }

      return new Response(response.body, { status: response.status, headers: respHeaders });
    }

    // rota raiz
    return json({ app: "WDM TV Proxy", ok: true });
  } catch (e) {
    return json({ error: "Falha ao acessar servidor.", detail: String((e as Error).message || e) }, 502);
  }
}

async function readPlaylist(response: Response): Promise<string> {
  const reader = response.body?.getReader();
  if (!reader) throw new Error("Lista vazia.");
  const decoder = new TextDecoder();
  let size = 0, text = "";
  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      size += value.byteLength;
      if (size > 20 * 1024 * 1024) throw new Error("A lista excede 20 MB.");
      text += decoder.decode(value, { stream: true });
    }
    return text + decoder.decode();
  } finally {
    await reader.cancel().catch(() => {});
    reader.releaseLock();
  }
}

function playlistResponse(response: Response, dnsList: string[], origin: string, server: number, fallbackBase = ""): Response {
  const headers = new Headers(response.headers);
  for (const h of ["content-length", "content-encoding", "transfer-encoding", "content-range", "etag", "last-modified", "date", "content-type"]) headers.delete(h);
  headers.set("Content-Type", "application/vnd.apple.mpegurl");
  headers.set("Access-Control-Allow-Origin", "*");
  headers.set("Cache-Control", "no-store");
  const encoder = new TextEncoder(), decoder = new TextDecoder();
  const base = response.url || fallbackBase;
  let pending = "";
  const transform = new TransformStream<Uint8Array, Uint8Array>({
    transform(chunk, controller) {
      pending += decoder.decode(chunk, { stream: true });
      let i;
      while ((i = pending.indexOf("\n")) !== -1) {
        controller.enqueue(encoder.encode(rewriteLine(pending.slice(0, i), dnsList, origin, server, base) + "\n"));
        pending = pending.slice(i + 1);
      }
    },
    flush(controller) {
      pending += decoder.decode();
      if (pending) controller.enqueue(encoder.encode(rewriteLine(pending, dnsList, origin, server, base)));
    },
  });
  return new Response(response.body?.pipeThrough(transform) || null, { status: response.status, headers });
}

export { handleRequest, rewriteLine };
if (import.meta.main) Deno.serve({ port: 8000 }, handleRequest);
