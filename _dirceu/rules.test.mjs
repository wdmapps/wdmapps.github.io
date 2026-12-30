// Testes das regras do Firestore de wdm-fight-dirceu.
// Execute a partir de _dirceu com os emuladores (veja README.md):
//   firebase emulators:exec --project demo-dirceu --only firestore "node rules.test.mjs"
import { readFileSync } from 'node:fs'
import { after, before, beforeEach, test } from 'node:test'
import assert from 'node:assert/strict'
import {
  initializeTestEnvironment, assertFails, assertSucceeds,
} from '@firebase/rules-unit-testing'
import {
  Timestamp, addDoc, collection, deleteDoc, doc, getDoc, getDocs, limit, orderBy, query,
  serverTimestamp, setDoc, updateDoc, where,
} from 'firebase/firestore'

const ADMIN_UID = 'admin-1'
const OWNER_UID = 'owner-1'
const OWNER_EMAIL = 'owner@example.test'
const STUDENT_UID = 'student-1'
const STUDENT_EMAIL = 'aluno@example.test'
const OTHER_UID = 'student-2'
const OTHER_EMAIL = 'outro@example.test'

const testEnv = await initializeTestEnvironment({
  projectId: 'demo-dirceu',
  firestore: {
    rules: readFileSync(new URL('./firestore.rules', import.meta.url), 'utf8'),
  },
})

function dbFor(uid, email, { verified = true, provider = 'password' } = {}) {
  return testEnv.authenticatedContext(uid, {
    email,
    email_verified: verified,
    firebase: { sign_in_provider: provider },
  }).firestore()
}

function member(overrides = {}) {
  return {
    name: 'Aluno Teste',
    fee: 120,
    due: 10,
    paid: [],
    groups: ['0'],
    classes: [{ i: 0, name: 'Jiu-jítsu', active: true, attendance: 0 }],
    ...overrides,
  }
}

function saoPauloDay() {
  const shifted = new Date(Date.now() - 3 * 60 * 60 * 1000)
  return shifted.toISOString().slice(0, 10) + 'T00:00:00.000Z'
}

async function seedBase() {
  await testEnv.withSecurityRulesDisabled(async ctx => {
    const db = ctx.firestore()
    await setDoc(doc(db, 'admins', ADMIN_UID), { role: 'admin' })
    await setDoc(doc(db, 'private', 'setup'), { ownerEmail: OWNER_EMAIL })
    await setDoc(doc(db, 'members', STUDENT_EMAIL), member())
    await setDoc(doc(db, 'members', OTHER_EMAIL), member({ name: 'Outro Aluno', groups: ['1'] }))
    await setDoc(doc(db, 'notices', 'aviso-base'), {
      title: 'Aviso base',
      body: 'Comunicado de teste',
      by: ADMIN_UID,
      at: Timestamp.fromMillis(1700000000000),
    })
  })
}

before(async () => {
  assert.ok(process.env.FIRESTORE_EMULATOR_HOST, 'Rode com firebase emulators:exec (FIRESTORE_EMULATOR_HOST ausente).')
  await testEnv.clearFirestore()
})

beforeEach(async () => {
  await testEnv.clearFirestore()
  await seedBase()
})

after(async () => {
  await testEnv.cleanup()
})

test('anônimo e contas não verificadas não acessam dados privados', async () => {
  const anon = testEnv.unauthenticatedContext().firestore()
  await assertFails(getDoc(doc(anon, 'private', 'academy')))
  await assertFails(getDoc(doc(anon, 'members', STUDENT_EMAIL)))
  await assertFails(setDoc(doc(anon, 'audit', 'x'), { action: 'x', by: 'x', at: serverTimestamp() }))

  const unverified = dbFor(ADMIN_UID, 'pessoa@example.test', { verified: false })
  await assertFails(getDoc(doc(unverified, 'private', 'academy')))
  await assertFails(setDoc(doc(unverified, 'members', 'novo@example.test'), member()))

  const google = dbFor(ADMIN_UID, 'pessoa@example.test', { provider: 'google.com' })
  await assertFails(getDoc(doc(google, 'private', 'academy')))
  await assertFails(getDoc(doc(dbFor(STUDENT_UID, STUDENT_EMAIL, { provider: 'google.com' }), 'members', STUDENT_EMAIL)))

  const unverifiedStudent = dbFor(STUDENT_UID, STUDENT_EMAIL, { verified: false })
  await assertFails(getDoc(doc(unverifiedStudent, 'members', STUDENT_EMAIL)))
})

