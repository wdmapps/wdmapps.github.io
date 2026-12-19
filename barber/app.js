const $ = (id) => document.getElementById(id),
  app = $("app"),
  modal = $("modal");
const paths = {
  home: "M3 10l2-7h14l2 7M3 10a3 3 0 006 0 3 3 0 006 0 3 3 0 006 0M5 14v7h14v-7M10 21v-5h4v5",
  cal: "M5 5h14q2 0 2 2v12q0 2-2 2H5q-2 0-2-2V7q0-2 2-2M7 3v4m10-4v4M3 10h18M8 15h.1m3.9 0h.1m3.9 0h.1",
  save: "M5 4Q5 3 7 3h10q2 0 2 2v16l-7-5-7 5Z",
  user: "M16 8a4 4 0 1 1-8 0 4 4 0 1 1 8 0M4 21v-1a8 6 0 0 1 16 0v1",
  team: "M14 8a4 4 0 1 1-8 0 4 4 0 1 1 8 0M3 21v-1a7 6 0 0 1 14 0v1M17 5q5 3 0 6M19 15q3 1 3 6",
  pin: "M20 10q0 5-8 12Q4 15 4 10a8 8 0 1116 0M15 10a3 3 0 11-6 0 3 3 0 116 0",
  star: "m12 2 3 6.5 7 1-5 5 1 7-6-3.5-6 3.5 1-7-5-5 7-1Z",
  grid: "M3 3h7v7H3zM14 3h7v7h-7zM3 14h7v7H3zM14 14h7v7h-7z",
  list: "M4 3h16v7H4zM4 14h16v7H4z",
  heart: "M12 21 4 13C-3 6 6 0 12 7c6-7 15-1 8 6Z",
  chat: "M4 16A9 9 0 1 1 8 20l-6 2Z",
  wa: "M4 17a10 10 0 1 1 4 3L2 22ZM8 7c-3 3 4 11 8 10l1-2-3-2-1 1-3-3 1-1-2-3Z",
  cut: "M9 7a3.5 3.5 0 11-7 0 3.5 3.5 0 117 0M9 17a3.5 3.5 0 11-7 0 3.5 3.5 0 117 0M8 9l13 11M8 15 21 4",
  clock: "M22 12A10 10 0 112 12a10 10 0 1120 0M12 6v6l4 2",
  info: "M22 12A10 10 0 112 12a10 10 0 1120 0M12 11v6M12 7h.1",
  close: "M6 6l12 12M18 6 6 18",
  plus: "M4 12h16M12 4v16",
  play: "M6 4v16l13-8Z",
  panel: "M4 20V9m8 11V4m8 16v-7",
  check: "M4 13l5 5L20 6",
  edit: "M4 16 17 3l4 4L8 20l-5 1Zm11-11 4 4",
};
const ic = (k, f = false) =>
  '<svg aria-hidden="true" viewBox="0 0 24 24" stroke-width="1.8" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round" fill="' +
  (f ? "currentColor" : "none") +
  '"><path d="' +
  paths[k] +
  '"/></svg>';
const esc = (s) =>
  String(s ?? "")
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#39;");
const btn = (txt, fn, c = "", icon = "") =>
  `<button type="button" class="${c}" onclick="${fn}">${icon ? ic(icon) : ""}${txt}</button>`;
const ib = (i, label, fn, active = false) =>
  `<button type="button" class="ico ${active ? "active" : ""}" onclick="${fn}" aria-label="${label}" title="${label}" aria-pressed="${active}">${ic(i, active && ["save", "heart"].includes(i))}</button>`;
const money = (n) =>
    (+n).toLocaleString("pt-BR", { style: "currency", currency: "BRL" }),
  cash = (n) => money(n).replace(",00", "");
const seed = {
  services: [
    ["Corte degradê", 45, 40],
    ["Barba completa", 35, 30],
    ["Corte e barba", 70, 60],
    ["Corte clássico", 40, 30],
    ["Platinado", 120, 120],
  ].map(([name, price, min]) => ({ name, price, min })),
  team: ["Rafael Costa", "Lucas Rocha", "André Lima"].map((name, i) => ({
    name,
    role: [
      "Barbeiro e proprietário",
      "Especialista em degradê",
      "Barbeiro e colorista",
    ][i],
    rate: i ? 40 : 100,
    start: "09:00",
    end: "19:00",
    days: [1, 2, 3, 4, 5, 6],
    skills: i === 2 ? [0, 1, 2, 3, 4] : [0, 1, 2, 3],
    active: true,
  })),
  posts: [
    "Degradê baixo com textura",
    "Barba desenhada na navalha",
    "Mid fade com risco",
    "Clássico com acabamento natural",
    "Acabamento na nuca",
    "Platinado com degradê",
  ].map((name, i) => ({
    id: i,
    name,
    s: [0, 1, 0, 2, 3, 4][i],
    p: [0, 0, 1, 0, 1, 2][i],
    likes: [124, 89, 156, 72, 98, 113][i],
    comments: [
      ["Bruno", "Ficou muito bom!"],
      ["Leo", "Capricho demais 👏"],
    ].slice(0, 1 + (i % 2)),
    video: i === 1,
    src: i === 1 ? "barba.mp4" : i + ".webp",
  })),
  appointments: [],
  user: null,
  wa: "",
  reviews: [
    ["Pedro", "Atendimento pontual e corte impecável.", 5],
    ["Caio", "Gostei do degradê e do ambiente.", 5],
    ["Edu", "Ótimo atendimento. Voltarei!", 5],
  ],
};
const live = window.BarberLive;
let ready = !live,
  blocked = false,
  writing = false;
