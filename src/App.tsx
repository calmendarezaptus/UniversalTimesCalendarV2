import { useState, useEffect, useMemo } from 'react'
import { CalendarHeader } from './components/CalendarHeader'
import { MonthGrid } from './components/MonthGrid'
import { WeekGrid } from './components/WeekGrid'
import { DayGrid } from './components/DayGrid'
import { TimeList } from './components/TimeList'
import { EventDetailsPanel } from './components/EventDetailsPanel'
import { Modal } from './components/ui/Modal'
import { SettingsModal } from './components/SettingsModal'
import type { TimeEntry } from './types'
import { timeLockReason } from './types'
import type { Cliente } from './hooks/useClientes'
import type { Proyecto } from './hooks/useProyectos'
import type { Abogado } from './hooks/useAbogados'
import { useAbogados } from './hooks/useAbogados'
import { deleteTiempo, entryUrl, fetchTiempos } from './lib/api'

import { ordenMonedas, useMonedas } from '@/lib/monedas'
import { BarraTotales } from './components/BarraTotales'
import { calcularTotales, cobradoDe, coincideFolio, enPeriodo, hayCobrado } from './lib/totales'
import { isTimeEntryFacturado } from './types'
type ViewType = 'month' | 'week' | 'day'
type DisplayMode = 'list' | 'calendar'

