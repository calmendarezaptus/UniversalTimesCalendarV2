import type { TimeEntry } from '../types'
// Dirección de otra pantalla de Aptus: en onslate, https://<nombre>.onslate.com/ (igual que siempre); con
// VITE_PANTALLAS_BASE (p. ej. https://aptuslegal.app/aptus) apunta a <base>/<nombre>/, que sí se puede incrustar en Books y Creator.
const pantalla = (nombre: string) => {
  const base = ((import.meta.env ? import.meta.env.VITE_PANTALLAS_BASE as string | undefined : '') || '').replace(/\/+$/, '')
  return base ? `${base}/${nombre}/` : `https://${nombre}.onslate.com/`
}

// Función del proyecto Tiempos (TimeEntryForAptusFinancials): time_entry_services.
// Desarrollo usa el proxy de Vite (mismo origen); VITE_API_BASE_URL la reemplaza si se define.
const FALLBACK_API = 'https://timeentryforaptusfinancials-730085095.development.catalystserverless.com/server/time_entry_services'
export const API_BASE = import.meta.env.DEV
  ? '/api'
  : (import.meta.env.VITE_API_BASE_URL || FALLBACK_API).replace(/\/$/, '')

// Slate de captura de tiempos (Agregar / Editar).
export const ENTRY_URL = import.meta.env.VITE_TIME_ENTRY_URL || pantalla('universal-aptus-timeentry')

// La captura edita por el ID local del tiempo en Aptus (antes usaba el ID del time entry de Books).
export function entryUrl(orgId: string, tiempoId?: number | null): string {
  const origin = new URL(window.location.href)
  origin.search = ''
  origin.searchParams.set('organization_id', orgId)
  const target = new URL(ENTRY_URL)
  target.searchParams.set('organization_id', orgId)
  if (tiempoId != null) target.searchParams.set('tiempo_id', String(tiempoId))
  target.searchParams.set('origin', origin.toString())
  target.searchParams.set('_t', Date.now().toString())
  return target.toString()
}

export async function fetchTiempos(orgId: string): Promise<TimeEntry[]> {
  const response = await fetch(`${API_BASE}/${encodeURIComponent(orgId)}/tiempos`)
  if (!response.ok) throw new Error('Error en la respuesta del servidor')
  const data = await response.json().catch(() => null)
  if (!Array.isArray(data)) throw new Error('El listado de tiempos tiene un formato inesperado.')
  return data
}

export type DeleteResult = { ok: true; alreadyGone: boolean } | { ok: false; message: string }

// DELETE /tiempos/:id de ReportesSandbox: también lo borra en Books.
export async function deleteTiempo(orgId: string, tiempoId: number): Promise<DeleteResult> {
  let response: Response
  try {
    response = await fetch(`${API_BASE}/${encodeURIComponent(orgId)}/tiempos/${encodeURIComponent(String(tiempoId))}`, { method: 'DELETE', signal: AbortSignal.timeout(60000) })
  } catch {
    return { ok: false, message: 'Se perdió la respuesta del servidor. Recarga el listado para comprobar si el tiempo se eliminó.' }
  }
  const data = await response.json().catch(() => null)
  if (response.ok) return { ok: true, alreadyGone: false }
  // Solo un 404 en JSON de la API (con `stage`) significa "ya no existe". Antes cualquier 404 se tomaba como éxito.
  if (response.status === 404 && data && typeof data.error === 'string' && data.stage) return { ok: true, alreadyGone: true }
  if (response.status === 404) return { ok: false, message: 'La función de Catalyst no tiene la ruta para eliminar tiempos (HTTP 404). Despliega la versión actual de time_entry_services.' }
  return { ok: false, message: data?.error || `No se pudo eliminar el tiempo (HTTP ${response.status}).` }
}
