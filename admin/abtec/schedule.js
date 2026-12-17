(() => {
  const TOTAL_LESSONS = 33;
  const scheduleModules = [
    { number: 1, name: "Windows", start: 1, end: 8 },
    { number: 2, name: "Word", start: 9, end: 16 },
    { number: 3, name: "Excel", start: 17, end: 28 },
    { number: 4, name: "PowerPoint", start: 29, end: 33 }
  ];
  const assessmentLessons = new Set([8, 16, 28, 33]);

  if (!document.querySelector('link[href="schedule.css"]')) {
    const style = document.createElement("link");
    style.rel = "stylesheet";
    style.href = "schedule.css?v=20261021.4";
    document.head.appendChild(style);
  }

  function isoDate(year, month, day) {
    return `${year}-${String(month).padStart(2, "0")}-${String(day).padStart(2, "0")}`;
  }

  function parseISO(iso) {
    const [year, month, day] = String(iso).split("-").map(Number);
    return new Date(Date.UTC(year, month - 1, day));
  }

  function dateToISO(date) {
    return isoDate(date.getUTCFullYear(), date.getUTCMonth() + 1, date.getUTCDate());
  }

  function addDays(iso, days) {
    const date = parseISO(iso);
    date.setUTCDate(date.getUTCDate() + days);
    return dateToISO(date);
  }

  function easterISO(year) {
    const a = year % 19;
    const b = Math.floor(year / 100);
    const c = year % 100;
    const d = Math.floor(b / 4);
    const e = b % 4;
    const f = Math.floor((b + 8) / 25);
    const g = Math.floor((b - f + 1) / 3);
    const h = (19 * a + b - d - g + 15) % 30;
    const i = Math.floor(c / 4);
    const k = c % 4;
    const l = (32 + 2 * e + 2 * i - h - k) % 7;
    const m = Math.floor((a + 11 * h + 22 * l) / 451);
    const month = Math.floor((h + l - 7 * m + 114) / 31);
    const day = ((h + l - 7 * m + 114) % 31) + 1;
    return isoDate(year, month, day);
  }

  function holidayMap(year) {
    const easter = easterISO(year);
    return new Map([
      [`${year}-01-01`, "Confraternização Universal"],
      [addDays(easter, -2), "Paixão de Cristo"],
      [`${year}-04-21`, "Tiradentes"],
      [`${year}-05-01`, "Dia do Trabalho"],
      [addDays(easter, 60), "Corpus Christi"],
      [`${year}-06-16`, "Aniversário de Salto"],
      [`${year}-07-09`, "Revolução Constitucionalista"],
      [`${year}-09-07`, "Independência do Brasil"],
      [`${year}-09-08`, "Nossa Senhora do Monte Serrat"],
      [`${year}-10-12`, "Nossa Senhora Aparecida"],
      [`${year}-11-02`, "Finados"],
      [`${year}-11-15`, "Proclamação da República"],
      [`${year}-11-20`, "Consciência Negra"],
      [`${year}-12-25`, "Natal"]
    ]);
  }

  function holidayName(iso) {
    const year = Number(String(iso).slice(0, 4));
    return holidayMap(year).get(iso) || null;
  }

  function isRecessDate(iso, recessStart, returnDate) {
    if (!recessStart || !returnDate) return false;
    return iso >= recessStart && iso < returnDate;
  }

  function moduleForLesson(lesson) {
    return scheduleModules.find(module => lesson >= module.start && lesson <= module.end) || scheduleModules[0];
  }

  function generateSchedule(startDate, recessStart = "", returnDate = "") {
    const schedule = [];
    const skipped = [];
    let candidate = startDate;

    while (schedule.length < TOTAL_LESSONS) {
      const holiday = holidayName(candidate);
      if (holiday) {
        skipped.push({ date: candidate, reason: holiday, type: "holiday" });
      } else if (isRecessDate(candidate, recessStart, returnDate)) {
        skipped.push({ date: candidate, reason: "Recesso ABTEC", type: "recess" });
      } else {
        const lesson = schedule.length + 1;
        const module = moduleForLesson(lesson);
        schedule.push({
          lesson,
          date: candidate,
          module: module.number,
          moduleName: module.name,
          assessment: assessmentLessons.has(lesson)
        });
      }
      candidate = addDays(candidate, 7);
    }

    return { schedule, skipped };
  }

  function formatScheduleDate(iso) {
    return new Intl.DateTimeFormat("pt-BR", { timeZone: "UTC", day: "2-digit", month: "2-digit", year: "numeric" })
      .format(parseISO(iso));
  }

  function getAdministeredDates(classId) {
    const dates = new Set();
    try {
      combinedHistory(classId).forEach(item => dates.add(item.date));
    } catch {
      (classes[classId]?.history || []).forEach(item => dates.add(item[0]));
      try {
        getSavedLessons().filter(item => item.classId === classId).forEach(item => dates.add(item.date));
      } catch { /* mantém datas importadas */ }
    }
    return dates;
  }

  function scheduleStatus(classId, date) {
    if (getAdministeredDates(classId).has(date)) return { label: "Ministrada", className: "done" };
    if (date < localDateISO()) return { label: "Pendente", className: "pending" };
    return { label: "Agendada", className: "planned" };
  }

  function validRecessRange(recessStart, returnDate) {
    if (!recessStart && !returnDate) return true;
    if (!recessStart || !returnDate) return false;
    return returnDate > recessStart;
  }

  function saveScheduleForClass(classId, startDate, recessStart = "", returnDate = "") {
    if (!classes[classId] || !startDate) return false;
    if (classes[classId].archivedAt) return false;
    if (!validRecessRange(recessStart, returnDate)) {
      showToast("Informe início e retorno do recesso, ou deixe os dois em branco.");
      return false;
    }

    const generated = generateSchedule(startDate, recessStart, returnDate);
    classes[classId].startDate = startDate;
    classes[classId].recessStart = recessStart;
    classes[classId].returnDate = returnDate;
    classes[classId].totalLessons = TOTAL_LESSONS;
    classes[classId].schedule = generated.schedule;
    classes[classId].skippedDates = generated.skipped;
    classes[classId].skippedHolidays = generated.skipped.filter(item => item.type === "holiday");
    saveClasses();
    return true;
  }

  function ensureClassStartField() {
    const form = document.getElementById("class-form");
    if (!form || document.getElementById("new-class-start")) return;
    const timeField = document.getElementById("new-class-time")?.closest(".field");
    if (!timeField) return;
    const field = document.createElement("div");
    field.className = "field";
    field.innerHTML = `
      <label for="new-class-start">Data da primeira aula</label>
      <input id="new-class-start" type="date" required>
      <small class="new-class-start-note">O sistema cria 33 aulas semanais e pula automaticamente os feriados. O recesso pode ser informado depois no Cronograma.</small>`;
    timeField.after(field);
  }

  function ensureScheduleNavigation() {
    const nav = document.querySelector(".main-nav");
    if (!nav || document.getElementById("schedule-nav")) return;
    const button = document.createElement("button");
    button.className = "schedule-nav-item";
    button.id = "schedule-nav";
    button.type = "button";
    button.innerHTML = `<span class="nav-icon" aria-hidden="true">33</span> Cronograma`;
    const agendaButton = nav.querySelector('[data-view="agenda"]');
    nav.insertBefore(button, agendaButton || null);
  }

  function ensureScheduleView() {
    if (document.getElementById("cronograma-view")) return;
    const content = document.querySelector(".content");
    const agendaView = document.getElementById("agenda-view");
    if (!content) return;

    const view = document.createElement("div");
    view.id = "cronograma-view";
    view.className = "view";
    view.innerHTML = `
      <section class="schedule-toolbar card">
        <div class="field">
          <label for="schedule-class-select">Turma</label>
          <select id="schedule-class-select"></select>
        </div>
        <div class="field">
          <label for="schedule-start-date">Primeira aula</label>
          <input id="schedule-start-date" type="date">
        </div>
        <div class="field">
          <label for="schedule-recess-start">Início do recesso <span>(opcional)</span></label>
          <input id="schedule-recess-start" type="date">
        </div>
        <div class="field">
          <label for="schedule-return-date">Retorno das aulas <span>(opcional)</span></label>
          <input id="schedule-return-date" type="date">
        </div>
        <button class="primary-button" id="generate-schedule" type="button">Atualizar cronograma <span>→</span></button>
      </section>
      <section class="schedule-recess-help">
        Não sabe ainda quando será o recesso? Deixe os dois campos em branco. Quando definir as datas, informe o início e o retorno e atualize o cronograma.
      </section>
      <section class="card schedule-card">
        <div class="section-heading">
          <div><span class="step">33</span><div><h2>Cronograma de aulas</h2><p>Datas semanais de referência, com feriados e recesso pulados automaticamente.</p></div></div>
          <span class="schedule-progress" id="schedule-progress">0/33 aulas ministradas</span>
        </div>
        <div class="schedule-holidays" id="schedule-holidays"></div>
        <div id="schedule-content"></div>
      </section>`;

    content.insertBefore(view, agendaView || null);
  }

  function populateScheduleClasses(preferredClassId) {
    const select = document.getElementById("schedule-class-select");
    if (!select) return;
    const current = preferredClassId && classes[preferredClassId]
      ? preferredClassId
      : (select.value && classes[select.value] ? select.value : selectedClass);
    setClassOptions(select, current, Boolean(classes[current]?.archivedAt && (preferredClassId === current || select.value === current)));
  }

  function currentScheduleClassId() {
    return document.getElementById("schedule-class-select")?.value || selectedClass;
  }

  function renderSchedule() {
    populateScheduleClasses();
    const classId = currentScheduleClassId();
    const current = classes[classId];
    const startInput = document.getElementById("schedule-start-date");
    const recessInput = document.getElementById("schedule-recess-start");
    const returnInput = document.getElementById("schedule-return-date");
    const content = document.getElementById("schedule-content");
    const holidayBox = document.getElementById("schedule-holidays");
    const progress = document.getElementById("schedule-progress");
    if (!current || !content) return;
    const archived = Boolean(current.archivedAt);
    for (const control of [startInput, recessInput, returnInput, document.getElementById("generate-schedule")]) {
      if (control) control.disabled = archived;
    }

    if (startInput) startInput.value = current.startDate || "";
    if (recessInput) recessInput.value = current.recessStart || "";
    if (returnInput) returnInput.value = current.returnDate || "";

    if (!current.startDate) {
      if (holidayBox) holidayBox.innerHTML = "";
      if (progress) progress.textContent = `0/${TOTAL_LESSONS} aulas ministradas`;
      content.innerHTML = `<div class="schedule-empty">Defina a data da primeira aula para gerar o cronograma desta turma.</div>`;
      return;
    }

    let preview = null;
    if (!Array.isArray(current.schedule) || current.schedule.length !== TOTAL_LESSONS) {
      if (archived) preview = generateSchedule(current.startDate, current.recessStart || "", current.returnDate || "");
      else saveScheduleForClass(classId, current.startDate, current.recessStart || "", current.returnDate || "");
    }

    const schedule = preview?.schedule || classes[classId].schedule || [];
    const skipped = preview?.skipped || classes[classId].skippedDates || (classes[classId].skippedHolidays || []).map(item => ({
      date: item.date,
      reason: item.reason || item.holiday,
      type: "holiday"
    }));
    const administered = getAdministeredDates(classId);
    const administeredCount = schedule.filter(item => administered.has(item.date)).length;
    const recordedCount = combinedHistory(classId).length;
    const outsideCount = combinedHistory(classId).filter(item => !schedule.some(planned => planned.date === item.date)).length;
    if (progress) progress.textContent = `${recordedCount} aulas registradas · ${administeredCount}/${TOTAL_LESSONS} datas do cronograma concluídas${outsideCount ? ` · ${outsideCount} fora do cronograma` : ""}`;

    if (holidayBox) {
      holidayBox.innerHTML = skipped.length
        ? `<strong>Datas puladas no cronograma</strong>${skipped.map(item => `${formatScheduleDate(item.date)} — ${escapeHTML(item.reason || "Sem aula")}`).join(" · ")}`
        : "";
    }

    content.innerHTML = `<div class="schedule-table-wrap"><table class="schedule-table">
      <thead><tr><th>Aula</th><th>Data</th><th>Módulo</th><th>Curso</th><th>Tipo</th><th>Avaliação</th><th>Status</th></tr></thead>
      <tbody>${schedule.map(item => {
        const status = scheduleStatus(classId, item.date);
        return `<tr>
          <td class="schedule-number">${item.lesson}</td>
          <td class="schedule-date">${formatScheduleDate(item.date)}</td>
          <td>${item.module}</td>
          <td class="schedule-module">${escapeHTML(item.moduleName)}</td>
          <td><span class="schedule-chip ${item.assessment ? "assessment" : "practice"}">${item.assessment ? "Avaliação" : "Prática"}</span></td>
          <td><span class="schedule-chip ${item.assessment ? "yes" : "no"}">${item.assessment ? "Sim" : "Não"}</span></td>
          <td><span class="schedule-chip ${status.className}">${status.label}</span></td>
        </tr>`;
      }).join("")}</tbody>
    </table></div>`;
  }

  function openScheduleView(archiveId) {
    document.querySelectorAll(".view").forEach(item => item.classList.toggle("active", item.id === "cronograma-view"));
    document.querySelectorAll(".nav-item").forEach(item => item.classList.remove("active"));
    document.getElementById("grades-nav")?.classList.remove("active");
    document.getElementById("schedule-nav")?.classList.add("active");
    document.getElementById("view-eyebrow").textContent = "PLANEJAMENTO";
    document.getElementById("view-title").textContent = "Cronograma de aulas";
    document.getElementById("view-description").textContent = "Acompanhe as 33 aulas previstas, os feriados e o recesso da turma.";
    populateScheduleClasses(typeof archiveId === "string" && classes[archiveId]?.archivedAt ? archiveId : selectedClass);
    renderSchedule();
    document.querySelector(".sidebar")?.classList.remove("open");
  }

  ensureClassStartField();
  ensureScheduleNavigation();
  ensureScheduleView();
  populateScheduleClasses(selectedClass);

  const classForm = document.getElementById("class-form");
  classForm?.addEventListener("submit", () => {
    const startDate = document.getElementById("new-class-start")?.value;
    const beforeIds = new Set(Object.keys(classes));
    setTimeout(() => {
      const newClassId = Object.keys(classes).find(id => !beforeIds.has(id));
      if (!newClassId || !startDate) return;
      saveScheduleForClass(newClassId, startDate);
      populateScheduleClasses(newClassId);
      renderSchedule();
    }, 0);
  }, true);

  window.openArchivedSchedule = id => openScheduleView(id);
  document.getElementById("schedule-nav")?.addEventListener("click", openScheduleView);
  document.querySelectorAll(".nav-item").forEach(item => item.addEventListener("click", () => document.getElementById("schedule-nav")?.classList.remove("active")));
  document.getElementById("grades-nav")?.addEventListener("click", () => document.getElementById("schedule-nav")?.classList.remove("active"));
  document.getElementById("schedule-class-select")?.addEventListener("change", renderSchedule);
  document.getElementById("generate-schedule")?.addEventListener("click", () => {
    const classId = currentScheduleClassId();
    const startDate = document.getElementById("schedule-start-date")?.value;
    const recessStart = document.getElementById("schedule-recess-start")?.value || "";
    const returnDate = document.getElementById("schedule-return-date")?.value || "";
    if (!startDate) return showToast("Informe a data da primeira aula.");
    if (!saveScheduleForClass(classId, startDate, recessStart, returnDate)) return;
    renderSchedule();
    showToast(recessStart ? "Cronograma atualizado com o recesso." : "Cronograma de 33 aulas atualizado.");
  });
})();
