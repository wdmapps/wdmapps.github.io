/* Diretório central das turmas ativas ABTEC. */
(() => {
  "use strict";
  const directory = el("classes-directory");
  const search = el("classes-search");
  const count = el("classes-active-count");
  let editingClassId = null;
  let savingName = false;
  const renameDialog = document.createElement("dialog");
  renameDialog.id = "rename-class-dialog";
  renameDialog.className = "management-dialog";
  renameDialog.innerHTML = `
    <form id="rename-class-form">
      <div class="dialog-heading"><span>✎</span><div><h2>Editar nome da turma</h2><p>Os alunos e registros serão mantidos.</p></div></div>
      <div class="field">
        <label for="rename-class-name">Nome da turma</label>
        <input id="rename-class-name" type="text" maxlength="50" required>
      </div>
      <div class="dialog-actions">
        <button class="cancel-button" id="rename-class-cancel" type="button">Cancelar</button>
        <button class="primary-button" id="rename-class-save" type="submit">Salvar alterações</button>
      </div>
    </form>`;
  document.body.appendChild(renameDialog);
  const nameInput = el("rename-class-name");

  function validateClassName(classId, value) {
    const current = classes[classId];
    if (!current || current.archivedAt) return { error: "Selecione uma turma ativa." };
    const name = value.trim();
    if (!name || name.length > 50) return { error: "Informe um nome de até 50 caracteres." };
    if (Object.entries(classes).some(([id, item]) => id !== classId &&
      item.name.toLocaleLowerCase("pt-BR") === name.toLocaleLowerCase("pt-BR"))) {
      return { error: "Já existe uma turma com esse nome." };
    }
    return { name, current };
  }

  function openRenameClass(classId) {
    if (!classes[classId] || classes[classId].archivedAt || savingName) return;
    editingClassId = classId;
    nameInput.value = classes[classId].name;
    openDialog(renameDialog);
    requestAnimationFrame(() => nameInput.select());
  }

  el("rename-class-cancel").addEventListener("click", () => closeDialog(renameDialog));
  renameDialog.addEventListener("close", () => { editingClassId = null; });
  el("rename-class-form").addEventListener("submit", async event => {
    event.preventDefault();
    if (savingName) return;
    const classId = editingClassId;
    const result = validateClassName(classId, nameInput.value);
    if (result.error) return showToast(result.error);
    const { name, current } = result;
    if (name === current.name) return closeDialog(renameDialog);
    const previousName = current.name, previousShortName = current.shortName;
    const hadShortName = Object.prototype.hasOwnProperty.call(current, "shortName");
    current.name = name;
    current.shortName = name;
    try {
      saveClasses();
    } catch {
      current.name = previousName;
      if (hadShortName) current.shortName = previousShortName;
      else delete current.shortName;
      return showToast("Não foi possível salvar o nome. Tente novamente.");
    }
    // Mantém os IDs e as seleções existentes, inclusive rascunhos de outras telas.
    for (const selectId of ["class-select", "history-class-select", "roster-class-select", "grade-class-select", "schedule-class-select"]) {
      const select = el(selectId);
      if (!select) continue;
      for (const option of select.options) {
        if (option.value === classId) option.textContent = name;
      }
    }
    closeDialog(renameDialog);
    renderDashboard();
    renderCalendar();
    renderClassesDirectory();
    savingName = true;
    try {
      const ok = await window.WDM_ABTEC_SYNC.flush();
      showToast(ok ? "Nome da turma atualizado e sincronizado." : "Nome atualizado no dispositivo; sincronização pendente.");
    } catch {
      showToast("Nome atualizado no dispositivo; sincronização pendente.");
    } finally {
      savingName = false;
    }
  });

  function activeEntries() {
    return Object.entries(classes).filter(([, item]) => !item.archivedAt);
  }

  function renderClassesDirectory() {
    const all = activeEntries();
    const term = search.value.trim().toLocaleLowerCase("pt-BR");
    const entries = all.filter(([, item]) => item.name.toLocaleLowerCase("pt-BR").includes(term));
    count.textContent = `${all.length} ${all.length === 1 ? "turma ativa" : "turmas ativas"}`;
    directory.innerHTML = entries.map(([id, item]) => {
      const safeId = escapeHTML(id);
      const totalAbsences = item.students.reduce((sum, student) => sum + Number(student[1] || 0), 0);
      return `<article class="class-directory-card">
        <div class="class-directory-info">
          <div class="class-directory-title"><strong>${escapeHTML(item.name)}</strong><span class="class-status-active">Em andamento</span></div>
          <div class="class-directory-details">
            <span>◷ ${escapeHTML(item.time || "Não informado")}</span>
            <span>◎ ${item.students.length} alunos</span>
            <span>▤ ${combinedHistory(id).length} aulas</span>
            <span>! ${totalAbsences} faltas</span>
          </div>
        </div>
        <div class="class-directory-actions">
          <button type="button" class="primary-button" data-class-action="chamada" data-class-id="${safeId}">Abrir diário</button>
          <button type="button" class="utility-button add" data-class-action="alunos" data-class-id="${safeId}">Alunos</button>
          <button type="button" class="utility-button add" data-class-action="historico" data-class-id="${safeId}">Histórico</button>
          <button type="button" class="utility-button add" data-class-action="editar" data-class-id="${safeId}">Editar nome</button>
          <button type="button" class="utility-button add archive-directory-button" data-class-action="arquivar" data-class-id="${safeId}">Arquivar</button>
        </div>
      </article>`;
    }).join("") || `<div class="empty-state">${term ? "Nenhuma turma encontrada para esta pesquisa." : "Nenhuma turma ativa cadastrada."}</div>`;
  }

  function selectActiveClass(classId) {
    selectedClass = classId;
    classSelect.value = classId;
    historyClassSelect.value = classId;
    rosterClassSelect.value = classId;
  }

  directory.addEventListener("click", event => {
    const button = event.target.closest("button[data-class-action]");
    if (!button) return;
    const classId = button.dataset.classId;
    if (!classes[classId] || classes[classId].archivedAt) return renderClassesDirectory();
    const action = button.dataset.classAction;
    if (action === "editar") return openRenameClass(classId);
    selectActiveClass(classId);
    classSelect.dispatchEvent(new Event("change", { bubbles: true }));
    if (action === "arquivar") {
      el("archive-class").click();
      renderClassesDirectory();
      return;
    }
    if (action === "chamada") switchView("chamada");
    else if (action === "alunos") switchView("alunos");
    else if (action === "historico") switchView("historico");
    if (action === "alunos") { rosterClassSelect.value = classId; renderRoster(); }
    if (action === "historico") { historyClassSelect.value = classId; renderHistory(); }
  });

  search.addEventListener("input", renderClassesDirectory);
  el("create-class-from-list").addEventListener("click", () => openDialog(el("class-dialog")));
  const originalRefresh = refreshClassSelectors;
  refreshClassSelectors = function (...args) {
    originalRefresh(...args);
    renderClassesDirectory();
  };
  const originalRenderDashboard = renderDashboard;
  renderDashboard = function (...args) {
    const result = originalRenderDashboard(...args);
    if (el("turmas-view").classList.contains("active")) renderClassesDirectory();
    return result;
  };
  window.renderClassesDirectory = renderClassesDirectory;
  renderClassesDirectory();
})();
