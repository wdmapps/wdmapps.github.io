(function () {
  "use strict";
  const documentRef = () => firebase.firestore().collection("wdmAdmin").doc("iptv");
  async function adminUser() {
    const current = await firebaseUser();
    if (!isAllowedAdmin(current)) throw new Error("Entre com a conta administrativa para continuar.");
    return current;
  }
  function fromLegacy(clients) {
    if (!Array.isArray(clients) || !clients.length) return null;
    const definitions = { Mensal: 1, Trimestral: 3, Semestral: 6, Anual: 12 };
    const plans = Object.entries(definitions).map(([name, months]) => ({
      id: "legacy-" + name.toLowerCase(), serverId: "s1", name, months,
      amount: Number(clients.find(c => c?.plan === name)?.value) || 0
    }));
    return {
      profile: "WDM IPTV",
      servers: [{ id: "s1", name: "Servidor 1", type: "Outro" }, { id: "s2", name: "Servidor 2", type: "Outro" }],
      plans,
      clients: clients.filter(c => c && c.id && c.name).map(c => ({
        id: String(c.id),
        name: String(c.name),
        phone: String(c.whatsapp || ""),
        serverId: "s1",
        planId: plans.find(p => p.name === c.plan)?.id || "",
        amount: Number(c.value) || 0,
        due: c.renewalDate || new Date().toISOString().slice(0, 10),
        paid: false,
        notes: [`Usuário IPTV: ${c.username || "—"}`, c.email ? `E-mail: ${c.email}` : ""].filter(Boolean).join("\n")
      })),
      payments: [], expenses: [], pix: { key: "", name: "", city: "" }, theme: "light"
    };
  }
  window.WDM_GESTOR_STORAGE = {
    async authenticate() {
      if (!await requireAuth()) throw new Error("Acesso administrativo não autorizado.");
      const current = await adminUser();
      return { id: current.uid, email: current.email, name: current.displayName || "WDM Admin" };
    },
    async load() {
      await adminUser();
      const snapshot = await documentRef().get();
      const contents = snapshot.data() || {};
      return contents.gestorState || fromLegacy(contents.clients);
    },
    async save(state) {
      await adminUser();
      const size = new TextEncoder().encode(JSON.stringify(state)).length;
      if (size > 750000) throw new Error("O limite de dados foi atingido. Exporte um backup em Ajustes → Conta.");
      await documentRef().set({
        gestorState: state,
        gestorUpdatedAt: firebase.firestore.FieldValue.serverTimestamp()
      }, { merge: true });
    },
    logout
  };
})();
