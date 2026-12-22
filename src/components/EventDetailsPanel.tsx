import { folio } from '../lib/totales'
import { useEffect, useState } from 'react'
import { X, Clock, DollarSign, FileText, Calendar, User, Briefcase, Tag, CheckCircle2, Activity, MoreVertical, Edit2, Copy, Trash2, FileCheck } from 'lucide-react'
import { Button } from '@/components/ui/button'
import type { TimeEntry } from '../types'
import { isTimeEntryFacturado } from '../types'
import { monedaBase } from '../lib/monedas'

interface EventDetailsPanelProps {
  event: TimeEntry
  onClose?: () => void
  onEdit?: (event: TimeEntry) => void
  onDelete?: (event: TimeEntry) => void
}

export function EventDetailsPanel({ event, onClose, onEdit, onDelete }: EventDetailsPanelProps) {
  const [menuOpen, setMenuOpen] = useState(false)
  // Handle escape key to close
  useEffect(() => {
    const handleEsc = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && onClose) onClose()
    }
    window.addEventListener('keydown', handleEsc)
    return () => window.removeEventListener('keydown', handleEsc)
  }, [onClose])

  const formatCurrency = (value: number) => {
    const formatted = new Intl.NumberFormat('es-MX', {
      style: 'currency',
      currency: event.moneda || monedaBase(),
      minimumFractionDigits: 2,
    }).format(value)
    return event.moneda ? `${formatted} ${event.moneda}` : formatted
  }

  const formatDate = (dateStr: string) => {
    if (!dateStr) return ''
    const [year, month, day] = dateStr.split('-')
    const date = new Date(parseInt(year), parseInt(month) - 1, parseInt(day))
    return date.toLocaleDateString('es-MX', { year: 'numeric', month: 'long', day: 'numeric' })
  }

  return (
    <div
      className="fixed inset-0 z-[100] flex items-center justify-end bg-slate-900/40 backdrop-blur-sm p-4 transition-all animate-in fade-in duration-200"
      onClick={onClose}
    >
      <div
        className="w-full max-w-[420px] bg-white rounded-2xl shadow-2xl flex flex-col h-full max-h-[calc(100vh-6rem)] overflow-y-auto animate-in slide-in-from-right-8 duration-300 ring-1 ring-slate-900/5"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header Tabs */}
        <div className="p-4 flex items-center justify-between relative">
          <div className="relative">
            <Button
              variant="ghost"
              size="icon"
              className="h-8 w-8 text-slate-500 rounded-full hover:bg-slate-200"
              onClick={(e) => { e.stopPropagation(); setMenuOpen(!menuOpen); }}
            >
              <MoreVertical className="h-5 w-5" />
            </Button>

            {menuOpen && (
              <div className="absolute left-0 top-full mt-1 w-48 bg-white rounded-xl shadow-xl border border-slate-100 py-2 z-50">
                <button
                  className="w-full text-left px-4 py-2 text-sm text-slate-700 hover:bg-slate-50 flex items-center gap-2"
                  onClick={() => {
                    setMenuOpen(false)
                    if (onEdit) onEdit(event)
                  }}
                >
                  <Edit2 className="h-4 w-4" />
                  Editar
                </button>
                <button
                  className="w-full text-left px-4 py-2 text-sm text-slate-700 hover:bg-slate-50 flex items-center gap-2"
                  onClick={() => setMenuOpen(false)}
                >
                  <Copy className="h-4 w-4" />
                  Clonar
                </button>
                <button
                  className="w-full text-left px-4 py-2 text-sm text-red-600 hover:bg-red-50 flex items-center gap-2"
                  onClick={() => {
                    setMenuOpen(false)
                    if (onDelete) onDelete(event)
                  }}
                >
                  <Trash2 className="h-4 w-4" />
                  Eliminar
                </button>
              </div>
            )}
          </div>
          <Button variant="ghost" size="icon" className="h-8 w-8 text-slate-500 rounded-full hover:bg-slate-200" onClick={onClose}>
            <X className="h-5 w-5" />
          </Button>
        </div>

        <div className="px-6 pb-6 flex flex-col gap-6">
          {/* Title Section */}
          <div>
            <p className="text-[11px] font-semibold uppercase tracking-wide text-slate-400" data-folio>Folio {folio(event.id)}</p>
            <h3 className="text-xl font-bold text-slate-800 mb-1">{event.cliente_nombre || 'Sin cliente'}</h3>
            <p className="text-sm text-slate-500">{event.proyecto_nombre || 'Sin proyecto'}</p>
          </div>

          {/* Metrics Box */}
          <div className="bg-slate-50/80 rounded-xl p-4 flex flex-col gap-3 border border-slate-100">
            <div className="flex justify-between items-center text-sm">
              <div className="flex items-center gap-2 text-slate-600">
                <Clock className="h-4 w-4" />
                <span>Horas:</span>
              </div>
              <span className="font-semibold text-blue-700 bg-blue-100 px-2 py-0.5 rounded">
                {event.horas?.toFixed(2) || '0.00'}
              </span>
            </div>

            <div className="flex justify-between items-center text-sm">
              <div className="flex items-center gap-2 text-slate-600">
                <DollarSign className="h-4 w-4 text-green-600" />
                <span>Tarifa Aplicada:</span>
              </div>
              <span className="font-semibold text-slate-700 bg-slate-100 px-2 py-0.5 rounded">
                {formatCurrency(event.tarifa_aplicada || 0)}
              </span>
            </div>

            <div className="flex justify-between items-center text-sm mt-1">
              <div className="flex items-center gap-2 text-slate-600">
                <DollarSign className="h-4 w-4 text-purple-600" />
                <span>Importe:</span>
              </div>
              <span className="font-bold text-purple-700 bg-purple-50 px-2 py-0.5 rounded border border-purple-100">
                {formatCurrency(event.importe || 0)}
              </span>
            </div>

            <div className="flex justify-between items-center text-sm">
              <div className="flex items-center gap-2 text-slate-600">
                <CheckCircle2 className={`h-4 w-4 ${event.liberado ? 'text-green-500' : 'text-slate-400'}`} />
                <span>Liberado:</span>
              </div>
              <span className={`font-semibold px-2 py-0.5 rounded ${event.liberado ? 'text-green-700 bg-green-100' : 'text-slate-700 bg-slate-200'}`}>
                {event.liberado ? 'Sí' : 'No'}
              </span>
            </div>
          </div>

          {/* Description Section */}
          <div>
            <div className="flex items-center gap-2 mb-2 font-bold text-slate-800">
              <FileText className="h-4 w-4" />
              <span>Descripción</span>
            </div>
            <div className="bg-slate-50 border border-slate-100 rounded-lg p-3 text-sm text-slate-600 leading-relaxed max-h-32 overflow-y-auto">
              {event.descripcion || 'Sin descripción'}
            </div>
          </div>

          {/* Meta details */}
          <div className="flex flex-col gap-3 text-sm">
            <div className="flex">
              <div className="w-8 flex justify-center text-slate-400 shrink-0"><Calendar className="h-4 w-4" /></div>
              <div className="w-24 text-slate-500">Fecha</div>
              <div className="font-medium text-slate-800">{formatDate(event.fecha)}</div>
            </div>
            <div className="flex">
              <div className="w-8 flex justify-center text-slate-400 shrink-0"><User className="h-4 w-4 mt-0.5" /></div>
              <div className="w-24 text-slate-500 pt-0.5">Abogado</div>
              <div className="font-medium text-slate-800 flex items-center gap-2">
                {event.abogado_foto_url ? (
                  <img src={event.abogado_foto_url} alt="" className="w-6 h-6 rounded-full object-cover shrink-0 border border-slate-200" />
                ) : (
                  <div className="w-6 h-6 rounded-full bg-brand-100 text-brand-700 flex items-center justify-center text-[10px] font-bold shrink-0 border border-brand-200">
                    {event.abogado_nombre?.charAt(0).toUpperCase() || '?'}
                  </div>
                )}
                <span>{event.abogado_nombre}</span>
              </div>
            </div>
            <div className="flex">
              <div className="w-8 flex justify-center text-slate-400 shrink-0"><Briefcase className="h-4 w-4" /></div>
              <div className="w-24 text-slate-500">Proyecto</div>
              <div className="font-medium text-slate-800">{event.proyecto_nombre || '-'}</div>
            </div>
            <div className="flex">
              <div className="w-8 flex justify-center text-slate-400 shrink-0"><Activity className="h-4 w-4" /></div>
              <div className="w-24 text-slate-500">Status</div>
              <div className="font-medium text-slate-800 capitalize">{event.status}</div>
            </div>
            <div className="flex">
              <div className="w-8 flex justify-center text-slate-400 shrink-0"><Tag className="h-4 w-4" /></div>
              <div className="w-24 text-slate-500">Facturado</div>
              <div className="font-medium text-slate-800 flex items-center gap-1.5">
                {isTimeEntryFacturado(event) ? (
                  <span className="inline-flex items-center gap-1 text-xs font-semibold text-emerald-700 bg-emerald-50 border border-emerald-200 px-2 py-0.5 rounded-full">
                    <FileCheck className="h-3 w-3 text-emerald-600" />
                    Sí (Facturado)
                  </span>
                ) : (
                  <span className="inline-flex items-center text-xs font-medium text-slate-600 bg-slate-100 border border-slate-200 px-2 py-0.5 rounded-full">
                    No
                  </span>
                )}
              </div>
            </div>
          </div>

          <div className="flex-1"></div>

        </div>
      </div>
    </div>
  )
}