const title = () => (live ? data.name : "Barbearia Imperial");
function unavailable() {
  blocked = true;
  ready = false;
  modal.close();
  $("head").innerHTML = "";
  app.innerHTML =
    '<section class="box"><h1>Barbearia indisponível</h1><p>Não foi possível acessar esta barbearia. Confira sua conexão ou fale com o responsável.</p><button class="border" onclick="location.reload()">Tentar novamente</button></section>';
}
function refresh(snapshot) {
  if (blocked) return;
  const user = data.user;
  if (user) user.phone = snapshot.contact;
  data = { ...snapshot, user };
  S = data.services;
  P = data.team;
  F = data.posts;
  A = data.appointments;
  const first = !ready;
  ready = true;
  render();
  if (modal.open && modal.querySelector(".times") && book.date && S[book.s]) {
    pick(book.p, book.date);
  }
  if (first && location.hash === "#/agendar") start();
  if (first && location.hash === "#/login") login();
}
async function sync(fn, success) {
  if (writing || blocked) return;
  const session = activeId;
  writing = true;
  try {
    await fn();
    if (!blocked && session === activeId) success?.();
  } catch (e) {
    if (blocked || session !== activeId) return;
    if (e.message === "ocupado" || e.message === "atualizado")
      notice(
        "Os dados mudaram. Atualize a página e escolha um horário disponível.",
      );
    else
      notice(
        "Não foi possível salvar. Confira sua conexão e atualize a página.",
      );
  } finally {
    writing = false;
  }
}
let key = "wdm-barber-preview-1";
function readData() {
  if (live) return null;
  try {
    return JSON.parse(localStorage.getItem(key));
  } catch {
    return null;
  }
}
let data = readData() || structuredClone(seed),
  page = "shop",
  tab = 0,
  admin = 0,
  one = false,
  tt,
  book = {},
  resume = null;
data.user = null;
let S = data.services,
  P = data.team,
  A = data.appointments,
  F = data.posts;
const post = (id) => F.find((x) => x.id === id),
  months = [
    "jan",
    "fev",
    "mar",
    "abr",
    "mai",
    "jun",
    "jul",
    "ago",
    "set",
    "out",
    "nov",
    "dez",
  ],
  week = ["Dom", "Seg", "Ter", "Qua", "Qui", "Sex", "Sáb"];
function notice(msg) {
  if (modal.open) {
    let m = modal.querySelector(".err") || document.createElement("div");
    m.className = "err";
    m.setAttribute("role", "alert");
    m.textContent = msg;
    modal.querySelector(".mh").after(m);
    modal.scrollTop = 0;
    return;
  }
  $("toast").textContent = msg;
  $("toast").className = "show";
  clearTimeout(tt);
  tt = setTimeout(() => ($("toast").className = ""), 3300);
}
function save() {
  if (live) throw Error("Gravação local desativada");
  try {
    localStorage.setItem(key, JSON.stringify({ ...data, user: null }));
  } catch {
    notice("Sem armazenamento. As alterações valem apenas nesta aba.");
  }
}
function pop(title, body) {
  modal.innerHTML = `<div class="row between mh"><h2 id="mt">${title}</h2>${ib("close", "Fechar", "modal.close()")}</div>${body}`;
  if (!modal.open) modal.showModal();
  modal.scrollTop = 0;
}
modal.addEventListener("cancel", (e) => {
  if (working) e.preventDefault();
});
modal.onclick = (e) => {
  if (
    (!working &&
      e.target === modal &&
      e.clientX < modal.getBoundingClientRect().left) ||
    (!working &&
      e.target === modal &&
      e.clientX > modal.getBoundingClientRect().right)
  )
    modal.close();
};
function go(p) {
  modal.close();
  page = p;
  tab = 0;
  render();
  window.scrollTo(0, 0);
}
function nav() {
  let links = [
    ["shop", "home", "Barbearia"],
    ["agenda", "cal", "Meus horários"],
    ["saved", "save", "Favoritos"],
  ];
  $("head").innerHTML =
    `<button class="logo" onclick="go('shop')"><img src="/barber/mark.png" alt="">WDM<span>Barber</span></button><nav>${links.map(([p, i, n]) => btn(n, "go('" + p + "')", page === p ? "on" : "", i)).join("")}</nav><div class="row userbar">${!live || live.owner ? btn("Painel", "go('admin')", page === "admin" ? "on" : "", "panel") : ""}${btn(data.user ? '<span class="account-name">' + esc(shortName(data.user.name)) + "</span>" : "Entrar", "login()", "border", "user")}</div>`;
}
function render() {
  if (!ready || blocked) return;
  if (live && !live.owner && page === "admin") page = "shop";
  nav();
  if (page === "admin") return dashboard();
  if (page === "shop") return shop();
  app.innerHTML =
    page === "agenda"
      ? `<h1>Meus horários</h1>${appointments(false)}${btn("Agendar horário", "start()", "gold", "cal")}`
      : `<h1>Favoritos</h1>${feed(F.filter((p) => p.saved))}`;
}
function shop() {
  const now = new Date(),
    open = now.getDay() !== 0 && now.getHours() >= 9 && now.getHours() < 19;
  app.innerHTML = `<section class="cover"><div class="intro">${live ? "" : '<img src="seal.svg" alt="" class="seal">'}<div><h1>${esc(title())}</h1><div class="meta">${btn(ic("star", true) + " " + (data.reviews.reduce((s, r) => s + r[2], 0) / (data.reviews.length || 1)).toFixed(1).replace(".", ",") + " <span>(" + data.reviews.length + " avaliações)</span>", "reviews()", "rating")}<b>·</b><span>${ic("pin")} ${live ? esc(data.city) : "Salto, SP"}</span></div>${live ? '<div class="status">Consulte os horários disponíveis' : `<div class="status ${open ? "open" : ""}">${open ? "Aberto agora" : "Fechado"}<span class="hours">· Seg a sáb, 9h às 19h</span>`}</div></div></div><div class="cta">${btn("Agendar horário", "start()", "gold", "cal")}${btn("WhatsApp", "whatsapp()", "border", "wa")}</div></section>
<div class="tabs"><div class="scroll">${["Publicações", "Serviços", "Equipe", "Sobre"].map((n, i) => btn(n, "tab=" + i + ";shop()", tab === i ? "on" : "", ["grid", "cut", "team", "info"][i])).join("")}</div>${tab ? "" : `<div class="switch">${ib("grid", "Grade", "one=false;shop()", !one)}${ib("list", "Lista", "one=true;shop()", one)}</div>`}</div>
${[() => feed(F), () => services(false), () => team(false), about][tab]()}`;
}
function about() {
  if (live)
    return `<section class="box"><h2>${esc(title())}</h2><p>${esc(data.city)}</p><p>${esc(data.about)}</p>${btn("Ver avaliações", "reviews()", "border", "star")}${btn("WhatsApp", "whatsapp()", "border", "wa")}</section>`;
  return `<section class="box"><h2>Barbearia Imperial</h2><p>Cortes clássicos, degradês e barba na navalha em Salto, SP.</p><p>Segunda a sábado, das 9h às 19h. Domingo fechado.</p><div class="row">${btn("Ver avaliações", "reviews()", "border", "star")}${btn("WhatsApp", "whatsapp()", "border", "wa")}</div></section>`;
}
function reviews() {
  pop(
    "Avaliações",
    data.reviews
      .map(
        ([n, t, v]) =>
          `<p><strong>${esc(n)}</strong> <span class="accent">${"★".repeat(v)}</span><br>${esc(t)}</p>`,
      )
      .join("") +
      `<form onsubmit="event.preventDefault();addReview(this)"><label>Sua nota<select name="score">${[5, 4, 3, 2, 1].map((i) => "<option>" + i + "</option>").join("")}</select></label><label>Seu comentário<input required name="msg" maxlength="300"></label><button class="gold">Avaliar</button></form>`,
  );
}
function addReview(f) {
  if (!data.user) return login(() => addReview(f));
  if (live)
    return sync(
      () => live.react("review", data.user.name, f.msg.value, +f.score.value),
      () => {
        modal.close();
        notice("Avaliação enviada");
      },
    );
  data.reviews.push([data.user.name, f.msg.value, +f.score.value]);
  save();
  render();
  reviews();
}

