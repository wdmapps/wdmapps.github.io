// Operações locais sobre uma cópia. O chamador só exibe o resultado após a transação.
(function(root) {
  "use strict";
  const cents=n=>Math.round(Number(n)*100);
  function check(ok,msg){ if(!ok)throw Error(msg); }
  function validDate(s){return /^\d{4}-\d{2}-\d{2}$/.test(s)&&Number.isFinite(Date.parse(s))&&new Date(s).toISOString().slice(0,10)===s;}
  function validate(d){
    for(const k of ["servers","plans","clients","payments","expenses"]){
      check(Array.isArray(d?.[k]),"Backup sem a lista "+k);
      const ids=new Set();
      for(const x of d[k]){
        check(x&&typeof x.id==="string"&&/^[\w.:-]{1,160}$/.test(x.id)&&!ids.has(x.id),"Identificador inválido ou repetido em "+k);
        ids.add(x.id);
        if(["servers","clients","plans"].includes(k))check(typeof x.name==="string"&&x.name.trim(),"Nome inválido.");
        if(k!=="servers")check(Number.isFinite(Number(x.amount))&&Number(x.amount)>=0,"Valor inválido.");
        if(k==="clients")check(validDate(x.due),"Vencimento inválido.");
        if(k==="payments"||k==="expenses")check(validDate(x.date),"Data inválida.");
        if(k==="plans")check(Number.isInteger(+x.months)&&+x.months>0,"Duração inválida.");
        if(k==="servers"&&x.tracking)check(Number.isSafeInteger(x.balance)&&x.balance>=0&&Number.isSafeInteger(x.unitCents)&&x.unitCents>=0,"Créditos ou custo inválidos.");
      }
    }
    check(!d.profile||typeof d.profile==="string","Perfil inválido.");
    return d;
  }
  function next(due,day,months){
    check(validDate(due)&&validDate(day)&&Number.isInteger(months)&&months>=1&&months<=120,"Informe a duração correta do plano.");
    const d=new Date((due<day?day:due)+"T12:00:00Z"),n=d.getUTCDate();
    d.setUTCDate(1); d.setUTCMonth(d.getUTCMonth()+months);
    const end=new Date(d);end.setUTCMonth(end.getUTCMonth()+1,0);
    d.setUTCDate(Math.min(n,end.getUTCDate()));
    return d.toISOString().slice(0,10);
  }
  function details(d,c){
    const server=d.servers.find(s=>s.id===c.serverId);
    const plan=d.plans.find(p=>p.id===c.planId&&p.serverId===c.serverId);
    return {server,plan,months:plan?+plan.months:null,units:plan?.units??null};
  }
  function remember(d){
    for(const p of d.payments){
      const c=d.clients.find(x=>x.id===p.clientId);
      p.clientName ||= c?.name||"Cliente removido";
      p.serverName ||= d.servers.find(s=>s.id===p.serverId)?.name||"Sem servidor";
    }
  }
  function record(d,c,day,id){
    check(c&&!c.suspended&&!c.paid,"Cliente suspenso ou pagamento já registrado.");
    const {server,plan}=details(d,c);
    const p={id,clientId:c.id,clientName:c.name,serverId:c.serverId,serverName:server?.name||"Sem servidor",
      planName:plan?.name||"",amount:cents(c.amount)/100,date:day,due:c.due};
    d.payments.push(p);c.paid=true;c.paymentId=id;return p;
  }
  function renew(d,c,day,months,units){
    check(c&&!c.suspended&&c.paid,"Confirme o pagamento antes de renovar.");
    const {server}=details(d,c);
    check(server,"Selecione o servidor do cliente.");
    const due=next(c.due,day,months);
    const p=d.payments.find(x=>x.id===c.paymentId&&x.clientId===c.id&&!x.reversed);
    if(p)check(!p.renewedTo&&p.serverId===server.id&&p.due===c.due,"Pagamento pertence a outro vencimento ou servidor.");
    if(server.tracking){
      check(Number.isSafeInteger(units)&&units>0,"Informe os créditos utilizados.");
      check(server.balance>=units,"Saldo de créditos insuficiente. Confira o servidor em Ajustes.");
      if(p){p.units=units;p.unitCents=server.unitCents;p.costCents=units*server.unitCents;}
      server.balance-=units;
    }
    if(p){p.renewedTo=due;p.renewedOn=day;}
    c.due=due;c.paid=false;delete c.paymentId;
  }
  function reverse(d,p,day,reason){
    check(p&&!p.reversed&&reason.trim(),"Informe o motivo do estorno.");
    const c=d.clients.find(x=>x.id===p.clientId);
    if(c&&p.due){
      check(!d.payments.slice(d.payments.indexOf(p)+1).some(x=>!x.reversed&&x.clientId===p.clientId),"Estorne primeiro o pagamento mais recente deste cliente.");
      check(c.serverId===p.serverId&&(p.renewedTo?c.due===p.renewedTo&&!c.paid:c.paymentId===p.id&&c.due===p.due),"O cadastro mudou. Confira o servidor e o vencimento antes de estornar.");
      c.due=p.due;c.paid=false;delete c.paymentId;
    }
    if(p.units){
      const s=d.servers.find(x=>x.id===p.serverId);
      check(s&&Number.isInteger(s.balance),"Confira o saldo do servidor antes do estorno.");
      s.balance+=p.units;
    }
    p.reversed={date:day,reason:reason.trim()};
  }
  function totals(d,year){
    const rows=new Map(d.servers.map(s=>[s.id,{name:s.name,income:0,cost:0,unknown:0,units:0}]));
    for(const p of d.payments){
      if(p.reversed||!p.date.startsWith(String(year)))continue;
      if(!rows.has(p.serverId))rows.set(p.serverId,{name:p.serverName||"Sem servidor",income:0,cost:0,unknown:0,units:0});
      const r=rows.get(p.serverId); r.income+=cents(p.amount);
      if(p.costCents==null)r.unknown++;else {r.cost+=p.costCents;r.units+=p.units;}
    }
    return [...rows.values()];
  }
  function forecast(clients,day,n){
    const start=Date.parse(day),end=start+n*86400000;
    return clients.filter(c=>!c.suspended&&!c.paid&&Date.parse(c.due)>=start&&Date.parse(c.due)<end)
      .reduce((t,c)=>t+cents(c.amount),0)/100;
  }
  function message(c,day,date,payment){
    const first=(payment?.clientName||c.name||"").trim().split(/\s+/)[0];
    const name=first===first.toUpperCase()||first===first.toLowerCase()
      ?first.charAt(0).toUpperCase()+first.slice(1).toLowerCase():first;
    const hello=name?"Oi, "+name+"!":"Oi!";
    // Símbolos de um único código UTF-16 para o link do WhatsApp.
    if(payment||c.paid){
      const confirmation=payment?.renewedTo
        ?"Recebemos seu pagamento e renovamos seu plano da WDM IPTV até "+date+".\n\nObrigado por continuar com a gente! Aproveite a programação!"
        :"Recebemos seu pagamento. Obrigado por escolher a WDM IPTV!\n\nSe tiver alguma dúvida, é só me chamar por aqui.";
      return hello+" \u2705\n\n"+confirmation;
    }
    const greeting=hello+" Tudo bem? \u2728\n\n";
    if(c.due<day){
      return greeting+"Seu plano da WDM IPTV venceu em "+date+".\n\nQuer voltar a assistir à sua programação favorita? É só me responder por aqui que eu te ajudo a renovar!";
    }
    if(c.due===day){
      return greeting+"Seu plano da WDM IPTV vence hoje ("+date+").\n\nQuer renovar agora pra continuar assistindo sem pausa? Posso te ajudar por aqui!";
    }
    return greeting+"Passando pra lembrar que seu plano da WDM IPTV vence em "+date+".\n\nQuer renovar com antecedência? É só me responder por aqui que eu te ajudo!";
  }
  root.GestorLedger={check,cents,validate,next,details,remember,record,renew,reverse,totals,forecast,message};
})(globalThis);
