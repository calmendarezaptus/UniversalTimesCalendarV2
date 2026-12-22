import React, { useState, useMemo, useEffect } from 'react'
import type { TimeEntry } from '../types'
import { isTimeEntryFacturado } from '../types'
import { ArrowUp, ArrowDown, Calendar, Search, Filter, X, LayoutGrid, ChevronDown, ChevronRight, Download, FileText, FileCheck, MoreVertical, Edit2, Trash2 } from 'lucide-react'
import jsPDF from 'jspdf'
import autoTable from 'jspdf-autotable'
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover'
import { Input } from '@/components/ui/input'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Button } from '@/components/ui/button'
import { monedaBase } from '../lib/monedas'

type SortDirection = 'asc' | 'desc'
type SortConfig = { key: keyof TimeEntry | null, direction: SortDirection }

interface TimeListProps {
  events: TimeEntry[]
  orgId?: string | null
  onEventClick?: (event: TimeEntry) => void
  onVisibles?: (rows: TimeEntry[]) => void // lo que se ve con los filtros del listado (para los totales)
  onEdit?: (event: TimeEntry) => void
  onDelete?: (event: TimeEntry) => void
}

export function TimeList({ events, orgId, onEventClick, onVisibles, onEdit, onDelete }: TimeListProps) {
  const getStorageKey = (suffix: string) => orgId ? `aptus_timelist_${suffix}_${orgId}` : `aptus_timelist_${suffix}`

  const [sortConfig, setSortConfig] = useState<SortConfig>(() => {
    const id = orgId || (typeof window !== 'undefined' ? new URLSearchParams(window.location.search).get('organization_id') : null)
    const key = id ? `aptus_timelist_sort_${id}` : 'aptus_timelist_sort'
    try {
      const saved = localStorage.getItem(key)
      return saved ? JSON.parse(saved) : { key: 'fecha', direction: 'desc' }
    } catch {
      return { key: 'fecha', direction: 'desc' }
    }
  })
  
  // Filter states
  const [dateRange, setDateRange] = useState<{ start: string; end: string }>(() => {
    const id = orgId || (typeof window !== 'undefined' ? new URLSearchParams(window.location.search).get('organization_id') : null)
    const key = id ? `aptus_timelist_daterange_${id}` : 'aptus_timelist_daterange'
    try {
      const saved = localStorage.getItem(key)
      return saved ? JSON.parse(saved) : { start: '', end: '' }
    } catch {
      return { start: '', end: '' }
    }
  })

  const [abogadoFilters, setAbogadoFilters] = useState<string[]>(() => {
    const id = orgId || (typeof window !== 'undefined' ? new URLSearchParams(window.location.search).get('organization_id') : null)
    const key = id ? `aptus_timelist_abogados_${id}` : 'aptus_timelist_abogados'
    try {
      const saved = localStorage.getItem(key)
      return saved ? JSON.parse(saved) : []
    } catch {
      return []
    }
  })

  const [abogadoSearchText, setAbogadoSearchText] = useState('')

  const [descFilter, setDescFilter] = useState(() => {
    const id = orgId || (typeof window !== 'undefined' ? new URLSearchParams(window.location.search).get('organization_id') : null)
    const key = id ? `aptus_timelist_desc_${id}` : 'aptus_timelist_desc'
    return localStorage.getItem(key) || ''
  })

  const [statusFilter, setStatusFilter] = useState<string>(() => {
    const id = orgId || (typeof window !== 'undefined' ? new URLSearchParams(window.location.search).get('organization_id') : null)
    const key = id ? `aptus_timelist_status_${id}` : 'aptus_timelist_status'
    return localStorage.getItem(key) || 'all'
  })

  // Grouping states
  const [groupBy, setGroupBy] = useState<keyof TimeEntry | null>(() => {
    const id = orgId || (typeof window !== 'undefined' ? new URLSearchParams(window.location.search).get('organization_id') : null)
    const key = id ? `aptus_timelist_groupby_${id}` : 'aptus_timelist_groupby'
    const saved = localStorage.getItem(key)
    return saved ? (saved as keyof TimeEntry) : null
  })

  const [collapsedGroups, setCollapsedGroups] = useState<Set<string>>(new Set())

  // Guardar filtros en localStorage cuando cambian
  useEffect(() => {
    localStorage.setItem(getStorageKey('sort'), JSON.stringify(sortConfig))
  }, [sortConfig, orgId])

  useEffect(() => {
    localStorage.setItem(getStorageKey('daterange'), JSON.stringify(dateRange))
  }, [dateRange, orgId])

  useEffect(() => {
    localStorage.setItem(getStorageKey('abogados'), JSON.stringify(abogadoFilters))
  }, [abogadoFilters, orgId])

  useEffect(() => {
    localStorage.setItem(getStorageKey('desc'), descFilter)
  }, [descFilter, orgId])

  useEffect(() => {
    localStorage.setItem(getStorageKey('status'), statusFilter)
  }, [statusFilter, orgId])

  useEffect(() => {
    if (groupBy) {
      localStorage.setItem(getStorageKey('groupby'), String(groupBy))
    } else {
      localStorage.removeItem(getStorageKey('groupby'))
    }
  }, [groupBy, orgId])

  // Context menu state
  const [contextMenu, setContextMenu] = useState<{
    isOpen: boolean
    x: number
    y: number
    event: TimeEntry | null
  }>({
    isOpen: false,
    x: 0,
    y: 0,
    event: null
  })

  useEffect(() => {
    if (!contextMenu.isOpen) return
    const closeMenu = () => setContextMenu(prev => ({ ...prev, isOpen: false }))
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') closeMenu()
    }

    window.addEventListener('click', closeMenu)
    window.addEventListener('keydown', handleKeyDown)
    window.addEventListener('scroll', closeMenu, true)
    window.addEventListener('resize', closeMenu)

    return () => {
      window.removeEventListener('click', closeMenu)
      window.removeEventListener('keydown', handleKeyDown)
      window.removeEventListener('scroll', closeMenu, true)
      window.removeEventListener('resize', closeMenu)
    }
  }, [contextMenu.isOpen])

  const handleRowContextMenu = (e: React.MouseEvent, evt: TimeEntry) => {
    e.preventDefault()
    e.stopPropagation()
    const menuWidth = 160
    const menuHeight = 90
    const x = Math.min(e.clientX, window.innerWidth - menuWidth - 10)
    const y = Math.min(e.clientY, window.innerHeight - menuHeight - 10)
    setContextMenu({
      isOpen: true,
      x: Math.max(10, x),
      y: Math.max(10, y),
      event: evt
    })
  }

  const handleDotsClick = (e: React.MouseEvent, evt: TimeEntry) => {
    e.preventDefault()
    e.stopPropagation()
    const rect = e.currentTarget.getBoundingClientRect()
    const menuWidth = 160
    const menuHeight = 90
    const x = Math.min(rect.right + 4, window.innerWidth - menuWidth - 10)
    const y = Math.min(rect.bottom + 4, window.innerHeight - menuHeight - 10)
    setContextMenu({
      isOpen: true,
      x: Math.max(10, x),
      y: Math.max(10, y),
      event: evt
    })
  }

  const handleSort = (key: keyof TimeEntry) => {
    setSortConfig(prev => {
      if (prev.key === key) {
        return { key, direction: prev.direction === 'asc' ? 'desc' : 'asc' }
      }
      return { key, direction: 'asc' }
    })
  }

  const toggleGroup = (groupKey: string) => {
    setCollapsedGroups(prev => {
      const next = new Set(prev)
      if (next.has(groupKey)) next.delete(groupKey)
      else next.add(groupKey)
      return next
    })
  }

  const { processedEvents, groupedEvents } = useMemo(() => {
    // 1. Filter
    let result = events.filter(evt => {
      if (dateRange.start && evt.fecha < dateRange.start) return false
      if (dateRange.end && evt.fecha > dateRange.end) return false
      if (abogadoFilters.length > 0) {
        const matches = abogadoFilters.some(filter => evt.abogado_nombre.toLowerCase().includes(filter.toLowerCase()))
        if (!matches) return false
      }
      if (descFilter && !evt.descripcion.toLowerCase().includes(descFilter.toLowerCase())) return false
      if (statusFilter !== 'all') {
        const isBilled = statusFilter === 'facturado'
        if (isTimeEntryFacturado(evt) !== isBilled) return false
      }
      return true
    })

    // 2. Sort
    if (sortConfig.key) {
      result = result.sort((a, b) => {
        const valA = a[sortConfig.key as keyof TimeEntry]
        const valB = b[sortConfig.key as keyof TimeEntry]
        
        if (valA === valB) return 0
        if (valA === null || valA === undefined) return sortConfig.direction === 'asc' ? -1 : 1
        if (valB === null || valB === undefined) return sortConfig.direction === 'asc' ? 1 : -1
        
        const aVal = typeof valA === 'string' ? valA.toLowerCase() : valA
        const bVal = typeof valB === 'string' ? valB.toLowerCase() : valB

        if (aVal < bVal) return sortConfig.direction === 'asc' ? -1 : 1
        if (aVal > bVal) return sortConfig.direction === 'asc' ? 1 : -1
        return 0
      })
    }

    // 3. Group
    let grouped = null
    if (groupBy) {
      grouped = result.reduce((acc, evt) => {
        const keyVal = evt[groupBy]
        // Handle boolean/number mapped to strings, or default values
        let groupName = String(keyVal || 'Desconocido')
        
        if (groupBy === 'facturado') {
           groupName = isTimeEntryFacturado(evt) ? 'Facturado' : 'No Facturado'
        }

        if (!acc[groupName]) {
          acc[groupName] = { items: [], totalHoras: 0, totalImporte: 0 }
        }
        acc[groupName].items.push(evt)
        acc[groupName].totalHoras += (evt.horas || 0)
        acc[groupName].totalImporte += (evt.importe || 0)
        return acc
      }, {} as Record<string, { items: TimeEntry[], totalHoras: number, totalImporte: number }>)
    }

    return { processedEvents: result, groupedEvents: grouped }
  }, [events, sortConfig, dateRange, abogadoFilters, descFilter, statusFilter, groupBy])
  useEffect(() => { onVisibles?.(processedEvents) }, [processedEvents]) // eslint-disable-line react-hooks/exhaustive-deps

  const renderSortIcon = (key: keyof TimeEntry) => {
    if (sortConfig.key !== key) return null
    return sortConfig.direction === 'asc' ? <ArrowUp className="h-3 w-3 ml-1 text-brand-600" /> : <ArrowDown className="h-3 w-3 ml-1 text-brand-600" />
  }

  const renderGroupOption = (key: keyof TimeEntry) => (
    <div className="mt-4 pt-3 border-t border-slate-100">
      <Button 
        variant="secondary" 
        size="sm" 
        className="w-full text-xs flex items-center justify-center gap-2"
        onClick={() => setGroupBy(key)}
      >
        <LayoutGrid className="h-3 w-3" />
        Agrupar por esta columna
      </Button>
    </div>
  )

  const renderTh = ({ 
    label, 
    sortKey, 
    filterIcon,
    filterPopover,
    onPopoverOpenChange,
    align = 'left' 
  }: { 
    label: string, 
    sortKey?: keyof TimeEntry,
    filterIcon?: React.ReactNode,
    filterPopover?: React.ReactNode,
    onPopoverOpenChange?: (open: boolean) => void,
    align?: 'left' | 'right' | 'center'
  }) => (
    <th className={`px-4 py-3 font-semibold ${align === 'right' ? 'text-right' : align === 'center' ? 'text-center' : 'text-left'}`}>
      <div className={`flex items-center gap-1 ${align === 'right' ? 'justify-end' : align === 'center' ? 'justify-center' : 'justify-start'}`}>
        <div 
          className={`flex items-center select-none ${sortKey ? 'cursor-pointer hover:text-brand-600 transition-colors' : ''} ${sortConfig.key === sortKey ? 'text-brand-700' : ''}`}
          onClick={() => sortKey && handleSort(sortKey)}
        >
          {label}
          {sortKey && renderSortIcon(sortKey)}
        </div>
        {filterIcon && filterPopover && (
          <Popover onOpenChange={onPopoverOpenChange}>
            <PopoverTrigger 
              className="p-1 rounded-sm hover:bg-slate-200 transition-colors ml-1 focus:outline-none flex items-center justify-center"
            >
              {filterIcon}
            </PopoverTrigger>
            <PopoverContent className="w-64 p-3 shadow-xl bg-white border border-slate-200 rounded-xl z-50" align="start">
              {filterPopover}
            </PopoverContent>
          </Popover>
        )}
      </div>
    </th>
  )

  const formatCurrency = (val: number, _currencyCode?: string) => {
    const formatted = new Intl.NumberFormat('es-MX', { minimumFractionDigits: 2, maximumFractionDigits: 2 }).format(val)
    return `$${formatted}`
  }

  const renderRow = (evt: TimeEntry, idx: number, isSubRow = false) => {
    const isBilled = isTimeEntryFacturado(evt)
    const badgeClass = isBilled 
      ? 'bg-emerald-50 text-emerald-700 border-emerald-200' 
      : 'bg-slate-100 text-slate-600 border-slate-200'
      
    const statusText = isBilled ? 'Facturado' : 'No Facturado'
    
    return (
      <tr 
        key={evt.id || idx} 
        onClick={() => onEventClick && onEventClick(evt)}
        onContextMenu={(e) => handleRowContextMenu(e, evt)}
        className={`hover:bg-slate-50/80 cursor-pointer transition-colors group ${isSubRow ? 'bg-slate-50/30' : 'bg-white'} ${isBilled ? 'border-l-[3px] border-l-emerald-500' : 'border-l-[3px] border-l-transparent'}`}
      >
        <td className="w-10 px-2 py-3 text-center whitespace-nowrap" onClick={(e) => e.stopPropagation()}>
          <button
            type="button"
            onClick={(e) => handleDotsClick(e, evt)}
            className="p-1 rounded-md text-slate-400 hover:text-slate-700 hover:bg-slate-100 transition-colors focus:outline-none"
            title="Opciones"
          >
            <MoreVertical className="h-4 w-4" />
          </button>
        </td>
        <td className={`px-4 py-3 whitespace-nowrap text-slate-600 font-medium ${isSubRow ? 'pl-6 border-l-[3px] border-l-brand-200' : ''}`}>
          {evt.fecha}
          <div className="text-[10px] font-semibold text-slate-400" data-folio>#{evt.id}</div>
        </td>
        <td className="px-4 py-3 whitespace-nowrap text-slate-800 font-medium">
          <div className="flex items-center gap-2">
            {evt.abogado_foto_url ? (
              <img src={evt.abogado_foto_url} alt="" className="w-6 h-6 rounded-full object-cover shrink-0 border border-slate-200" />
            ) : (
              <div className="w-6 h-6 rounded-full bg-brand-100 text-brand-700 flex items-center justify-center text-[10px] font-bold shrink-0 border border-brand-200">
                {evt.abogado_nombre?.charAt(0).toUpperCase() || '?'}
              </div>
            )}
            <span>{evt.abogado_nombre}</span>
          </div>
        </td>
        <td className="px-4 py-3 text-slate-600 truncate max-w-[150px]" title={evt.cliente_nombre}>
          {evt.cliente_nombre}
        </td>
        <td className="px-4 py-3 text-slate-600 truncate max-w-[150px]" title={evt.proyecto_nombre}>
          {evt.proyecto_nombre}
        </td>
        <td className="px-4 py-3 text-slate-600 truncate max-w-[200px]" title={evt.descripcion}>
          {evt.descripcion}
        </td>
        <td className="px-4 py-3 whitespace-nowrap text-right text-slate-700">
          {evt.horas.toFixed(2)}
        </td>
        <td className="px-4 py-3 whitespace-nowrap text-center text-slate-600 font-medium text-xs">
          {evt.moneda || monedaBase()}
        </td>
        <td className="px-4 py-3 whitespace-nowrap text-right font-bold text-slate-700">
          {formatCurrency(evt.importe || 0, evt.moneda)}
        </td>
        <td className="px-4 py-3 whitespace-nowrap text-center">
          <span className={`inline-flex items-center gap-1.5 px-2.5 py-1 text-xs font-semibold rounded-full border ${badgeClass}`}>
            {isBilled && <FileCheck className="h-3.5 w-3.5 text-emerald-600 shrink-0" />}
            <span>{statusText}</span>
          </span>
        </td>
      </tr>
    )
  }

  const activeFiltersCount = (dateRange.start ? 1 : 0) + (dateRange.end ? 1 : 0) + abogadoFilters.length + (descFilter ? 1 : 0) + (statusFilter !== 'all' ? 1 : 0)
  const isGrouped = !!groupBy

  const totalsByCurrency = useMemo(() => {
    return processedEvents.reduce((acc, evt) => {
      const currency = evt.moneda || monedaBase()
      if (!acc[currency]) acc[currency] = { horas: 0, importe: 0 }
      acc[currency].horas += (evt.horas || 0)
      acc[currency].importe += (evt.importe || 0)
      return acc
    }, {} as Record<string, { horas: number, importe: number }>)
  }, [processedEvents])

  const exportToCSV = () => {
    let csvContent = "data:text/csv;charset=utf-8,\uFEFF"
    
    // Header
    const headers = ["Fecha", "Abogado", "Cliente", "Proyecto", "Descripción", "Horas", "Moneda", "Importe", "Estado"]
    csvContent += headers.join(",") + "\r\n"
    
    const escapeCSV = (val: string | number | undefined | null) => `"${String(val ?? '').replace(/"/g, '""')}"`

    if (isGrouped && groupedEvents) {
      Object.entries(groupedEvents).forEach(([groupName, groupData]) => {
        const groupRow = [
          `[GRUPO] ${mapGroupKeyToLabel(groupBy as string)}: ${groupName}`,
          '',
          '',
          '',
          '',
          groupData.totalHoras.toFixed(2),
          '',
          groupData.totalImporte.toFixed(2),
          ''
        ].map(escapeCSV)
        csvContent += groupRow.join(",") + "\r\n"
        
        groupData.items.forEach(evt => {
          const statusText = isTimeEntryFacturado(evt) ? 'Facturado' : 'No Facturado'
          const row = [
            evt.fecha,
            evt.abogado_nombre,
            evt.cliente_nombre,
            evt.proyecto_nombre,
            evt.descripcion,
            evt.horas,
            evt.moneda || monedaBase(),
            evt.importe || 0,
            statusText
          ].map(escapeCSV)
          csvContent += row.join(",") + "\r\n"
        })
      })
    } else {
      processedEvents.forEach(evt => {
        const statusText = isTimeEntryFacturado(evt) ? 'Facturado' : 'No Facturado'
        const row = [
          evt.fecha,
          evt.abogado_nombre,
          evt.cliente_nombre,
          evt.proyecto_nombre,
          evt.descripcion,
          evt.horas,
          evt.moneda || monedaBase(),
          evt.importe || 0,
          statusText
        ].map(escapeCSV)
        csvContent += row.join(",") + "\r\n"
      })
    }

    if (processedEvents.length > 0) {
      csvContent += "\r\n"
      Object.entries(totalsByCurrency).forEach(([currency, totals]) => {
        const totalRow = [
          `TOTAL (${currency}):`,
          '',
          '',
          '',
          '',
          totals.horas.toFixed(2),
          currency,
          totals.importe.toFixed(2),
          ''
        ].map(escapeCSV)
        csvContent += totalRow.join(",") + "\r\n"
      })
    }

    const encodedUri = encodeURI(csvContent)
    const link = document.createElement("a")
    link.setAttribute("href", encodedUri)
    link.setAttribute("download", `reporte_tiempos_${new Date().getTime()}.csv`)
    document.body.appendChild(link)
    link.click()
    document.body.removeChild(link)
  }

  const exportToPDF = () => {
    const doc = new jsPDF('landscape')
    const headers = [["Fecha", "Abogado", "Cliente", "Proyecto", "Descripción", "Horas", "Moneda", "Importe", "Estado"]]
    
    const body: any[] = []
    
    if (isGrouped && groupedEvents) {
      Object.entries(groupedEvents).forEach(([groupName, groupData]) => {
        body.push([
          { 
            content: `[GRUPO] ${mapGroupKeyToLabel(groupBy as string)}: ${groupName}`, 
            colSpan: 5, 
            styles: { fillColor: [238, 242, 255], fontStyle: 'bold', textColor: [49, 46, 129] } // brand-50 and brand-900
          },
          { content: groupData.totalHoras.toFixed(2), styles: { fillColor: [238, 242, 255], fontStyle: 'bold', halign: 'right', textColor: [49, 46, 129] } },
          { content: '', styles: { fillColor: [238, 242, 255] } },
          { content: formatCurrency(groupData.totalImporte), styles: { fillColor: [238, 242, 255], fontStyle: 'bold', halign: 'right', textColor: [49, 46, 129] } },
          { content: '', styles: { fillColor: [238, 242, 255] } }
        ])
        
        groupData.items.forEach(evt => {
          body.push([
            evt.fecha,
            evt.abogado_nombre,
            evt.cliente_nombre,
            evt.proyecto_nombre,
            evt.descripcion,
            evt.horas.toFixed(2),
            evt.moneda || monedaBase(),
            formatCurrency(evt.importe || 0, evt.moneda),
            isTimeEntryFacturado(evt) ? 'Facturado' : 'No Facturado'
          ])
        })
      })
    } else {
      processedEvents.forEach(evt => {
        body.push([
          evt.fecha,
          evt.abogado_nombre,
          evt.cliente_nombre,
          evt.proyecto_nombre,
          evt.descripcion,
          evt.horas.toFixed(2),
          evt.moneda || monedaBase(),
          formatCurrency(evt.importe || 0, evt.moneda),
          isTimeEntryFacturado(evt) ? 'Facturado' : 'No Facturado'
        ])
      })
    }

    const foot: any[] = []
    if (processedEvents.length > 0) {
      Object.entries(totalsByCurrency).forEach(([currency, totals]) => {
        foot.push([
          { 
            content: `TOTAL (${currency}):`, 
            colSpan: 5, 
            styles: { 
              halign: 'right', 
              fontStyle: 'bold', 
              textColor: [49, 46, 129]
            } 
          },
          { 
            content: totals.horas.toFixed(2), 
            styles: { 
              halign: 'right', 
              fontStyle: 'bold', 
              textColor: [49, 46, 129] 
            } 
          },
          { 
            content: currency, 
            styles: { 
              halign: 'center', 
              fontStyle: 'bold', 
              textColor: [71, 85, 105] 
            } 
          },
          { 
            content: formatCurrency(totals.importe, currency), 
            styles: { 
              halign: 'right', 
              fontStyle: 'bold', 
              textColor: [49, 46, 129] 
            } 
          },
          { content: '', styles: {} }
        ])
      })
    }

    autoTable(doc, {
      head: headers,
      body: body,
      foot: foot.length > 0 ? foot : undefined,
      showFoot: 'lastPage',
      headStyles: { fillColor: [79, 70, 229] }, // Indigo 600
      footStyles: { 
        fillColor: [241, 245, 249], 
        textColor: [30, 41, 59], 
        fontStyle: 'bold',
        fontSize: 8.5
      },
      styles: { fontSize: 8 },
      theme: 'grid',
    })

    doc.save(`reporte_tiempos_${new Date().getTime()}.pdf`)
  }

  const mapGroupKeyToLabel = (key: string) => {
    const dict: Record<string, string> = {
      'fecha': 'Fecha',
      'abogado_nombre': 'Abogado',
      'cliente_nombre': 'Cliente',
      'proyecto_nombre': 'Proyecto',
      'facturado': 'Estado',
      'moneda': 'Moneda'
    }
    return dict[key] || key
  }

  return (
    <div className="flex-1 flex flex-col bg-slate-50/50 p-2 sm:p-4 min-w-[800px] h-full overflow-hidden">
      
      <div className="flex justify-end gap-2 mb-2">
        <Button variant="outline" size="sm" onClick={exportToCSV} className="h-8 text-xs bg-white text-slate-700 border-slate-200 hover:bg-slate-50 shadow-sm">
          <Download className="h-3.5 w-3.5 mr-1.5 text-slate-500" /> Exportar CSV
        </Button>
        <Button variant="outline" size="sm" onClick={exportToPDF} className="h-8 text-xs bg-white text-slate-700 border-slate-200 hover:bg-slate-50 shadow-sm">
          <FileText className="h-3.5 w-3.5 mr-1.5 text-slate-500" /> Exportar PDF
        </Button>
      </div>

      {(activeFiltersCount > 0 || isGrouped) && (
        <div className="mb-3 flex items-center justify-between text-sm text-slate-600 bg-white/80 p-2 rounded-lg border border-slate-200/60 shadow-sm backdrop-blur-sm">
          <div className="flex items-center gap-2 flex-wrap">
            <Filter className="h-4 w-4 text-brand-500 shrink-0" />
            <span className="font-medium mr-2 shrink-0">({processedEvents.length}) resultados:</span>
            
            {groupBy && (
              <span className="flex items-center gap-1 bg-amber-50 text-amber-700 px-2 py-0.5 rounded-full text-xs font-medium border border-amber-200 shadow-sm">
                <LayoutGrid className="h-3 w-3 mr-0.5" />
                Agrupado por: {mapGroupKeyToLabel(groupBy as string)}
                <button onClick={() => setGroupBy(null)} className="hover:bg-amber-200 rounded-full p-0.5 ml-1 transition-colors"><X className="h-3 w-3" /></button>
              </span>
            )}

            {(dateRange.start || dateRange.end) && (
              <span className="flex items-center gap-1 bg-brand-50 text-brand-700 px-2 py-0.5 rounded-full text-xs font-medium border border-brand-100 shadow-sm">
                Fechas: {dateRange.start || '...'} a {dateRange.end || '...'}
                <button onClick={() => setDateRange({start: '', end: ''})} className="hover:bg-brand-200 rounded-full p-0.5 ml-1 transition-colors"><X className="h-3 w-3" /></button>
              </span>
            )}
            
            {abogadoFilters.length > 0 && abogadoFilters.map((filter, idx) => (
              <span key={`abog-${idx}`} className="flex items-center gap-1 bg-brand-50 text-brand-700 px-2 py-0.5 rounded-full text-xs font-medium border border-brand-100 shadow-sm">
                Abogado: {filter}
                <button onClick={() => setAbogadoFilters(prev => prev.filter((_, i) => i !== idx))} className="hover:bg-brand-200 rounded-full p-0.5 ml-1 transition-colors"><X className="h-3 w-3" /></button>
              </span>
            ))}
            
            {descFilter && (
              <span className="flex items-center gap-1 bg-brand-50 text-brand-700 px-2 py-0.5 rounded-full text-xs font-medium border border-brand-100 shadow-sm">
                Desc: {descFilter}
                <button onClick={() => setDescFilter('')} className="hover:bg-brand-200 rounded-full p-0.5 ml-1 transition-colors"><X className="h-3 w-3" /></button>
              </span>
            )}
            
            {statusFilter !== 'all' && (
              <span className="flex items-center gap-1 bg-brand-50 text-brand-700 px-2 py-0.5 rounded-full text-xs font-medium border border-brand-100 shadow-sm">
                Estado: {statusFilter === 'facturado' ? 'Facturado' : 'No Fact.'}
                <button onClick={() => setStatusFilter('all')} className="hover:bg-brand-200 rounded-full p-0.5 ml-1 transition-colors"><X className="h-3 w-3" /></button>
              </span>
            )}
          </div>
          <Button 
            variant="ghost" 
            size="sm" 
            className="h-7 text-xs hover:text-red-600 hover:bg-red-50 shrink-0 ml-4"
            onClick={() => {
              setDateRange({start: '', end: ''})
              setAbogadoFilters([])
              setAbogadoSearchText('')
              setDescFilter('')
              setStatusFilter('all')
              setGroupBy(null)
              localStorage.removeItem(getStorageKey('daterange'))
              localStorage.removeItem(getStorageKey('abogados'))
              localStorage.removeItem(getStorageKey('desc'))
              localStorage.removeItem(getStorageKey('status'))
              localStorage.removeItem(getStorageKey('groupby'))
            }}
          >
            Limpiar todo
          </Button>
        </div>
      )}

      <div className="flex-1 bg-white rounded-2xl shadow-sm border border-slate-200/60 overflow-hidden flex flex-col relative">
        <div className="overflow-auto flex-1 custom-scrollbar">
          <table className="w-full text-left border-collapse">
            <thead className="sticky top-0 bg-slate-50/95 backdrop-blur z-10 shadow-sm border-b border-slate-200 text-xs uppercase tracking-wider text-slate-500">
              <tr>
                <th className="w-10 px-2 py-3 text-center">
                  <span className="sr-only">Acciones</span>
                </th>
                {renderTh({
                  label: "Fecha",
                  sortKey: "fecha",
                  filterIcon: <Calendar className={`h-3 w-3 ${(dateRange.start || dateRange.end) || groupBy === 'fecha' ? 'text-brand-600' : 'text-slate-400'}`} />,
                  filterPopover: (
                    <div className="space-y-2">
                      <h4 className="font-medium text-sm">Filtrar por Rango de Fecha</h4>
                      <div className="grid gap-2 text-sm">
                        <div>
                          <label className="text-xs text-slate-500 block mb-1">Desde</label>
                          <Input type="date" value={dateRange.start} onChange={e => setDateRange(prev => ({...prev, start: e.target.value}))} className="h-8" />
                        </div>
                        <div>
                          <label className="text-xs text-slate-500 block mb-1">Hasta</label>
                          <Input type="date" value={dateRange.end} onChange={e => setDateRange(prev => ({...prev, end: e.target.value}))} className="h-8" />
                        </div>
                        {(dateRange.start || dateRange.end) && (
                          <Button variant="ghost" size="sm" onClick={() => setDateRange({start:'', end:''})} className="h-8 mt-1 text-xs text-red-600 hover:bg-red-50">
                            Limpiar fechas
                          </Button>
                        )}
                      </div>
                      {renderGroupOption('fecha')}
                    </div>
                  )
                })}
                
                {renderTh({
                  label: "Abogado",
                  sortKey: "abogado_nombre",
                  filterIcon: <Search className={`h-3 w-3 ${abogadoFilters.length > 0 || groupBy === 'abogado_nombre' ? 'text-brand-600' : 'text-slate-400'}`} />,
                  onPopoverOpenChange: (open) => {
                    if (!open) {
                      if (abogadoSearchText.trim()) {
                        setAbogadoFilters(prev => [...prev, abogadoSearchText.trim()])
                      }
                      setAbogadoSearchText('')
                    }
                  },
                  filterPopover: (
                    <div className="space-y-2">
                      <h4 className="font-medium text-sm">Buscar Abogado</h4>
                      <div className="flex flex-col gap-2">
                        <Input 
                          placeholder="Nombre y presiona Enter..." 
                          value={abogadoSearchText} 
                          onChange={e => setAbogadoSearchText(e.target.value)} 
                          onKeyDown={(e) => {
                            if (e.key === 'Enter' && abogadoSearchText.trim()) {
                              setAbogadoFilters(prev => [...prev, abogadoSearchText.trim()])
                              setAbogadoSearchText('')
                            }
                          }}
                          className="h-8" 
                          autoFocus 
                        />
                        <div className="flex flex-wrap gap-1 mt-1">
                          {abogadoFilters.map((filter, idx) => (
                            <span key={idx} className="inline-flex items-center gap-1 bg-slate-100 text-slate-700 px-2 py-0.5 rounded-full text-xs border border-slate-200 font-medium">
                              {filter}
                              <X className="h-3 w-3 cursor-pointer hover:text-red-600" onClick={() => setAbogadoFilters(prev => prev.filter((_, i) => i !== idx))} />
                            </span>
                          ))}
                        </div>
                      </div>
                      {renderGroupOption('abogado_nombre')}
                    </div>
                  )
                })}
                
                {renderTh({ 
                  label: "Cliente", 
                  sortKey: "cliente_nombre",
                  filterIcon: <LayoutGrid className={`h-3 w-3 ${groupBy === 'cliente_nombre' ? 'text-brand-600' : 'text-slate-400'}`} />,
                  filterPopover: (
                    <div className="space-y-2">
                      <h4 className="font-medium text-sm">Opciones de Cliente</h4>
                      {renderGroupOption('cliente_nombre')}
                    </div>
                  )
                })}

                {renderTh({ 
                  label: "Proyecto", 
                  sortKey: "proyecto_nombre",
                  filterIcon: <LayoutGrid className={`h-3 w-3 ${groupBy === 'proyecto_nombre' ? 'text-brand-600' : 'text-slate-400'}`} />,
                  filterPopover: (
                    <div className="space-y-2">
                      <h4 className="font-medium text-sm">Opciones de Proyecto</h4>
                      {renderGroupOption('proyecto_nombre')}
                    </div>
                  )
                })}
                
                {renderTh({
                  label: "Descripción",
                  filterIcon: <Search className={`h-3 w-3 ${descFilter ? 'text-brand-600' : 'text-slate-400'}`} />,
                  filterPopover: (
                    <div className="space-y-2">
                      <h4 className="font-medium text-sm">Buscar en Descripción</h4>
                      <div className="flex gap-2">
                        <Input placeholder="Palabras clave..." value={descFilter} onChange={e => setDescFilter(e.target.value)} className="h-8" autoFocus />
                        {descFilter && (
                          <Button variant="ghost" size="icon" onClick={() => setDescFilter('')} className="h-8 w-8 shrink-0 hover:bg-red-50 hover:text-red-600">
                            <X className="h-4 w-4" />
                          </Button>
                        )}
                      </div>
                    </div>
                  )
                })}
                
                {renderTh({ label: "Horas", sortKey: "horas", align: "right" })}
                
                {renderTh({ 
                  label: "Moneda", 
                  sortKey: "moneda", 
                  align: "center",
                  filterIcon: <LayoutGrid className={`h-3 w-3 ${groupBy === 'moneda' ? 'text-brand-600' : 'text-slate-400'}`} />,
                  filterPopover: (
                    <div className="space-y-2">
                      <h4 className="font-medium text-sm">Opciones de Moneda</h4>
                      {renderGroupOption('moneda')}
                    </div>
                  )
                })}

                {renderTh({ label: "Importe", sortKey: "importe", align: "right" })}
                
                {renderTh({
                  label: "Estado",
                  sortKey: "facturado",
                  align: "center",
                  filterIcon: <Filter className={`h-3 w-3 ${statusFilter !== 'all' || groupBy === 'facturado' ? 'text-brand-600' : 'text-slate-400'}`} />,
                  filterPopover: (
                    <div className="space-y-2">
                      <h4 className="font-medium text-sm">Estado de Facturación</h4>
                      <Select value={statusFilter} onValueChange={(val) => setStatusFilter(val || 'all')}>
                        <SelectTrigger className="h-8">
                          <SelectValue placeholder="Todos" />
                        </SelectTrigger>
                        <SelectContent className="bg-white border border-slate-200 shadow-lg z-50">
                          <SelectItem value="all">Todos</SelectItem>
                          <SelectItem value="facturado">Facturado</SelectItem>
                          <SelectItem value="no_facturado">No Facturado</SelectItem>
                        </SelectContent>
                      </Select>
                      {renderGroupOption('facturado')}
                    </div>
                  )
                })}
              </tr>
            </thead>
            
            <tbody className="divide-y divide-slate-100 bg-white text-sm">
              {processedEvents.length === 0 ? (
                <tr>
                  <td colSpan={10} className="px-4 py-8 text-center text-slate-500">
                    No se encontraron registros que coincidan con los filtros.
                  </td>
                </tr>
              ) : isGrouped && groupedEvents ? (
                Object.entries(groupedEvents).map(([groupName, groupData]) => {
                  const isCollapsed = collapsedGroups.has(groupName)
                  return (
                    <React.Fragment key={`group-${groupName}`}>
                      <tr 
                        className="bg-brand-50/60 border-y border-brand-100 cursor-pointer hover:bg-brand-100/60 transition-colors"
                        onClick={() => toggleGroup(groupName)}
                      >
                        <td colSpan={6} className="px-4 py-3 font-semibold text-brand-900">
                          <div className="flex items-center gap-2">
                            {isCollapsed ? <ChevronRight className="h-4 w-4 text-brand-500" /> : <ChevronDown className="h-4 w-4 text-brand-500" />}
                            {groupName} 
                            <span className="text-xs text-brand-500 font-normal ml-1">
                              ({groupData.items.length} {groupData.items.length === 1 ? 'registro' : 'registros'})
                            </span>
                          </div>
                        </td>
                        <td className="px-4 py-3 text-right font-bold text-brand-900">
                          {groupData.totalHoras.toFixed(2)}
                        </td>
                        <td className="px-4 py-3"></td>
                        <td className="px-4 py-3 text-right font-bold text-brand-900">
                          {formatCurrency(groupData.totalImporte)}
                        </td>
                        <td className="px-4 py-3"></td>
                      </tr>
                      {!isCollapsed && groupData.items.map((evt, idx) => renderRow(evt, idx, true))}
                    </React.Fragment>
                  )
                })
              ) : (
                processedEvents.map((evt, idx) => renderRow(evt, idx, false))
              )}
            </tbody>
            
            {processedEvents.length > 0 && (
              <tfoot className="sticky bottom-0 bg-slate-50/95 backdrop-blur border-t-2 border-brand-200 shadow-[0_-4px_6px_-1px_rgba(0,0,0,0.05)] z-20">
                {Object.entries(totalsByCurrency).map(([currency, totals]) => (
                  <tr key={currency} className="border-b border-slate-200/50 last:border-0">
                    <td colSpan={6} className="px-4 py-3 text-right font-bold text-slate-600 uppercase tracking-wider text-xs">
                      Total ({currency}):
                    </td>
                    <td className="px-4 py-3 text-right font-black text-brand-700 text-[15px]">
                      {totals.horas.toFixed(2)}
                    </td>
                    <td className="px-4 py-3 text-center font-bold text-slate-500 text-xs">
                      {currency}
                    </td>
                    <td className="px-4 py-3 text-right font-black text-brand-700 text-[15px]">
                      {formatCurrency(totals.importe)}
                    </td>
                    <td></td>
                  </tr>
                ))}
              </tfoot>
            )}
          </table>
        </div>
      </div>

      {/* Context Menu / Dropdown */}
      {contextMenu.isOpen && contextMenu.event && (
        <div
          className="fixed z-50 min-w-[150px] bg-white rounded-xl shadow-2xl border border-slate-200 py-1.5 animate-in fade-in zoom-in-95 duration-100 text-xs font-medium"
          style={{ left: contextMenu.x, top: contextMenu.y }}
          onClick={(e) => e.stopPropagation()}
        >
          <button
            type="button"
            className="w-full text-left px-3.5 py-2 text-slate-700 hover:bg-slate-50 hover:text-brand-600 flex items-center gap-2.5 transition-colors"
            onClick={() => {
              const evt = contextMenu.event!
              setContextMenu(prev => ({ ...prev, isOpen: false }))
              if (onEdit) onEdit(evt)
            }}
          >
            <Edit2 className="h-3.5 w-3.5 text-slate-500" />
            <span>Editar</span>
          </button>
          <div className="h-px bg-slate-100 my-1" />
          <button
            type="button"
            className="w-full text-left px-3.5 py-2 text-red-600 hover:bg-red-50 flex items-center gap-2.5 transition-colors"
            onClick={() => {
              const evt = contextMenu.event!
              setContextMenu(prev => ({ ...prev, isOpen: false }))
              if (onDelete) onDelete(evt)
            }}
          >
            <Trash2 className="h-3.5 w-3.5 text-red-500" />
            <span>Eliminar</span>
          </button>
        </div>
      )}
    </div>
  )
}
