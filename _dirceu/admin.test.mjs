// node --test _dirceu/admin.test.mjs • dados fictícios, sem rede.
import {test} from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import vm from 'node:vm'
const root=new URL('../dirceu/',import.meta.url)
const document={
 querySelector:()=>({}),createElement:()=>({setAttribute(){}}),
 body:{append(){}},addEventListener(){}
}
const context=vm.createContext({document,navigator:{}})
for(const file of ['finance.js','whatsapp.js','app.js']){
 const code=readFileSync(new URL(file,root),'utf8')
 vm.runInContext(code,context,{filename:file})
}
const {normalizeStudent,updatePlan,invoice,overdue,setPayment,chargeText,waLink,brPhone,totals}=context
const make=(props={})=>{
 const s={name:'João Teste',fee:120,due:10,since:'2024-01-02',...props}
 normalizeStudent(s)
 return s
}
test('sem cobrança antes da matrícula ou após o vencimento no mês inicial',()=>{
 const s=make({since:'2024-01-11'})
 assert.equal(invoice(s,'2023-12'),null)
 assert.equal(invoice(s,'2024-01'),null)
 assert.equal(setPayment(s,'2024-01',true),false)
 assert.equal(invoice(s,'2024-02').due,'2024-02-10')
 assert.equal(invoice(make({fee:0}),'2024-02'),null)
})
test('graduação não reinicia pendências',()=>{
 const s=make()
 s.since='2025-01-12'
 assert.ok(overdue(s).includes('2024-01'))
})
test('vencimento no último dia válido e atraso somente no dia seguinte',()=>{
 const s=make({due:31})
 assert.equal(invoice(s,'2024-02','2024-02-29').status,'Em aberto')
 assert.equal(invoice(s,'2024-02','2024-03-01').status,'Em atraso')
 assert.equal(invoice(s,'2025-02').due,'2025-02-28')
})
test('preço histórico, pagamento sem duplicar e estorno',()=>{
 const s=make({paid:['2024-01']})
 updatePlan(s,175,15)
 assert.equal(invoice(s,'2024-01').fee,120)
 assert.equal(invoice(s,'2024-02').fee,120)
 assert.equal(invoice(s,'2090-01').fee,175)
 assert.equal(setPayment(s,'2024-02',true),true)
 assert.equal(setPayment(s,'2024-02',true),false)
 assert.equal(totals([{bill:invoice(s,'2024-02')}]).Pago,120)
 assert.equal(setPayment(s,'2024-02',false),true)
 assert.equal(invoice(s,'2024-02').status,'Em atraso')
})
test('WhatsApp com DDD, DDI, caracteres especiais e Pix opcional',()=>{
 const s=make(),bill=invoice(s,'2024-01')
 const text=chargeText(s,bill,{key:'a+b@example.test',holder:'Teste & Cia'})
 assert.equal(brPhone('123'),'')
 assert.equal(brPhone('+55 (11) 99999-0000'),brPhone('11999990000'))
 assert.equal(brPhone('55 99999-0000'),'5555999990000')
 assert.equal(waLink('123',text),'')
 const url=new URL(waLink('11999990000',text))
 assert.equal(url.origin,'https://wa.me')
 assert.equal(url.searchParams.get('text'),text)
 assert.match(text,/João/)
 assert.match(text,/10\/01\/2024/)
 assert.match(text,/a\+b@example.test/)
 assert.doesNotMatch(chargeText(s,bill,{}),/Pix/)
})

test('formatação de celulares, contato de emergência e telefone fixo',()=>{
 const {formatPhone,emergencyContact,applyPhoneMask}=context
 for(const input of ['11912345678','+55 (11) 91234-5678','5511912345678','(11) 9 1234-5678']){
  assert.equal(formatPhone(input),'(11) 9 1234-5678')
  assert.equal(brPhone(formatPhone(input)),'5511912345678')
 }
 assert.equal(formatPhone('55912345678'),'(55) 9 1234-5678')
 assert.equal(formatPhone('1134567890'),'(11) 3456-7890')
 assert.equal(emergencyContact('Ana +55 11 91234-5678 / Bia 15999990000'),'Ana (11) 9 1234-5678 / Bia (15) 9 9999-0000')
 const input={value:'',setSelectionRange(start){this.selectionStart=start}}
 for(const char of '11912345678'){
  input.value+=char;input.selectionStart=input.value.length
  applyPhoneMask(input,{inputType:'insertText'})
  assert.equal(input.selectionStart,input.value.length)
 }
 assert.equal(input.value,'(11) 9 1234-5678')
})
