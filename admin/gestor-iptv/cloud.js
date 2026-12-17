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
  const groups=["clients","servers","plans","payments","expenses","settings"];
  const refFor=(group,key)=>documentRef().collection("gestor_"+group).doc(key);
  const clone=x=>JSON.parse(JSON.stringify(x));
  const canonical=x=>JSON.stringify(x,(_,v)=>v&&typeof v==="object"&&!Array.isArray(v)
    ?Object.fromEntries(Object.keys(v).sort().map(k=>[k,v[k]])):v);
  const encoder=new TextEncoder();
  const bytes=text=>encoder.encode(text);
  const as64=a=>{
    let s="";
    for(let i=0;i<a.length;i+=16384)s+=String.fromCharCode(...a.subarray(i,i+16384));
    return btoa(s);
  };
  const raw=s=>Uint8Array.from(atob(s),c=>c.charCodeAt(0));
  const random=n=>crypto.getRandomValues(new Uint8Array(n));
  const importKey=value=>crypto.subtle.importKey("raw",raw(value),"AES-GCM",false,["encrypt","decrypt"]);
  const alg=(group,key,iv)=>({name:"AES-GCM",iv,additionalData:bytes(group+"/"+key)});
  const localDay=()=>new Date().toLocaleDateString("en-CA");
  const snapData=snap=>snap.data()||{};
  const oldState=root=>root.gestorState||fromLegacy(root.clients);
  const conflict="O Gestor mudou em outro dispositivo. Recarregue antes de salvar.";
  let root=null,loaded=null;
  function sameSource(a,b){
    return (a.gestorRevision||0)===(b.gestorRevision||0)&&canonical(a.gestorState||a.clients||null)===canonical(b.gestorState||b.clients||null)
      &&canonical(a.gestorLayout||null)===canonical(b.gestorLayout||null);
  }
  function requireCurrent(actual){
    if(!root||!sameSource(actual,root))throw Error(conflict);
  }
  function parts(state){
    const rest={...state},out={};
    for(const group of groups.slice(0,-1)){out[group]=state[group];delete rest[group];}
    return {...out,settings:rest};
  }
  // Páginas imutáveis, cifradas. A chave e a lista de versões ficam no documento administrativo.
  async function readLayout(layout,manifest=layout.current){
    const key=await importKey(layout.key);
    const pairs=await Promise.all(groups.map(async group=>{
      if(!manifest[group]?.length)throw Error("Índice incompleto: "+group);
      const chunks=await Promise.all(manifest[group].map(async id=>{
        const doc=snapData(await refFor(group,id).get({source:"server"}));
        if(!doc.payload)throw Error("Falta uma parte do backup. Nenhum dado foi substituído.");
        return new Uint8Array(await crypto.subtle.decrypt(alg(group,id,raw(doc.iv)),key,raw(doc.payload)));
      }));
      const combined=new Uint8Array(chunks.reduce((n,x)=>n+x.length,0));
      let at=0;for(const x of chunks){combined.set(x,at);at+=x.length;}
      return [group,JSON.parse(new TextDecoder().decode(combined))];
    }));
    const {settings,...lists}=Object.fromEntries(pairs);
    return {...settings,...lists};
  }
  function historyOf(layout){
    return layout?[layout.current,...layout.backups.map(b=>b.manifest)]:[];
  }
  async function prepare(state,prior,forceBackup){
    const old=root.gestorLayout,layout=old?clone(old):{key:as64(random(32)),current:{},backups:[]};
    const key=await importKey(layout.key),writes=[],remove=[];
    const prev=prior?parts(prior):{},values=parts(state);
    const day=localDay();
    if(old&&(forceBackup||layout.backups[0]?.day!==day))
      layout.backups=[{day,at:Date.now(),manifest:clone(old.current)},...layout.backups].slice(0,7);
    for(const group of groups){
      if(old&&canonical(values[group])===canonical(prev[group]))continue;
      const payload=bytes(JSON.stringify(values[group]));
      layout.current[group]=[];
      for(let offset=0;offset<payload.length;offset+=400000){
        const id=crypto.randomUUID(),iv=random(12),chunk=payload.subarray(offset,offset+400000);
        const cipher=await crypto.subtle.encrypt(alg(group,id,iv),key,chunk);
        const plain=await crypto.subtle.decrypt(alg(group,id,iv),key,cipher);
        if(!new Uint8Array(plain).every((x,i)=>x===chunk[i]))throw Error("Falha ao verificar dados.");
        layout.current[group].push(id);
        writes.push([refFor(group,id),{iv:as64(iv),payload:as64(new Uint8Array(cipher))}]);
      }
    }
    if(!old)layout.backups.push({day,at:Date.now(),manifest:clone(layout.current)});
    for(const group of groups){
      const retained=new Set(historyOf(layout).flatMap(m=>m[group]));
      for(const id of new Set(historyOf(old).flatMap(m=>m[group])))
        if(!retained.has(id))remove.push(refFor(group,id));
    }
    return {layout,writes,remove};
  }
  async function gzip(text){
    if(typeof CompressionStream==="undefined")return {json:text};
    const stream=new Blob([text]).stream().pipeThrough(new CompressionStream("gzip"));
    return {gzip:as64(new Uint8Array(await new Response(stream).arrayBuffer()))};
  }
  async function unpack(b){
    if(b.json)return JSON.parse(b.json);
    const stream=new Blob([raw(b.gzip)]).stream().pipeThrough(new DecompressionStream("gzip"));
    return JSON.parse(await new Response(stream).text());
  }
  async function persist(state,{migrate=false,forceBackup=false}={}){
    await adminUser();
    if(!root)throw Error("Abra o painel antes de salvar.");
    const prior=loaded,original=root,revision=(root.gestorRevision||0)+1;
    const patch={gestorRevision:revision,gestorUpdatedAt:firebase.firestore.FieldValue.serverTimestamp()};
    let additions=[],removals=[];
    if(root.gestorLayout||migrate){
      if(migrate){
        if(root.gestorLayout||canonical(state)!==canonical(loaded))throw Error(conflict);
        // Exige permissão de leitura em todas as coleções antes da transação.
        await Promise.all(groups.map(g=>refFor(g,"schema").get({source:"server"})));
      }
      const result=await prepare(state,prior,forceBackup);
      patch.gestorLayout=result.layout;additions=result.writes;removals=result.remove;
    }else{
      patch.gestorState=state;
      const day=localDay();
      let copies=[...(root.gestorCopies||[])];
      if(prior&&(forceBackup||copies[0]?.day!==day))
        copies=[{day,at:Date.now(),...await gzip(JSON.stringify(prior))},...copies].slice(0,7);
      patch.gestorCopies=copies;
      const size=()=>bytes(JSON.stringify({...root,...patch})).length;
      while(copies.length>1&&size()>920000)copies.pop();
      if(size()>920000)throw Error("Espaço insuficiente. Exporte um backup e ative as coleções em Ajustes → Conta.");
    }
    if(original!==root)throw Error(conflict);
    const db=firebase.firestore(),ref=documentRef();
    await db.runTransaction(async tx=>{
      const current=snapData(await tx.get(ref));
      requireCurrent(current);
      if(original!==root)throw Error(conflict);
      for(const [doc,value] of additions)tx.set(doc,value);
      for(const doc of removals)tx.delete(doc);
      tx.set(ref,patch,{mergeFields:Object.keys(patch)});
    });
    root={...original,...patch};loaded=clone(state);
  }
  window.WDM_GESTOR_STORAGE = {
    async authenticate(){
      if(!await requireAuth())throw Error("Acesso administrativo não autorizado.");
      const current=await adminUser();
      return {id:current.uid,email:current.email,name:current.displayName||"WDM Admin"};
    },
    async load(){
      await adminUser();
      const next=snapData(await documentRef().get({source:"server"}));
      const state=next.gestorLayout?await readLayout(next.gestorLayout):oldState(next);
      root=next;loaded=clone(state);return clone(state);
    },
    async migrate(){
      if(!loaded||root.gestorLayout)throw Error("Nenhuma migração pendente.");
      const before=canonical(loaded);
      await persist(clone(loaded),{migrate:true});
      if(canonical(await this.load())!==before)throw Error("Confira a migração antes de continuar.");
    },
    info(){
      const copies=root?.gestorLayout?.backups||root?.gestorCopies||[];
      return {split:!!root?.gestorLayout,copies:copies.map(({day,at})=>({day,at}))};
    },
    async copy(index){
      await adminUser();
      if(root.gestorLayout)return readLayout(root.gestorLayout,root.gestorLayout.backups[index].manifest);
      return unpack(root.gestorCopies[index]);
    },
    save:persist,
    logout
  };
})();