test('documentos de autorização não são legíveis nem graváveis pelo cliente', async () => {
  for (const ctx of [dbFor(ADMIN_UID, 'pessoa@example.test'), dbFor(OWNER_UID, OWNER_EMAIL)]) {
    await assertFails(getDoc(doc(ctx, 'admins', ADMIN_UID)))
    await assertFails(setDoc(doc(ctx, 'admins', 'novo-admin'), { role: 'admin' }))
    await assertFails(getDoc(doc(ctx, 'private', 'setup')))
    await assertFails(setDoc(doc(ctx, 'private', 'setup'), { ownerEmail: 'outro@example.test' }))
  }
})

test('titular por /private/setup.ownerEmail e admin por /admins/{uid} acessam o painel', async () => {
  const admin = dbFor(ADMIN_UID, 'pessoa@example.test')
  const owner = dbFor(OWNER_UID, OWNER_EMAIL)
  const outsider = dbFor('other-1', 'outro@example.test')
  await assertSucceeds(getDoc(doc(admin, 'private', 'academy')))
  await assertSucceeds(getDoc(doc(owner, 'private', 'academy')))
  await assertFails(getDoc(doc(outsider, 'private', 'academy')))
  await assertSucceeds(setDoc(doc(admin, 'members', 'novo@example.test'), member()))
  await assertSucceeds(setDoc(doc(owner, 'members', 'outro2@example.test'), member()))
  await assertFails(setDoc(doc(outsider, 'members', 'novo2@example.test'), member()))
})

