import { Navigate, Route, Routes } from 'react-router-dom'
import DashboardLayout from './layouts/DashboardLayout'
import Dashboard from './pages/dashboard/Dashboard'
import ModulePage from './pages/ModulePage'
import Login from './pages/Login'
import { AuthProvider, useAuth } from './lib/auth'

const modules = [
  { path: 'kavlings', title: 'Data Kavling', description: 'Kelola data dan status kavling.', moduleKey: 'kavlings' },
  { path: 'warga', title: 'Data Warga', description: 'Kelola warga dan hubungan dengan kavling.', moduleKey: 'profiles' },
  { path: 'tagihan', title: 'Tagihan', description: 'Kelola tagihan iuran per kavling dan periode.', moduleKey: 'tagihans' },
  { path: 'detail-tagihan', title: 'Rincian Tagihan', description: 'Kelola rincian nominal dan kategori tagihan.', moduleKey: 'detail_tagihans' },
  { path: 'pembayaran', title: 'Pembayaran', description: 'Catat dan verifikasi pembayaran tagihan.', moduleKey: 'pembayarans' },
  { path: 'pengeluaran', title: 'Pengeluaran', description: 'Catat biaya operasional perumahan.', moduleKey: 'pengeluarans' },
  { path: 'kategori', title: 'Kategori', description: 'Kelola kategori iuran dan biaya.', moduleKey: 'kategoris' },
  { path: 'tarif', title: 'Tarif Iuran', description: 'Atur tarif iuran yang berlaku.', moduleKey: 'tarif_iurans' },
  { path: 'meter-air', title: 'Input Meter Air', description: 'Pilih kavling dan masukkan angka meter untuk menghitung iuran air.', moduleKey: 'pembacaan_meters' },
  { path: 'laporan', title: 'Laporan', description: 'Ringkasan tagihan, pembayaran, dan biaya.', moduleKey: 'reports' },
  { path: 'peta', title: 'Peta Kavling', description: 'Lihat status hunian seluruh kavling.', moduleKey: 'map' },
  { path: 'users', title: 'Manajemen Pengguna', description: 'Lihat dan atur profil serta hak akses.', moduleKey: 'profiles' },
]

function AppRoutes() {
  const { session, loading, role, accessLoading } = useAuth()
  if (loading || (session && accessLoading)) return <div className="grid min-h-screen place-items-center text-sm text-slate-600">Memeriksa sesi dan hak akses…</div>
  const allowed = (path: string) => role === 'super_admin' || role === 'admin_keuangan' || (role === 'warga' && ['kavlings', 'warga', 'tagihan', 'pembayaran', 'peta'].includes(path))
  return (
    <Routes>
      <Route path="/login" element={session ? <Navigate to="/" replace /> : <Login />} />
      <Route element={session ? <DashboardLayout /> : <Navigate to="/login" replace />}>
        <Route index element={<Dashboard />} />
        {modules.map((module) => <Route key={module.path} path={module.path} element={allowed(module.path) ? <ModulePage title={module.title} description={module.description} moduleKey={module.moduleKey} /> : <div role="alert" className="rounded-xl border border-amber-200 bg-amber-50 p-5 text-sm text-amber-900">Akun Anda belum memiliki hak akses untuk menu ini.</div>} />)}
        <Route path="*" element={<Navigate to="/" replace />} />
      </Route>
    </Routes>
  )
}

export default function App() {
  return <AuthProvider><AppRoutes /></AuthProvider>
}