const media = (p, full = false) =>
  p.video
    ? p.id === 1 && !full
      ? '<img src="1.webp" alt="Barba na navalha">'
      : `<video src="${p.src}" ${full ? "controls autoplay" : 'muted preload="metadata"'} playsinline></video>`
    : `<img src="${p.src}" alt="${esc(p.name)}">`;
function actions(p, detail = false) {
  return `<div class="actions"><button class="${p.liked ? "liked" : ""}" aria-label="Curtir" onclick="togglePost(${p.id},'liked',${detail})">${ic("heart", p.liked)} ${p.likes + (p.liked ? 1 : 0)}</button><button aria-label="Comentários" onclick="detailPost(${p.id},true)">${ic("chat")} ${p.comments.length}</button>${ib("save", "Salvar nos favoritos", "togglePost(" + p.id + ",'saved'," + detail + ")", !!p.saved)}</div>`;
}
function feed(arr) {
  if (live && !arr.length && page === "shop")
    return "<p>Nenhuma publicação ainda.</p>";
  return arr.length
    ? `<section class="feed ${one ? "single" : ""}">${arr.map((p) => `<article><button class="photo" onclick="detailPost(${p.id})" aria-label="${esc(p.name)}">${media(p)}${p.video ? '<span class="play">' + ic("play", true) + "</span>" : ""}</button>${actions(p)}</article>${one ? '<div class="caption"><strong>' + esc(p.name) + "</strong>" + orderBtn(p) + "</div>" : ""}`).join("")}</section>`
    : "<p>Salve suas referências pelo ícone de favorito em cada publicação.</p>" +
        btn("Ver publicações", "go('shop')", "border", "grid");
}
function orderBtn(p) {
  return btn(
    (p.s === 1 ? "Quero essa barba" : "Quero esse corte") +
      " · " +
      cash(S[p.s].price),
    "start(" + p.s + "," + p.p + "," + p.id + ")",
    "gold wide",
    "cal",
  );
}
function togglePost(id, field, detail) {
  if (!post(id))
    return notice("Publicação de teste disponível no perfil anterior.");
  if (!data.user) return login(() => togglePost(id, field, detail));
  let p = post(id);
  if (live)
    return sync(
      () =>
        live.react(
          field === "liked" ? "like" : "saved",
          data.user.name,
          "",
          5,
          id,
          p[field],
        ),
      () => {
        if (detail) modal.close();
      },
    );
  p[field] = !p[field];
  save();
  render();
  if (detail) detailPost(id);
}
function detailPost(id, focus = false) {
  let p = post(id);
  pop(
    esc(p.name),
    `<div class="detail">${media(p, true)}</div>${actions(p, true)}<p>${esc(P[p.p].name)} · ${esc(S[p.s].name)} · ${S[p.s].min} min</p>${orderBtn(p)}<h3>Comentários</h3>${p.comments.map(([n, t]) => `<p><strong>${esc(n)}</strong> ${esc(t)}</p>`).join("")}<form class="row" onsubmit="event.preventDefault();comment(${id},this.msg.value)"><input id="msg" name="msg" placeholder="Adicione um comentário" aria-label="Comentário" required maxlength="350"><button class="border">Enviar</button></form>`,
  );
  if (focus) $("msg").focus();
}
function comment(id, t) {
  if (!post(id))
    return notice("Essa publicação pertence a outro perfil de teste.");
  if (!t.trim()) return;
  if (!data.user) return login(() => comment(id, t));
  if (live)
    return sync(
      () => live.react("comment", data.user.name, t, 5, id),
      () => {
        modal.close();
        notice("Comentário enviado");
      },
    );
  post(id).comments.push([data.user.name, t]);
  save();
  render();
  detailPost(id, true);
}
const account = window.BarberAccount;
let working = false,
  activeId = null,
  authReady = !account;
const labelOf = (u) =>
  u.displayName?.trim() ||
  u.providerData?.find((p) => p.displayName?.trim())?.displayName.trim() ||
  u.email?.split("@")[0] ||
  "Meu perfil";
