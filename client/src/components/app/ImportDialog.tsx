import { useRef, useState } from 'react'
import { FileSpreadsheet, IdCard, Loader2, Upload } from 'lucide-react'
import { toast } from 'sonner'
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { Button } from '@/components/ui/button'
import { NativeSelect } from './bits'
import { api, type ImportPreview } from '@/lib/api'
import { num } from '@/lib/format'

type Props = { open: boolean; onOpenChange: (o: boolean) => void; kind: 'leads' | 'companies'; base: string; onDone: () => void }

export function ImportDialog({ open, onOpenChange, kind, base, onDone }: Props) {
  const [csv, setCsv] = useState<string | null>(null)
  const [fileName, setFileName] = useState('')
  const [preview, setPreview] = useState<ImportPreview | null>(null)
  const [mapping, setMapping] = useState<Record<string, string>>({})
  const [busy, setBusy] = useState(false)
  const [drag, setDrag] = useState(false)
  const input = useRef<HTMLInputElement>(null)

  const reset = () => { setCsv(null); setPreview(null); setMapping({}); setFileName('') }
  const close = (o: boolean) => { if (!busy) { onOpenChange(o); if (!o) reset() } }

  const read = async (file: File | undefined) => {
    if (!file) return
    if (file.size > 8 * 1024 * 1024) return toast.error('That file is bigger than 8 MB. Split it into smaller files.')
    if (!/\.(csv|txt)$/i.test(file.name) && !file.type.includes('csv')) return toast.error('Choose a .csv file. In Excel or Google Sheets, use File → Download → CSV.')
    setBusy(true)
    try {
      const text = await file.text()
      const p = await api<ImportPreview>(`${base}/import/preview`, { body: { csv: text } })
      setCsv(text); setFileName(file.name); setPreview(p)
      setMapping(Object.fromEntries(p.fields.map((f) => [f.key, p.mapping[f.key] != null ? String(p.mapping[f.key]) : ''])))
    } catch (e) { toast.error((e as Error).message) } finally { setBusy(false) }
  }

  const run = async () => {
    if (!csv || !preview) return
    setBusy(true)
    try {
      if (kind === 'leads') {
        const r = await api<{ added: number; skippedDupes: number; skippedEmpty: number }>(`${base}/import`, { body: { csv, mapping, source: preview.linkedinExport ? 'linkedin' : 'csv' } })
        toast.success(`Imported ${num(r.added)} lead${r.added === 1 ? '' : 's'}${r.skippedDupes ? ` · ${num(r.skippedDupes)} duplicates skipped` : ''}${r.skippedEmpty ? ` · ${num(r.skippedEmpty)} rows without a name skipped` : ''}`)
      } else {
        const r = await api<{ saved: number; skipped: number }>(`${base}/import`, { body: { csv, mapping } })
        toast.success(`Saved ${num(r.saved)} compan${r.saved === 1 ? 'y' : 'ies'}${r.skipped ? ` · ${num(r.skipped)} rows without a name skipped` : ''}`)
      }
      onDone(); onOpenChange(false); reset()
    } catch (e) { toast.error((e as Error).message) } finally { setBusy(false) }
  }

  const needs = kind === 'leads' ? (mapping.first_name || mapping.full_name || mapping.last_name) : mapping.name
  return (
    <Dialog open={open} onOpenChange={close}>
      <DialogContent className="max-h-[92vh] overflow-y-auto sm:max-w-2xl [&>*]:min-w-0">
        <DialogHeader>
          <DialogTitle className="text-xl">{kind === 'leads' ? 'Import leads' : 'Import companies'}</DialogTitle>
          <DialogDescription>{kind === 'leads' ? 'Upload a LinkedIn connections export or any CSV of people.' : 'Upload a CSV of companies with industry, headcount and website columns.'}</DialogDescription>
        </DialogHeader>

        {!preview ? (
          <>
            <button type="button" onClick={() => input.current?.click()} disabled={busy}
              onDragOver={(e) => { e.preventDefault(); setDrag(true) }} onDragLeave={() => setDrag(false)} onDrop={(e) => { e.preventDefault(); setDrag(false); read(e.dataTransfer.files[0]) }}
              className={`flex flex-col items-center rounded-2xl border-2 border-dashed px-6 py-10 text-center transition-colors ${drag ? 'border-blue bg-blue-soft' : 'border-input bg-cream/60 hover:bg-cream'}`}>
              {busy ? <Loader2 className="size-7 animate-spin text-muted-foreground" /> : <Upload className="size-7 text-muted-foreground" />}
              <span className="mt-3 font-medium">{busy ? 'Reading the file…' : 'Drop a CSV here or click to choose'}</span>
              <span className="mt-1 text-sm text-muted-foreground">Up to 8 MB{kind === 'leads' ? ' · 5,000 rows per import' : ''}</span>
            </button>
            <input ref={input} type="file" accept=".csv,text/csv" className="hidden" onChange={(e) => { read(e.target.files?.[0]); e.target.value = '' }} />
            {kind === 'leads' && (
              <div className="rounded-2xl bg-blue-soft p-4 text-sm text-blue-deep">
                <p className="flex items-center gap-2 font-semibold"><IdCard className="size-4" /> Getting your LinkedIn connections</p>
                <ol className="mt-2 list-decimal space-y-1 pl-5">
                  <li>On LinkedIn, open <b>Settings &amp; Privacy → Data privacy → Get a copy of your data</b>.</li>
                  <li>Choose <b>Connections</b> and request the archive. LinkedIn emails it, usually within minutes.</li>
                  <li>Unzip it and upload <b>Connections.csv</b> here. The columns are mapped for you.</li>
                </ol>
                <p className="mt-2 text-xs opacity-80">Leadsift doesn’t scrape LinkedIn. Emails only appear for connections who chose to share them.</p>
              </div>
            )}
          </>
        ) : (
          <div className="space-y-4">
            <div className="flex items-center gap-3 rounded-xl bg-cream p-3 text-sm">
              <FileSpreadsheet className="size-5 text-muted-foreground" />
              <span className="min-w-0 flex-1"><span className="block truncate font-medium">{fileName}</span><span className="text-muted-foreground">{num(preview.rows)} rows · {preview.headers.length} columns{preview.linkedinExport && ' · LinkedIn export detected'}</span></span>
              <Button variant="ghost" size="sm" onClick={reset} disabled={busy}>Change</Button>
            </div>
            {preview.tooMany && <p role="alert" className="rounded-xl bg-bad-soft p-3 text-sm text-bad">This file has {num(preview.rows)} rows. Import up to {num(preview.maxRows)} at a time.</p>}
            <div>
              <p className="text-sm font-medium">Match your columns</p>
              <p className="text-xs text-muted-foreground">Columns you leave unmatched are kept on each {kind === 'leads' ? 'lead' : 'company'} as extra fields.</p>
              <div className="mt-3 grid gap-x-4 gap-y-2.5 sm:grid-cols-2">
                {preview.fields.map((f) => (
                  <label key={f.key} className="flex items-center justify-between gap-3 text-sm">
                    <span className="w-32 flex-none">{f.label}</span>
                    <NativeSelect className="min-w-0 flex-1" value={mapping[f.key] ?? ''} onChange={(e) => setMapping({ ...mapping, [f.key]: e.target.value })} aria-label={`Column for ${f.label}`}>
                      <option value="">Not in file</option>
                      {preview.headers.map((h, i) => <option key={i} value={i}>{h}</option>)}
                    </NativeSelect>
                  </label>
                ))}
              </div>
            </div>
            {preview.sample.length > 0 && (
              <div>
                <p className="text-sm font-medium">First rows</p>
                <div className="mt-2 overflow-x-auto rounded-xl border border-border">
                  <table className="w-full text-xs">
                    <thead className="bg-cream text-left"><tr>{preview.headers.map((h, i) => <th key={i} className="whitespace-nowrap px-2.5 py-2 font-medium">{h}</th>)}</tr></thead>
                    <tbody>{preview.sample.slice(0, 3).map((r, i) => <tr key={i} className="border-t border-border">{preview.headers.map((_, j) => <td key={j} className="max-w-40 truncate whitespace-nowrap px-2.5 py-2 text-muted-foreground">{r[j]}</td>)}</tr>)}</tbody>
                  </table>
                </div>
              </div>
            )}
          </div>
        )}
        <DialogFooter>
          <Button variant="ghost" onClick={() => close(false)} disabled={busy}>Cancel</Button>
          {preview && <Button onClick={run} disabled={busy || !needs || preview.tooMany} className="min-w-32">{busy ? <Loader2 className="animate-spin" /> : null}Import {num(preview.rows)} rows</Button>}
        </DialogFooter>
        {preview && !needs && <p className="text-right text-xs text-muted-foreground">{kind === 'leads' ? 'Match a column to First name or Full name to continue.' : 'Match a column to Company name to continue.'}</p>}
      </DialogContent>
    </Dialog>
  )
}
