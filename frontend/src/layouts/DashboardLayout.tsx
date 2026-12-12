import { NavLink, Outlet } from 'react-router-dom'
import {
  LayoutDashboard,
  Building2,
  Users,
  Receipt,
  Wallet,
  BarChart3,
  Menu,
  Map,
  CreditCard,
  X,
  LogOut,
  Droplets,
  CircleDollarSign,
  Tags,
} from 'lucide-react'
import { useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { useAuth } from '../lib/auth'
import { supabase } from '../lib/supabase'
import PwaInstallButton from '../components/PwaInstallButton'

const menus = [
  { name: 'Dashboard', path: '/', icon: LayoutDashboard },
  { name: 'Data Kavling', path: '/kavlings', icon: Building2 },
  { name: 'Data Warga', path: '/warga', icon: Users },
  { name: 'Tagihan', path: '/tagihan', icon: Receipt },
  { name: 'Rincian Tagihan', path: '/detail-tagihan', icon: Receipt },
  { name: 'Pembayaran', path: '/pembayaran', icon: Wallet },
  { name: 'Pengeluaran', path: '/pengeluaran', icon: CreditCard },
  { name: 'Kategori', path: '/kategori', icon: Tags },
  { name: 'Tarif Iuran', path: '/tarif', icon: CircleDollarSign },
  { name: 'Input Meter Air', path: '/meter-air', icon: Droplets },
  { name: 'Laporan', path: '/laporan', icon: BarChart3 },
  { name: 'Peta Kavling', path: '/peta', icon: Map },
  { name: 'Manajemen Pengguna', path: '/users', icon: Users },
]

export default function DashboardLayout() {
  const [open, setOpen] = useState(false)
  const [profile, setProfile] = useState<{ full_name?: string; role?: string } | null>(null)
  const { session, role } = useAuth()
  const navigate = useNavigate()

  useEffect(() => {
    if (!supabase || !session?.user.id) return
    void supabase.from('profiles').select('full_name').eq('id', session.user.id).maybeSingle().then(({ data }) => setProfile(data))
  }, [session?.user.id])

  async function signOut() {
    if (supabase) await supabase.auth.signOut()
    navigate('/login', { replace: true })
  }
  const visibleMenus = role === 'warga'
    ? menus.filter((item) => ['/', '/kavlings', '/warga', '/tagihan', '/pembayaran', '/peta'].includes(item.path))
    : role ? menus : menus.slice(0, 1)

  return (
    <div className="min-h-screen bg-slate-100 md:flex">
      {open && (
        <button
          type="button"
          aria-label="Tutup menu"
          className="fixed inset-0 z-40 bg-black/50 lg:hidden"
          onClick={() => setOpen(false)}
        />
      )}

      <aside
        className={`fixed inset-y-0 left-0 z-50 flex w-72 max-w-[88vw] flex-col bg-slate-950 text-white shadow-2xl transition-transform duration-200 lg:static lg:z-auto lg:w-64 lg:max-w-none lg:translate-x-0 lg:shadow-none ${
          open ? 'translate-x-0' : '-translate-x-full'
        }`}
      >
        <div className="flex h-16 shrink-0 items-center gap-3 border-b border-white/10 px-6">
          <div className="rounded-lg bg-blue-600 p-2 font-bold">S</div>
          <div>
            <h1 className="font-bold tracking-wide">SMR-ONE</h1>
            <p className="text-xs text-slate-400">Residence Management</p>
          </div>
          <button
            type="button"
            className="ml-auto lg:hidden"
            onClick={() => setOpen(false)}
            aria-label="Tutup navigasi"
          >
            <X size={20} />
          </button>
        </div>

        <nav className="flex-1 space-y-1 overflow-y-auto p-4">
          <p className="mb-3 px-3 text-xs font-semibold uppercase tracking-wider text-slate-500">
            Menu Utama
          </p>

          {visibleMenus.map((item) => {
            const Icon = item.icon
            return (
              <NavLink
                key={item.path}
                to={item.path}
                end={item.path === '/'}
                onClick={() => setOpen(false)}
                className={({ isActive }) =>
                  `flex items-center gap-3 rounded-lg px-3 py-3 text-sm transition ${
                    isActive
                      ? 'bg-blue-600 text-white'
                      : 'text-slate-300 hover:bg-slate-800'
                  }`
                }
              >
                <Icon size={19} />
                {item.name}
              </NavLink>
            )
          })}
        </nav>

        <div className="border-t border-white/10 p-4">
          <div className="mb-2 truncate px-3 text-sm font-medium">{profile?.full_name || session?.user.email}</div>
          <div className="mb-3 px-3 text-xs text-slate-400">{role || 'Profil belum terdaftar'}</div>
          <button type="button" onClick={() => void signOut()} className="flex w-full items-center gap-3 rounded-lg px-3 py-3 text-sm text-slate-300 hover:bg-slate-800">
            <LogOut size={18} aria-hidden="true" /> Keluar
          </button>
        </div>
      </aside>

      <main className="min-w-0 flex-1 overflow-x-clip">
        <header className="sticky top-0 z-30 flex min-h-16 items-center justify-between gap-3 border-b border-slate-200 bg-white/95 px-4 backdrop-blur sm:px-6 lg:px-8">
          <div className="flex items-center gap-3">
            <button
              type="button"
              className="lg:hidden"
              onClick={() => setOpen(true)}
              aria-label="Buka menu"
            >
              <Menu size={23} />
            </button>
            <div>
              <h2 className="font-semibold text-slate-800">SMR-ONE</h2>
              <p className="hidden text-xs text-slate-500 sm:block">
                Sempu Mulia Residence
              </p>
            </div>
          </div>

          <div className="flex min-w-0 items-center gap-2 sm:gap-4"><PwaInstallButton /><div className="max-w-[42vw] truncate text-right sm:max-w-[36vw]"><p className="truncate text-xs font-medium text-slate-800 sm:text-sm">{profile?.full_name || session?.user.email}</p><p className="text-[10px] text-slate-500 sm:text-xs">{role || 'Profil belum terdaftar'}</p></div></div>
        </header>

        <section className="min-w-0 p-4 sm:p-6 xl:p-8">
          <Outlet />
        </section>
      </main>
    </div>
  )
}