const shortName = (n) => n.trim().split(/\s+/)[0];
function useIdentity(u) {
  const id = u?.uid || null;
  if (id !== activeId) pendingStatus = null;
  if (!live && id !== activeId) {
    activeId = id;
    key = id ? "wdm-barber-session-v2-" + id : "wdm-barber-preview-1";
    data = readData() || structuredClone(seed);
    S = data.services;
    P = data.team;
    A = data.appointments;
    F = data.posts;
  }
  if (live && id !== activeId) {
    activeId = id;
    live.identify(u);
  }
  data.user = u
    ? {
        name: labelOf(u),
        email: u.email || "",
        phone: data.contact || "",
        verified: u.emailVerified,
        google: u.providerData?.some((p) => p.providerId === "google.com"),
      }
    : null;
  render();
}
function listen() {
  if (!account) return;
  account.observe(
    (u) => {
      const first = !authReady;
      authReady = true;
      if (working) return;
      if (!u && !activeId) return;
      if (!first && activeId && u?.uid !== activeId) {
        modal.close();
        resume = null;
        book = {};
        page = "shop";
        tab = 0;
      }
      const restoring = first && u && modal.open && modal.querySelector("[name=senha]");
      if (restoring) completed(u);
      else useIdentity(u);
    },
    () => {
      authReady = true;
      notice("Não foi possível restaurar sua sessão. Entre novamente.");
    },
  );
}
function login(cb = null, register = false) {
  resume = cb;
  const u = data.user;
  if (u) {
    pop(
      "Meu perfil",
      `<p><strong>${esc(u.name)}</strong><br>${esc(u.email)}</p>${u.guest ? "<p>Perfil de teste. Entre com sua conta para mostrar seu nome.</p>" + btn("Entrar com minha conta", "leave(true)", "gold wide") : `<form onsubmit="event.preventDefault();editProfile(this)"><label>Nome<input name="nome" required maxlength="80" autocomplete="name" value="${esc(u.name)}"></label><label>WhatsApp ${live ? "(opcional)" : "(opcional, só neste navegador)"}<input name="phone" type="tel" maxlength="20" value="${esc(u.phone)}"></label><button class="gold wide">Salvar perfil</button></form>${!u.verified ? btn("Reenviar verificação de e-mail", "verifyEmail()", "wide") : ""}`}${btn("Sair", "leave()", "wide")}`,
    );
    return;
  }
  pop(
    register ? "Criar conta" : "Entrar",
    `<p>${live ? "Entre para agendar ou ver seus horários." : "Use sua conta para mostrar seu nome. A agenda e as publicações desta demonstração ficam neste navegador."}</p>
 ${btn('<span aria-hidden="true" class="glogo">G</span> Continuar com Google', "googleEnter()", "wide border google")}
 <h3>${register ? "Cadastro por e-mail" : "Ou entre com e-mail"}</h3>
 <form method="post" onsubmit="event.preventDefault();emailEnter(this,${register})">
 ${register ? '<label>Nome<input name="nome" maxlength="80" autocomplete="name" required></label>' : ""}
 <label>E-mail<input name="mail" type="email" required autocomplete="username"></label>
 <label>Senha<input name="senha" type="password" minlength="6" required autocomplete="${register ? "new-password" : "current-password"}"></label>
 <button class="gold wide">${register ? "Criar conta" : "Entrar com e-mail"}</button></form>
 ${btn(register ? "Já tenho conta" : "Criar conta", "login(resume," + !register + ")", "wide")}
 ${register ? "" : btn("Esqueci a senha", "resetPass()", "wide")}
 ${live ? "" : btn("Usar cliente de teste", "guestMode()", "wide border")}`,
  );
}
function authMessage(e) {
  const messages = {
    "auth/popup-blocked":
      "O navegador bloqueou a janela. Permita pop-ups para wdmapps.com.br e tente novamente.",
    "auth/popup-closed-by-user":
      "A janela foi fechada antes de concluir o login.",
    "auth/cancelled-popup-request":
      "O login foi interrompido. Tente outra vez.",
    "auth/network-request-failed":
      "Falha de conexão com o Firebase. Confira a internet.",
    "auth/invalid-credential": "E-mail ou senha incorretos.",
    "auth/user-disabled": "Acesso desativado.",
    "auth/email-already-in-use":
      "Esse e-mail já está cadastrado. Entre ou recupere a senha.",
    "auth/too-many-requests":
      "Muitas tentativas. Aguarde um pouco e tente de novo.",
    "auth/invalid-email": "Digite um e-mail válido.",
    "auth/weak-password": "Escolha uma senha mais forte.",
    "auth/web-storage-unsupported":
      "Permita o armazenamento do navegador para entrar.",
    "auth/unauthorized-domain":
      "Domínio não autorizado. Abra wdmapps.com.br/barber/.",
  };
  notice(
    messages[e.code] ||
      "Não foi possível entrar agora. Confira a conexão e tente novamente.",
  );
}
function busy(flag) {
  working = flag;
  modal.querySelectorAll("button").forEach((b) => (b.disabled = flag));
  modal.querySelector(".auth-status")?.remove();
  if (flag)
    modal
      .querySelector(".mh")
      ?.insertAdjacentHTML(
        "afterend",
        '<p class="auth-status" role="status">Aguarde a confirmação do acesso…</p>',
      );
}
function completed(u) {
  const cb = resume;
  resume = null;
  modal.close();
  busy(false);
  useIdentity(u);
  if (cb) cb();
  else notice("Olá, " + shortName(data.user.name) + "!");
}
function guestMode() {
  if (live) return;
  if (working) return;
  if (activeId || (!authReady && account))
    return notice("Aguarde a verificação da conta.");
  data.user = { name: "Cliente Demo", email: "", phone: "", guest: true };
  render();
  modal.close();
  const cb = resume;
  resume = null;
  cb?.();
}
async function enter(fn) {
  if (working) return;
  if (!account)
    return notice(
      "O acesso não carregou. Atualize a página e tente novamente.",
    );
  busy(true);
  let u;
  try {
    u = await fn();
  } catch (e) {
    busy(false);
    authMessage(e);
    return;
  }
  completed(u);
}
function googleEnter() {
  return enter(() => account.google());
}
function emailEnter(f, creating) {
  const mail = f.mail.value.trim(),
    pwd = f.senha.value;
  if (creating && !f.nome.value.trim()) return notice("Digite seu nome.");
  return enter(() =>
    creating
      ? account.register(f.nome.value.trim(), mail, pwd)
      : account.signin(mail, pwd),
  );
}
async function editProfile(f) {
  let n = f.nome.value.trim();
  if (!n) return notice("Informe seu nome.");
  busy(true);
  try {
    let u = await account.rename(n);
    data.contact = f.phone.value.trim();
    if (live) await live.profile(data.contact);
    else save();
    modal.close();
    useIdentity(u);
    notice("Perfil atualizado.");
  } catch (e) {
    authMessage(e);
  } finally {
    busy(false);
  }
}
async function leave(reenter = false) {
  if (working) return;
  busy(true);
  try {
    if (activeId) await account.logout();
    resume = null;
    book = {};
    modal.close();
    page = "shop";
    tab = 0;
    useIdentity(null);
    if (reenter) login();
  } catch (e) {
    notice("Não foi possível sair. Tente novamente.");
  } finally {
    busy(false);
  }
}
async function resetPass() {
  let mail = modal.querySelector("[name=mail]");
  if (!mail.reportValidity()) return;
  try {
    await account.reset(mail.value.trim());
    notice("Se o e-mail estiver cadastrado, confira a caixa de entrada.");
  } catch (e) {
    authMessage(e);
  }
}
async function verifyEmail() {
  try {
    await account.verify();
    notice("Confira sua caixa de entrada.");
  } catch (e) {
    authMessage(e);
  }
}