function App() {
  const [orgId, setOrgId] = useState<string | null>(() => {
    return new URLSearchParams(window.location.search).get('organization_id')
  })
  // Moneda base del despacho: colores y valores por omisión (DOP en Ríos Legal; MXN si no llega).
  const monedasDespacho = useMonedas(orgId)
  // Filtro por folio (id del registro): búsqueda exacta, aplica al listado y al calendario.
  const [folio, setFolio] = useState('')
  // Lo que el listado deja ver con sus propios filtros (para los totales).
  const [visiblesLista, setVisiblesLista] = useState<TimeEntry[] | null>(null)
  const [events, setEvents] = useState<TimeEntry[]>([])
  const [selectedEvent, setSelectedEvent] = useState<TimeEntry | null>(null)
  const [isModalOpen, setIsModalOpen] = useState(false)
  const [modalTitle, setModalTitle] = useState('Error de Organización')
  const [modalMessage, setModalMessage] = useState('')
  const [modalType, setModalType] = useState<'error' | 'warning' | 'info'>('error')
  const [isLoading, setIsLoading] = useState(false)

  // Filtros globales cacheados
  const [selectedClients, setSelectedClients] = useState<Cliente[]>(() => {
    const id = new URLSearchParams(window.location.search).get('organization_id')
    const key = id ? `aptus_selected_clients_${id}` : 'aptus_selected_clients'
    try {
      const saved = localStorage.getItem(key)
      return saved ? JSON.parse(saved) : []
    } catch {
      return []
    }
  })

  const [selectedProjects, setSelectedProjects] = useState<Proyecto[]>(() => {
    const id = new URLSearchParams(window.location.search).get('organization_id')
    const key = id ? `aptus_selected_projects_${id}` : 'aptus_selected_projects'
    try {
      const saved = localStorage.getItem(key)
      return saved ? JSON.parse(saved) : []
    } catch {
      return []
    }
  })

  const [selectedLawyers, setSelectedLawyers] = useState<Abogado[]>(() => {
    const id = new URLSearchParams(window.location.search).get('organization_id')
    const key = id ? `aptus_selected_lawyers_${id}` : 'aptus_selected_lawyers'
    try {
      const saved = localStorage.getItem(key)
      return saved ? JSON.parse(saved) : []
    } catch {
      return []
    }
  })

  const { abogados } = useAbogados(orgId)

  useEffect(() => {
    const key = orgId ? `aptus_selected_clients_${orgId}` : 'aptus_selected_clients'
    localStorage.setItem(key, JSON.stringify(selectedClients))
  }, [selectedClients, orgId])

  useEffect(() => {
    const key = orgId ? `aptus_selected_projects_${orgId}` : 'aptus_selected_projects'
    localStorage.setItem(key, JSON.stringify(selectedProjects))
  }, [selectedProjects, orgId])

  useEffect(() => {
    const key = orgId ? `aptus_selected_lawyers_${orgId}` : 'aptus_selected_lawyers'
    localStorage.setItem(key, JSON.stringify(selectedLawyers))
  }, [selectedLawyers, orgId])

  useEffect(() => {
    if (selectedClients.length === 0 && selectedProjects.length > 0) {
      setSelectedProjects([])
    }
  }, [selectedClients])

  const globalFilteredEvents = useMemo(() => {
    let filtered = events
    if (folio.trim()) filtered = filtered.filter(e => coincideFolio(folio, e.id))
    if (selectedClients.length > 0) {
      const clientIds = new Set(selectedClients.map(c => c.cliente_id || c.id))
      filtered = filtered.filter(evt => clientIds.has(evt.cliente_id))
    }
    if (selectedProjects.length > 0) {
      const projectIds = new Set(selectedProjects.map(p => p.id?.toString()))
      const projectZohoIds = new Set(selectedProjects.map(p => p.zoho_project_id).filter(Boolean))
      filtered = filtered.filter(evt =>
        (evt.proyecto_id && projectIds.has(evt.proyecto_id.toString())) ||
        (evt.proyecto_zoho_id && projectZohoIds.has(evt.proyecto_zoho_id))
      )
    }
    if (selectedLawyers.length > 0) {
      const lawyerIds = new Set(selectedLawyers.map(l => l.id?.toString()))
      const lawyerZohoIds = new Set(selectedLawyers.map(l => l.zoho_user_id).filter(Boolean))
      filtered = filtered.filter(evt =>
        (evt.abogado_id && lawyerIds.has(evt.abogado_id.toString())) ||
        (evt.abogado_zoho_user_id && lawyerZohoIds.has(evt.abogado_zoho_user_id))
      )
    }

    if (abogados && abogados.length > 0) {
      const lawyerMap = new Map<string, string>()
      const lawyerPhotoMap = new Map<string, string>()
      abogados.forEach(l => {
        if (l.zoho_user_id) {
          lawyerMap.set(l.zoho_user_id, l.zoho_user_nombre || l.nombre)
          if (l.foto_url) lawyerPhotoMap.set(l.zoho_user_id, l.foto_url)
        }
        if (l.id) {
          lawyerMap.set(l.id.toString(), l.zoho_user_nombre || l.nombre)
          if (l.foto_url) lawyerPhotoMap.set(l.id.toString(), l.foto_url)
        }
      })

      filtered = filtered.map(evt => {
        let changed = false
        const evtCopy = { ...evt }

        const matchingName = lawyerMap.get(evt.abogado_zoho_user_id) || lawyerMap.get(evt.abogado_id?.toString())
        if (matchingName && matchingName !== evt.abogado_nombre) {
          evtCopy.abogado_nombre = matchingName
          changed = true
        }

        const matchingPhoto = lawyerPhotoMap.get(evt.abogado_zoho_user_id) || lawyerPhotoMap.get(evt.abogado_id?.toString())
        if (matchingPhoto) {
          evtCopy.abogado_foto_url = matchingPhoto
          changed = true
        }

        return changed ? evtCopy : evt
      })
    }

    return filtered
  }, [events, selectedClients, selectedProjects, selectedLawyers, abogados, folio])

  // Calendar state
  const [currentDate, setCurrentDate] = useState<Date>(() => {
    const saved = localStorage.getItem('aptus_current_date')
    if (saved) {
      const parsed = new Date(saved)
      if (!isNaN(parsed.getTime())) return parsed
    }
    return new Date()
  })

  const [view, setView] = useState<ViewType>(() => {
    const saved = localStorage.getItem('aptus_calendar_view')
    return (saved as ViewType) || 'month'
  })

  const [displayMode, setDisplayMode] = useState<DisplayMode>(() => {
    return (localStorage.getItem('aptus_display_mode') as DisplayMode) || 'list'
  })

  const [isSettingsOpen, setIsSettingsOpen] = useState(false)
  const [theme, setTheme] = useState(() => {
    return localStorage.getItem('aptus_theme') || 'indigo'
  })

  useEffect(() => {
    localStorage.setItem('aptus_current_date', currentDate.toISOString())
  }, [currentDate])

  useEffect(() => {
    localStorage.setItem('aptus_calendar_view', view)
  }, [view])

  useEffect(() => {
    localStorage.setItem('aptus_display_mode', displayMode)
  }, [displayMode])

  useEffect(() => {
    localStorage.setItem('aptus_theme', theme)
    document.documentElement.setAttribute('data-theme', theme)
  }, [theme])

  useEffect(() => {
    const params = new URLSearchParams(window.location.search)
    const id = params.get('organization_id')
    setOrgId(id)

    if (id) {
      try {
        const cachedClients = localStorage.getItem(`aptus_selected_clients_${id}`)
        if (cachedClients) setSelectedClients(JSON.parse(cachedClients))

        const cachedProjects = localStorage.getItem(`aptus_selected_projects_${id}`)
        if (cachedProjects) setSelectedProjects(JSON.parse(cachedProjects))

        const cachedLawyers = localStorage.getItem(`aptus_selected_lawyers_${id}`)
        if (cachedLawyers) setSelectedLawyers(JSON.parse(cachedLawyers))
      } catch (e) {
        console.error('Error reading cached filters for org', e)
      }
    }

    if (!id) {
      setModalTitle('Error de Organización')
      setModalMessage('No se pudo obtener datos de la organización actual (falta organization_id en la URL).')
      setModalType('error')
      setIsModalOpen(true)
      return
    }

    const fetchData = async () => {
      setIsLoading(true)
      try {
        setEvents(await fetchTiempos(id))
      } catch (error) {
        console.error('Error fetching data:', error)
        setModalTitle('Error al cargar datos')
        setModalMessage('Ocurrió un error al intentar obtener los tiempos de la organización.')
        setModalType('error')
        setIsModalOpen(true)
      } finally {
        setIsLoading(false)
      }
    }

    fetchData()
  }, [])

  const handlePrev = () => {
    setCurrentDate(prev => {
      const next = new Date(prev)
      if (view === 'month') next.setMonth(next.getMonth() - 1)
      else if (view === 'week') next.setDate(next.getDate() - 7)
      else next.setDate(next.getDate() - 1)
      return next
    })
  }

  const handleNext = () => {
    setCurrentDate(prev => {
      const next = new Date(prev)
      if (view === 'month') next.setMonth(next.getMonth() + 1)
      else if (view === 'week') next.setDate(next.getDate() + 7)
      else next.setDate(next.getDate() + 1)
      return next
    })
  }

  const handleToday = () => {
    setCurrentDate(new Date())
  }

  const currentOrg = () => orgId || new URLSearchParams(window.location.search).get('organization_id') || ''

  const handleAddTime = () => {
    const org = currentOrg()
    if (org) window.location.href = entryUrl(org)
  }

  const handleEditEvent = (event: TimeEntry) => {
    const org = currentOrg()
    if (!org) return
    const locked = timeLockReason(event)
    if (locked) {
      setModalTitle('Tiempo no editable'); setModalMessage(locked); setModalType('warning'); setIsModalOpen(true)
      return
    }
    window.location.href = entryUrl(org, event.id)
  }

  const handleDeleteEvent = async (event: TimeEntry) => {
    const org = currentOrg()
    if (!org) return
    const locked = timeLockReason(event)
    if (locked) {
      setModalTitle('Tiempo no eliminable'); setModalMessage(locked); setModalType('warning'); setIsModalOpen(true)
      return
    }
    const confirmDelete = window.confirm(`¿Estás seguro de que deseas eliminar este registro de tiempo? También se eliminará de Books.${event.descripcion ? `\n\n"${event.descripcion}"` : ''}`)
    if (!confirmDelete) return
    setIsLoading(true)
    const result = await deleteTiempo(org, event.id)
    setIsLoading(false)
    if (!result.ok) {
      setModalTitle('Error al eliminar'); setModalMessage(result.message); setModalType('error'); setIsModalOpen(true)
      return
    }
    setEvents(prev => prev.filter(e => e.id !== event.id))
    if (selectedEvent?.id === event.id) setSelectedEvent(null)
    if (result.alreadyGone) {
      setModalTitle('Tiempo ya eliminado'); setModalMessage('El tiempo ya no existía en Aptus; se quitó del listado.'); setModalType('info'); setIsModalOpen(true)
    }
  }

  // Totales de lo que se ve: en el listado, lo que dejan sus filtros; en el calendario, el periodo de la vista.
  const filasTotales = displayMode === 'list' ? (visiblesLista ?? globalFilteredEvents) : globalFilteredEvents.filter(e => enPeriodo(e.fecha, currentDate, view))
  const totales = calcularTotales(filasTotales.map(e => ({ moneda: e.moneda || monedasDespacho.base, importe: e.importe || 0, horas: e.horas, facturable: Number(e.facturable ?? 1) === 1 && e.status !== 'no_facturable', facturado: isTimeEntryFacturado(e), cobrado: cobradoDe(e as unknown as Record<string, unknown>) })), { conCobrado: hayCobrado(events as unknown as Record<string, unknown>[]), orden: ordenMonedas(monedasDespacho) })
  const alcance = displayMode === 'list' ? 'del listado' : view === 'month' ? `de ${currentDate.toLocaleDateString('es-MX', { month: 'long', year: 'numeric' })}` : view === 'week' ? 'de la semana' : 'del día'

  return (
    <div className="h-screen w-full flex items-center justify-center bg-slate-200/60 p-2 sm:p-4 font-sans overflow-hidden">
      <div className="w-full h-full max-w-[1900px] bg-white rounded-2xl shadow-2xl overflow-hidden flex flex-col relative border border-slate-200/60">
        <CalendarHeader
          currentDate={currentDate}
          view={view}
          orgId={orgId}
          displayMode={displayMode}
          setDisplayMode={setDisplayMode}
          onViewChange={setView}
          onPrev={handlePrev}
          onNext={handleNext}
          onToday={handleToday}
          onOpenSettings={() => setIsSettingsOpen(true)}
          onAddTime={handleAddTime}
          selectedClients={selectedClients}
          onClientSelect={setSelectedClients}
          selectedProjects={selectedProjects}
          onProjectSelect={setSelectedProjects}
          selectedLawyers={selectedLawyers}
          onLawyerSelect={setSelectedLawyers}
        />

        {/* Changed from overflow-hidden to overflow-auto to allow global scroll if content exceeds */}
        <BarraTotales totales={totales} conHoras={true} folio={folio} onFolio={setFolio} ejemploFolio="123" alcance={alcance} />

        <div className="flex-1 flex overflow-auto bg-slate-50 relative custom-scrollbar">
          {isLoading && (
            <div className="absolute inset-0 z-10 flex items-center justify-center bg-white/50 backdrop-blur-sm">
              <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-brand-600"></div>
            </div>
          )}

          {displayMode === 'list' ? (
            <TimeList
              onVisibles={setVisiblesLista}
              events={globalFilteredEvents}
              orgId={orgId}
              onEventClick={(evt) => setSelectedEvent(evt)}
              onEdit={handleEditEvent}
              onDelete={handleDeleteEvent}
            />
          ) : (
            <>
              {view === 'month' && (
                <MonthGrid
                  events={globalFilteredEvents}
                  currentDate={currentDate}
                  onEventClick={(evt) => setSelectedEvent(evt)}
                  onEdit={handleEditEvent}
                  onDelete={handleDeleteEvent}
                />
              )}
              {view === 'week' && (
                <WeekGrid
                  events={globalFilteredEvents}
                  currentDate={currentDate}
                  onEventClick={(evt) => setSelectedEvent(evt)}
                  onEdit={handleEditEvent}
                  onDelete={handleDeleteEvent}
                />
              )}
              {view === 'day' && (
                <DayGrid
                  events={globalFilteredEvents}
                  currentDate={currentDate}
                  onEventClick={(evt) => setSelectedEvent(evt)}
                  onEdit={handleEditEvent}
                  onDelete={handleDeleteEvent}
                />
              )}
            </>
          )}

          {selectedEvent && (
            <EventDetailsPanel
              event={selectedEvent}
              onClose={() => setSelectedEvent(null)}
              onEdit={handleEditEvent}
              onDelete={handleDeleteEvent}
            />
          )}

          {isSettingsOpen && (
            <SettingsModal
              onClose={() => setIsSettingsOpen(false)}
              currentTheme={theme}
              setTheme={setTheme}
            />
          )}
        </div>
      </div>

      <Modal
        isOpen={isModalOpen}
        onClose={() => setIsModalOpen(false)}
        title={modalTitle}
        message={modalMessage}
        type={modalType}
      />
    </div>
  )
}

export default App
