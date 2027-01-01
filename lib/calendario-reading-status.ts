export type ShelfStatus = 'planejado' | 'lendo' | 'lido' | 'abandonado' | 'sem-status'

export function getShelfStatus(status?: string | null, endDate?: string | null): ShelfStatus {
  const normalized = (status || '').toLowerCase().trim()
  if (['abandonado', 'abandoned', 'desistido', 'nao concluido', 'não concluído', 'dnf'].includes(normalized)) return 'abandonado'
  if (['planejado', 'planejados', 'planned', 'planning', 'quero-ler', 'quero ler', 'wishlist', 'desejado', 'nao lido', 'não lido', 'na estante'].includes(normalized)) return 'planejado'
  if (['lendo', 'reading', 'in progress', 'em andamento', 'andamento'].includes(normalized)) return 'lendo'
  if (['lido', 'finished', 'concluido', 'concluído', 'read', 'finalizado'].includes(normalized) || endDate) return 'lido'
  return 'sem-status'
}
