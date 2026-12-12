import { useCallback, useEffect, useMemo, useState, type FormEvent } from 'react'
import { AlertCircle, LoaderCircle, Pencil, Plus, RefreshCw, Trash2 } from 'lucide-react'
import { supabase } from '../lib/supabase'
import { moduleConfig, type Field } from '../lib/modules'
import { useAuth } from '../lib/auth'
import ReportsPage from './ReportsPage'
import SiteMapPage from './SiteMapPage'

type Row = Record<string, unknown> & { id: string }
type Props = { title: string; description: string; moduleKey: string }
const display = (value: unknown) => value == null || value === '' ? '—' : typeof value === 'boolean' ? (value ? 'Ya' : 'Tidak') : String(value)

export default function ModulePage({ title, description, moduleKey }: Props) {
  if (moduleKey === 'map') return <SiteMapPage title={title} description={description} />
  if (moduleKey === 'reports') return <ReportsPage title={title} description={description} />
  const config = moduleConfig[moduleKey]
  if (!config) return <p role="alert" className="text-red-700">Konfigurasi modul tidak ditemukan.</p>
  return <CrudPage title={title} description={description} config={config} />
}

function CrudPage({ title, description, config }: { title: string; description: string; config: (typeof moduleConfig)[string] }) {
  const { session } = useAuth()
  const [rows, setRows] = useState<Row[]>([])
  const [relations, setRelations] = useState<Record<string, Row[]>>({})
  const [loading, setLoading] = useState(true)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [editing, setEditing] = useState<Row | null>(null)
  const [creating, setCreating] = useState(false)
  const [search, setSearch] = useState('')
  const [role, setRole] = useState('')

  const load = useCallback(async () => {
    if (!supabase) { setError('Konfigurasi Supabase belum lengkap.'); setLoading(false); return }
    setLoading(true); setError('')
    const [result, profile, ...lookups] = await Promise.all([
      supabase.from(config.table).select('*').order('created_at', { ascending: false }),
      supabase.from('profiles').select('role').eq('id', session?.user.id ?? '').maybeSingle(),
      ...config.fields.filter((f) => f.relation).map((f) => supabase!.from(f.relation!).select('*')),
    ])
    setRole(profile.data?.role ?? '')
    const lookupError = lookups.find((lookup) => lookup.error)?.error
    if (result.error) setError(`${result.error.message} Pastikan tabel tersedia dan akun memiliki izin RLS.`)
    else if (profile.error) setError(`Peran akun gagal dibaca: ${profile.error.message}`)
    else if (lookupError) setError(`Data pilihan form gagal dimuat: ${lookupError.message}`)
    else setRows((result.data ?? []) as Row[])
    const next: Record<string, Row[]> = {}
    config.fields.filter((f) => f.relation).forEach((f, i) => { next[f.relation!] = (lookups[i].data ?? []) as Row[] })
    setRelations(next); setLoading(false)
  }, [config, session?.user.id])

  useEffect(() => { void load() }, [load])
  const visibleRows = useMemo(() => {
    const needle = search.toLocaleLowerCase('id-ID').trim()
    return !needle ? rows : rows.filter((row) => Object.values(row).some((v) => String(v ?? '').toLocaleLowerCase('id-ID').includes(needle)))
  }, [rows, search])
  const columns = config.fields
  const isStaff = role === 'super_admin' || role === 'admin_keuangan'
  const canEdit = config.table === 'profiles' ? role === 'super_admin' : isStaff
  const canSubmitOwnPayment = config.table === 'pembayarans' && role === 'warga'
  const formFields = canSubmitOwnPayment
    ? columns.filter((field) => ['tagihan_id', 'tanggal_bayar', 'nominal', 'metode', 'bukti_pembayaran'].includes(field.name))
    : config.table === 'pembacaan_meters'
      ? columns.filter((field) => !['pemakaian_m3', 'biaya_air'].includes(field.name))
      : columns

  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault(); if (!supabase) return
    setBusy(true); setError('')
    const form = new FormData(event.currentTarget)
    const payload: Record<string, unknown> = {}
    for (const field of formFields) {
      const value = form.get(field.name)
      if (field.type === 'checkbox') payload[field.name] = value === 'on'
      else if (field.type === 'number') payload[field.name] = value === '' || value == null ? 0 : Number(value)
      else payload[field.name] = value === '' ? null : value
    }
    if (config.table === 'pembacaan_meters') {
      const meterAwal = Number(payload.meter_awal)
      const meterAkhir = Number(payload.meter_akhir)
      const tarifPerM3 = Number(payload.tarif_per_m3)
      if (![meterAwal, meterAkhir, tarifPerM3].every(Number.isFinite) || meterAwal < 0 || meterAkhir < meterAwal || tarifPerM3 < 0) {
        setBusy(false); setError('Pastikan angka meter valid, meter akhir tidak lebih kecil dari meter awal, dan tarif tidak negatif.'); return
      }
      const usage = Number((meterAkhir - meterAwal).toFixed(3))
      payload.pemakaian_m3 = usage
      payload.biaya_air = Math.round(usage * tarifPerM3)
      if (!editing) {
        const { data: reporter, error: reporterError } = await supabase.from('users').select('id').eq('email', session?.user.email ?? '').maybeSingle()
        if (reporterError || reporter?.id == null) {
          setBusy(false); setError(reporterError?.message ?? 'Akun ini belum memiliki data pengguna pada tabel users, sehingga pembacaan belum dapat disimpan.'); return
        }
        payload.dilaporkan_oleh = reporter.id
        payload.status = 'menunggu'
      }
    }
    const result = editing
      ? await supabase.from(config.table).update(payload).eq('id', editing.id)
      : await supabase.from(config.table).insert(payload)
    setBusy(false)
    if (result.error) { setError(`${result.error.message} Periksa validasi database dan izin RLS.`); return }
    setCreating(false); setEditing(null); await load()
  }

  async function remove(row: Row) {
    if (!supabase || !window.confirm(`Hapus data ${display(row[columns[0].name])}?`)) return
    setBusy(true); setError('')
    const { error: removeError } = await supabase.from(config.table).delete().eq('id', row.id)
    setBusy(false)
    if (removeError) { setError(removeError.message); return }
    await load()
  }

  return (
    <div className="space-y-6">
      <header className="flex flex-col items-stretch justify-between gap-4 sm:flex-row sm:items-end">
        <div><h1 className="text-2xl font-bold text-slate-900">{title}</h1><p className="mt-1 text-sm text-slate-500">{description}</p></div>
        <div className="grid grid-cols-2 gap-2 sm:flex">
          <button onClick={() => void load()} className="inline-flex items-center justify-center gap-2 rounded-lg border border-slate-300 bg-white px-3 py-2.5 text-sm font-medium text-slate-700 hover:bg-slate-50"><RefreshCw size={16} aria-hidden="true" /> Segarkan</button>
          {(canEdit || canSubmitOwnPayment) && !config.readonly && !config.noCreate && config.table !== 'profiles' && <button onClick={() => { setEditing(null); setCreating(true) }} className="inline-flex items-center justify-center gap-2 rounded-lg bg-blue-700 px-4 py-2.5 text-sm font-semibold text-white hover:bg-blue-800"><Plus size={17} aria-hidden="true" /> {canSubmitOwnPayment ? 'Catat bayar' : config.table === 'pembacaan_meters' ? 'Input meteran' : 'Tambah data'}</button>}
        </div>
      </header>
      {error && <div role="alert" className="flex gap-3 rounded-lg border border-red-200 bg-red-50 p-4 text-sm text-red-800"><AlertCircle size={18} className="mt-0.5 shrink-0" aria-hidden="true" /><span>{error}</span></div>}
      <section className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 p-4">
          <p className="text-sm text-slate-600">{loading ? 'Memuat data…' : `${visibleRows.length} data`}</p>
          <input aria-label={`Cari ${title}`} placeholder="Cari data…" value={search} onChange={(e) => setSearch(e.target.value)} className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm outline-none focus:border-blue-600 sm:w-64" />
        </div>
        <div className="overflow-x-auto">
          <table className="min-w-full text-left text-sm">
            <thead className="bg-slate-50 text-xs uppercase tracking-wide text-slate-500"><tr>{columns.map((field) => <th key={field.name} className="whitespace-nowrap px-4 py-3 font-semibold">{field.label}</th>)}<th className="px-4 py-3">Aksi</th></tr></thead>
            <tbody className="divide-y divide-slate-100">
              {loading ? <tr><td colSpan={columns.length + 1} className="px-4 py-12 text-center text-slate-500"><LoaderCircle size={20} className="mx-auto mb-2 animate-spin" />Memuat data dari Supabase…</td></tr>
                : visibleRows.length === 0 ? <tr><td colSpan={columns.length + 1} className="px-4 py-12 text-center text-slate-500">{rows.length ? 'Tidak ada data yang cocok.' : 'Belum ada data pada tabel ini.'}</td></tr>
                  : visibleRows.map((row) => <tr key={row.id} className="hover:bg-slate-50">{columns.map((field) => { const related = field.relation ? relations[field.relation]?.find((r) => String(r.id) === String(row[field.name])) : undefined; return <td key={field.name} className="max-w-64 px-4 py-3 text-slate-700">{display(related ? related.full_name ?? related.kode_kavling ?? related.nama ?? related.periode ?? related.id : row[field.name])}</td> })}<td className="whitespace-nowrap px-4 py-3"><div className="flex items-center gap-1">{canEdit && <button aria-label={`Edit data ${display(row[columns[0].name])}`} onClick={() => { setEditing(row); setCreating(false) }} className="rounded-md p-2 text-slate-500 hover:bg-blue-50 hover:text-blue-700"><Pencil size={16} /></button>}{canEdit && !config.noDelete && <button aria-label={`Hapus data ${display(row[columns[0].name])}`} disabled={busy} onClick={() => void remove(row)} className="rounded-md p-2 text-slate-500 hover:bg-red-50 hover:text-red-700"><Trash2 size={16} /></button>}</div></td></tr>)}
            </tbody>
          </table>
        </div>
      </section>
      {(creating || editing) && <div className="fixed inset-0 z-[60] grid place-items-center overflow-y-auto bg-slate-950/50 p-4" role="presentation" onMouseDown={(e) => { if (e.target === e.currentTarget) { setCreating(false); setEditing(null) } }}>
        <section role="dialog" aria-modal="true" aria-labelledby="form-title" className="my-auto max-h-[calc(100dvh-2rem)] w-full max-w-xl overflow-y-auto rounded-xl bg-white p-5 shadow-xl sm:p-6">
          <h2 id="form-title" className="text-lg font-semibold text-slate-900">{editing ? 'Ubah' : 'Tambah'} {config.primaryLabel}</h2>
          {config.table === 'pembacaan_meters' && <p className="mt-2 text-sm text-slate-600">Pilih kavling, masukkan angka meter dan tarif per m³. Pemakaian serta biaya air dihitung otomatis saat disimpan.</p>}
          <form onSubmit={(e) => void save(e)} className="mt-5 space-y-4">
            {formFields.map((field) => <FormField key={field.name} field={field} row={editing} relations={relations} />)}
            <div className="flex justify-end gap-3 border-t border-slate-100 pt-4"><button type="button" onClick={() => { setCreating(false); setEditing(null) }} className="rounded-lg border border-slate-300 px-4 py-2 text-sm font-medium text-slate-700">Batal</button><button disabled={busy} className="inline-flex items-center gap-2 rounded-lg bg-blue-700 px-4 py-2 text-sm font-semibold text-white disabled:opacity-60">{busy && <LoaderCircle size={16} className="animate-spin" />} Simpan</button></div>
          </form>
        </section>
      </div>}
    </div>
  )
}

