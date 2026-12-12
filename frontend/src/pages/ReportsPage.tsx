import { useEffect, useMemo, useState } from 'react'
import {
  ArrowDownRight,
  ArrowUpRight,
  BarChart3,
  CalendarDays,
  CircleDollarSign,
  Download,
  LoaderCircle,
  Receipt,
  RefreshCw,
  Wallet,
} from 'lucide-react'
import { supabase } from '../lib/supabase'
import './ReportsPage.css'

type Bill = { id: number | string; periode: string; total_tagihan: number | string; status: string; kavling_id?: number | string }
type Payment = { id: number | string; tanggal_bayar: string; nominal: number | string; status: string; metode?: string | null; tagihan_id?: number | string }
type Expense = { id: number | string; tanggal: string; deskripsi: string; nominal: number | string; status: string; kategori_id?: number | string | null }
type Category = { id: number | string; nama: string }
type Kavling = { id: number | string; kode_kavling: string; nama_pemilik?: string | null; is_active?: boolean }
type Resident = { full_name: string; kavling_id: number | string | null }
type Props = { title: string; description: string }
type Activity = { id: string; date: string; title: string; kind: 'Penerimaan' | 'Pengeluaran'; status: string; amount: number; detail: string }

const money = (value: number) =>
  new Intl.NumberFormat('id-ID', { style: 'currency', currency: 'IDR', maximumFractionDigits: 0 }).format(value)
const compactMoney = (value: number) =>
  new Intl.NumberFormat('id-ID', { style: 'currency', currency: 'IDR', notation: 'compact', maximumFractionDigits: 1 }).format(value)
const monthKey = (date: Date) => date.getFullYear() + '-' + String(date.getMonth() + 1).padStart(2, '0')
const currentMonth = () => monthKey(new Date())
const prettyMonth = (value: string) =>
  new Intl.DateTimeFormat('id-ID', { month: 'long', year: 'numeric' }).format(new Date(value + '-01T00:00:00'))
const prettyDate = (value: string) =>
  new Intl.DateTimeFormat('id-ID', { day: '2-digit', month: 'short', year: 'numeric' }).format(new Date(value + 'T00:00:00'))
const sum = <T,>(rows: T[], pick: (row: T) => unknown) =>
  rows.reduce((total, row) => total + (Number(pick(row)) || 0), 0)

