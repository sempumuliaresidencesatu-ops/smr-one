import { useState, type FormEvent } from 'react'
import { Building2, LoaderCircle } from 'lucide-react'
import { supabase, isSupabaseConfigured } from '../lib/supabase'

export default function Login() {
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!supabase) return
    setBusy(true); setError('')
    const { error: signInError } = await supabase.auth.signInWithPassword({ email: email.trim(), password })
    setBusy(false)
    if (signInError) setError(signInError.message)
  }

  return (
    <main className="grid min-h-screen place-items-center bg-slate-100 p-4">
      <section className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-7 shadow-sm sm:p-9">
        <div className="mb-7 flex items-center gap-3">
          <span className="rounded-xl bg-blue-600 p-3 text-white"><Building2 size={24} aria-hidden="true" /></span>
          <div><p className="font-bold tracking-wide text-slate-900">SMR-ONE</p><p className="text-sm text-slate-500">Sempu Mulia Residence</p></div>
        </div>
        <h1 className="text-2xl font-bold text-slate-900">Masuk ke akun</h1>
        <p className="mt-2 text-sm leading-6 text-slate-600">Gunakan akun yang telah didaftarkan oleh administrator.</p>
        {!isSupabaseConfigured ? <div role="alert" className="mt-6 rounded-lg bg-amber-50 p-4 text-sm text-amber-900">Supabase belum dikonfigurasi. Periksa URL dan anon key pada file environment frontend.</div> : (
          <form className="mt-6 space-y-4" onSubmit={handleSubmit}>
            <label className="block text-sm font-medium text-slate-700">Email
              <input autoComplete="username" type="email" required value={email} onChange={(e) => setEmail(e.target.value)} className="mt-1.5 w-full rounded-lg border border-slate-300 px-3 py-2.5 text-slate-900 outline-none focus:border-blue-600 focus:ring-2 focus:ring-blue-100" />
            </label>
            <label className="block text-sm font-medium text-slate-700">Kata sandi
              <input autoComplete="current-password" type="password" required value={password} onChange={(e) => setPassword(e.target.value)} className="mt-1.5 w-full rounded-lg border border-slate-300 px-3 py-2.5 text-slate-900 outline-none focus:border-blue-600 focus:ring-2 focus:ring-blue-100" />
            </label>
            {error && <p role="alert" className="rounded-lg bg-red-50 p-3 text-sm text-red-700">{error}</p>}
            <button disabled={busy} className="flex w-full items-center justify-center gap-2 rounded-lg bg-blue-700 px-4 py-3 font-semibold text-white hover:bg-blue-800 disabled:cursor-wait disabled:opacity-60">
              {busy && <LoaderCircle size={18} className="animate-spin" aria-hidden="true" />} Masuk
            </button>
          </form>
        )}
        <p className="mt-6 text-xs leading-5 text-slate-500">Akses data mengikuti akun dan kebijakan keamanan database.</p>
      </section>
    </main>
  )
}