function whatsapp(id) {
  const a = A.find((a) => a.id === id) ||
    (book.confirmed?.id === id ? book.confirmed : null);
  if (id != null && !a) return notice("Agendamento indisponível.");
  const t =
      a && page === "admin"
        ? `Olá, ${a.customer}! Seu horário na ${title()} com ${P[a.p].name}, em ${fmt(a.date)} às ${time(a.t)}, está ${a.status.toLowerCase()}.`
        : a
          ? `Olá! Meu horário na ${title()} com ${P[a.p].name} em ${fmt(a.date)} às ${time(a.t)} para ${a.name} está ${a.status.toLowerCase()}.`
          : `Olá! Gostaria de saber mais sobre os serviços da ${title()}.`;
  const num =
    a && page === "admin"
      ? (a.phone || "")
          .replace(/[^0-9]/g, "")
          .replace(/^([0-9]{10,11})$/, "55$1")
      : data.wa;
  pop(
    "WhatsApp",
    `<label>Mensagem<textarea id="draft" rows="4">${esc(t)}</textarea></label><p>${num ? "Confira o texto antes de enviar." : "Sem número cadastrado. Escolha o contato ao abrir o WhatsApp."}</p><a class="gold wide" target="_blank" rel="noopener" href="https://wa.me/${num}?text=${esc(encodeURIComponent(t))}" onclick="this.href='https://wa.me/${num}?text='+encodeURIComponent($('draft').value)">${ic("wa")} Abrir WhatsApp</a>`,
  );
}
function services(edit) {
  return (
    (edit ? btn("Novo serviço", "editService()", "gold", "plus") : "") +
    S.map(
      (s, i) =>
        `<div class="line"><div><strong>${esc(s.name)}</strong><small>${s.min} min</small></div><b class="accent">${money(s.price)}</b>${edit ? ib("edit", "Editar serviço", "editService(" + i + ")") : btn("Agendar", "start(" + i + ")", "border")}</div>`,
    ).join("")
  );
}
function team(edit) {
  return (
    (edit ? btn("Cadastrar profissional", "editStaff()", "gold", "plus") : "") +
    P.map((p, i) =>
      !p.active && !edit
        ? ""
        : `<div class="line"><span class="avatar">${esc(
            p.name
              .split(" ")
              .slice(0, 2)
              .map((x) => x[0])
              .join(""),
          )}</span><div><strong>${esc(p.name)}</strong><small>${esc(p.role)}${edit ? " · " + p.rate + "%" + (!p.active ? " · Inativo" : "") : ""}</small></div>${edit ? btn("Editar", "editStaff(" + i + ")", "border", "edit") : btn("Agendar", "start(null," + i + ")", "border")}</div>`,
    ).join("")
  );
}
const pad = (n) => String(n).padStart(2, "0"),
  dateKey = (d) =>
    d.getFullYear() + "-" + pad(d.getMonth() + 1) + "-" + pad(d.getDate()),
  fmt = (d) => d.split("-").reverse().join("/"),
  time = (t) => pad(Math.floor(t / 60)) + ":" + pad(t % 60),
  mins = (s) => +s.slice(0, 2) * 60 + +s.slice(3);