export default function ReportsPage({ title, description }: Props) {
  const [selectedMonth, setSelectedMonth] = useState(currentMonth)
  const [reloadKey, setReloadKey] = useState(0)
  const [bills, setBills] = useState<Bill[]>([])
  const [payments, setPayments] = useState<Payment[]>([])
  const [expenses, setExpenses] = useState<Expense[]>([])
  const [categories, setCategories] = useState<Category[]>([])
  const [kavlings, setKavlings] = useState<Kavling[]>([])
  const [residents, setResidents] = useState<Resident[]>([])
  const [priorPayments, setPriorPayments] = useState<Payment[]>([])
  const [priorExpenses, setPriorExpenses] = useState<Expense[]>([])
  const [priorBills, setPriorBills] = useState<Bill[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  useEffect(() => {
    let active = true
    async function load() {
      if (!supabase) {
        setError('Supabase belum dikonfigurasi.')
        setLoading(false)
        return
      }
      setLoading(true)
      setError('')
      const [year, month] = selectedMonth.split('-').map(Number)
      const chartStart = new Date(year, month - 6, 1)
      const rangeStart = monthKey(chartStart) + '-01'
      const rangeEnd = monthKey(new Date(year, month, 1)) + '-01'
      const [billResult, paymentResult, expenseResult, categoryResult, kavlingResult, residentResult, priorPaymentResult, priorExpenseResult, priorBillResult] = await Promise.all([
        supabase.from('tagihans').select('id,periode,total_tagihan,status,kavling_id')
          .gte('periode', rangeStart).lt('periode', rangeEnd).limit(2000),
        supabase.from('pembayarans').select('id,tanggal_bayar,nominal,status,metode,tagihan_id')
          .gte('tanggal_bayar', rangeStart).lt('tanggal_bayar', rangeEnd)
          .order('tanggal_bayar', { ascending: false }).limit(2000),
        supabase.from('pengeluarans').select('id,tanggal,deskripsi,nominal,status,kategori_id')
          .gte('tanggal', rangeStart).lt('tanggal', rangeEnd)
          .order('tanggal', { ascending: false }).limit(2000),
        supabase.from('kategoris').select('id,nama').limit(500),
        supabase.from('kavlings').select('id,kode_kavling,nama_pemilik,is_active').order('kode_kavling').limit(2000),
        supabase.from('profiles').select('full_name,kavling_id').eq('role', 'warga').eq('is_active', true).limit(2000),
        supabase.from('pembayarans').select('id,tanggal_bayar,nominal,status,metode,tagihan_id').lt('tanggal_bayar', rangeStart).eq('status', 'disetujui').limit(10000),
        supabase.from('pengeluarans').select('id,tanggal,deskripsi,nominal,status,kategori_id').lt('tanggal', rangeStart).eq('status', 'disetujui').limit(10000),
        supabase.from('tagihans').select('id,periode,total_tagihan,status,kavling_id').lt('periode', rangeStart).in('status', ['belum_bayar', 'sebagian']).limit(10000),
      ])
      if (!active) return
      const failed = billResult.error ?? paymentResult.error ?? expenseResult.error ?? categoryResult.error ?? kavlingResult.error ?? residentResult.error ?? priorPaymentResult.error ?? priorExpenseResult.error ?? priorBillResult.error
      if (failed) setError(failed.message)
      else {
        setBills((billResult.data ?? []) as Bill[])
        setPayments((paymentResult.data ?? []) as Payment[])
        setExpenses((expenseResult.data ?? []) as Expense[])
        setCategories((categoryResult.data ?? []) as Category[])
        setKavlings((kavlingResult.data ?? []) as Kavling[])
        setResidents((residentResult.data ?? []) as Resident[])
        setPriorPayments((priorPaymentResult.data ?? []) as Payment[])
        setPriorExpenses((priorExpenseResult.data ?? []) as Expense[])
        setPriorBills((priorBillResult.data ?? []) as Bill[])
      }
      setLoading(false)
    }
    void load()
    return () => { active = false }
  }, [selectedMonth, reloadKey])

  const monthBills = useMemo(() => bills.filter((row) => row.periode?.slice(0, 7) === selectedMonth), [bills, selectedMonth])
  const monthPayments = useMemo(() => payments.filter((row) => row.tanggal_bayar?.slice(0, 7) === selectedMonth), [payments, selectedMonth])
  const monthExpenses = useMemo(() => expenses.filter((row) => row.tanggal?.slice(0, 7) === selectedMonth), [expenses, selectedMonth])
  const approvedPayments = monthPayments.filter((row) => row.status === 'disetujui')
  const pendingPayments = monthPayments.filter((row) => row.status === 'menunggu')
  const approvedExpenses = monthExpenses.filter((row) => row.status === 'disetujui')
  const received = sum(approvedPayments, (row) => row.nominal)
  const spent = sum(approvedExpenses, (row) => row.nominal)
  const net = received - spent

  const trend = useMemo(() => {
    const [year, month] = selectedMonth.split('-').map(Number)
    return Array.from({ length: 6 }, (_, index) => {
      const date = new Date(year, month - 6 + index, 1)
      const key = monthKey(date)
      return {
        key,
        label: new Intl.DateTimeFormat('id-ID', { month: 'short' }).format(date),
        billed: sum(bills.filter((row) => row.periode?.slice(0, 7) === key), (row) => row.total_tagihan),
        received: sum(payments.filter((row) => row.tanggal_bayar?.slice(0, 7) === key && row.status === 'disetujui'), (row) => row.nominal),
        expenses: sum(expenses.filter((row) => row.tanggal?.slice(0, 7) === key && row.status === 'disetujui'), (row) => row.nominal),
      }
    })
  }, [bills, payments, expenses, selectedMonth])

  const statusSummary = [
    { key: 'lunas', label: 'Lunas', color: '#10b981', count: monthBills.filter((row) => row.status === 'lunas').length },
    { key: 'sebagian', label: 'Dibayar sebagian', color: '#f59e0b', count: monthBills.filter((row) => row.status === 'sebagian').length },
    { key: 'belum_bayar', label: 'Belum dibayar', color: '#f43f5e', count: monthBills.filter((row) => row.status === 'belum_bayar').length },
    { key: 'dibatalkan', label: 'Dibatalkan', color: '#94a3b8', count: monthBills.filter((row) => row.status === 'dibatalkan').length },
  ]
  const totalStatuses = statusSummary.reduce((value, item) => value + item.count, 0)
  const categoryBars = useMemo(() => {
    const totals = new Map<string, number>()
    for (const row of approvedExpenses) {
      const name = categories.find((category) => String(category.id) === String(row.kategori_id))?.nama ?? 'Tanpa kategori'
      totals.set(name, (totals.get(name) ?? 0) + Number(row.nominal || 0))
    }
    return [...totals.entries()].map(([name, value]) => ({ name, value })).sort((a, b) => b.value - a.value)
  }, [approvedExpenses, categories])
  const allActivities = useMemo<Activity[]>(() => [
    ...monthPayments.map((row) => ({
      id: 'payment-' + row.id,
      date: row.tanggal_bayar,
      title: 'Pembayaran tagihan',
      kind: 'Penerimaan' as const,
      status: row.status,
      amount: Number(row.nominal) || 0,
      detail: row.metode || 'Metode tidak dicatat',
    })),
    ...monthExpenses.map((row) => ({
      id: 'expense-' + row.id,
      date: row.tanggal,
      title: row.deskripsi || 'Pengeluaran',
      kind: 'Pengeluaran' as const,
      status: row.status,
      amount: Number(row.nominal) || 0,
      detail: categories.find((category) => String(category.id) === String(row.kategori_id))?.nama ?? 'Operasional',
    })),
  ].sort((a, b) => b.date.localeCompare(a.date)), [monthPayments, monthExpenses, categories])
  const activities = allActivities.slice(0, 8)

  const metrics = [
    { label: 'Total tagihan', value: sum(monthBills, (row) => row.total_tagihan), note: monthBills.length + ' tagihan periode ini', icon: Receipt, tone: 'blue' },
    { label: 'Penerimaan disetujui', value: received, note: approvedPayments.length + ' pembayaran diterima', icon: ArrowDownRight, tone: 'green' },
    { label: 'Pengeluaran disetujui', value: spent, note: approvedExpenses.length + ' transaksi disetujui', icon: Wallet, tone: 'amber' },
    { label: 'Menunggu verifikasi', value: sum(pendingPayments, (row) => row.nominal), note: pendingPayments.length + ' pembayaran menunggu', icon: CircleDollarSign, tone: 'violet' },
  ]

  async function downloadExcel() {
    const XLSX = await import('xlsx-js-style')
    const workbook = XLSX.utils.book_new()
    const [year, month] = selectedMonth.split('-').map(Number)
    const monthStart = `${selectedMonth}-01`
    const paymentsBeforePeriod = [...priorPayments, ...payments].filter((row) => row.status === 'disetujui' && row.tanggal_bayar < monthStart)
    const expensesBeforePeriod = [...priorExpenses, ...expenses].filter((row) => row.status === 'disetujui' && row.tanggal < monthStart)
    const openingBalance = sum(paymentsBeforePeriod, (row) => row.nominal) - sum(expensesBeforePeriod, (row) => row.nominal)
    const availableFunds = openingBalance + received
    const closingBalance = availableFunds - spent
    const expenseRows = approvedExpenses.map((expense, index) => [
      index + 1,
      expense.tanggal,
      expense.deskripsi || 'Pengeluaran operasional',
      Number(expense.nominal) || 0,
      categories.find((category) => String(category.id) === String(expense.kategori_id))?.nama ?? 'Operasional',
      'PG-' + expense.id,
    ])
    const cashRows: unknown[][] = [
      ['Sempu Mulia Residence', '', '', 'LAPORAN PENGGUNAAN DANA', '', ''],
      [],
      ['Unit', 'KEUANGAN SEMPU MULIA RESIDEN'],
      ['Kode Unit', '1'],
      ['Periode', prettyMonth(selectedMonth)],
      ['Tanggal', new Intl.DateTimeFormat('id-ID', { day: '2-digit', month: 'long', year: 'numeric' }).format(new Date(year, month, 0))],
      [],
      ['No', 'Tanggal', 'Uraian', 'Harga Total', 'Sumber Dana', 'No. Bukti'],
      ...expenseRows,
      ['', '', 'Jumlah', 'Rp', spent, ''],
      [],
      ['PENERIMAAN DANA BULAN INI', '', '', 'Rp', received, ''],
      ['SALDO BULAN SEBELUMNYA', '', '', 'Rp', openingBalance, '(+)'],
      ['TOTAL PENERIMAAN DANA', '', '', 'Rp', availableFunds, ''],
      ['TOTAL PENGELUARAN DANA (Operasional)', '', '', 'Rp', spent, '(-)'],
      ['SALDO', '', '', 'Rp', closingBalance, closingBalance >= 0 ? '(+)' : '(-)'],
    ]
    const cashSheet = XLSX.utils.aoa_to_sheet(cashRows)
    cashSheet['!merges'] = [
      { s: { r: 0, c: 0 }, e: { r: 0, c: 2 } }, { s: { r: 0, c: 3 }, e: { r: 0, c: 5 } },
      ...[2, 3, 4, 5].map((row) => ({ s: { r: row, c: 1 }, e: { r: row, c: 2 } })),
      ...[cashRows.length - 6, cashRows.length - 5, cashRows.length - 4, cashRows.length - 3, cashRows.length - 2, cashRows.length - 1].map((row) => ({ s: { r: row, c: 0 }, e: { r: row, c: 2 } })),
    ]
    cashSheet['!cols'] = [{ wch: 11 }, { wch: 15 }, { wch: 43 }, { wch: 18 }, { wch: 21 }, { wch: 18 }]
    cashSheet['!pageSetup'] = { orientation: 'landscape', fitToWidth: 1, fitToHeight: 0, paperSize: 9 }

    const styleCell = (sheet: import('xlsx-js-style').WorkSheet, address: string, style: Record<string, unknown>) => {
      if (sheet[address]) sheet[address].s = style
    }
    const border = { top: { style: 'thin', color: { rgb: '222222' } }, bottom: { style: 'thin', color: { rgb: '222222' } }, left: { style: 'thin', color: { rgb: '222222' } }, right: { style: 'thin', color: { rgb: '222222' } } }
    const headerStyle = { font: { bold: true, color: { rgb: '111827' } }, fill: { fgColor: { rgb: 'D9E2F3' } }, alignment: { horizontal: 'center', vertical: 'center', wrapText: true }, border }
    const titleStyle = { font: { bold: true, sz: 16, color: { rgb: 'B91C1C' } }, alignment: { horizontal: 'center', vertical: 'center' } }
    styleCell(cashSheet, 'A1', { font: { bold: true, sz: 15 }, alignment: { horizontal: 'left', vertical: 'center' } })
    styleCell(cashSheet, 'D1', titleStyle)
    for (let column = 0; column < 6; column++) styleCell(cashSheet, XLSX.utils.encode_cell({ r: 7, c: column }), { ...headerStyle, fill: { fgColor: { rgb: column === 0 ? 'FFC000' : 'D9D9D9' } } })
    for (let row = 8; row < 8 + expenseRows.length; row++) {
      for (let column = 0; column < 6; column++) styleCell(cashSheet, XLSX.utils.encode_cell({ r: row, c: column }), { border, alignment: { vertical: 'center', wrapText: column === 2 } })
      styleCell(cashSheet, XLSX.utils.encode_cell({ r: row, c: 3 }), { border, numFmt: '"Rp" #,##0;[Red]("Rp" #,##0)' })
    }
    for (let row = cashRows.length - 6; row < cashRows.length; row++) {
      for (let column = 0; column < 6; column++) styleCell(cashSheet, XLSX.utils.encode_cell({ r: row, c: column }), { border, font: { bold: true }, fill: { fgColor: { rgb: row === cashRows.length - 4 ? 'FFFF00' : row === cashRows.length - 1 ? 'DDEBF7' : 'E7E6E6' } } })
      styleCell(cashSheet, XLSX.utils.encode_cell({ r: row, c: 4 }), { border, font: { bold: true }, numFmt: '"Rp" #,##0;[Red]("Rp" #,##0)', fill: { fgColor: { rgb: row === cashRows.length - 4 ? 'FFFF00' : row === cashRows.length - 1 ? 'DDEBF7' : 'E7E6E6' } } })
    }
    cashSheet['!rows'] = [{ hpt: 30 }, { hpt: 8 }, { hpt: 21 }, { hpt: 21 }, { hpt: 21 }, { hpt: 21 }, { hpt: 8 }, { hpt: 30 }]
    XLSX.utils.book_append_sheet(workbook, cashSheet, 'Penggunaan Dana')

    const unitRows = kavlings.filter((unit) => unit.is_active !== false).map((unit, index) => {
      const unitBills = monthBills.filter((bill) => String(bill.kavling_id) === String(unit.id) && bill.status !== 'dibatalkan')
      const unitBillIds = new Set(unitBills.map((bill) => String(bill.id)))
      const currentBilled = sum(unitBills, (bill) => bill.total_tagihan)
      const currentPaid = sum(approvedPayments.filter((payment) => unitBillIds.has(String(payment.tagihan_id))), (payment) => payment.nominal)
      const priorOpen = [...priorBills, ...bills].filter((bill) => String(bill.kavling_id) === String(unit.id) && bill.periode < monthStart && bill.status !== 'lunas' && bill.status !== 'dibatalkan')
      const previousDue = priorOpen.reduce((total, bill) => {
        const paymentsForPastBill = [...priorPayments, ...payments].filter((payment) => payment.status === 'disetujui' && String(payment.tagihan_id) === String(bill.id))
        const paid = sum(paymentsForPastBill, (payment) => payment.nominal)
        return total + Math.max(0, Number(bill.total_tagihan) - paid)
      }, 0)
      const due = previousDue + Math.max(0, currentBilled - currentPaid)
      const residentName = residents.find((resident) => String(resident.kavling_id) === String(unit.id))?.full_name || unit.nama_pemilik || '—'
      return [index + 1, residentName, unit.kode_kavling, currentBilled, currentPaid, previousDue, due]
    })
    const billingRows: unknown[][] = [
      ['SEMPU MULIA RESIDENCE', '', '', '', '', '', ''],
      ['REKAP TAGIHAN IURAN BULANAN', '', '', '', '', '', ''],
      ['Periode', prettyMonth(selectedMonth)],
      [],
      ['No', 'Nama', 'Kav.', 'Tagihan Periode', 'Pembayaran Disetujui', 'Tunggakan Sebelumnya', 'Total Harus Dibayar'],
      ...unitRows,
      ['', 'Jumlah', '', ...[3, 4, 5, 6].map((column) => unitRows.reduce((total, row) => total + (Number(row[column]) || 0), 0))],
    ]
    const billingSheet = XLSX.utils.aoa_to_sheet(billingRows)
    billingSheet['!merges'] = [
      { s: { r: 0, c: 0 }, e: { r: 0, c: 6 } }, { s: { r: 1, c: 0 }, e: { r: 1, c: 6 } },
      { s: { r: 2, c: 1 }, e: { r: 2, c: 6 } },
    ]
    billingSheet['!cols'] = [{ wch: 8 }, { wch: 29 }, { wch: 12 }, { wch: 21 }, { wch: 25 }, { wch: 24 }, { wch: 22 }]
    billingSheet['!pageSetup'] = { orientation: 'landscape', fitToWidth: 1, fitToHeight: 0, paperSize: 9 }
    styleCell(billingSheet, 'A1', { font: { bold: true, sz: 15 }, alignment: { horizontal: 'left' } })
    styleCell(billingSheet, 'A2', { font: { bold: true, sz: 18, color: { rgb: 'B91C1C' } }, alignment: { horizontal: 'center' } })
    for (let column = 0; column < 7; column++) styleCell(billingSheet, XLSX.utils.encode_cell({ r: 4, c: column }), { ...headerStyle, fill: { fgColor: { rgb: column === 0 ? 'FFC000' : 'D9D9D9' } } })
    for (let row = 5; row < 5 + unitRows.length; row++) {
      for (let column = 0; column < 7; column++) styleCell(billingSheet, XLSX.utils.encode_cell({ r: row, c: column }), { border, alignment: { vertical: 'center', horizontal: column === 0 || column === 2 ? 'center' : 'left' } })
      for (let column = 3; column < 7; column++) styleCell(billingSheet, XLSX.utils.encode_cell({ r: row, c: column }), { border, numFmt: '"Rp" #,##0;[Red]("Rp" #,##0)' })
      styleCell(billingSheet, XLSX.utils.encode_cell({ r: row, c: 5 }), { border, numFmt: '"Rp" #,##0;[Red]("Rp" #,##0)', fill: { fgColor: { rgb: 'E2F0D9' } } })
      styleCell(billingSheet, XLSX.utils.encode_cell({ r: row, c: 6 }), { border, numFmt: '"Rp" #,##0;[Red]("Rp" #,##0)', fill: { fgColor: { rgb: 'FCE4D6' } } })
    }
    const billingTotalRow = billingRows.length - 1
    for (let column = 0; column < 7; column++) styleCell(billingSheet, XLSX.utils.encode_cell({ r: billingTotalRow, c: column }), { border, font: { bold: true }, fill: { fgColor: { rgb: 'FFF2CC' } } })
    for (let column = 3; column < 7; column++) styleCell(billingSheet, XLSX.utils.encode_cell({ r: billingTotalRow, c: column }), { border, font: { bold: true }, numFmt: '"Rp" #,##0;[Red]("Rp" #,##0)', fill: { fgColor: { rgb: 'FFF2CC' } } })
    XLSX.utils.book_append_sheet(workbook, billingSheet, 'Tagihan per Kavling')
    XLSX.writeFile(workbook, `laporan-smr-${selectedMonth}.xlsx`, { bookType: 'xlsx', compression: true })
  }

  const chartMax = Math.max(1, ...trend.flatMap((row) => [row.billed, row.received, row.expenses]))
  const circle = 2 * Math.PI * 54
  let offset = 0

  return (
    <div className="report-page space-y-6">
      <header className="report-header report-enter">
        <div>
          <div className="report-eyebrow"><BarChart3 size={15} /> Pusat analitik keuangan</div>
          <h1 className="text-2xl font-bold text-slate-900">{title}</h1>
          <p className="mt-1 text-sm text-slate-500">{description}</p>
        </div>
        <div className="report-tools">
          <label className="report-month">
            <CalendarDays size={17} aria-hidden="true" />
            <span className="sr-only">Pilih periode laporan</span>
            <input type="month" value={selectedMonth} onChange={(event) => setSelectedMonth(event.target.value)} />
          </label>
          <button type="button" onClick={() => setReloadKey((value) => value + 1)} disabled={loading} className="report-icon-button" aria-label="Segarkan laporan">
            {loading ? <LoaderCircle size={17} className="animate-spin" /> : <RefreshCw size={17} />}
          </button>
          <button type="button" onClick={downloadExcel} disabled={loading} className="report-export"><Download size={16} /> Unduh Excel</button>
        </div>
      </header>

      {error && <div role="alert" className="rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-800">Laporan gagal dimuat: {error}</div>}

      <section className="report-hero report-enter">
        <div className="report-hero-copy">
          <span className="report-hero-label"><span className="report-live-dot" /> Ringkasan {prettyMonth(selectedMonth)}</span>
          <h2>Saldo arus kas periode ini</h2>
          <p className="report-hero-value">{loading ? 'Memuat…' : money(net)}</p>
          <p className="report-hero-note">Penerimaan disetujui dikurangi pengeluaran disetujui. Tidak termasuk saldo awal.</p>
        </div>
        <div className="report-hero-visual" aria-hidden="true">
          <div className="hero-orbit hero-orbit-one" />
          <div className="hero-orbit hero-orbit-two" />
          <div className="hero-bars"><i /><i /><i /><i /><i /><i /><i /></div>
          <div className="hero-float"><CircleDollarSign size={23} /></div>
        </div>
      </section>

      <section aria-label="Ringkasan keuangan" className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {metrics.map((metric, index) => {
          const Icon = metric.icon
          return (
            <article key={metric.label} className={'report-metric report-enter tone-' + metric.tone} style={{ animationDelay: (index * 70) + 'ms' }}>
              <div className="flex items-start justify-between gap-3">
                <div><p className="text-sm text-slate-500">{metric.label}</p><p className="report-metric-value">{loading ? '—' : money(metric.value)}</p></div>
                <span className="report-metric-icon"><Icon size={19} aria-hidden="true" /></span>
              </div>
              <p className="mt-3 text-xs text-slate-500">{metric.note}</p>
            </article>
          )
        })}
      </section>

      <section className="grid gap-5 xl:grid-cols-[1.7fr_1fr]">
        <article className="report-panel report-enter" style={{ animationDelay: '130ms' }}>
          <div className="report-panel-heading">
            <div><h2>Arus kas per bulan</h2><p>Tagihan, pembayaran diterima, dan pengeluaran disetujui</p></div>
            <span className="report-period-chip">6 bulan</span>
          </div>
          <div className="report-legend">
            <span><i className="legend-blue" /> Tagihan</span><span><i className="legend-green" /> Pembayaran</span><span><i className="legend-amber" /> Pengeluaran</span>
          </div>
          <div className="report-chart-scroll">
            <svg className="report-bar-chart" viewBox="0 0 740 285" role="img" aria-label="Grafik arus kas enam bulan">
              {[0, 1, 2, 3].map((line) => {
                const y = 224 - line * 58
                return <g key={line}><line x1="52" x2="724" y1={y} y2={y} className="chart-gridline" /><text x="44" y={y - 5} textAnchor="end" className="chart-axis">{compactMoney(chartMax * line / 3)}</text></g>
              })}
              {trend.map((row, index) => {
                const groupX = 78 + index * 108
                const values = [
                  { value: row.billed, color: 'bar-blue', x: groupX },
                  { value: row.received, color: 'bar-green', x: groupX + 22 },
                  { value: row.expenses, color: 'bar-amber', x: groupX + 44 },
                ]
                return <g key={row.key}>
                  {values.map((bar, barIndex) => {
                    const height = Math.max(bar.value > 0 ? 3 : 0, (bar.value / chartMax) * 174)
                    return <rect key={bar.color} x={bar.x} y={224 - height} width="16" height={height} rx="5" className={'chart-bar ' + bar.color} style={{ animationDelay: (index * 80 + barIndex * 45) + 'ms' }}>
                      <title>{row.label}: {money(bar.value)}</title>
                    </rect>
                  })}
                  <text x={groupX + 28} y="251" textAnchor="middle" className="chart-month">{row.label}</text>
                  <text x={groupX + 28} y="267" textAnchor="middle" className="chart-year">{row.key.slice(0, 4)}</text>
                </g>
              })}
            </svg>
          </div>
        </article>

        <article className="report-panel report-enter" style={{ animationDelay: '200ms' }}>
          <div className="report-panel-heading">
            <div><h2>Status tagihan</h2><p>{prettyMonth(selectedMonth)}</p></div>
            <span className="report-period-chip">{monthBills.length} data</span>
          </div>
          <div className="report-donut-wrap">
            <svg viewBox="0 0 160 160" className="report-donut" role="img" aria-label="Komposisi status tagihan">
              <circle cx="80" cy="80" r="54" fill="none" stroke="#e2e8f0" strokeWidth="17" />
              {statusSummary.map((item) => {
                const length = totalStatuses ? item.count / totalStatuses * circle : 0
                const element = <circle key={item.key} cx="80" cy="80" r="54" fill="none" stroke={item.color} strokeWidth="17"
                  strokeDasharray={[length, circle - length].join(' ')} strokeDashoffset={-offset} className="donut-segment" />
                offset += length
                return element
              })}
              <text x="80" y="77" textAnchor="middle" className="donut-total">{monthBills.length}</text>
              <text x="80" y="96" textAnchor="middle" className="donut-caption">tagihan</text>
            </svg>
            <div className="report-status-list">
              {statusSummary.map((item) => <div key={item.key} className="report-status-row">
                <span className="report-status-label"><i style={{ backgroundColor: item.color }} />{item.label}</span>
                <strong>{item.count}</strong>
              </div>)}
            </div>
          </div>
          <div className="report-donut-foot"><Receipt size={15} /> Total nilai tagihan <strong>{money(sum(monthBills, (row) => row.total_tagihan))}</strong></div>
        </article>
      </section>

      <section className="grid gap-5 xl:grid-cols-[1fr_1.2fr]">
        <article className="report-panel report-enter" style={{ animationDelay: '260ms' }}>
          <div className="report-panel-heading">
            <div><h2>Pengeluaran per kategori</h2><p>Transaksi yang sudah disetujui</p></div>
            <span className="report-period-chip">{approvedExpenses.length} transaksi</span>
          </div>
          {categoryBars.length ? <div className="space-y-5 pt-3">
            {categoryBars.slice(0, 6).map((item, index) => {
              const width = spent ? Math.max(4, item.value / spent * 100) : 0
              return <div key={item.name} className="report-category-row">
                <div className="flex items-center justify-between gap-4 text-sm"><span className="truncate font-medium text-slate-700">{item.name}</span><strong className="shrink-0 text-slate-800">{money(item.value)}</strong></div>
                <div className="report-progress-track"><div className="report-progress-fill" style={{ width: width + '%', animationDelay: (index * 90) + 'ms' }} /></div>
              </div>
            })}
          </div> : <div className="report-empty-chart"><Wallet size={22} /><span>Belum ada pengeluaran disetujui pada periode ini.</span></div>}
        </article>

        <article className="report-panel report-enter" style={{ animationDelay: '320ms' }}>
          <div className="report-panel-heading">
            <div><h2>Aktivitas terbaru</h2><p>Penerimaan dan pengeluaran pada {prettyMonth(selectedMonth)}</p></div>
            <span className="report-period-chip">{activities.length} aktivitas</span>
          </div>
          <div className="report-table-wrap">
            <table className="report-table">
              <thead><tr><th>Tanggal / uraian</th><th>Status</th><th className="text-right">Nominal</th></tr></thead>
              <tbody>
                {activities.map((row) => <tr key={row.id}>
                  <td><div className="report-activity-name">{row.title}</div><div className="report-activity-meta">{prettyDate(row.date)} · {row.detail}</div></td>
                  <td><span className={'report-status-badge status-' + row.status}>{row.status.replaceAll('_', ' ')}</span></td>
                  <td className={'text-right font-semibold ' + (row.kind === 'Penerimaan' ? 'text-emerald-700' : 'text-slate-800')}>
                    {row.kind === 'Pengeluaran' ? '−' : row.status === 'disetujui' ? '+' : ''}{money(row.amount)}
                  </td>
                </tr>)}
                {!activities.length && <tr><td colSpan={3} className="py-9 text-center text-sm text-slate-500">{loading ? 'Memuat aktivitas…' : 'Belum ada aktivitas pada periode ini.'}</td></tr>}
              </tbody>
            </table>
          </div>
        </article>
      </section>

      <footer className="report-footnote">
        <span>Data mengikuti akses akun dan kebijakan RLS.</span>
        <span className="report-net-label">{net >= 0 ? <ArrowUpRight size={15} /> : <ArrowDownRight size={15} />} Arus bersih: {loading ? '—' : money(net)}</span>
      </footer>
    </div>
  )
}



