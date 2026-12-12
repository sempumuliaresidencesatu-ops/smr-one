import { useState, type FormEvent } from 'react'
import { Building2, Eye, EyeOff, LoaderCircle, LockKeyhole, Mail, ShieldCheck } from 'lucide-react'
import { supabase, isSupabaseConfigured } from '../lib/supabase'
import './Login.css'

function WelcomeRobot() {
  return (
    <svg className="smr-robot" viewBox="0 0 260 350" aria-hidden="true">
      <ellipse cx="130" cy="333" rx="72" ry="8" fill="#020907" opacity=".5" />
      <g className="smr-robot-leg smr-robot-leg-left">
        <path d="M107 226 103 269" stroke="#22233d" strokeWidth="18" strokeLinecap="round" />
        <circle cx="103" cy="270" r="10" fill="#2b2b48" />
        <path d="M103 274 94 315q-1 7 6 8h27q7-2 5-9l-10-40" fill="#f5f4ec" stroke="#ccd8d5" strokeWidth="2" />
        <path d="M93 316q-4 10 5 12h39q7-1 4-8l-5-8h-31Z" fill="#262640" />
        <path d="m104 281 7 22" stroke="#fff" strokeWidth="5" strokeLinecap="round" opacity=".8" />
      </g>
      <g className="smr-robot-leg smr-robot-leg-right">
        <path d="M153 226 157 269" stroke="#22233d" strokeWidth="18" strokeLinecap="round" />
        <circle cx="157" cy="270" r="10" fill="#2b2b48" />
        <path d="m157 274 9 41q1 7-6 8h-27q-7-2-5-9l10-40" fill="#f5f4ec" stroke="#ccd8d5" strokeWidth="2" />
        <path d="M167 316q4 10-5 12h-39q-7-1-4-8l5-8h31Z" fill="#262640" />
        <path d="m156 281-7 22" stroke="#fff" strokeWidth="5" strokeLinecap="round" opacity=".8" />
      </g>
      <g className="smr-robot-arm smr-robot-arm-left">
        <circle cx="79" cy="157" r="13" fill="#292943" />
        <path d="m75 161-19 23" stroke="#292943" strokeWidth="17" strokeLinecap="round" />
        <circle cx="55" cy="186" r="8" fill="#343451" />
        <path d="m54 190-11 27q-2 7 5 10l9 3q6 1 8-5l8-25" fill="#f2f1e9" stroke="#c9d5d2" strokeWidth="2" />
        <path d="m64 217 9 3q6 2 4 8l-3 5q-3 4-8 1l-8-5" fill="#292943" />
        <path d="m49 213 12 4" stroke="#f38a55" strokeWidth="2" />
      </g>
      <g className="smr-robot-arm smr-robot-arm-right">
        <circle cx="181" cy="157" r="13" fill="#292943" />
        <path d="m185 161 19 23" stroke="#292943" strokeWidth="17" strokeLinecap="round" />
        <circle cx="205" cy="186" r="8" fill="#343451" />
        <path d="m206 190 11 27q2 7-5 10l-9 3q-6 1-8-5l-8-25" fill="#f2f1e9" stroke="#c9d5d2" strokeWidth="2" />
        <path d="m196 217-9 3q-6 2-4 8l3 5q3 4 8 1l8-5" fill="#292943" />
        <path d="m221 213-12 4" stroke="#f38a55" strokeWidth="2" />
      </g>
      <path d="M117 147v-12h26v12" fill="#292943" />
      <rect x="76" y="143" width="108" height="91" rx="25" fill="#f7f6ef" stroke="#c8d4d1" strokeWidth="2" />
      <path d="M85 215q43 19 90-1v12q-45 18-86 0Z" fill="#d9e3df" />
      <rect x="105" y="173" width="50" height="18" rx="9" fill="#292943" />
      <rect x="112" y="179" width="13" height="6" rx="3" fill="#ff665f" />
      <rect x="135" y="179" width="13" height="6" rx="3" fill="#70e9ec" />
      <circle cx="91" cy="162" r="2.5" fill="#292943" /><circle cx="169" cy="162" r="2.5" fill="#292943" />
      <path d="m85 151 9-5m81 5-9-5" stroke="#fff" strokeWidth="3" strokeLinecap="round" opacity=".8" />
      <path d="M91 48 73 13" stroke="#292943" strokeWidth="5" strokeLinecap="round" />
      <path d="m169 48 18-35" stroke="#292943" strokeWidth="5" strokeLinecap="round" />
      <circle cx="72" cy="11" r="6" fill="#ff8758" /><circle cx="188" cy="11" r="6" fill="#ff8758" />
      <rect x="48" y="35" width="164" height="132" rx="53" fill="#f7f6ef" stroke="#cbd7d3" strokeWidth="3" />
      <path d="M60 78q8-28 34-34M200 78q-8-28-34-34" fill="none" stroke="#fff" strokeWidth="5" strokeLinecap="round" opacity=".9" />
      <path d="M57 122q-8-8-7-19 1-13 12-17M203 86q12 6 13 18 1 10-7 18" fill="#e8efeb" stroke="#cbd7d3" strokeWidth="2" />
      <rect x="59" y="68" width="142" height="96" rx="34" fill="#292943" />
      <ellipse cx="82" cy="137" rx="8" ry="4" fill="#ff91a4" opacity=".76" />
      <ellipse cx="178" cy="137" rx="8" ry="4" fill="#ff91a4" opacity=".76" />
      <g className="smr-robot-pupils">
        <g>
          <circle cx="101" cy="111" r="20" fill="none" stroke="#ff8a57" strokeWidth="5" />
          <circle cx="101" cy="111" r="9" fill="#f8fffd" /><circle cx="98" cy="107" r="3.5" fill="#fff" />
          <circle cx="105" cy="115" r="2" fill="#c7e8e4" />
          <rect className="smr-robot-lid" x="80" y="88" width="42" height="25" rx="13" fill="#292943" />
        </g>
        <g>
          <circle cx="159" cy="111" r="20" fill="none" stroke="#ff8a57" strokeWidth="5" />
          <circle cx="159" cy="111" r="9" fill="#f8fffd" /><circle cx="156" cy="107" r="3.5" fill="#fff" />
          <circle cx="163" cy="115" r="2" fill="#c7e8e4" />
          <rect className="smr-robot-lid" x="138" y="88" width="42" height="25" rx="13" fill="#292943" />
        </g>
      </g>
      <path className="smr-robot-smile" d="M115 137q15 18 30 0" fill="none" stroke="#ff8a57" strokeWidth="3.5" strokeLinecap="round" />
      <path d="M188 82q-6-7-13-1" fill="none" stroke="#9b9ab5" strokeWidth="4" strokeLinecap="round" />
      <circle cx="185" cy="93" r="2.3" fill="#8e8ca9" />
    </svg>
  )
}