function start(s = null, p = -1, ref = null) {
  book = { s, p, ref };
  if (p >= 0 && !P[p].active) book.p = -1;
  if (s === null) chooseService();
  else chooseStaff();
}
function chooseService() {
  pop(
    "Escolha o serviço",
    S.map((s, i) =>
      book.p !== -1 && !P[book.p].skills.includes(i)
        ? ""
        : btn(
            `<div>${esc(s.name)}<small>${s.min} min</small></div><b>${cash(s.price)}</b>`,
            "book.s=" + i + ";chooseStaff()",
            "choice",
          ),
    ).join("") || "<p>Nenhum serviço disponível.</p>",
  );
}
const eligible = (p, i) => p.active && p.skills.includes(book.s);
function chooseStaff() {
  let s = S[book.s];
  pop(
    "Escolha o profissional",
    `<p>${esc(s.name)} · ${s.min} min · ${cash(s.price)}</p>` +
      (P.some(eligible)
        ? btn(
            "Qualquer profissional disponível",
            "pick(-1)",
            "choice",
            "team",
          ) +
          P.map((p, i) =>
            eligible(p, i)
              ? btn(
                  `<div>${esc(p.name)}<small>${esc(p.role)}</small></div>${book.p === i ? ic("check") : ""}`,
                  "pick(" + i + ")",
                  "choice",
                  "user",
                )
              : "",
          ).join("")
        : "<p>Sem profissionais disponíveis para esse serviço.</p>") +
      (live && book.old
        ? "<p>Ao reagendar, o serviço continua o mesmo.</p>"
        : btn("Trocar serviço", "book.p=-1;chooseService()", "wide")),
  );
}
function slots(d) {
  let out = {},
    day = new Date(d + "T12:00").getDay(),
    duration = S[book.s].min;
  P.forEach((p, i) => {
    if (
      !eligible(p) ||
      (book.p !== -1 && book.p !== i) ||
      !p.days.includes(day)
    )
      return;
    for (let t = mins(p.start); t + duration <= mins(p.end); t += 30) {
      if (
        new Date(d + "T" + time(t)) <= new Date() ||
        (p.pause && t < mins(p.back) && t + duration > mins(p.pause)) ||
        (live &&
          !live.available({ ...book, p: i, date: d, t, min: duration })) ||
        A.some(
          (a) =>
            a.id !== book.old &&
            a.date === d &&
            a.p === i &&
            a.status !== "Cancelado" &&
            t < a.t + a.min &&
            t + duration > a.t,
        )
      )
        continue;
      out[t] ??= i;
    }
  });
  return out;
}
function pick(i, d) {
  book.p = i;
  let days = Array.from({ length: 21 }, (_, k) => {
    let x = new Date();
    x.setDate(x.getDate() + k);
    return x;
  });
  d =
    d ||
    days.map(dateKey).find((x) => Object.keys(slots(x)).length) ||
    dateKey(days[0]);
  book.date = d;
  pop(
    "Data e horário",
    `<p>${esc(S[book.s].name)} · ${esc(P[i]?.name || "Qualquer profissional")}</p><div class="dates">${days.map((x) => btn(week[x.getDay()] + "<b>" + pad(x.getDate()) + "</b>" + months[x.getMonth()], "pick(" + i + ",'" + dateKey(x) + "')", dateKey(x) === d ? "gold" : "border")).join("")}</div><h3>Horários disponíveis</h3><div class="times">${
      Object.keys(slots(d))
        .map((t) => btn(time(t), "reviewSlot(" + t + ")", "border"))
        .join("") || "<p>Sem horários livres. Escolha outra data.</p>"
    }</div>${btn("Trocar profissional", "chooseStaff()", "wide")}`,
  );
  let sel = modal.querySelector(".dates .gold");
  sel.parentElement.scrollLeft = sel.offsetLeft - 70;
}
function terms(i, t) {
  const s = S[book.s];
  return JSON.stringify([book.date, t, i, P[i].name, s.name, s.min, s.price]);
}
function reviewSlot(t) {
  if (!S[book.s] || (book.ref != null && !post(book.ref))) {
    start();
    return;
  }
  let i = slots(book.date)[t];
  if (i == null) return pick(book.p, book.date);
  if (!data.user) return login(() => reviewSlot(t));
  book.reviewed = terms(i, t);
  const customer = book.previous?.customer ?? data.user.name;
  let s = S[book.s];
  pop(
    "Confira seu horário",
    `<div class="box"><h3>${esc(s.name)}</h3><p>${fmt(book.date)} às ${time(t)} · ${s.min} min</p><p>Com ${esc(P[i].name)}</p><p>Cliente · ${esc(customer)}</p>${reference(book)}<h2 class="accent">${money(s.price)}</h2></div>${live ? "" : "<p>Simulação local, sem cobrança ou reserva real.</p>"}${btn("Confirmar agendamento", "confirmSlot(" + t + "," + i + ")", "gold wide", "check")}${btn("Alterar horário", "pick(book.p,book.date)", "wide")}`,
  );
}
function reference(a) {
  let r = post(a.ref);
  return r ? `<div class="ref">${media(r)}${esc(r.name)}</div>` : "";
}
function confirmed(a) {
  book.confirmed = a;
  const { id, p: i, t } = a;
  pop(
    "Horário confirmado",
    `<p>${fmt(a.date)} às ${time(t)} com ${esc(P[i].name)}.</p>${btn("Meus horários", "go('agenda')", "gold wide", "cal")}${btn("Preparar mensagem no WhatsApp", "whatsapp(" + id + ")", "wide", "wa")}`,
  );
}
function confirmSlot(t, i) {
  if (!data.user || !S[book.s]) return start();
  if (slots(book.date)[t] !== i) {
    pick(book.p, book.date);
    return notice("Horário indisponível. Escolha outro.");
  }
  if (book.reviewed !== terms(i, t)) {
    reviewSlot(t);
    return notice("Os dados do serviço mudaram. Confira antes de confirmar.");
  }
  const old = book.previous;
  const id = book.old || Date.now(),
    s = S[book.s],
    a = {
      date: book.date,
      s: book.s,
      ref: book.ref,
      id,
      p: i,
      t,
      name: s.name,
      price: s.price,
      min: s.min,
      rate: P[i].rate,
      customer: old?.customer ?? data.user.name,
      phone: old?.phone ?? data.user.phone,
      status: "Confirmado",
    };
  if (live) {
    const random = crypto.getRandomValues(new Uint32Array(2));
    a.id = old?.id || 1 + random[0] * 1048576 + (random[1] >>> 12);
    a.uid = old?.uid || activeId;
    const current = $("mt");
    return sync(
      () => live.reserve(a, old),
      () => {
        if ($("mt") === current && modal.open) confirmed(a);
        else notice("Horário confirmado. Consulte Meus horários.");
      },
    );
  }
  if (book.old)
    A.splice(
      A.findIndex((x) => x.id === book.old),
      1,
      a,
    );
  else A.push(a);
  save();
  render();
  confirmed(a);
}

