import React, { useState, useMemo } from 'react'
import type { TimeEntry } from '../types'
import { isTimeEntryFacturado } from '../types'
import { FileCheck } from 'lucide-react'
import { EventContextMenu, calculateContextMenuPosition, initialContextMenuState, type ContextMenuState } from './EventContextMenu'
import { monedaBase } from '../lib/monedas'

interface WeekGridProps {
  events: TimeEntry[]
  currentDate: Date
  onEventClick?: (event: TimeEntry) => void
  onEdit?: (event: TimeEntry) => void
  onDelete?: (event: TimeEntry) => void
}

const hours = Array.from({ length: 24 }, (_, i) => i)

export function WeekGrid({ events, currentDate, onEventClick, onEdit, onDelete }: WeekGridProps) {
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

  const getWeekCurrencyColor = (currency: string, isHours: boolean) => {
    const c = currency.toUpperCase()
    if (c === 'USD') return isHours ? 'bg-emerald-100 text-emerald-700 border-emerald-200' : 'bg-emerald-50 text-emerald-600 border-emerald-100'
    if (c === 'EUR') return isHours ? 'bg-violet-100 text-violet-700 border-violet-200' : 'bg-violet-50 text-violet-600 border-violet-100'
    if (c === monedaBase()) return isHours ? 'bg-brand-100 text-brand-700 border-brand-200' : 'bg-brand-50 text-brand-600 border-brand-100'
    return isHours ? 'bg-amber-100 text-amber-700 border-amber-200' : 'bg-amber-50 text-amber-600 border-amber-100'
  }

  const weekDays = useMemo(() => {
    const startOfWeek = new Date(currentDate)
    const day = startOfWeek.getDay()
    const diff = startOfWeek.getDate() - day + (day === 0 ? -6 : 1) // adjust when day is sunday
    startOfWeek.setDate(diff)
    
    return Array.from({ length: 7 }, (_, i) => {
      const d = new Date(startOfWeek)
      d.setDate(d.getDate() + i)
      return d
    })
  }, [currentDate])

  const formatHour = (h: number) => {
    return `${h.toString().padStart(2, '0')}:00`
  }

  const daysData = useMemo(() => {
    return weekDays.map(d => {
      const dayEvents = events.filter(e => {
        if (!e.fecha) return false
        const [yStr, mStr, dStr] = e.fecha.split('-')
        return (
          parseInt(dStr, 10) === d.getDate() && 
          parseInt(mStr, 10) - 1 === d.getMonth() && 
          parseInt(yStr, 10) === d.getFullYear()
        )
      })
      const dayTotalsByCurrency = dayEvents.reduce((acc, evt) => {
        const currency = evt.moneda || monedaBase()
        if (!acc[currency]) acc[currency] = { horas: 0, importe: 0 }
        acc[currency].horas += (evt.horas || 0)
        acc[currency].importe += (evt.importe || 0)
        return acc
      }, {} as Record<string, { horas: number, importe: number }>)
      
      return {
        date: d,
        events: dayEvents,
        dayTotalsByCurrency
      }
    })
  }, [events, weekDays])

  const weekEvents = useMemo(() => {
    return daysData.flatMap(d => d.events)
  }, [daysData])

  const weekTotalsByCurrency = useMemo(() => {
    return weekEvents.reduce((acc, evt) => {
      const currency = evt.moneda || monedaBase()
      if (!acc[currency]) acc[currency] = { horas: 0, importe: 0 }
      acc[currency].horas += (evt.horas || 0)
      acc[currency].importe += (evt.importe || 0)
      return acc
    }, {} as Record<string, { horas: number, importe: number }>)
  }, [weekEvents])

  const startMonthName = weekDays[0].toLocaleString('es-MX', { month: 'short' })
  const endMonthName = weekDays[6].toLocaleString('es-MX', { month: 'short' })
  const displayTitle = startMonthName === endMonthName 
    ? `Semana del ${weekDays[0].getDate()} al ${weekDays[6].getDate()} de ${startMonthName}`
    : `Semana del ${weekDays[0].getDate()} de ${startMonthName} al ${weekDays[6].getDate()} de ${endMonthName}`

  return (
    <div className="flex-1 flex flex-col bg-slate-50/50 overflow-hidden p-4 sm:p-6 min-w-[800px]">
      <div className="flex items-center justify-between pb-3 px-2 shrink-0">
        <h2 className="text-3xl font-extrabold font-heading text-slate-800 tracking-tight drop-shadow-sm">{displayTitle}</h2>
        {weekEvents.length > 0 && (
          <div className="flex items-center gap-4 bg-slate-800 px-4 py-2 rounded-xl shadow-md border border-slate-700 overflow-x-auto custom-scrollbar">
            {Object.entries(weekTotalsByCurrency).map(([currency, totals], idx) => {
              const formattedWeekImporte = `$${new Intl.NumberFormat('es-MX', { minimumFractionDigits: 2, maximumFractionDigits: 2 }).format(totals.importe)}`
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
                      <span className="text-base font-black text-white leading-tight">{formattedWeekImporte}</span>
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
          <div className="w-16 shrink-0 border-r border-slate-100"></div>
          {daysData.map(({ date: d, events: dayEvents, dayTotalsByCurrency }, i) => {
            const isToday = new Date().toDateString() === d.toDateString()
            return (
              <div key={i} className="flex-1 py-3 text-center border-r border-slate-100 last:border-0 flex flex-col items-center">
                <div className="text-sm font-bold text-slate-500 uppercase tracking-wider">
                  {d.toLocaleString('es-MX', { weekday: 'short' })}
                </div>
                <div className={`text-xl font-medium mt-1 inline-flex w-8 h-8 items-center justify-center rounded-full ${isToday ? 'bg-red-700 text-white' : 'text-slate-700'}`}>
                  {d.getDate()}
                </div>
                {dayEvents.length > 0 && (
                  <div className="flex flex-col gap-1 mt-1.5 px-0.5 w-full">
                    {Object.entries(dayTotalsByCurrency).map(([currency, totals]) => {
                      const formattedImporte = `$${new Intl.NumberFormat('es-MX', { minimumFractionDigits: 2, maximumFractionDigits: 2 }).format(totals.importe)}`
                      return (
                        <div key={currency} className="flex flex-wrap justify-center gap-1 w-full">
                          <span className={`${getWeekCurrencyColor(currency, true)} px-1.5 py-0.5 rounded text-[9px] font-bold shadow-sm leading-none border whitespace-nowrap`}>
                            {totals.horas.toFixed(2)}h
                          </span>
                          <span className={`${getWeekCurrencyColor(currency, false)} px-1.5 py-0.5 rounded text-[9px] font-bold shadow-sm leading-none border whitespace-nowrap`}>
                            {formattedImporte} <span className="opacity-75">{currency}</span>
                          </span>
                        </div>
                      )
                    })}
                  </div>
                )}
              </div>
            )
          })}
        </div>

        {/* Time Grid */}
        <div className="flex-1 overflow-y-auto relative custom-scrollbar">
          <div className="flex relative min-h-[1200px] py-4">
            {/* Hours column */}
            <div className="w-16 shrink-0 border-r border-slate-100 bg-white relative">
              {hours.map(h => (
                <div key={h} className="h-16 relative">
                  <span className="absolute -top-2.5 right-2 text-xs font-medium text-slate-400">
                    {formatHour(h)}
                  </span>
                </div>
              ))}
            </div>

            {/* Days columns */}
            {daysData.map(({ events: dayEvents }, dayIdx) => {
              return (
                <div key={dayIdx} className="flex-1 border-r border-slate-100 last:border-0 relative">
                  {/* Grid lines */}
                  {hours.map(h => (
                    <div key={h} className="h-16 border-b border-slate-50"></div>
                  ))}

                  {/* Events - positioned relatively inside the column */}
                  <div className="absolute inset-0 p-1 flex flex-col gap-1 overflow-y-auto pointer-events-none">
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
                          className={`text-xs rounded-md p-2 ${colorClass} border shadow-sm cursor-pointer hover:shadow-md pointer-events-auto shrink-0 flex gap-2 items-start select-none`}
                        >
                          {evt.abogado_foto_url ? (
                            <img src={evt.abogado_foto_url} alt="" className="w-8 h-8 rounded-full object-cover shrink-0 border border-black/5 shadow-sm mt-0.5" />
                          ) : (
                            <div className="w-8 h-8 rounded-full bg-black/10 flex items-center justify-center text-[12px] font-bold shrink-0 shadow-sm mt-0.5">
                              {evt.abogado_nombre?.charAt(0).toUpperCase() || '?'}
                            </div>
                          )}
                          <div className="flex flex-col min-w-0 flex-1">
                            <div className="flex items-center justify-between gap-1 leading-tight mb-0.5">
                              <span className="font-bold truncate text-slate-800">{evt.abogado_nombre}</span>
                              {isBilled && (
                                <span
                                  title="Tiempo relacionado a una factura"
                                  className="inline-flex items-center gap-0.5 text-[9px] font-semibold text-emerald-700 bg-emerald-100/90 border border-emerald-300/60 rounded px-1 py-0.5 leading-none shrink-0"
                                >
                                  <FileCheck className="h-2.5 w-2.5 text-emerald-600" />
                                  <span>Facturado</span>
                                </span>
                              )}
                            </div>
                            <div className="truncate opacity-90 text-slate-600">{evt.descripcion}</div>
                            <div className="font-medium mt-0.5">{evt.horas.toFixed(2)} hrs</div>
                          </div>
                        </div>
                      )
                    })}
                  </div>
                </div>
              )
            })}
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
