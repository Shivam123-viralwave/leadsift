import type { Stage, Status } from './api'
export const fullName = (l: { firstName: string; lastName: string }) => `${l.firstName} ${l.lastName}`.trim() || 'Unnamed'
export const initials = (l: { firstName: string; lastName: string }) => ((l.firstName[0] || '') + (l.lastName[0] || '')).toUpperCase() || '?'
export const STATUS: Record<Status, { label: string; cls: string; dot: string }> = {
  qualified: { label: 'Qualified', cls: 'bg-ok-soft text-ok', dot: 'bg-ok' },
  review: { label: 'Review', cls: 'bg-warn-soft text-warn', dot: 'bg-warn' },
  disqualified: { label: 'Disqualified', cls: 'bg-bad-soft text-bad', dot: 'bg-bad' },
  new: { label: 'Not scored', cls: 'bg-secondary text-muted-foreground', dot: 'bg-muted-foreground/50' },
}
export const STAGES: { id: Stage; label: string }[] = [
  { id: 'to_contact', label: 'To contact' }, { id: 'contacted', label: 'Contacted' }, { id: 'replied', label: 'Replied' }, { id: 'meeting', label: 'Meeting booked' }, { id: 'lost', label: 'Not interested' },
]
export const stageLabel = (s: Stage) => STAGES.find((x) => x.id === s)?.label || 'Not in outreach'
export const ago = (d: string | null | undefined) => {
  if (!d) return ''
  const s = (Date.now() - new Date(d).getTime()) / 1000
  if (s < 60) return 'just now'
  if (s < 3600) return `${Math.floor(s / 60)} min ago`
  if (s < 86400) return `${Math.floor(s / 3600)} h ago`
  if (s < 86400 * 30) return `${Math.floor(s / 86400)} d ago`
  return new Date(d).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' })
}
export const num = (n: number) => n.toLocaleString('en-US')