let filter = -1;
function appointments(owner) {
  let items = A.filter((a) =>
    owner ? filter < 0 || a.p === filter : !live || a.uid === activeId,
  ).sort((a, b) => a.date.localeCompare(b.date) || a.t - b.t);
  return (
    (owner
      ? `<label>Agenda de<select onchange="filter=+this.value;render()"><option value="-1">Toda a equipe</option>${P.map((p, i) => `<option value="${i}" ${filter === i ? "selected" : ""}>${esc(p.name)}</option>`).join("")}</select></label>`
      : "") +
    (items
      .map(
        (a) =>
          `<section class="box"><div class="row between"><strong>${fmt(a.date)} · ${time(a.t)}</strong><span class="accent">${a.status}</span></div><p>${esc(a.name)} · ${esc(P[a.p].name)} · ${money(a.price)}</p>${owner ? "<p>" + esc(a.customer) + " " + esc(a.phone) + "</p>" : ""}${reference(a)}<div class="row wraprow">${a.status === "Confirmado" ? (owner ? btn("Concluir", "change(" + a.id + ",true)", "gold") : "") + btn("Reagendar", "move(" + a.id + ")", "border") + btn("Cancelar", "change(" + a.id + ",false)", "") : ""}${btn("WhatsApp", "whatsapp(" + a.id + ")", "", "wa")}</div></section>`,
      )
      .join("") || "<p>Nenhum horário agendado.</p>")
  );
}
function move(id) {
  let a = A.find((a) => a.id === id);
  if (!a || a.status !== "Confirmado") return notice("Agendamento indisponível.");
  book = { s: a.s, p: a.p, ref: a.ref, old: id, previous: { ...a } };
  chooseStaff();
}
let pendingStatus;
function change(id, done) {
  const a = A.find((item) => item.id === id);
  if (!a || a.status !== "Confirmado") return notice("Agendamento indisponível.");
  pendingStatus = { ...a };
  pop(
    done ? "Concluir atendimento?" : "Cancelar agendamento?",
    `<p>${esc(a.customer)} · ${esc(a.name)}<br>${fmt(a.date)} às ${time(a.t)} com ${esc(P[a.p].name)}</p>` + btn(
      done ? "Confirmar conclusão" : "Sim, cancelar",
      "setStatus(" + id + "," + done + ")",
      "gold wide",
    ) + btn("Voltar", "modal.close()", "wide"),
  );
}
function setStatus(id, done) {
  const current = A.find((a) => a.id === id);
  const selected = pendingStatus;
  if (selected?.id !== id || current?.status !== "Confirmado")
    return notice("Agendamento indisponível.");
  if (live)
    return sync(
      () => live.status(selected, done),
      () => modal.close(),
    );
  current.status = done ? "Concluído" : "Cancelado";
  save();
  modal.close();
  render();
}
function dashboard() {
  if (live && !live.owner) return;
  app.innerHTML = `<div class="row between wraprow"><h1>Painel da barbearia</h1>${btn("Nova publicação", "newPost()", "gold", "plus")}</div><p>${live ? esc(title()) : "Barbearia Imperial · Acesso de demonstração"}</p><div class="tabs"><div class="scroll">${["Agenda", "Equipe", "Serviços", "Financeiro", "Assinatura"].map((s, i) => btn(s, "admin=" + i + ";render()", admin === i ? "on" : "")).join("")}</div></div>${[() => appointments(true), () => team(true), () => services(true), finance, settings][admin]()}`;
}
function shopSave(f) {
  const wa = f.tel.value.replace(/[^0-9]/g, "");
  if (!live) {
    data.wa = wa;
    save();
    notice("WhatsApp atualizado");
    return;
  }
  const name = f.shopName.value.trim();
  if (!name) return notice("Informe o nome da barbearia.");
  sync(
    () =>
      live.save({
        ...data,
        wa,
        name,
        city: f.city.value.trim(),
        about: f.about.value.trim(),
      }),
    () => notice("Dados atualizados"),
  );
}
function settings() {
  return `<div class="box"><h2>WDM Barber · R$ 39,90/mês</h2><p>Uma assinatura por barbearia, com vários profissionais incluídos.</p>
 <p>${live ? "Assinatura ativa · Renovação manual" : "Demonstração · Nenhuma cobrança ou reserva real"}</p>
 <p>O pagamento é feito diretamente à WDM Apps. Após a confirmação, a WDM Apps libera o endereço exclusivo da barbearia.</p>
 <p>wdmapps.com.br/${live ? esc(live.slug) : "barber"}</p>
 <a class="border" href="/barber/WDM-Barber.png" download="WDM-Barber.png">Baixar logo WDM Barber</a></div>
 <form onsubmit="event.preventDefault();shopSave(this)">${live ? field("Barbearia", "shopName", data.name) + field("Cidade", "city", data.city, "text", "") + field("Sobre", "about", data.about, "text", "") : ""}
 <label>WhatsApp da barbearia com DDI e DDD<input name="tel" type="tel" value="${esc(data.wa)}" pattern="[0-9]{10,15}" placeholder="5511999999999"></label>
 <button class="gold">${live ? "Salvar dados" : "Salvar número"}</button></form>`;
}
function finance() {
  let rows = A.filter((a) => a.status === "Concluído"),
    total = rows.reduce((n, a) => n + a.price, 0);
  return `<h2>Receita total · ${money(total)}</h2><p>${rows.length} atendimento(s) concluído(s)</p>${P.map(
    (p, i) => {
      let jobs = rows.filter((a) => a.p === i);
      return `<div class="line"><div><strong>${esc(p.name)}</strong><small>${jobs.length} atendimento(s)</small></div><span>Comissão · ${money(jobs.reduce((n, a) => n + (a.price * a.rate) / 100, 0))}</span></div>`;
    },
  ).join("")}`;
}
function field(label, name, value = "", type = "text", attrs = "required") {
  return `<label>${label}<input name="${name}" value="${esc(value)}" type="${type}" ${attrs}></label>`;
}
function editStaff(i = P.length) {
  if (live && !S.length)
    return notice("Cadastre primeiro um serviço na aba Serviços.");
  let p = P[i] || {
    rate: 40,
    days: [1, 2, 3, 4, 5, 6],
    start: "09:00",
    end: "19:00",
    skills: S.map((s, k) => k),
    active: true,
  };
  pop(
    P[i] ? "Editar profissional" : "Cadastrar profissional",
    `<form onsubmit="event.preventDefault();staffSave(this,${i})">${field("Nome", "nome", p.name)}${field("Especialidade", "role", p.role, "text", "")}<div class="pair">${field("WhatsApp", "tel", p.tel, "tel", "")}${field("E-mail", "mail", p.mail, "email", "")}</div><div class="pair">${field("Entrada", "start", p.start, "time")}${field("Saída", "end", p.end, "time")}${field("Início da pausa", "pause", p.pause, "time", "")}${field("Fim da pausa", "back", p.back, "time", "")}</div><h3>Dias de trabalho</h3><div class="row wraprow">${week.map((w, k) => check(w, "days", k, p.days.includes(k))).join("")}</div><h3>Serviços</h3>${S.map((s, k) => check(s.name, "skills", k, p.skills.includes(k))).join("")}${field("Comissão (%)", "rate", p.rate, "number", 'min="0" max="100" required')}${check("Profissional ativo", "active", 1, p.active)}<button class="gold wide">Salvar profissional</button></form>`,
  );
}
function check(label, n, i, on) {
  return `<label class="tick"><input type="checkbox" name="${n}" value="${i}" ${on ? "checked" : ""}>${esc(label)}</label>`;
}
function staffSave(f, i) {
  let d = new FormData(f),
    v = Object.fromEntries(d);
  if (
    !v.nome.trim() ||
    !v.skills ||
    !v.days ||
    v.end <= v.start ||
    ((v.pause || v.back) &&
      !(v.pause >= v.start && v.back > v.pause && v.back <= v.end))
  )
    return notice("Confira nome, horários, dias e serviços.");
  const next = {
    ...v,
    name: v.nome.trim(),
    role: v.role.trim() || "Barbeiro",
    rate: +v.rate,
    days: d.getAll("days").map(Number),
    skills: d.getAll("skills").map(Number),
    active: !!v.active,
  };
  if (live) {
    const team = P.slice();
    team[i] = next;
    return sync(
      () => live.save({ ...data, team }),
      () => {
        modal.close();
        notice("Profissional salvo");
      },
    );
  }
  P[i] = next;
  finish("Profissional salvo");
}
function finish(t) {
  save();
  modal.close();
  render();
  notice(t);
}
function editService(i = S.length) {
  let s = S[i] || { price: 45, min: 30 };
  pop(
    "Serviço",
    `<form onsubmit="event.preventDefault();serviceSave(this,${i})">${field("Nome", "nome", s.name)}${field("Preço (R$)", "price", s.price, "number", 'min="0" step="0.01" required')}${field("Duração (min)", "minutes", s.min, "number", 'min="5" max="600" required')}<h3>Profissionais</h3>${P.map((p, k) => check(p.name, "staff", k, !S[i] || p.skills.includes(i))).join("")}<button class="gold wide">Salvar serviço</button></form>`,
  );
}
function serviceSave(f, i) {
  let ids = new FormData(f).getAll("staff").map(Number);
  if ((!ids.length && (!live || P.length)) || !f.nome.value.trim())
    return notice("Informe nome e profissional");
  const services = S.slice(),
    team = structuredClone(P);
  services[i] = {
    name: f.nome.value,
    price: +f.price.value,
    min: +f.minutes.value,
  };
  team.forEach((p, k) => {
    p.skills = p.skills.filter((s) => s !== i);
    if (ids.includes(k)) p.skills.push(i);
  });
  if (live)
    return sync(
      () => live.save({ ...data, services, team }),
      () => {
        modal.close();
        notice("Serviço salvo");
      },
    );
  S[i] = services[i];
  team.forEach((p, k) => (P[k] = p));
  finish("Serviço salvo");
}
function newPost() {
  if (live && !P.some((p) => p.active && p.skills.length))
    return notice("Cadastre um serviço e um profissional ativo primeiro.");
  pop(
    "Nova publicação",
    `<form onsubmit="event.preventDefault();publishPost(this)">${field("Título", "titleText")}<label>Foto ou vídeo de até 2 MB<input type="file" accept="image/*,video/*" name="file" required></label><label>Profissional e serviço<select name="link" required>${P.map((p, i) => (p.active ? p.skills.map((s) => `<option value="${i},${s}">${esc(p.name)} · ${esc(S[s].name)}</option>`).join("") : "")).join("")}</select></label><button class="gold wide">Publicar na barbearia</button></form>`,
  );
}
function publishPost(f) {
  let file = f.file.files[0],
    r = new FileReader(),
    [p, s] = f.link.value.split(",").map(Number);
  if (file.size > 2e6 || !file.type.match(/^(image|video)\//))
    return notice("Escolha uma foto ou um vídeo de até 2 MB");
  r.onload = () => {
    const item = {
      id: Date.now(),
      name: f.titleText.value,
      p,
      s,
      src: r.result,
      video: file.type.startsWith("video"),
      likes: 0,
      comments: [],
    };
    if (live)
      return sync(
        () => live.publish(item),
        () => {
          go("shop");
          notice("Publicação adicionada");
        },
      );
    F.unshift(item);
    try {
      save();
    } catch {
      F.shift();
      return notice("Espaço local insuficiente. Use uma mídia menor.");
    }
    go("shop");
    notice("Publicação adicionada");
  };
  r.readAsDataURL(file);
}
if (live) {
  live.connect(refresh, unavailable, dateKey(new Date()));
  listen();
} else {
  render();
  listen();
  if (location.hash === "#/agendar") start();
  if (location.hash === "#/login") login();
  if ("serviceWorker" in navigator)
    navigator.serviceWorker.register("./sw.js").catch(() => {});
}
