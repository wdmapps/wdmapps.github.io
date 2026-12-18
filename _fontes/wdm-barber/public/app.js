const months = [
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
function pop(title, body) {
  modal.innerHTML = `<div class="row between mh"><h2 id="mt">${title}</h2>${ib("close", "Fechar", "modal.close()")}</div>${body}`;
  if (!modal.open) modal.showModal();
  modal.scrollTop = 0;
}
modal.addEventListener("close", () =>
  modal.querySelectorAll("video").forEach((v) => v.pause()),
);
modal.onclick = (e) => {
  if (
    (e.target === modal && e.clientX < modal.getBoundingClientRect().left) ||
    (e.target === modal && e.clientX > modal.getBoundingClientRect().right)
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
    `<button class="logo" onclick="go('shop')"><img src="mark.png" alt="">WDM<span>Barber</span></button><nav>${links.map(([p, i, n]) => btn(n, "go('" + p + "')", page === p ? "on" : "", i)).join("")}</nav><div class="row userbar">${data.manager ? btn("Painel", "go('admin')", page === "admin" ? "on" : "", "panel") : ""}${btn(data.user ? esc(data.user.name.split(" ")[0]) : "Entrar", "login()", "border", "user")}</div>`;
}
function render() {
  nav();
  if (page === "admin") return dashboard();
  if (page === "shop") return shop();
  app.innerHTML =
    page === "agenda"
      ? `<h1>Meus horários</h1>${appointments(false)}${btn("Agendar horário", "start()", "gold", "cal")}`
      : `<h1>Favoritos</h1>${feed(F.filter((p) => p.saved))}`;
}
function shop() {
  const now = brNow(),
    t = now.getHours() * 60 + now.getMinutes(),
    open = P.some(
      (p) =>
        p.active &&
        p.days.includes(now.getDay()) &&
        t >= mins(p.start) &&
        t < mins(p.end) &&
        !(p.pause && t >= mins(p.pause) && t < mins(p.back)),
    );
  app.innerHTML = `<section class="cover"><div class="intro"><img src="${esc(data.logo)}" alt="" class="seal"><div><h1>${esc(data.name)}</h1><div class="meta">${btn(ic("star", true) + " " + (data.reviews.length ? (data.reviews.reduce((s, r) => s + r[2], 0) / data.reviews.length).toFixed(1).replace(".", ",") : "Novo") + " <span>(" + data.reviews.length + " avaliações)</span>", "reviews()", "rating")}<b>·</b><span>${ic("pin")} ${esc(data.address)}</span></div><div class="status ${open ? "open" : ""}">${open ? "Aberto agora" : "Fechado"}<span class="hours">${data.demo ? "· Seg a sáb, 9h às 19h" : ""}</span></div></div></div><div class="cta">${btn("Agendar horário", "start()", "gold", "cal")}${btn("WhatsApp", "whatsapp()", "border", "wa")}</div></section>
<div class="tabs"><div class="scroll">${["Publicações", "Serviços", "Equipe", "Sobre"].map((n, i) => btn(n, "tab=" + i + ";shop()", tab === i ? "on" : "", ["grid", "cut", "team", "info"][i])).join("")}</div>${tab ? "" : `<div class="switch">${ib("grid", "Grade", "one=false;shop()", !one)}${ib("list", "Lista", "one=true;shop()", one)}</div>`}</div>
${[() => feed(F), () => services(false), () => team(false), about][tab]()}`;
  document
    .querySelector(".cover")
    .style.setProperty("--cover", `url("${data.cover}")`);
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
  if (!arr.length && page === "shop") return "<p>Ainda não há publicações.</p>";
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
function detailPost(id, focus = false) {
  let p = post(id);
  pop(
    esc(p.name),
    `<div class="detail">${media(p, true)}</div>${actions(p, true)}<p>${esc(P[p.p].name)} · ${esc(S[p.s].name)} · ${S[p.s].min} min</p>${orderBtn(p)}<h3>Comentários</h3>${p.comments.map(([n, t], idx) => `<p><strong>${esc(n)}</strong> ${esc(t)}${data.owner ? btn("Excluir", "dropComment(" + id + "," + idx + ")") : ""}</p>`).join("")}<form class="row" onsubmit="event.preventDefault();comment(${id},this.msg.value)"><input id="msg" name="msg" placeholder="Adicione um comentário" aria-label="Comentário" required maxlength="350"><button class="border">Enviar</button></form>`,
  );
  if (focus) $("msg").focus();
}
function whatsapp(id) {
  let a = A.find((a) => a.id === id),
    t =
      a && page === "admin"
        ? `Olá, ${a.customer}! Seu horário na ${data.name} com ${P[a.p].name}, em ${fmt(a.date)} às ${time(a.t)}, está ${a.status.toLowerCase()}.`
        : a
          ? `Olá! Meu horário na ${data.name} com ${P[a.p].name} em ${fmt(a.date)} às ${time(a.t)} para ${a.name} está ${a.status.toLowerCase()}.`
          : `Olá! Gostaria de saber mais sobre os serviços da ${data.name}.`;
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
      btn("Trocar serviço", "book.p=-1;chooseService()", "wide"),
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
        new Date(d + "T" + time(t)) <= brNow() ||
        (p.pause && t < mins(p.back) && t + duration > mins(p.pause)) ||
        data.busy.some(
          (a) =>
            (!book.old || a.id !== book.old) &&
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
    let x = brNow();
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
function reviewSlot(t) {
  let i = slots(book.date)[t];
  if (i == null) return pick(book.p, book.date);
  if (!data.user) return login(() => reviewSlot(t));
  if (!data.user.phone) return login(() => reviewSlot(t));
  let s = S[book.s];
  pop(
    "Confira seu horário",
    `<div class="box"><h3>${esc(s.name)}</h3><p>${fmt(book.date)} às ${time(t)} · ${s.min} min</p><p>Com ${esc(P[i].name)}</p><p>Cliente · ${esc(data.user.name)}</p>${reference(book)}<h2 class="accent">${money(s.price)}</h2></div>${data.autoWA && !book.old ? check("Aceito receber avisos deste agendamento por WhatsApp", "notify", 1, false) : ""}${data.demo ? "<p>Agenda de teste. Nenhuma reserva externa.</p>" : ""}${btn("Confirmar agendamento", "confirmSlot(" + t + "," + i + ")", "gold wide", "check")}${btn("Alterar horário", "pick(book.p,book.date)", "wide")}`,
  );
}
function reference(a) {
  let r = post(a.ref);
  return r ? `<div class="ref">${media(r)}${esc(r.name)}</div>` : "";
}

let filter = -1;
function appointments(owner) {
  let items = A.filter((a) =>
    owner
      ? (data.owner || a.p === data.staff) && (filter < 0 || a.p === filter)
      : a.own,
  ).sort((a, b) => a.date.localeCompare(b.date) || a.t - b.t);
  return (
    (owner && data.owner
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
  book = { s: a.s, p: a.p, ref: a.ref, old: id };
  chooseStaff();
}
function change(id, done) {
  pop(
    done ? "Concluir atendimento?" : "Cancelar agendamento?",
    btn(
      done ? "Confirmar conclusão" : "Sim, cancelar",
      "setStatus(" + id + "," + done + ")",
      "gold wide",
    ) + btn("Voltar", "modal.close()", "wide"),
  );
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
  let person = {
    ...v,
    name: v.nome.trim(),
    role: v.role.trim() || "Barbeiro",
    rate: +v.rate,
    days: d.getAll("days").map(Number),
    skills: d.getAll("skills").map(Number),
    active: !!v.active,
  };
  act({ op: "staff", person, i }, "Profissional salvo");
}
function editService(i = S.length) {
  let s = S[i] || { price: 45, min: 30 };
  pop(
    "Serviço",
    `<form onsubmit="event.preventDefault();serviceSave(this,${i})">${field("Nome", "nome", s.name)}${field("Preço (R$)", "price", s.price, "number", 'min="0" step="0.01" required')}${field("Duração (min)", "minutes", s.min, "number", 'min="5" max="600" required')}<h3>Profissionais</h3>${P.map((p, k) => check(p.name, "staff", k, !S[i] || p.skills.includes(i))).join("")}<button class="gold wide">Salvar serviço</button></form>`,
  );
}
function newPost() {
  pop(
    "Nova publicação",
    `<form onsubmit="event.preventDefault();publishPost(this)">${field("Título", "titleText")}<label>Foto ou vídeo de até 10 MB<input type="file" accept="image/*,video/*" name="file" required></label><label>Profissional e serviço<select name="link" required>${P.map((p, i) => ((data.owner || data.staff === i) && p.active ? p.skills.map((s) => `<option value="${i},${s}">${esc(p.name)} · ${esc(S[s].name)}</option>`).join("") : "")).join("")}</select></label><button class="gold wide">Publicar na barbearia</button></form>`,
  );
}

let data = {},
  page = "shop",
  tab = 0,
  admin = 0,
  one = false,
  tt,
  book = {},
  resume = null,
  S = [],
  P = [],
  A = [],
  F = [],
  cfg,
  auth,
  sdk,
  sending = false;
const post = (id) => F.find((x) => x.id === id),
  shopId = location.pathname.split("/").filter(Boolean)[0] || "imperial",
  central = location.pathname.startsWith("/admin/barber"),
  apiURL = window.BARBER_API || "/api";
const brNow = () =>
  new Date(
    new Date().toLocaleString("en-US", { timeZone: "America/Sao_Paulo" }),
  );
async function rpc(payload) {
  const headers = { "X-WDM": "1", "Content-Type": "application/json" };
  if (auth?.currentUser)
    headers.Authorization = "Bearer " + (await auth.currentUser.getIdToken());
  let response = await fetch(apiURL, {
    method: "POST",
    headers,
    body: JSON.stringify({ slug: shopId, rev: data.revision, ...payload }),
  });
  let result = await response
    .json()
    .catch(() => ({ error: "Servidor indisponível." }));
  if (!response.ok || result.error) {
    let e = new Error(result.error || "Falha no servidor.");
    e.status = response.status;
    throw e;
  }
  return result;
}
function apply(x) {
  data = x;
  P = x.team;
  A = x.appointments;
  S = x.services;
  F = x.posts;
  document.title = x.name + " · WDM Barber";
  document.documentElement.style.setProperty("--gold", x.theme);
  document.querySelector("footer").textContent =
    "WDM Barber" +
    (cfg.local ? " · Banco local neste computador" : "") +
    (x.demo ? " · Agenda de teste" : "");
  if (!data.live && data.owner) {
    page = "admin";
    admin = 4;
  }
  if (page === "admin" && !data.manager) page = "shop";
  render();
}
function displayError(e) {
  notice(e.message || "Erro de conexão. Tente novamente.");
}
async function act(payload, message, then) {
  if (sending) return;
  sending = true;
  try {
    const result = await rpc(payload);
    modal.close();
    apply(result);
    if (message) notice(message);
    then?.(result);
  } catch (e) {
    if (e.status === 409) {
      modal.close();
      apply(await rpc({ op: "state" }));
    }
    displayError(e);
  } finally {
    sending = false;
  }
}
async function refresh() {
  if (central) return centralPage();
  apply(await rpc({ op: "state" }));
}
async function init() {
  try {
    cfg = await rpc({ op: "config" });
    if (!cfg.local) {
      const base = "https://www.gstatic.com/firebasejs/11.10.0/";
      const { initializeApp } = await import(base + "firebase-app.js");
      sdk = await import(base + "firebase-auth.js");
      auth = sdk.getAuth(initializeApp(cfg.firebase));
      await auth.authStateReady();
      if (auth.currentUser && !auth.currentUser.emailVerified)
        await sdk.signOut(auth);
    }
    await refresh();
    if (cfg.setup) login(null, true);
    if (!central && location.hash === "#/agendar") start();
    if (!central && location.hash === "#/login")
      data.manager ? go("admin") : login();
  } catch (e) {
    app.innerHTML = `<h1>WDM Barber</h1><p>${esc(e.message)}</p>${btn("Entrar", "login()", "gold")}${btn("Tentar novamente", "location.reload()", "border")}`;
  }
}
function about() {
  return `<section class="box"><h2>${esc(data.name)}</h2><p>${esc(data.bio)}</p><p>${esc(data.address)}</p>${P.filter(
    (p) => p.active,
  )
    .map(
      (p) =>
        `<p><strong>${esc(p.name)}</strong><br>${p.days.map((d) => week[d]).join(", ")} · ${p.start} às ${p.end}${p.pause ? " · Pausa " + p.pause + " às " + p.back : ""}</p>`,
    )
    .join(
      "",
    )}<div class="row">${btn("Ver avaliações", "reviews()", "border", "star")}${btn("WhatsApp", "whatsapp()", "border", "wa")}</div></section>`;
}
function addReview(f) {
  if (!data.user) return login(() => addReview(f));
  act({ op: "review", text: f.msg.value, score: +f.score.value }, "", reviews);
}
function togglePost(id, field, detail) {
  if (!data.user) return login(() => togglePost(id, field, detail));
  act({ op: "toggle", id, field }, "", () => {
    if (detail) detailPost(id);
  });
}
function comment(id, text) {
  if (!data.user) return login(() => comment(id, text));
  act({ op: "comment", text, id }, "", () => detailPost(id, true));
}
function dropComment(id, index) {
  if (confirm("Excluir este comentário?"))
    act({ op: "removeComment", id, index }, "", () => detailPost(id));
}
function login(cb = null, register = false) {
  resume = cb;
  if (data.user && !central) {
    pop(
      "Meu perfil",
      `<p>${esc(data.user.email)}</p><form onsubmit="event.preventDefault();account(this,'profile')">${field("Nome", "nome", data.user.name)}${field("WhatsApp com DDD", "phone", data.user.phone, "tel")}<button class="gold wide">Salvar perfil</button></form>${btn("Sair", "signOut()", "wide")}`,
    );
    return;
  }
  pop(
    cfg.setup
      ? "Criar administrador local"
      : register
        ? "Criar conta"
        : "Entrar",
    `${cfg.setup ? "<p>A primeira conta deste computador administra o WDM Barber local. Use dados de teste e uma senha exclusiva.</p>" : ""}
 ${!cfg.local ? btn("Continuar com Google", "googleLogin()", "border wide", "user") : ""}
 <form onsubmit="event.preventDefault();account(this,'${register ? "register" : "signin"}')">
 ${register ? field("Nome", "nome") + (cfg.local ? field("WhatsApp com DDD", "phone", "", "tel") : "") : ""}
 ${field("E-mail", "mail", "", "email")}${field("Senha", "password", "", "password", 'minlength="8" maxlength="128" required autocomplete="' + (register ? "new-password" : "current-password") + '"')}
 <button class="gold wide">${register ? "Criar conta" : "Entrar"}</button></form>
 ${!cfg.setup ? btn(register ? "Já tenho uma conta" : "Criar conta", "login(resume," + !register + ")", "wide") : ""}
 ${!cfg.local && !register ? btn("Esqueci a senha", "resetPass()", "wide") : ""}`,
  );
}
function loginError(e) {
  notice(
    e.code
      ? "Confira o acesso, a verificação do e-mail e as credenciais."
      : e.message,
  );
}
async function resetPass() {
  try {
    let mail = modal.querySelector("[name=mail]").value;
    await sdk.sendPasswordResetEmail(auth, mail);
    notice("Confira o e-mail de recuperação.");
  } catch (e) {
    loginError(e);
  }
}
async function googleLogin() {
  try {
    await sdk.signInWithPopup(auth, new sdk.GoogleAuthProvider());
    await afterAuth();
  } catch (e) {
    loginError(e);
  }
}
async function afterAuth() {
  cfg.setup = false;
  modal.close();
  let cb = resume;
  resume = null;
  await refresh();
  if (!central && !data.user?.phone) return login(cb);
  cb?.();
}
async function account(f, op) {
  let email = f.mail?.value.trim(),
    password = f.password?.value,
    name = f.nome?.value.trim(),
    phone = f.phone?.value;
  try {
    if (op === "profile" || cfg.local)
      await rpc({ op, email, password, name, phone });
    else if (op === "register") {
      let r = await sdk.createUserWithEmailAndPassword(auth, email, password);
      await sdk.updateProfile(r.user, { displayName: name });
      await sdk.sendEmailVerification(r.user);
      await sdk.signOut(auth);
      login(resume);
      notice("Confirme o e-mail antes de entrar.");
      return;
    } else {
      const r = await sdk.signInWithEmailAndPassword(auth, email, password);
      if (!r.user.emailVerified) {
        await sdk.sendEmailVerification(r.user);
        await sdk.signOut(auth);
        notice("Confirme seu e-mail para entrar.");
        return;
      }
    }
    await afterAuth();
  } catch (e) {
    loginError(e);
  }
}
async function signOut() {
  try {
    if (cfg.local) await rpc({ op: "logout" });
    else await sdk.signOut(auth);
    location.reload();
  } catch (e) {
    displayError(e);
  }
}
function confirmSlot(t, i) {
  const s = S[book.s];
  act(
    {
      op: "book",
      id: book.old,
      s: book.s,
      ref: book.ref,
      date: book.date,
      p: i,
      t,
      min: s.min,
      price: s.price,
      notify: !!modal.querySelector("[name=notify]")?.checked,
    },
    "",
    (r) =>
      pop(
        "Horário confirmado",
        `<p>${fmt(book.date)} às ${time(t)} com ${esc(P[i].name)}.</p>${btn(page === "admin" ? "Agenda" : "Meus horários", page === "admin" ? "modal.close()" : "go('agenda')", "gold wide", "cal")}${btn("Preparar mensagem no WhatsApp", "whatsapp(" + r.created + ")", "wide", "wa")}`,
      ),
  );
}
function setStatus(id, done) {
  act({ op: "status", id, done }, "Agenda atualizada");
}
function serviceSave(f, i) {
  act(
    {
      op: "service",
      i,
      name: f.nome.value,
      price: +f.price.value,
      min: +f.minutes.value,
      ids: new FormData(f).getAll("staff").map(Number),
    },
    "Serviço salvo",
  );
}
function publishPost(f) {
  let [p, s] = f.link.value.split(",").map(Number);
  upload(f.file.files[0], { op: "post", name: f.titleText.value, p, s });
}
function upload(file, op) {
  if (!file || file.size > 10000000)
    return notice("Selecione um arquivo de até 10 MB.");
  let r = new FileReader();
  r.onload = () =>
    act({ ...op, file: r.result }, "Arquivo publicado", () => go("shop"));
  r.onerror = () => notice("Não foi possível ler o arquivo.");
  r.readAsDataURL(file);
}
function dashboard() {
  if (!data.manager) return go("shop");
  const opts = ["Agenda", "Equipe", "Serviços", "Financeiro", "Assinatura"],
    tabs = data.owner ? (data.live ? [0, 1, 2, 3, 4] : [4]) : [0];
  if (!tabs.includes(admin)) admin = tabs[0];
  app.innerHTML = `<div class="row between wraprow"><h1>Painel da barbearia</h1>${data.live ? btn("Nova publicação", "newPost()", "gold", "plus") : ""}</div><p>${esc(data.name)} · ${data.owner ? "Proprietário" : "Profissional"} ${data.root ? '<a href="/admin/barber/">Administração WDM</a>' : ""}</p><div class="tabs"><div class="scroll">${tabs.map((i) => btn(opts[i], "admin=" + i + ";render()", admin === i ? "on" : "")).join("")}</div></div>${[agenda, () => team(true), () => services(true), finance, settings][admin]()}`;
}
function agenda() {
  return `<div class="row wraprow">${btn("Atualizar agenda", "refresh().catch(displayError)", "border", "cal")}${btn("Bloquear período", "blockTime()", "border", "clock")}</div>${(data.blocks || []).map((x) => `<div class="line"><div>${esc(P[x.p].name)} · ${fmt(x.date)} · ${time(x.t)} – ${time(x.t + x.min)}</div>${btn("Liberar", "act({op:'unblock',id:" + x.id + "},'Liberado')")}</div>`).join("")}${appointments(true)}`;
}
function blockTime() {
  pop(
    "Bloquear período",
    `<form onsubmit="event.preventDefault();act({op:'block',date:this.day.value,p:+this.person.value,t:mins(this.from.value),min:mins(this.to.value)-mins(this.from.value)},'Período bloqueado')"><label>Profissional<select name="person">${P.map((p, i) => (data.owner || data.staff === i ? `<option value="${i}">${esc(p.name)}</option>` : "")).join("")}</select></label>${field("Dia", "day", dateKey(brNow()), "date")}${field("Início", "from", "12:00", "time")}${field("Fim", "to", "13:00", "time")}<button class="gold wide">Bloquear</button></form>`,
  );
}
function settings() {
  return `<div class="box"><h2>WDM Barber · R$ 39,90/mês</h2><p>Vários profissionais por barbearia · ${data.demo ? "Teste sem cobrança" : data.suspended ? "Acesso suspenso" : "Acesso até " + fmt(data.until)}</p><p>${esc(location.origin)}/${esc(data.id)}/</p>
 ${data.canPay ? payments() : "<p>Cobrança automática desativada.</p>"}<a class="border" href="WDM-Barber.png" download>Baixar logo WDM Barber</a></div>${data.live ? customize() : ""}`;
}
function customize() {
  return `<div class="box"><h2>Dados da barbearia</h2><form onsubmit="event.preventDefault();act({op:'settings',name:this.nome.value,wa:this.phone.value,address:this.address.value,theme:this.theme.value,bio:this.bio.value},'Dados salvos')">${field("Nome", "nome", data.name)}${field("Endereço", "address", data.address)}${field("Descrição", "bio", data.bio)}${field("WhatsApp com DDD", "phone", data.wa, "tel")}${field("Cor principal", "theme", data.theme, "color")}<button class="gold">Salvar dados</button></form>${["logo", "cover"].map((k) => `<form onsubmit="event.preventDefault();upload(this.image.files[0],{op:'brand',field:'${k}'})"><label>${k === "logo" ? "Logo" : "Capa"}<input type="file" required accept="image/jpeg,image/webp,image/png" name="image"></label><button class="border">Salvar ${k === "logo" ? "logo" : "capa"}</button></form>`).join("")}</div>`;
}
function payments() {
  return `<p>${esc(data.subscription || "Sem assinatura")}</p>${!data.subscription || data.subscription === "cancelled" ? btn("Assinar por R$ 39,90/mês", "subscribe()", "gold") : `${data.checkout ? '<a class="gold" href="' + esc(data.checkout) + '">Continuar no Mercado Pago</a>' : ""}${btn("Atualizar status", "act({op:'syncMP'},'Assinatura atualizada')", "border")}${btn("Cancelar assinatura", "cancelMP()")}`}`;
}
async function subscribe() {
  try {
    if (
      confirm(
        "Abrir o checkout do Mercado Pago para a assinatura mensal de R$ 39,90?",
      )
    )
      location.assign((await rpc({ op: "subscribe" })).link);
  } catch (e) {
    displayError(e);
  }
}
function cancelMP() {
  if (confirm("Cancelar a renovação desta assinatura?"))
    act({ op: "cancelMP" }, "Assinatura atualizada");
}
let registry = [];
async function centralPage() {
  $("head").innerHTML =
    '<a href="/" class="logo"><img src="mark.png" alt="">WDM<span>Barber</span></a>' +
    btn("Sair", "signOut()");
  try {
    registry = (await rpc({ op: "shops" })).shops;
    app.innerHTML = `<h1>Administração WDM</h1><p>R$ 39,90 por mês por barbearia</p>${btn("Cadastrar barbearia", "createShop()", "gold", "plus")}${cfg.local ? btn("Validar contas locais", "verifyAccounts()", "border") : ""}${registry.map((s, i) => `<div class="line"><div><strong>${esc(s.name)}</strong><small>${esc(s.owner)} · ${s.demo ? "Teste" : s.suspended ? "Suspensa" : fmt(s.until)} ${esc(s.status)}</small><a href="/${s.id}/">/${s.id}/</a></div>${btn("Gerenciar", "license(" + i + ")", "border")}</div>`).join("")}`;
  } catch (e) {
    app.innerHTML =
      "<h1>Administração WDM</h1><p>Acesso do administrador da plataforma.</p>" +
      btn("Entrar", "login()", "gold");
  }
}
async function verifyAccounts(id = "") {
  try {
    const r = await fetch("/local-users", {
      method: "POST",
      headers: { "X-WDM": "1", "X-Approve": id },
    });
    if (!r.ok) throw Error("Acesso negado");
    const users = await r.json();
    pop(
      "Validar contas locais",
      "<p>Confirme pessoalmente quem controla o e-mail antes de liberar a função vinculada.</p>" +
        (users
          .map(
            (u) =>
              `<p>${esc(u.name)} · ${esc(u.email)} ${btn("Validar", "verifyAccounts('" + u.id + "')", "border")}</p>`,
          )
          .join("") || "<p>Nenhuma conta pendente.</p>"),
    );
  } catch (e) {
    displayError(e);
  }
}
function createShop() {
  pop(
    "Nova barbearia",
    `<form onsubmit="event.preventDefault();centralSave({op:'newShop',slug:this.slug.value,name:this.nome.value,owner:this.owner.value,until:this.until.value})">${field("Nome", "nome")}${field("Endereço curto", "slug", "", "text", 'required pattern="[a-z][a-z0-9\\-]{1,39}"')}${field("E-mail do proprietário", "owner", "", "email")}${field("Acesso inicial até", "until", "", "date")}<button class="gold">Cadastrar</button></form>`,
  );
}
function license(i) {
  const s = registry[i];
  pop(
    esc(s.name),
    `<form onsubmit="event.preventDefault();centralSave({op:'license',slug:'${s.id}',until:this.until.value,suspended:this.suspended.checked})">${field("Acesso até", "until", s.until, "date")}${check("Suspensa", "suspended", 1, s.suspended)}<button class="gold">Salvar</button></form>`,
  );
}
async function centralSave(b) {
  try {
    await rpc(b);
    modal.close();
    await centralPage();
  } catch (e) {
    displayError(e);
  }
}
init();
if ("serviceWorker" in navigator)
  navigator.serviceWorker
    .register(new URL("sw.js", document.baseURI))
    .catch(() => {});