test('troca obrigatória de senha bloqueia o painel até o próprio usuário concluir', async () => {
  await testEnv.withSecurityRulesDisabled(async ctx => {
    const db = ctx.firestore()
    await setDoc(doc(db, 'passwordFlags', OWNER_UID), { mustChange: true, by: ADMIN_UID, at: Timestamp.fromMillis(1) })
    await setDoc(doc(db, 'passwordFlags', ADMIN_UID), { mustChange: true, by: ADMIN_UID, at: Timestamp.fromMillis(1) })
    await setDoc(doc(db, 'private', 'academy'), { payload: '{"sports":[]}', rev: 1, by: ADMIN_UID, at: Timestamp.fromMillis(1) })
  })
  const owner = dbFor(OWNER_UID, OWNER_EMAIL)
  const admin = dbFor(ADMIN_UID, 'pessoa@example.test')
  const student = dbFor(STUDENT_UID, STUDENT_EMAIL)
  const ownerFlag = doc(owner, 'passwordFlags', OWNER_UID)
  const adminFlag = doc(admin, 'passwordFlags', ADMIN_UID)

  // Titular e admin com mustChange: true ficam sem acesso ao painel.
  await assertFails(getDoc(doc(owner, 'private', 'academy')))
  await assertFails(setDoc(doc(owner, 'members', 'bloqueado@example.test'), member()))
  await assertFails(getDoc(doc(admin, 'private', 'academy')))
  await assertFails(setDoc(doc(admin, 'members', 'bloqueado@example.test'), member()))
  await assertSucceeds(getDoc(doc(student, 'members', STUDENT_EMAIL)))

  // Cada usuário só lê a própria marcação; anônimo, não verificado e outro provedor não leem.
  await assertSucceeds(getDoc(ownerFlag))
  await assertSucceeds(getDoc(adminFlag))
  await assertSucceeds(getDoc(doc(student, 'passwordFlags', STUDENT_UID)))
  await assertFails(getDoc(doc(owner, 'passwordFlags', ADMIN_UID)))
  await assertFails(getDoc(doc(admin, 'passwordFlags', OWNER_UID)))
  await assertFails(getDoc(doc(student, 'passwordFlags', OWNER_UID)))
  const anon = testEnv.unauthenticatedContext().firestore()
  await assertFails(getDoc(doc(anon, 'passwordFlags', OWNER_UID)))
  await assertFails(getDoc(doc(dbFor(OWNER_UID, OWNER_EMAIL, { verified: false }), 'passwordFlags', OWNER_UID)))
  await assertFails(getDoc(doc(dbFor(OWNER_UID, OWNER_EMAIL, { provider: 'google.com' }), 'passwordFlags', OWNER_UID)))

  // Clientes não criam, apagam, sobrescrevem nem alteram campos além de mustChange/clearedAt.
  await assertFails(setDoc(doc(owner, 'passwordFlags', 'novo-uid'), { mustChange: false }))
  await assertFails(setDoc(doc(student, 'passwordFlags', STUDENT_UID), { mustChange: false, clearedAt: serverTimestamp() }))
  await assertFails(setDoc(doc(admin, 'passwordFlags', OWNER_UID), { mustChange: false }))
  await assertFails(deleteDoc(ownerFlag))
  await assertFails(updateDoc(ownerFlag, { mustChange: false }))
  await assertFails(updateDoc(ownerFlag, { mustChange: false, clearedAt: Timestamp.fromMillis(1) }))
  await assertFails(updateDoc(ownerFlag, { mustChange: true, clearedAt: serverTimestamp() }))
  await assertFails(updateDoc(ownerFlag, { clearedAt: serverTimestamp() }))
  await assertFails(updateDoc(ownerFlag, { mustChange: false, clearedAt: serverTimestamp(), extra: 1 }))
  await assertFails(updateDoc(ownerFlag, { mustChange: false, clearedAt: serverTimestamp(), by: OWNER_UID }))
  await assertFails(updateDoc(doc(admin, 'passwordFlags', OWNER_UID), { mustChange: false, clearedAt: serverTimestamp() }))
  await assertFails(updateDoc(doc(student, 'passwordFlags', OWNER_UID), { mustChange: false, clearedAt: serverTimestamp() }))

  // O próprio titular conclui a troca e o painel é liberado só para ele.
  await assertSucceeds(updateDoc(ownerFlag, { mustChange: false, clearedAt: serverTimestamp() }))
  const cleared = await getDoc(ownerFlag)
  assert.equal(cleared.data().mustChange, false)
  assert.ok(cleared.data().clearedAt)
  await assertSucceeds(getDoc(doc(owner, 'private', 'academy')))
  await assertSucceeds(setDoc(doc(owner, 'members', 'liberado@example.test'), member()))
  await assertFails(updateDoc(ownerFlag, { mustChange: true, clearedAt: serverTimestamp() }))
  await assertFails(updateDoc(ownerFlag, { mustChange: false, clearedAt: serverTimestamp() }))
  await assertFails(deleteDoc(ownerFlag))
  await assertFails(getDoc(doc(admin, 'private', 'academy')))

  // O admin só é liberado quando ele mesmo conclui a própria troca.
  await assertSucceeds(updateDoc(adminFlag, { mustChange: false, clearedAt: serverTimestamp() }))
  await assertSucceeds(getDoc(doc(admin, 'private', 'academy')))
  await assertFails(updateDoc(adminFlag, { mustChange: true, clearedAt: serverTimestamp() }))
})

