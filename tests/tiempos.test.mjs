import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import ts from 'typescript'

const toModule = source => 'data:text/javascript;base64,' + Buffer.from(ts.transpileModule(source, { compilerOptions: { target: ts.ScriptTarget.ES2023, module: ts.ModuleKind.ESNext } }).outputText).toString('base64')
const read = file => fs.readFileSync(new URL(file, import.meta.url), 'utf8')
const types = await import(toModule(read('../src/types.ts')))
const api = await import(toModule(read('../src/lib/api.ts')
  .replace('import.meta.env.DEV', 'true')
  .replace('import.meta.env.VITE_API_BASE_URL', 'undefined')
  .replace('import.meta.env.VITE_TIME_ENTRY_URL', 'undefined')))

const json = (status, body) => ({ ok: status >= 200 && status < 300, status, json: async () => { if (body === undefined) throw new Error('html'); return body } })

test('borrar: DELETE /tiempos/:id; solo un 404 JSON con stage cuenta como "ya no existe"', async () => {
  let call
  globalThis.fetch = async (url, options) => { call = { url, options }; return json(200, { ok: true }) }
  assert.deepEqual(await api.deleteTiempo('636939444', 73), { ok: true, alreadyGone: false })
  assert.equal(call.url, '/api/636939444/tiempos/73'); assert.equal(call.options.method, 'DELETE')
  globalThis.fetch = async () => json(404, { error: 'Tiempo no encontrado', stage: 'delete_tiempo', outcome_unknown: false })
  assert.deepEqual(await api.deleteTiempo('1', 73), { ok: true, alreadyGone: true })
})

test('borrar: 404 sin stage, 409 y red caída NO se toman como borrado (antes cualquier 404 era éxito)', async () => {
  globalThis.fetch = async () => json(404)
  assert.match((await api.deleteTiempo('1', 73)).message, /HTTP 404/)
  globalThis.fetch = async () => json(404, { error: 'Ruta no encontrada en time_entry_services.' })
  assert.equal((await api.deleteTiempo('1', 73)).ok, false)
  globalThis.fetch = async () => json(409, { error: 'Ya está en una Prebill', stage: 'delete_tiempo' })
  assert.deepEqual(await api.deleteTiempo('1', 73), { ok: false, message: 'Ya está en una Prebill' })
  globalThis.fetch = async () => { throw new Error('offline') }
  assert.equal((await api.deleteTiempo('1', 73)).ok, false)
})

test('editar abre la captura con el ID local del tiempo', () => {
  globalThis.window = { location: { href: 'https://universal-timeentry-calendar.onslate.com/?organization_id=1&x=2' } }
  const url = new URL(api.entryUrl('636939444', 73))
  assert.equal(url.origin, 'https://universal-aptus-timeentry.onslate.com')
  assert.equal(url.searchParams.get('tiempo_id'), '73')
  assert.equal(url.searchParams.get('time_entry_id'), null)
  assert.equal(url.searchParams.get('origin'), 'https://universal-timeentry-calendar.onslate.com/?organization_id=636939444')
})

test('listado: rechaza respuestas que no son arreglo; candado igual al de la API', async () => {
  globalThis.fetch = async () => json(200, { error: 'x' })
  await assert.rejects(api.fetchTiempos('1'), /formato inesperado/)
  assert.equal(types.timeLockReason({ facturado: 0, prebill_id: null, status: 'liberado' }), null)
  assert.match(types.timeLockReason({ facturado: 0, prebill_id: 9, status: 'en_prebill' }), /Prebill #9/)
  assert.match(types.timeLockReason({ facturado: 1, prebill_id: 9, status: 'facturado' }), /facturado/)
})