export default function Login() {
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [showPassword, setShowPassword] = useState(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!supabase) return
    setBusy(true)
    setError('')
    const { error: signInError } = await supabase.auth.signInWithPassword({ email: email.trim(), password })
    setBusy(false)
    if (signInError) setError(signInError.message)
  }

  return (
    <main className="smr-login-page">
      <div className="smr-login-scene" aria-hidden="true" />
      <div className="smr-login-vignette" aria-hidden="true" />
      <section className="smr-login-card" aria-label="Masuk ke SMR-ONE">
        <aside className="smr-login-visual">
          <div className="smr-login-brand">
            <span className="smr-login-brand-mark"><Building2 size={22} aria-hidden="true" /></span>
            <span><strong>SMR-ONE</strong><small>Sempu Mulia Residence</small></span>
          </div>
          <div className="smr-login-lamp" aria-hidden="true"><i /><b /></div>
          <div className="smr-login-beam" aria-hidden="true" />
          <div className="smr-login-robot-wrap"><WelcomeRobot /></div>
          <div className="smr-login-visual-copy">
            <span className="smr-login-eyebrow">Kawasan terpadu</span>
            <h1>Hunian nyaman,<br />semua terpantau.</h1>
            <p>Kelola informasi dan layanan lingkungan Sempu Mulia Residence dalam satu tempat.</p>
          </div>
        </aside>
        <section className="smr-login-form-panel">
          <header className="smr-login-heading">
            <span className="smr-login-eyebrow">Portal warga &amp; pengelola</span>
            <h2>Selamat datang</h2>
            <p>Masuk menggunakan akun SMR-ONE Anda.</p>
          </header>
          {!isSupabaseConfigured ? (
            <div role="alert" className="smr-login-alert">Supabase belum dikonfigurasi. Periksa URL dan anon key pada environment frontend.</div>
          ) : (
            <form className="smr-login-form" onSubmit={handleSubmit}>
              <label className="smr-login-field" htmlFor="smr-email">Email
                <span className="smr-login-input-wrap"><Mail size={17} aria-hidden="true" />
                  <input id="smr-email" autoComplete="username" type="email" required value={email} onChange={(event) => setEmail(event.target.value)} placeholder="nama@email.com" />
                </span>
              </label>
              <label className="smr-login-field" htmlFor="smr-password">Kata sandi
                <span className="smr-login-input-wrap"><LockKeyhole size={17} aria-hidden="true" />
                  <input id="smr-password" autoComplete="current-password" type={showPassword ? 'text' : 'password'} required value={password} onChange={(event) => setPassword(event.target.value)} placeholder="Masukkan kata sandi" />
                  <button className="smr-login-toggle" type="button" onClick={() => setShowPassword((value) => !value)} aria-label={showPassword ? 'Sembunyikan kata sandi' : 'Tampilkan kata sandi'}>
                    {showPassword ? <EyeOff size={17} aria-hidden="true" /> : <Eye size={17} aria-hidden="true" />}
                  </button>
                </span>
              </label>
              {error && <p role="alert" className="smr-login-error">{error}</p>}
              <button disabled={busy} className="smr-login-submit" type="submit">
                {busy && <LoaderCircle size={18} className="smr-login-spinner" aria-hidden="true" />}
                <span>{busy ? 'Memeriksa akun…' : 'Masuk ke akun'}</span><span aria-hidden="true">→</span>
              </button>
              <p className="smr-login-note">Gunakan akun yang telah didaftarkan administrator.</p>
            </form>
          )}
          <div className="smr-login-divider">AKSES AMAN</div>
          <p className="smr-login-secure"><ShieldCheck size={14} aria-hidden="true" /> Data Anda dilindungi dengan aman</p>
        </section>
      </section>
    </main>
  )
}
