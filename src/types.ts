export interface TimeEntry {
  id: number;
  abogado_id: number;
  proyecto_id: number;
  fecha: string;
  horas: number;
  tarifa_aplicada: number;
  moneda: string;
  descripcion: string;
  liberado: number;
  prebill_id: null | number;
  facturado: number;
  creado_en: string;
  abogado_nombre: string;
  abogado_foto_url?: string;
  abogado_zoho_user_id: string;
  proyecto_nombre: string;
  cliente_id: string;
  cliente_nombre: string;
  proyecto_zoho_id: string;
  proyecto_zoho_nombre: string;
  proyecto_zoho_codigo: string;
  zoho_id: null | string | number;
  status: string;
  cliente_zoho_id: string;
  importe: number;
}

export function isTimeEntryFacturado(evt?: Partial<TimeEntry> | null): boolean {
  if (!evt) return false
  const statusStr = evt.status?.toString().trim().toLowerCase()
  return statusStr === 'facturada' || statusStr === 'facturado' || evt.facturado === 1
}