test('private/academy valida formato, autor, tamanho e avanço de rev', async () => {
  const admin = dbFor(ADMIN_UID, 'pessoa@example.test')
  const state = doc(admin, 'private', 'academy')
  const base = { payload: '{"sports":[]}', rev: 1, by: ADMIN_UID }
  await assertFails(setDoc(state, { ...base, rev: 2, at: serverTimestamp() }))
  await assertFails(setDoc(state, { ...base, by: 'outro', at: serverTimestamp() }))
  await assertFails(setDoc(state, { ...base, at: Timestamp.fromMillis(1) }))
  await assertFails(setDoc(state, { ...base, extra: true, at: serverTimestamp() }))
  await assertFails(setDoc(state, { ...base, payload: '', rev: 1, at: serverTimestamp() }))
  await assertFails(setDoc(state, { ...base, payload: 'x'.repeat(950001), at: serverTimestamp() }))
  await assertFails(deleteDoc(state))

  await assertSucceeds(setDoc(state, { ...base, at: serverTimestamp() }))
  await assertFails(setDoc(state, { ...base, at: serverTimestamp() }))
  await assertFails(setDoc(state, { ...base, rev: 3, at: serverTimestamp() }))
  await assertSucceeds(updateDoc(state, { payload: '{"sports":[1]}', rev: 2, by: ADMIN_UID, at: serverTimestamp() }))
})

test('auditoria e membros exigem administrador e dados válidos', async () => {
  const admin = dbFor(ADMIN_UID, 'pessoa@example.test')
  const outsider = dbFor('other-1', 'outro@example.test')

  await assertSucceeds(addDoc(collection(admin, 'audit'), { action: 'Modalidade salva', by: ADMIN_UID, at: serverTimestamp() }))
  await assertFails(addDoc(collection(admin, 'audit'), { action: 'x', by: 'outro', at: serverTimestamp() }))
  await assertFails(addDoc(collection(admin, 'audit'), { action: 'x', by: ADMIN_UID, at: serverTimestamp(), extra: 1 }))
  await assertFails(addDoc(collection(admin, 'audit'), { action: '', by: ADMIN_UID, at: serverTimestamp() }))
  await assertSucceeds(getDocs(query(collection(admin, 'audit'), orderBy('at', 'desc'), limit(30))))
  await assertFails(getDocs(collection(outsider, 'audit')))

  await assertSucceeds(setDoc(doc(admin, 'members', 'valido@example.test'), member()))
  await assertFails(setDoc(doc(admin, 'members', 'Maiusculo@example.test'), member()))
  await assertFails(setDoc(doc(admin, 'members', 'sem-arroba'), member()))
  await assertFails(setDoc(doc(admin, 'members', 'extra@example.test'), { ...member(), extra: 1 }))
  await assertFails(setDoc(doc(admin, 'members', 'invalido@example.test'), member({ due: 32, fee: -1 })))
  await assertFails(setDoc(doc(admin, 'members', 'invalido2@example.test'), member({ groups: ['0', '1'] })))
  await assertFails(setDoc(doc(admin, 'members', 'invalido3@example.test'), member({ name: '' })))
  await assertSucceeds(setDoc(doc(admin, 'members', 'aluno2@example.test'), member()))
  await assertSucceeds(updateDoc(doc(admin, 'members', 'aluno2@example.test'), { paid: ['2026-12'] }))
  await assertSucceeds(deleteDoc(doc(admin, 'members', 'aluno2@example.test')))
  await assertFails(deleteDoc(doc(outsider, 'members', 'valido@example.test')))
  await assertSucceeds(deleteDoc(doc(admin, 'members', 'valido@example.test')))
})

test('aluno lê apenas a própria matrícula e não escreve membros', async () => {
  const student = dbFor(STUDENT_UID, STUDENT_EMAIL)
  await assertSucceeds(getDoc(doc(student, 'members', STUDENT_EMAIL)))
  await assertFails(getDoc(doc(student, 'members', OTHER_EMAIL)))
  await assertFails(getDocs(collection(student, 'members')))
  await assertFails(setDoc(doc(student, 'members', STUDENT_EMAIL), member({ paid: ['2026-12'] })))
  await assertFails(deleteDoc(doc(student, 'members', STUDENT_EMAIL)))
  await assertSucceeds(getDoc(doc(dbFor(ADMIN_UID, 'pessoa@example.test'), 'members', STUDENT_EMAIL)))
  await assertSucceeds(getDocs(collection(dbFor(ADMIN_UID, 'pessoa@example.test'), 'members')))
})

