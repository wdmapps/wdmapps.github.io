const assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm'),test=require('node:test');
let date, timer,visible, label={textContent:''};
class Clock extends Date { constructor(...a){super(...(a.length?a:[date]));} }
const ctx={Date:Clock,window:{addEventListener(){}},document:{addEventListener(n,fn){if(n==='visibilitychange')visible=fn;},querySelector(s){return s==='.greeting [data-greeting]'?label:{addEventListener(){}}}},setInterval(fn,ms){timer=fn;assert.equal(ms,30000)}};
for (const name of ["ledger","features"])vm.runInNewContext(fs.readFileSync(require("node:path").join(__dirname,name+".js"),"utf8"),ctx);
vm.runInNewContext(fs.readFileSync(require('node:path').join(__dirname,'script.js'),'utf8').replace(/\nboot\(\);\s*$/,'\n'),ctx);
for(const [time,expected] of Object.entries({'00:00':'🌙 Boa noite','04:59':'🌙 Boa noite','05:00':'☀️ Bom dia','11:59':'☀️ Bom dia','12:00':'🌤️ Boa tarde','17:54':'🌤️ Boa tarde','17:59':'🌤️ Boa tarde','18:00':'🌙 Boa noite','23:59':'🌙 Boa noite'})){
test(time+' '+expected,()=>{date='2026-12-17T'+time+':00';assert.ok(ctx.home().includes('<span data-greeting>'+expected+'</span>, <strong>Meu painel</strong>'));timer();assert.equal(label.textContent,expected);label.textContent='';visible();assert.equal(label.textContent,expected);});
}
test('outra aba',()=>{label=null;timer();visible()});
