import React, { useState, useMemo } from 'react'
import type { TimeEntry } from '../types'
import { isTimeEntryFacturado } from '../types'
import { FileCheck } from 'lucide-react'
import { EventContextMenu, calculateContextMenuPosition, initialContextMenuState, type ContextMenuState } from './EventContextMenu'
import { monedaBase } from '../lib/monedas'

interface DayGridProps {
  events: TimeEntry[]
  currentDate: Date
  onEventClick?: (event: TimeEntry) => void
  onEdit?: (event: TimeEntry) => void
  onDelete?: (event: TimeEntry) => void
}

const hours = Array.from({ length: 24 }, (_, i) => i)

export function DayGrid({ events, currentDate, onEventClick, onEdit, onDelete }: DayGridProps) {
  const [contextMenu, setContextMenu] = useState<ContextMenuState>(initialContextMenuState)

  const handleContextMenu = (e: React.MouseEvent, evt: TimeEntry) => {
    e.preventDefault()
    e.stopPropagation()
    const { x, y } = calculateContextMenuPosition(e)
    setContextMenu({
      isOpen: true,
      x,
      y,
      event: evt
    })
  }

  const formatHour = (h: number) => {
    return `${h.toString().padStart(2, '0')}:00`
  }

  const isToday = new Date().toDateString() === currentDate.toDateString()

  const dayEvents = events.filter(e => {
    if (!e.fecha) return false
    const [yStr, mStr, dStr] = e.fecha.split('-')
    return (
      parseInt(dStr, 10) === currentDate.getDate() && 
      parseInt(mStr, 10) - 1 === currentDate.getMonth() && 
      parseInt(yStr, 10) === currentDate.getFullYear()
    )
  })

  const dayTotalsByCurrency = useMemo(() => {
    return dayEvents.reduce((acc, evt) => {
      const currency = evt.moneda || monedaBase()
      if (!acc[currency]) acc[currency] = { horas: 0, importe: 0 }
      acc[currency].horas += (evt.horas || 0)
      acc[currency].importe += (evt.importe || 0)
      return acc
    }, {} as Record<string, { horas: number, importe: number }>)
  }, [dayEvents])

  const monthName = currentDate.toLocaleString('es-MX', { month: 'long' })
  const dayName = currentDate.toLocaleString('es-MX', { weekday: 'long' })
  const displayTitle = `${dayName.charAt(0).toUpperCase() + dayName.slice(1)} ${currentDate.getDate()} de ${monthName}`

  return (
    <div className="flex-1 flex flex-col bg-slate-50/50 overflow-hidden p-4 sm:p-6 min-w-[500px]">
      <div className="flex items-center justify-between pb-3 px-2 shrink-0">
        <h2 className="text-3xl font-extrabold font-heading text-slate-800 tracking-tight drop-shadow-sm">{displayTitle}</h2>
        {dayEvents.length > 0 && (
          <div className="flex items-center gap-4 bg-slate-800 px-4 py-2 rounded-xl shadow-md border border-slate-700 overflow-x-auto custom-scrollbar">
            {Object.entries(dayTotalsByCurrency).map(([currency, totals], idx) => {
              const formattedDayImporte = `$${new Intl.NumberFormat('es-MX', { minimumFractionDigits: 2, maximumFractionDigits: 2 }).format(totals.importe)}`
              return (
                <React.Fragment key={currency}>
                  {idx > 0 && <div className="w-px h-8 bg-slate-600 mx-2 shrink-0"></div>}
                  <div className="flex items-center gap-4 shrink-0">
                    <div className="flex flex-col text-right">
                      <span className="text-[10px] text-slate-300 font-bold uppercase tracking-wider">Horas ({currency})</span>
                      <span className="text-base font-black text-white leading-tight">{totals.horas.toFixed(2)}<span className="text-xs font-semibold text-slate-300 ml-0.5">h</span></span>
                    </div>
                    <div className="w-px h-6 bg-slate-600/50"></div>
                    <div className="flex flex-col text-right">
                      <span className="text-[10px] text-brand-200 font-bold uppercase tracking-wider">Importe ({currency})</span>
                      <span className="text-base font-black text-white leading-tight">{formattedDayImporte}</span>
                    </div>
                  </div>
                </React.Fragment>
              )
            })}
          </div>
        )}
      </div>
      <div className="flex-1 flex flex-col bg-white rounded-2xl shadow-sm border border-slate-200/60 overflow-hidden min-h-0">
        {/* Header */}
        <div className="flex border-b border-slate-100 bg-slate-50/80">
          <div className="w-20 shrink-0 border-r border-slate-100"></div>
          <div className="flex-1 py-4 text-center">
            <div className="text-sm font-bold text-slate-500 uppercase tracking-wider">
              {currentDate.toLocaleString('es-MX', { weekday: 'long' })}
            </div>
            <div className={`text-2xl font-medium mt-1 inline-flex w-10 h-10 items-center justify-center rounded-full ${isToday ? 'bg-red-700 text-white' : 'text-slate-700'}`}>
              {currentDate.getDate()}
            </div>
          </div>
        </div>

        {/* Time Grid */}
        <div className="flex-1 overflow-y-auto relative custom-scrollbar">
          <div className="flex relative min-h-[1200px] py-4">
            {/* Hours column */}
            <div className="w-20 shrink-0 border-r border-slate-100 bg-white relative">
              {hours.map(h => (
                <div key={h} className="h-16 relative">
                  <span className="absolute -top-2.5 right-3 text-xs font-medium text-slate-400">
                    {formatHour(h)}
                  </span>
                </div>
              ))}
            </div>

            {/* Events Column */}
            <div className="flex-1 relative">
              {/* Grid lines */}
              {hours.map(h => (
                <div key={h} className="h-16 border-b border-slate-50"></div>
              ))}

              <div className="absolute inset-0 p-2 flex flex-col gap-2 overflow-y-auto pointer-events-none">
                {dayEvents.map((evt, idx) => {
                  const isBilled = isTimeEntryFacturado(evt)
                  const colorClass = isBilled
                    ? 'bg-emerald-50 text-emerald-800 border-emerald-200'
                    : 'bg-blue-50 text-blue-700 border-blue-200'
                  
                  return (
                    <div 
                      key={evt.id || idx}
                      onClick={() => onEventClick && onEventClick(evt)}
                      onContextMenu={(e) => handleContextMenu(e, evt)}
                      className={`text-sm rounded-lg p-3 ${colorClass} border shadow-sm cursor-pointer hover:shadow-md pointer-events-auto shrink-0 flex items-start justify-between select-none`}
                    >
                      <div className="flex gap-3 items-start">
                        {evt.abogado_foto_url ? (
                          <img src={evt.abogado_foto_url} alt="" className="w-10 h-10 rounded-full object-cover shrink-0 border border-black/5 shadow-sm" />
                        ) : (
                          <div className="w-10 h-10 rounded-full bg-black/10 flex items-center justify-center text-[14px] font-bold shrink-0 shadow-sm">
                            {evt.abogado_nombre?.charAt(0).toUpperCase() || '?'}
                          </div>
                        )}
                        <div className="flex flex-col gap-0.5">
                          <div className="font-bold text-[15px] leading-tight text-slate-800">{evt.abogado_nombre}</div>
                          <div className="opacity-90 max-w-xl text-slate-600 leading-snug">{evt.descripcion}</div>
                        </div>
                      </div>
                      <div className="flex items-center gap-2 shrink-0">
                        {isBilled && (
                          <span
                            title="Tiempo relacionado a una factura"
                            className="inline-flex items-center gap-1 text-[11px] font-semibold text-emerald-700 bg-emerald-100 border border-emerald-300/60 rounded-md px-2 py-0.5 leading-none"
                          >
                            <FileCheck className="h-3 w-3 text-emerald-600" />
                            <span>Facturado</span>
                          </span>
                        )}
                        <div className="font-bold whitespace-nowrap bg-white/50 px-2 py-1 rounded">
                          {evt.horas.toFixed(2)} hrs
                        </div>
                      </div>
                    </div>
                  )
                })}
              </div>
            </div>
          </div>
        </div>
      </div>

      <EventContextMenu
        contextMenu={contextMenu}
        onClose={() => setContextMenu(initialContextMenuState)}
        onEdit={onEdit}
        onDelete={onDelete}
      />
    </div>
  )
}
