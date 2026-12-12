import { createContext, useContext, useEffect, useState, type ReactNode } from 'react'
import type { Session } from '@supabase/supabase-js'
import { supabase } from './supabase'

type AuthState = { session: Session | null; loading: boolean; role: string | null; accessLoading: boolean }
const AuthContext = createContext<AuthState>({ session: null, loading: true, role: null, accessLoading: true })

export function AuthProvider({ children }: { children: ReactNode }) {
  const [state, setState] = useState<AuthState>({ session: null, loading: true, role: null, accessLoading: true })
  useEffect(() => {
    if (!supabase) { setState({ session: null, loading: false, role: null, accessLoading: false }); return }
    let alive = true
    let receivedAuthEvent = false
    const { data: { subscription } } = supabase.auth.onAuthStateChange((_event, session) => {
      receivedAuthEvent = true
      setState((current) => {
        if (!session) return { session: null, loading: false, role: null, accessLoading: false }
        if (current.session?.user.id === session.user.id) return { ...current, session, loading: false }
        return { session, loading: false, role: null, accessLoading: true }
      })
    })
    void supabase.auth.getSession()
      .then(({ data, error }) => {
        if (alive && !receivedAuthEvent) setState({ session: error ? null : data.session, loading: false, role: null, accessLoading: !error && Boolean(data.session) })
      })
      .catch(() => {
        if (alive && !receivedAuthEvent) setState({ session: null, loading: false, role: null, accessLoading: false })
      })
    return () => { alive = false; subscription.unsubscribe() }
  }, [])

  // End an authenticated app session after ten minutes without user activity.
  useEffect(() => {
    if (!state.session || !supabase) return
    const client = supabase
    let timer: ReturnType<typeof setTimeout>
    let endingSession = false
    const idleLimit = 10 * 60 * 1000
    let lastActivityAt = Date.now()
    const checkIdleExpiry = () => {
      clearTimeout(timer)
      const remaining = idleLimit - (Date.now() - lastActivityAt)
      if (remaining <= 0 && !endingSession) {
        endingSession = true
        void client.auth.signOut()
        return
      }
      if (!endingSession) timer = setTimeout(checkIdleExpiry, remaining)
    }
    const recordActivity = () => { lastActivityAt = Date.now(); checkIdleExpiry() }
    const activityEvents: (keyof WindowEventMap)[] = ['pointerdown', 'keydown', 'scroll', 'touchstart']
    const onVisibilityChange = () => { if (!document.hidden) checkIdleExpiry() }
    activityEvents.forEach((event) => window.addEventListener(event, recordActivity, { passive: true }))
    document.addEventListener('visibilitychange', onVisibilityChange)
    window.addEventListener('focus', checkIdleExpiry)
    checkIdleExpiry()
    return () => {
      clearTimeout(timer)
      activityEvents.forEach((event) => window.removeEventListener(event, recordActivity))
      document.removeEventListener('visibilitychange', onVisibilityChange)
      window.removeEventListener('focus', checkIdleExpiry)
    }
  }, [state.session?.user.id])

  useEffect(() => {
    if (!state.session || !supabase) return
    const client = supabase
    let alive = true
    void Promise.resolve(client.from('profiles').select('role').eq('id', state.session.user.id).maybeSingle())
      .then(({ data }) => {
        if (alive) setState((current) => ({ ...current, role: data?.role ?? null, accessLoading: false }))
      })
      .catch(() => {
        if (alive) setState((current) => ({ ...current, role: null, accessLoading: false }))
      })
    return () => { alive = false }
  }, [state.session?.user.id])
  return <AuthContext.Provider value={state}>{children}</AuthContext.Provider>
}

export const useAuth = () => useContext(AuthContext)