test('avisos de falta: aluno matriculado grava só o próprio aviso de hoje; admin lista', async () => {
  const student = dbFor(STUDENT_UID, STUDENT_EMAIL)
  const other = dbFor(OTHER_UID, OTHER_EMAIL)
  const admin = dbFor(ADMIN_UID, 'pessoa@example.test')
  const own = doc(student, 'groups', '0', 'absences', STUDENT_UID)
  const today = Timestamp.fromDate(new Date(saoPauloDay()))
  const yesterday = Timestamp.fromMillis(today.toMillis() - 86400000)

  await assertFails(setDoc(doc(other, 'groups', '0', 'absences', OTHER_UID), { email: OTHER_EMAIL, at: serverTimestamp(), day: today }))
  await assertFails(setDoc(own, { email: STUDENT_EMAIL, at: serverTimestamp(), day: yesterday }))
  await assertFails(setDoc(own, { email: 'outro@example.test', at: serverTimestamp(), day: today }))
  await assertFails(setDoc(own, { email: STUDENT_EMAIL, at: serverTimestamp(), day: today, extra: 1 }))
  await assertFails(setDoc(doc(student, 'groups', '0', 'absences', 'outro-uid'), { email: STUDENT_EMAIL, at: serverTimestamp(), day: today }))

  await assertSucceeds(setDoc(own, { email: STUDENT_EMAIL, at: serverTimestamp(), day: today }))
  await assertSucceeds(getDoc(own))
  await assertFails(getDoc(doc(other, 'groups', '1', 'absences', STUDENT_UID)))
  await assertFails(getDocs(collection(student, 'groups', '0', 'absences')))
  await assertSucceeds(getDocs(query(collection(admin, 'groups', '0', 'absences'), where('day', '==', today))))
  await assertSucceeds(getDoc(doc(admin, 'groups', '0', 'absences', STUDENT_UID)))
  await assertFails(deleteDoc(doc(other, 'groups', '0', 'absences', STUDENT_UID)))
  await assertSucceeds(deleteDoc(own))

  // Avisos para os próximos dias: chave uid_AAAA-MM-DD + campo date.
  const tomorrow = Timestamp.fromMillis(today.toMillis() + 86400000)
  const dateStr = tomorrow.toDate().toISOString().slice(0, 10)
  const futureKey = `${STUDENT_UID}_${dateStr}`
  const future = doc(student, 'groups', '0', 'absences', futureKey)
  const farDay = Timestamp.fromMillis(today.toMillis() + 20 * 86400000)
  const farStr = farDay.toDate().toISOString().slice(0, 10)
  const far = doc(student, 'groups', '0', 'absences', `${STUDENT_UID}_${farStr}`)

  await assertFails(setDoc(doc(other, 'groups', '0', 'absences', `${OTHER_UID}_${dateStr}`), { email: OTHER_EMAIL, at: serverTimestamp(), day: tomorrow, date: dateStr }))
  await assertFails(setDoc(doc(student, 'groups', '0', 'absences', `${STUDENT_UID}_${dateStr}`), { email: STUDENT_EMAIL, at: serverTimestamp(), day: tomorrow }))
  await assertFails(setDoc(doc(student, 'groups', '0', 'absences', `${STUDENT_UID}_${dateStr}`), { email: STUDENT_EMAIL, at: serverTimestamp(), day: tomorrow, date: farStr }))
  await assertFails(setDoc(doc(student, 'groups', '0', 'absences', `${STUDENT_UID}_${dateStr}`), { email: STUDENT_EMAIL, at: serverTimestamp(), day: tomorrow, date: dateStr, extra: 1 }))
  await assertFails(setDoc(future, { email: STUDENT_EMAIL, at: serverTimestamp(), day: yesterday, date: dateStr }))
  await assertFails(setDoc(far, { email: STUDENT_EMAIL, at: serverTimestamp(), day: farDay, date: farStr }))
  await assertSucceeds(setDoc(future, { email: STUDENT_EMAIL, at: serverTimestamp(), day: tomorrow, date: dateStr }))
  await assertSucceeds(getDoc(future))
  await assertFails(getDoc(doc(other, 'groups', '0', 'absences', futureKey)))
  await assertSucceeds(getDocs(query(collection(admin, 'groups', '0', 'absences'), where('day', '>=', today))))
  await assertFails(deleteDoc(doc(other, 'groups', '0', 'absences', futureKey)))
  await assertSucceeds(deleteDoc(future))
})

