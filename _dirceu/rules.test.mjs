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
    await setDoc(doc(db, 'groups', '0', 'posts', 'post-1'), {
      image: 'data:image/jpeg;base64,/9j/4AAQSkZJRgABAQ==',
      caption: 'Aula de hoje',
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
  await assertFails(getDoc(doc(anon, 'groups', '0', 'posts', 'post-1')))
  await assertFails(setDoc(doc(anon, 'audit', 'x'), { action: 'x', by: 'x', at: serverTimestamp() }))

  const unverified = dbFor(ADMIN_UID, 'pessoa@example.test', { verified: false })
  await assertFails(getDoc(doc(unverified, 'private', 'academy')))
  await assertFails(setDoc(doc(unverified, 'members', 'novo@example.test'), member()))

  const google = dbFor(ADMIN_UID, 'pessoa@example.test', { provider: 'google.com' })
  await assertFails(getDoc(doc(google, 'private', 'academy')))
  await assertFails(getDoc(doc(dbFor(STUDENT_UID, STUDENT_EMAIL, { provider: 'google.com' }), 'members', STUDENT_EMAIL)))

  const unverifiedStudent = dbFor(STUDENT_UID, STUDENT_EMAIL, { verified: false })
  await assertFails(getDoc(doc(unverifiedStudent, 'members', STUDENT_EMAIL)))
  await assertFails(getDoc(doc(unverifiedStudent, 'groups', '0', 'posts', 'post-1')))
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
})

test('mural: admin publica e exclui; aluno matriculado lê, curte e descurte', async () => {
  const admin = dbFor(ADMIN_UID, 'pessoa@example.test')
  const student = dbFor(STUDENT_UID, STUDENT_EMAIL)
  const other = dbFor(OTHER_UID, OTHER_EMAIL)
  const poster = doc(admin, 'groups', '0', 'posts', 'novo')
  const image = 'data:image/jpeg;base64,/9j/4AAQSkZJRgABAQ=='

  await assertFails(getDoc(doc(other, 'groups', '0', 'posts', 'post-1')))
  await assertSucceeds(getDoc(doc(student, 'groups', '0', 'posts', 'post-1')))
  await assertSucceeds(getDocs(query(collection(student, 'groups', '0', 'posts'), orderBy('at', 'desc'), limit(10))))
  await assertFails(getDocs(query(collection(other, 'groups', '0', 'posts'), orderBy('at', 'desc'), limit(10))))

  await assertFails(setDoc(doc(student, 'groups', '0', 'posts', 'aluno'), { image, caption: 'x', by: STUDENT_UID, at: serverTimestamp() }))
  await assertFails(setDoc(poster, { image: 'data:image/svg+xml;base64,PHN2Zz4=', caption: 'x', by: ADMIN_UID, at: serverTimestamp() }))
  await assertFails(setDoc(poster, { image: 'data:image/jpeg;base64,abc!', caption: 'x', by: ADMIN_UID, at: serverTimestamp() }))
  await assertFails(setDoc(poster, { image: 'data:image/jpeg;base64,' + 'A'.repeat(450000), caption: 'x', by: ADMIN_UID, at: serverTimestamp() }))
  await assertFails(setDoc(poster, { image, caption: 'x'.repeat(221), by: ADMIN_UID, at: serverTimestamp() }))
  await assertFails(setDoc(poster, { image, caption: 'x', by: ADMIN_UID, at: serverTimestamp(), extra: 1 }))
  await assertSucceeds(setDoc(poster, { image, caption: 'Novo treino', by: ADMIN_UID, at: serverTimestamp() }))

  const like = doc(student, 'groups', '0', 'posts', 'novo', 'likes', STUDENT_UID)
  await assertFails(setDoc(doc(student, 'groups', '0', 'posts', 'nao-existe', 'likes', STUDENT_UID), { at: serverTimestamp() }))
  await assertFails(setDoc(doc(other, 'groups', '0', 'posts', 'novo', 'likes', OTHER_UID), { at: serverTimestamp() }))
  await assertFails(setDoc(doc(student, 'groups', '0', 'posts', 'novo', 'likes', 'outro-uid'), { at: serverTimestamp() }))
  await assertFails(setDoc(like, { at: serverTimestamp(), extra: 1 }))
  await assertFails(setDoc(like, { at: Timestamp.fromMillis(1) }))
  await assertSucceeds(setDoc(like, { at: serverTimestamp() }))
  await assertSucceeds(getDoc(like))
  await assertSucceeds(getDocs(collection(admin, 'groups', '0', 'posts', 'novo', 'likes')))
  await assertFails(getDoc(doc(other, 'groups', '0', 'posts', 'novo', 'likes', STUDENT_UID)))
  await assertFails(getDocs(collection(student, 'groups', '0', 'posts', 'novo', 'likes')))
  await assertFails(setDoc(like, { at: serverTimestamp() }))
  await assertFails(deleteDoc(doc(other, 'groups', '0', 'posts', 'novo', 'likes', STUDENT_UID)))
  await assertSucceeds(deleteDoc(like))
  await assertFails(getDoc(doc(other, 'groups', '0', 'posts', 'novo')))
  await assertFails(deleteDoc(doc(student, 'groups', '0', 'posts', 'novo')))
  await assertSucceeds(deleteDoc(poster))
})
