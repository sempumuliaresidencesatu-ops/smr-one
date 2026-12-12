import { useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import {
  ArrowDownRight,
  ArrowRight,
  BarChart3,
  Building2,
  CircleDollarSign,
  CreditCard,
  Droplets,
  Map,
  Receipt,
  RefreshCw,
  Tags,
  Users,
  Wallet,
} from 'lucide-react'
import { supabase } from '../../lib/supabase'
import { useAuth } from '../../lib/auth'
import './Dashboard.css'

type PaymentTrendRow = { tanggal_bayar: string; nominal: number | string; status: string }
type ExpenseTrendRow = { tanggal: string; nominal: number | string; status: string }
type BillTrendRow = { periode: string; total_tagihan: number | string; status: string }
type OpenBill = { id: number | string; total_tagihan: number | string; status: string; periode: string; kavling_id: number | string }
type AnnualBill = { id: number | string; periode: string; total_tagihan: number | string; status: string; kavling_id: number | string }
type ApprovedPayment = { tagihan_id: number | string; nominal: number | string; tanggal_bayar?: string }
type TrendRow = { key: string; label: string; billed: number; received: number; expenses: number }
type FinancialSummary = { billed: number; received: number; spent: number; pending: number; net: number }

const cards = [
  { to: '/kavlings', title: 'Data Kavling', text: 'Unit dan status hunian', icon: Building2 },
  { to: '/warga', title: 'Data Warga', text: 'Profil dan penempatan kavling', icon: Users },
  { to: '/tagihan', title: 'Tagihan', text: 'Tagihan per kavling dan periode', icon: Receipt },
  { to: '/detail-tagihan', title: 'Rincian Tagihan', text: 'Komponen biaya per tagihan', icon: Receipt },
  { to: '/pembayaran', title: 'Pembayaran', text: 'Pencatatan dan verifikasi', icon: Wallet },
  { to: '/pengeluaran', title: 'Pengeluaran', text: 'Biaya operasional', icon: CreditCard },
  { to: '/kategori', title: 'Kategori', text: 'Kategori iuran dan pengeluaran', icon: Tags },
  { to: '/tarif', title: 'Tarif Iuran', text: 'Tarif dan masa berlaku', icon: CircleDollarSign },
  { to: '/meter-air', title: 'Pembacaan Meter', text: 'Pemakaian dan verifikasi air', icon: Droplets },
  { to: '/laporan', title: 'Laporan', text: 'Rekap keuangan dari database', icon: BarChart3 },
  { to: '/peta', title: 'Peta Kavling', text: 'Peta status unit', icon: Map },
  { to: '/users', title: 'Manajemen Pengguna', text: 'Profil dan hak akses', icon: Users },
]

const money = (value: number) =>
  new Intl.NumberFormat('id-ID', { style: 'currency', currency: 'IDR', maximumFractionDigits: 0 }).format(value)
const monthKey = (date: Date) => date.getFullYear() + '-' + String(date.getMonth() + 1).padStart(2, '0')
const compactMoney = (value: number) =>
  new Intl.NumberFormat('id-ID', { style: 'currency', currency: 'IDR', notation: 'compact', maximumFractionDigits: 1 }).format(value)

export default function Dashboard() {
  const { role } = useAuth()
  const isResident = role === 'warga'
  const [connection, setConnection] = useState<'checking' | 'connected' | 'error'>('checking')
  const [counts, setCounts] = useState<{ kavlings: number; residents: number; invoices: number; pending: number } | null>(null)
  const [trend, setTrend] = useState<TrendRow[]>([])
  const [billStatus, setBillStatus] = useState({ lunas: 0, sebagian: 0, belum_bayar: 0, dibatalkan: 0, total: 0, amount: 0 })
  const [outstandingAmount, setOutstandingAmount] = useState(0)
  const [monthlyBillAmount, setMonthlyBillAmount] = useState(0)
  const [annualPaymentAmount, setAnnualPaymentAmount] = useState(0)
  const [annualBillAmount, setAnnualBillAmount] = useState(0)
  const [annualCreditAmount, setAnnualCreditAmount] = useState(0)
  const [financialSummary, setFinancialSummary] = useState<FinancialSummary>({ billed: 0, received: 0, spent: 0, pending: 0, net: 0 })
  const [error, setError] = useState('')
  const [reloadKey, setReloadKey] = useState(0)

  useEffect(() => {
    let active = true
    async function load() {
      if (!supabase) {
        setConnection('error')
        setError('Variabel VITE_SUPABASE_URL atau VITE_SUPABASE_ANON_KEY belum tersedia.')
        return
      }
      if (!role) {
        setConnection('error')
        setError('Profil akun belum terdaftar di tabel profiles. Administrator perlu membuat profil dan menetapkan peran.')
        return
      }
      setConnection('checking')
      setError('')
      const now = new Date()
      const rangeStart = new Date(now.getFullYear(), now.getMonth() - 5, 1)
      const rangeEnd = new Date(now.getFullYear(), now.getMonth() + 1, 1)
      const start = monthKey(rangeStart) + '-01'
      const end = monthKey(rangeEnd) + '-01'
      const periodStart = monthKey(now) + '-01'
      const nextPeriodStart = monthKey(new Date(now.getFullYear(), now.getMonth() + 1, 1)) + '-01'
      const yearStart = now.getFullYear() + '-01-01'
      const nextYearStart = (now.getFullYear() + 1) + '-01-01'
      const today = now.getFullYear() + '-' + String(now.getMonth() + 1).padStart(2, '0') + '-' + String(now.getDate()).padStart(2, '0')
      const results = await Promise.all([
        supabase.from('kavlings').select('id', { count: 'exact', head: true }),
        supabase.from('profiles').select('id', { count: 'exact', head: true }).eq('is_active', true).eq('role', 'warga'),
        supabase.from('tagihans').select('id,total_tagihan,status,periode,kavling_id', { count: 'exact' }).in('status', ['belum_bayar', 'sebagian']).lte('periode', today).limit(5000),
        supabase.from('pembayarans').select('id', { count: 'exact', head: true }).eq('status', 'menunggu'),
        supabase.from('pembayarans').select('tanggal_bayar,nominal,status').gte('tanggal_bayar', start).lt('tanggal_bayar', end).limit(2000),
        supabase.from('pengeluarans').select('tanggal,nominal,status').gte('tanggal', start).lt('tanggal', end).limit(2000),
        supabase.from('pembayarans').select('tagihan_id,nominal,tanggal_bayar').eq('status', 'disetujui').limit(10000),
        supabase.from('tagihans').select('id,periode,total_tagihan,status,kavling_id').gte('periode', yearStart).lt('periode', nextYearStart).neq('status', 'dibatalkan').limit(10000),
        supabase.from('pembayarans').select('tagihan_id,nominal,tanggal_bayar').eq('status', 'disetujui').gte('tanggal_bayar', yearStart).lt('tanggal_bayar', nextYearStart).limit(10000),
        supabase.from('tagihans').select('total_tagihan,status,periode').gte('periode', periodStart).lt('periode', nextPeriodStart).limit(5000),
        supabase.from('tagihans').select('periode,total_tagihan,status').gte('periode', start).lt('periode', end).limit(10000),
      ])
      if (!active) return
      const failed = results.find((result) => result.error)
      if (failed?.error) {
        setConnection('error')
        setError(failed.error.message)
        return
      }
      setCounts({
        kavlings: results[0].count ?? 0,
        residents: results[1].count ?? 0,
        invoices: results[2].count ?? 0,
        pending: results[3].count ?? 0,
      })
      const paymentRows = (results[4].data ?? []) as PaymentTrendRow[]
      const expenseRows = (results[5].data ?? []) as ExpenseTrendRow[]
      const monthlyFinancialBills = (results[9].data ?? []) as Array<{ total_tagihan: number | string; status: string }>
      const billTrendRows = (results[10].data ?? []) as BillTrendRow[]
      const currentMonthBills = billTrendRows.filter((bill) => bill.periode?.slice(0, 7) === monthKey(now))
      setBillStatus({
        lunas: currentMonthBills.filter((bill) => bill.status === 'lunas').length,
        sebagian: currentMonthBills.filter((bill) => bill.status === 'sebagian').length,
        belum_bayar: currentMonthBills.filter((bill) => bill.status === 'belum_bayar').length,
        dibatalkan: currentMonthBills.filter((bill) => bill.status === 'dibatalkan').length,
        total: currentMonthBills.length,
        amount: currentMonthBills.filter((bill) => bill.status !== 'dibatalkan').reduce((sum, bill) => sum + (Number(bill.total_tagihan) || 0), 0),
      })
      const thisMonthPayments = paymentRows.filter((row) => row.tanggal_bayar?.slice(0, 7) === monthKey(now))
      const thisMonthExpenses = expenseRows.filter((row) => row.tanggal?.slice(0, 7) === monthKey(now) && row.status === 'disetujui')
      const receivedThisMonth = thisMonthPayments.filter((row) => row.status === 'disetujui').reduce((sum, row) => sum + (Number(row.nominal) || 0), 0)
      const spentThisMonth = thisMonthExpenses.reduce((sum, row) => sum + (Number(row.nominal) || 0), 0)
      setFinancialSummary({
        billed: monthlyFinancialBills.filter((bill) => bill.status !== 'dibatalkan').reduce((sum, bill) => sum + (Number(bill.total_tagihan) || 0), 0),
        received: receivedThisMonth,
        spent: spentThisMonth,
        pending: thisMonthPayments.filter((row) => row.status === 'menunggu').reduce((sum, row) => sum + (Number(row.nominal) || 0), 0),
        net: receivedThisMonth - spentThisMonth,
      })
      const openBills = (results[2].data ?? []) as OpenBill[]
      const approvedByBill = (results[6].data ?? []) as ApprovedPayment[]
      const outstanding = openBills.reduce((total, bill) => {
        const paid = approvedByBill.filter((payment) => String(payment.tagihan_id) === String(bill.id)).reduce((sum, payment) => sum + (Number(payment.nominal) || 0), 0)
        return total + Math.max(0, (Number(bill.total_tagihan) || 0) - paid)
      }, 0)
      setOutstandingAmount(outstanding)
      const annualBills = (results[7].data ?? []) as AnnualBill[]
      const annualPayments = (results[8].data ?? []) as ApprovedPayment[]
      const annualBilled = annualBills.reduce((sum, bill) => sum + (Number(bill.total_tagihan) || 0), 0)
      const annualPaid = annualPayments.reduce((sum, payment) => sum + (Number(payment.nominal) || 0), 0)
      setMonthlyBillAmount(annualBills.filter((bill) => bill.periode?.slice(0, 7) === monthKey(now)).reduce((sum, bill) => sum + (Number(bill.total_tagihan) || 0), 0))
      setAnnualBillAmount(annualBilled)
      setAnnualPaymentAmount(annualPaid)
      setAnnualCreditAmount(Math.max(0, annualPaid - annualBilled))
      const nextTrend = Array.from({ length: 6 }, (_, index) => {
        const date = new Date(now.getFullYear(), now.getMonth() - 5 + index, 1)
        const key = monthKey(date)
        return {
          key,
          label: new Intl.DateTimeFormat('id-ID', { month: 'short' }).format(date),
          billed: billTrendRows.filter((row) => row.periode?.slice(0, 7) === key && row.status !== 'dibatalkan')
            .reduce((sum, row) => sum + (Number(row.total_tagihan) || 0), 0),
          received: paymentRows.filter((row) => row.tanggal_bayar?.slice(0, 7) === key && row.status === 'disetujui')
            .reduce((sum, row) => sum + (Number(row.nominal) || 0), 0),
          expenses: expenseRows.filter((row) => row.tanggal?.slice(0, 7) === key && row.status === 'disetujui')
            .reduce((sum, row) => sum + (Number(row.nominal) || 0), 0),
        }
      })
      setTrend(nextTrend)
      setConnection('connected')
    }
    void load()
    return () => { active = false }
  }, [role, reloadKey])

  const thisMonth = monthKey(new Date())
  const current = trend.find((row) => row.key === thisMonth)
  const currentNet = (current?.received ?? 0) - (current?.expenses ?? 0)
  const chartMax = Math.max(1, ...trend.flatMap((row) => isResident ? [row.received] : [row.billed, row.received, row.expenses]))
  const billStatusItems = [
    { key: 'lunas', label: 'Lunas', count: billStatus.lunas, color: '#10b981' },
    { key: 'sebagian', label: 'Dibayar sebagian', count: billStatus.sebagian, color: '#f59e0b' },
    { key: 'belum_bayar', label: 'Belum dibayar', count: billStatus.belum_bayar, color: '#f43f5e' },
    { key: 'dibatalkan', label: 'Dibatalkan', count: billStatus.dibatalkan, color: '#94a3b8' },
  ]
  const donutCircumference = 2 * Math.PI * 47
  let runningDonutOffset = 0
  const billStatusSegments = billStatusItems.map((item) => {
    const length = billStatus.total ? item.count / billStatus.total * donutCircumference : 0
    const segment = { ...item, length, offset: runningDonutOffset }
    runningDonutOffset += length
    return segment
  })
  const adminStats = [
    { title: 'Total Kavling', value: counts?.kavlings, note: 'Unit terdaftar', icon: Building2, tone: 'blue' },
    { title: 'Warga Aktif', value: counts?.residents, note: 'Profil aktif', icon: Users, tone: 'violet' },
    { title: 'Tagihan Belum Lunas', value: counts?.invoices, note: 'Belum bayar atau sebagian', icon: Receipt, tone: 'amber' },
    { title: 'Pembayaran Menunggu', value: counts?.pending, note: 'Perlu diverifikasi', icon: Wallet, tone: 'green' },
  ]
  const residentStats = [
    { title: 'Tagihan Bulan Ini', value: connection === 'connected' ? money(monthlyBillAmount) : undefined, note: 'Total tagihan periode berjalan', icon: Receipt, tone: 'blue' },
    { title: 'Harus Dibayarkan', value: connection === 'connected' ? money(outstandingAmount) : undefined, note: 'Sisa seluruh tagihan belum lunas', icon: Wallet, tone: 'amber' },
    { title: 'Pembayaran Setahun', value: connection === 'connected' ? money(annualPaymentAmount) : undefined, note: 'Pembayaran disetujui tahun ini', icon: CircleDollarSign, tone: 'green' },
    { title: 'Tagihan Setahun', value: connection === 'connected' ? money(annualBillAmount) : undefined, note: 'Total tagihan tahun ini', icon: BarChart3, tone: 'violet' },
    { title: 'Kelebihan / Saldo', value: connection === 'connected' ? money(annualCreditAmount) : undefined, note: 'Saldo lebih dari pembayaran tahunan', icon: CircleDollarSign, tone: 'blue' },
  ]
  const stats = isResident ? residentStats : adminStats
  const visibleCards = useMemo(
    () => cards.filter((card) => role !== 'warga' || ['Data Kavling', 'Data Warga', 'Tagihan', 'Pembayaran', 'Peta Kavling'].includes(card.title)),
    [role],
  )

  return (
    <div className="dashboard-page space-y-7">
      <section className="dashboard-hero dash-enter">
        <div className="dashboard-hero-copy">
          <span className="dashboard-kicker"><span className="dashboard-kicker-dot" /> SEMPU MULIA RESIDENCE</span>
          <h1>{isResident ? 'Dashboard Warga' : 'Dashboard'}</h1>
          <p>{isResident ? 'Pantau kavling, tagihan, dan pembayaran Anda.' : 'Pantau aktivitas kawasan dan ringkasan keuangan dalam satu tampilan.'}</p>
          <div className="dashboard-hero-actions">
            <Link to={isResident ? '/tagihan' : '/laporan'} className="dashboard-primary-link">
              {isResident ? 'Lihat tagihan saya' : 'Lihat laporan'} <ArrowRight size={16} />
            </Link>
            <button type="button" onClick={() => setReloadKey((value) => value + 1)} disabled={connection === 'checking'} className="dashboard-refresh"><RefreshCw size={14} /> Segarkan</button>
            <span className="dashboard-connection">
              <i className={connection === 'connected' ? 'connection-dot connected' : connection === 'error' ? 'connection-dot failed' : 'connection-dot'} />
              {connection === 'connected' ? 'Database terhubung' : connection === 'checking' ? 'Memeriksa koneksi…' : 'Perlu perhatian'}
            </span>
          </div>
        </div>
        <div className="dashboard-hero-art" aria-hidden="true">
          <div className="dashboard-glow" />
          <div className="dashboard-orbit" />
          <div className="dashboard-orbit orbit-small" />
          <div className="dashboard-columns"><i /><i /><i /><i /><i /><i /></div>
          <div className="dashboard-float-card"><BarChart3 size={19} /><span>{isResident ? 'Pembayaran bulan ini' : 'Saldo arus kas periode ini'}<br /><b>{connection === 'connected' ? money(isResident ? (current?.received ?? 0) : financialSummary.net) : '—'}</b></span></div>
        </div>
      </section>

      {error && <div role="alert" className="rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-800">{error}</div>}

      {!isResident && <section aria-label="Ringkasan analitik keuangan" className="dashboard-finance-section dash-enter">
        <div className="dashboard-finance-heading"><span>▥ &nbsp; PUSAT ANALITIK KEUANGAN</span><strong>{new Intl.DateTimeFormat('id-ID', { month: 'long', year: 'numeric' }).format(new Date())}</strong></div>
        <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
          {[
            { label: 'Total tagihan', value: financialSummary.billed, note: 'Tagihan periode ini', icon: Receipt, tone: 'blue' },
            { label: 'Penerimaan disetujui', value: financialSummary.received, note: 'Pembayaran diterima', icon: ArrowDownRight, tone: 'green' },
            { label: 'Pengeluaran disetujui', value: financialSummary.spent, note: 'Transaksi disetujui', icon: CreditCard, tone: 'amber' },
            { label: 'Menunggu verifikasi', value: financialSummary.pending, note: 'Pembayaran menunggu', icon: CircleDollarSign, tone: 'violet' },
          ].map(({ label, value, note, icon: Icon, tone }, index) => <article key={label} className={'dashboard-stat dash-enter stat-' + tone} style={{ animationDelay: (index * 65) + 'ms' }}>
            <div className="dashboard-stat-top"><div><p>{label}</p><span>{note}</span></div><span className="dashboard-stat-icon"><Icon size={19} aria-hidden="true" /></span></div>
            <strong className="dashboard-finance-value">{connection === 'connected' ? money(value) : '—'}</strong>
            <div className="dashboard-stat-line"><i /></div>
          </article>)}
        </div>
      </section>}

      <section aria-label="Ringkasan data" className={isResident ? 'grid gap-4 sm:grid-cols-2 xl:grid-cols-3 2xl:grid-cols-5' : 'grid gap-4 sm:grid-cols-2 xl:grid-cols-4'}>
        {stats.map(({ title, value, note, icon: Icon, tone }, index) => (
          <article key={title} className={'dashboard-stat dash-enter stat-' + tone} style={{ animationDelay: (index * 75) + 'ms' }}>
            <div className="dashboard-stat-top">
              <div><p>{title}</p><span>{note}</span></div>
              <span className="dashboard-stat-icon"><Icon size={20} aria-hidden="true" /></span>
            </div>
            <strong>{value == null ? '—' : typeof value === 'number' ? value.toLocaleString('id-ID') : value}</strong>
            <div className="dashboard-stat-line"><i style={{ animationDelay: (index * 120) + 'ms' }} /></div>
          </article>
        ))}
      </section>

      <section className="grid gap-5 xl:grid-cols-[1.55fr_1fr]">
        <article className="dashboard-panel dash-enter" style={{ animationDelay: '220ms' }}>
          <div className="dashboard-panel-heading">
            <div><h2>{isResident ? 'Riwayat pembayaran Anda' : 'Arus kas per bulan'}</h2><p>{isResident ? 'Pembayaran yang disetujui · 6 bulan terakhir' : 'Tagihan, pembayaran diterima, dan pengeluaran disetujui · 6 bulan terakhir'}</p></div>
            <span className="dashboard-period">6 bulan</span>
          </div>
          <div className="dashboard-chart-legend">
            {isResident
              ? <span><i className="legend-income" /> Pembayaran disetujui</span>
              : <><span><i className="legend-billed" /> Tagihan</span><span><i className="legend-income" /> Pembayaran</span><span><i className="legend-expense" /> Pengeluaran</span></>}
          </div>
          <div className="dashboard-chart-scroll">
            <svg viewBox="0 0 700 270" className="dashboard-chart" role="img" aria-label={isResident ? 'Grafik pembayaran warga enam bulan' : 'Grafik tagihan, pembayaran, dan pengeluaran enam bulan'}>
              {[0, 1, 2, 3].map((line) => {
                const y = 210 - line * 53
                return <g key={line}><line x1="48" x2="688" y1={y} y2={y} className="dash-gridline" /><text x="41" y={y - 4} textAnchor="end" className="dash-axis">{compactMoney(chartMax * line / 3)}</text></g>
              })}
              {trend.map((row, index) => {
                const x = 83 + index * 101
                const incomingHeight = Math.max(row.received > 0 ? 3 : 0, row.received / chartMax * 158)
                const expenseHeight = Math.max(row.expenses > 0 ? 3 : 0, row.expenses / chartMax * 158)
                const billedHeight = Math.max(row.billed > 0 ? 3 : 0, row.billed / chartMax * 158)
                return <g key={row.key}>
                  {isResident && <rect x={x + 15} y={210 - incomingHeight} width="24" height={incomingHeight} rx="6" className="dash-bar dash-income" style={{ animationDelay: (index * 75) + 'ms' }}><title>{row.label}: pembayaran {money(row.received)}</title></rect>}
                  {!isResident && <>
                    <rect x={x} y={210 - billedHeight} width="16" height={billedHeight} rx="5" className="dash-bar dash-billed" style={{ animationDelay: (index * 75) + 'ms' }}><title>{row.label}: tagihan {money(row.billed)}</title></rect>
                    <rect x={x + 22} y={210 - incomingHeight} width="16" height={incomingHeight} rx="5" className="dash-bar dash-income" style={{ animationDelay: (index * 75 + 25) + 'ms' }}><title>{row.label}: pembayaran {money(row.received)}</title></rect>
                    <rect x={x + 44} y={210 - expenseHeight} width="16" height={expenseHeight} rx="5" className="dash-bar dash-expense" style={{ animationDelay: (index * 75 + 50) + 'ms' }}><title>{row.label}: pengeluaran {money(row.expenses)}</title></rect>
                  </>}
                  <text x={x + 27} y="235" textAnchor="middle" className="dash-month">{row.label}</text>
                  <text x={x + 27} y="251" textAnchor="middle" className="dash-year">{row.key.slice(0, 4)}</text>
                </g>
              })}
            </svg>
          </div>
        </article>

        {isResident ? <article className="dashboard-cash-panel dash-enter" style={{ animationDelay: '300ms' }}>
          <span className="dashboard-cash-icon"><CircleDollarSign size={21} /></span>
          <p className="dashboard-cash-eyebrow">Periode berjalan</p>
          <h2>{isResident ? 'Pembayaran disetujui bulan ini' : 'Arus bersih bulan ini'}</h2>
          <strong>{connection === 'connected' ? money(isResident ? (current?.received ?? 0) : currentNet) : '—'}</strong>
          <div className="dashboard-cash-split">
            <div><span><ArrowDownRight size={15} /> Pembayaran Anda</span><b>{connection === 'connected' ? money(current?.received ?? 0) : '—'}</b></div>
          </div>
          <Link to={isResident ? '/pembayaran' : '/laporan'} className="dashboard-cash-link">
            {isResident ? 'Lihat riwayat pembayaran' : 'Rincian laporan'} <ArrowRight size={15} />
          </Link>
        </article> : <article className="dashboard-panel dashboard-bill-status dash-enter" style={{ animationDelay: '300ms' }}>
          <div className="dashboard-panel-heading"><div><h2>Status tagihan</h2><p>{new Intl.DateTimeFormat('id-ID', { month: 'long', year: 'numeric' }).format(new Date())}</p></div><span className="dashboard-period">{billStatus.total} tagihan</span></div>
          <div className="dashboard-donut-layout">
            <svg viewBox="0 0 160 160" className="dashboard-donut" role="img" aria-label={`Status ${billStatus.total} tagihan periode ini`}>
              <circle cx="80" cy="80" r="47" fill="none" stroke="#e2e8f0" strokeWidth="17" />
              <g transform="rotate(-90 80 80)">{billStatusSegments.map((segment) => <circle key={segment.key} cx="80" cy="80" r="47" fill="none" stroke={segment.color} strokeWidth="17" strokeDasharray={`${segment.length} ${donutCircumference - segment.length}`} strokeDashoffset={-segment.offset} className="dashboard-donut-segment" />)}</g>
              <text x="80" y="77" textAnchor="middle" className="dashboard-donut-total">{billStatus.total}</text>
              <text x="80" y="96" textAnchor="middle" className="dashboard-donut-caption">tagihan</text>
            </svg>
            <div className="dashboard-status-list">{billStatusItems.map((item) => <div key={item.key} className="dashboard-status-row"><span><i style={{ backgroundColor: item.color }} />{item.label}</span><strong>{item.count}</strong></div>)}</div>
          </div>
          <div className="dashboard-donut-foot"><Receipt size={15} /> Total tagihan <strong>{connection === 'connected' ? money(billStatus.amount) : '—'}</strong></div>
          <Link to="/tagihan" className="dashboard-cash-link">Lihat daftar tagihan <ArrowRight size={15} /></Link>
        </article>}
      </section>

      <section>
        <div className="dashboard-section-heading"><div><h2>{isResident ? 'Layanan warga' : 'Buka modul'}</h2><p>{isResident ? 'Akses informasi unit dan pembayaran Anda.' : 'Pilih bagian administrasi yang ingin dibuka.'}</p></div><span>{visibleCards.length} modul</span></div>
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
          {visibleCards.map(({ to, title, text, icon: Icon }, index) => (
            <Link key={to} to={to} className="dashboard-module-card dash-enter" style={{ animationDelay: (index * 45) + 'ms' }}>
              <span className="dashboard-module-icon"><Icon size={20} aria-hidden="true" /></span>
              <ArrowRight size={17} className="dashboard-module-arrow" aria-hidden="true" />
              <h3>{title}</h3><p>{text}</p>
            </Link>
          ))}
        </div>
      </section>
      <footer className="dashboard-footnote">{isResident ? 'Data yang ditampilkan hanya informasi yang dapat diakses oleh akun Anda.' : 'Ringkasan mengikuti hak akses akun dan kebijakan database.'}</footer>
    </div>
  )
}