test('mural removido: publicações e curtidas ficam bloqueadas para todos os clientes', async () => {
  const admin = dbFor(ADMIN_UID, 'pessoa@example.test')
  const student = dbFor(STUDENT_UID, STUDENT_EMAIL)
  const anon = testEnv.unauthenticatedContext().firestore()
  const image = 'data:image/jpeg;base64,/9j/4AAQSkZJRgABAQ=='

  // Mesmo dados antigos gravados fora das regras não podem ser lidos por ninguém.
  await testEnv.withSecurityRulesDisabled(async ctx => {
    const db = ctx.firestore()
    await setDoc(doc(db, 'groups', '0', 'posts', 'antigo'), { image, caption: 'Antigo', by: ADMIN_UID, at: Timestamp.fromMillis(1) })
    await setDoc(doc(db, 'groups', '0', 'posts', 'antigo', 'likes', STUDENT_UID), { at: Timestamp.fromMillis(1) })
  })
  for (const [nome, db] of [['anônimo', anon], ['admin', admin], ['aluno', student]]) {
    await assertFails(getDoc(doc(db, 'groups', '0', 'posts', 'antigo')), `${nome} não deveria ler o mural`)
    await assertFails(getDocs(collection(db, 'groups', '0', 'posts')), `${nome} não deveria listar o mural`)
    await assertFails(getDoc(doc(db, 'groups', '0', 'posts', 'antigo', 'likes', STUDENT_UID)), `${nome} não deveria ler curtidas`)
    await assertFails(getDocs(collection(db, 'groups', '0', 'posts', 'antigo', 'likes')), `${nome} não deveria listar curtidas`)
  }
  await assertFails(setDoc(doc(admin, 'groups', '0', 'posts', 'novo'), { image, caption: 'x', by: ADMIN_UID, at: serverTimestamp() }))
  await assertFails(setDoc(doc(student, 'groups', '0', 'posts', 'novo', 'likes', STUDENT_UID), { at: serverTimestamp() }))
  await assertFails(deleteDoc(doc(admin, 'groups', '0', 'posts', 'antigo')))
})

test('membros aceitam os novos campos opcionais com validação', async () => {
  const admin = dbFor(ADMIN_UID, 'pessoa@example.test')
  const full = member({
    phone: '(11) 99999-0000',
    birth: '1995-04-12',
    emergency: 'Maria • (11) 98888-7777',
    pix: { key: 'pix@example.test', holder: 'CT Teste' },
    payLog: { '2026-12': '2026-12-10' },
    rank: 'Azul, 1º grau',
    since: '2026-01-10',
    gradCount: 12,
  })
  await assertSucceeds(setDoc(doc(admin, 'members', 'completo@example.test'), full))
  await assertFails(setDoc(doc(admin, 'members', 'x1@example.test'), { ...full, phone: 11999990000 }))
  await assertFails(setDoc(doc(admin, 'members', 'x2@example.test'), { ...full, birth: 'x'.repeat(11) }))
  await assertFails(setDoc(doc(admin, 'members', 'x3@example.test'), { ...full, pix: { key: 'k', holder: 'h', extra: 1 } }))
  await assertFails(setDoc(doc(admin, 'members', 'x4@example.test'), { ...full, payLog: ['2026-12'] }))
  await assertFails(setDoc(doc(admin, 'members', 'x5@example.test'), { ...full, gradCount: -1 }))
  await assertFails(setDoc(doc(admin, 'members', 'x6@example.test'), { ...full, unknown: true }))
  const student = dbFor(STUDENT_UID, STUDENT_EMAIL)
  await assertSucceeds(getDoc(doc(student, 'members', STUDENT_EMAIL)))
})