function FormField({ field, row, relations }: { field: Field; row: Row | null; relations: Record<string, Row[]> }) {
  const value = row?.[field.name]
  const common = 'mt-1.5 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 outline-none focus:border-blue-600 focus:ring-2 focus:ring-blue-100'
  if (field.type === 'checkbox') return <label className="flex items-center gap-3 text-sm font-medium text-slate-700"><input type="checkbox" name={field.name} defaultChecked={value == null ? field.name === 'is_active' : Boolean(value)} className="h-4 w-4 rounded border-slate-300 text-blue-700" />{field.label}</label>
  return <label className="block text-sm font-medium text-slate-700">{field.label}
    {field.type === 'textarea' ? <textarea name={field.name} defaultValue={String(value ?? '')} rows={3} required={field.required} className={common} />
      : field.type === 'select' ? <select name={field.name} defaultValue={String(value ?? '')} required={field.required} className={common}><option value="">Pilih {field.label.toLocaleLowerCase('id-ID')}</option>{(field.options ?? (field.relation ? relations[field.relation]?.map((item) => item.id) : []) ?? []).map((option) => {
        const item = typeof option === 'string' && field.relation ? relations[field.relation]?.find((r) => String(r.id) === option) : undefined
        const label = item ? String(item.full_name ?? item.kode_kavling ?? item.nama ?? (item.periode ? `${item.periode} · ${item.id.slice(0, 6)}` : item.id)) : String(option)
        const optionValue = item ? String(item.id) : String(option)
        return <option key={optionValue} value={optionValue}>{label}</option>
      })}</select>
        : <input name={field.name} type={field.type ?? 'text'} step={field.type === 'number' ? 'any' : undefined} min={field.type === 'number' ? '0' : undefined} defaultValue={field.type === 'date' ? String(value ?? '').slice(0, 10) : String(value ?? '')} required={field.required} className={common} />}
  </label>
}