test('comunicados: admin publica/edita/exclui; aluno matriculado lê; estranhos não', async () => {
  const admin = dbFor(ADMIN_UID, 'pessoa@example.test')
  const student = dbFor(STUDENT_UID, STUDENT_EMAIL)
  const outsider = dbFor('other-1', 'estranho@example.test')
  const notice = doc(admin, 'notices', 'aviso-1')

  await assertFails(getDocs(collection(outsider, 'notices')))
  await assertFails(setDoc(doc(student, 'notices', 'aluno'), { title: 'Aviso', body: 'x', by: STUDENT_UID, at: serverTimestamp() }))
  await assertFails(setDoc(notice, { title: '', body: 'x', by: ADMIN_UID, at: serverTimestamp() }))
  await assertFails(setDoc(notice, { title: 'x'.repeat(81), body: 'x', by: ADMIN_UID, at: serverTimestamp() }))
  await assertFails(setDoc(notice, { title: 'Aviso', body: '', by: ADMIN_UID, at: serverTimestamp() }))
  await assertFails(setDoc(notice, { title: 'Aviso', body: 'x'.repeat(1001), by: ADMIN_UID, at: serverTimestamp() }))
  await assertFails(setDoc(notice, { title: 'Aviso', body: 'x', by: 'outro', at: serverTimestamp() }))
  await assertFails(setDoc(notice, { title: 'Aviso', body: 'x', by: ADMIN_UID, at: Timestamp.fromMillis(1) }))
  await assertFails(setDoc(notice, { title: 'Aviso', body: 'x', by: ADMIN_UID, at: serverTimestamp(), extra: 1 }))
  await assertSucceeds(setDoc(notice, { title: 'Aviso', body: 'Sem aula amanhã', by: ADMIN_UID, at: serverTimestamp() }))
  await assertSucceeds(getDocs(query(collection(student, 'notices'), orderBy('at', 'desc'), limit(40))))
  await assertSucceeds(getDocs(query(collection(admin, 'notices'), orderBy('at', 'desc'), limit(40))))
  await assertFails(getDoc(doc(outsider, 'notices', 'aviso-1')))
  await assertFails(updateDoc(doc(student, 'notices', 'aviso-1'), { body: 'outro' }))
  await assertFails(deleteDoc(doc(student, 'notices', 'aviso-1')))
  await assertSucceeds(updateDoc(notice, { title: 'Novo título', body: 'Atualizado', by: ADMIN_UID, at: serverTimestamp() }))
  await assertSucceeds(deleteDoc(notice))
})

test('solicitações de acesso: e-mail verificado grava a própria; admin lista e exclui', async () => {
  const student = dbFor(STUDENT_UID, STUDENT_EMAIL)
  const unverified = dbFor(STUDENT_UID, STUDENT_EMAIL, { verified: false })
  const google = dbFor(STUDENT_UID, STUDENT_EMAIL, { provider: 'google.com' })
  const admin = dbFor(ADMIN_UID, 'pessoa@example.test')
  const outsider = dbFor('other-1', 'outro@example.test')
  const req = doc(student, 'requests', STUDENT_EMAIL)
  const valid = { name: 'Aluno Teste', phone: '(11) 99999-0000', message: 'Quero treinar', email: STUDENT_EMAIL, by: STUDENT_UID, at: serverTimestamp() }

  await assertFails(getDoc(doc(testEnv.unauthenticatedContext().firestore(), 'requests', STUDENT_EMAIL)))
  await assertFails(getDoc(doc(outsider, 'requests', STUDENT_EMAIL)))
  await assertFails(getDocs(collection(student, 'requests')))
  await assertSucceeds(getDocs(collection(admin, 'requests')))
  await assertFails(setDoc(req, { ...valid, email: OTHER_EMAIL }))
  await assertFails(setDoc(req, { ...valid, by: 'outro' }))
  await assertFails(setDoc(req, { ...valid, phone: '123' }))
  await assertFails(setDoc(req, { ...valid, name: '' }))
  await assertFails(setDoc(req, { ...valid, message: 'x'.repeat(401) }))
  await assertFails(setDoc(req, { ...valid, at: Timestamp.fromMillis(1) }))
  await assertFails(setDoc(req, { ...valid, extra: 1 }))
  await assertFails(setDoc(doc(unverified, 'requests', STUDENT_EMAIL), valid))
  await assertFails(setDoc(doc(google, 'requests', STUDENT_EMAIL), valid))
  await assertFails(setDoc(doc(student, 'requests', OTHER_EMAIL), valid))
  await assertSucceeds(setDoc(req, valid))
  await assertSucceeds(getDoc(req))
  await assertSucceeds(getDoc(doc(admin, 'requests', STUDENT_EMAIL)))
  await assertSucceeds(updateDoc(req, { name: 'Aluno Atualizado', phone: '(11) 98888-7777', message: '', email: STUDENT_EMAIL, by: STUDENT_UID, at: serverTimestamp() }))
  await testEnv.withSecurityRulesDisabled(async ctx => {
    await setDoc(doc(ctx.firestore(), 'requests', OTHER_EMAIL), { name: 'Outro', phone: '(11) 99999-0000', message: '', email: OTHER_EMAIL, by: OTHER_UID, at: Timestamp.fromMillis(1) })
  })
  await assertFails(getDoc(doc(student, 'requests', OTHER_EMAIL)))
  await assertFails(deleteDoc(doc(student, 'requests', OTHER_EMAIL)))
  await assertSucceeds(deleteDoc(doc(admin, 'requests', OTHER_EMAIL)))
  await assertSucceeds(deleteDoc(req))
})

test('histórico de chamadas em subcoleção: somente admin lê e grava com validação', async () => {
  const admin = dbFor(ADMIN_UID, 'pessoa@example.test')
  const student = dbFor(STUDENT_UID, STUDENT_EMAIL)
  const call = doc(admin, 'groups', '0', 'roll', '2026-12-29')
  const valid = { present: [0, 2], by: ADMIN_UID, at: serverTimestamp() }

  await assertFails(getDoc(doc(student, 'groups', '0', 'roll', '2026-12-29')))
  await assertFails(setDoc(doc(student, 'groups', '0', 'roll', '2026-12-29'), valid))
  await assertFails(setDoc(doc(admin, 'groups', '0', 'roll', 'data-invalida'), valid))
  await assertFails(setDoc(call, { ...valid, by: 'outro' }))
  await assertFails(setDoc(call, { ...valid, present: '0,1' }))
  await assertFails(setDoc(call, { ...valid, at: Timestamp.fromMillis(1) }))
  await assertFails(setDoc(call, { ...valid, extra: 1 }))
  await assertSucceeds(setDoc(call, valid))
  await assertSucceeds(getDoc(call))
  await assertSucceeds(getDocs(collection(admin, 'groups', '0', 'roll')))
  await assertFails(getDocs(collection(student, 'groups', '0', 'roll')))
  await assertSucceeds(updateDoc(call, { present: [0, 1, 2], by: ADMIN_UID, at: serverTimestamp() }))
  await assertFails(deleteDoc(doc(student, 'groups', '0', 'roll', '2026-12-29')))
  await assertSucceeds(deleteDoc(call))
})
