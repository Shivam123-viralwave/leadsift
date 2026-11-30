import { createContext, useContext, useEffect, useState, type ReactNode } from 'react'
import { api, getToken, setToken } from './api'

export type User = { id: number; name: string; email: string; company: string; offer: string; signature: string; createdAt?: string }
type Ctx = { user: User | null; loading: boolean; signIn: (path: 'login' | 'register', body: Record<string, string>) => Promise<void>; signOut: () => void; refresh: () => Promise<void>; setUser: (u: User) => void }
const AuthCtx = createContext<Ctx | null>(null)

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null)
  const [loading, setLoading] = useState(!!getToken())
  useEffect(() => {
    if (!getToken()) return
    api<{ user: User }>('/auth/me').then((d) => setUser(d.user)).catch(() => setToken(null)).finally(() => setLoading(false))
  }, [])
  const signIn: Ctx['signIn'] = async (path, body) => {
    const d = await api<{ token: string; user: User }>(`/auth/${path}`, { method: 'POST', body })
    setToken(d.token); setUser(d.user)
  }
  const refresh = async () => { try { const d = await api<{ user: User }>('/auth/me'); setUser(d.user) } catch { /* keep current state */ } }
  return <AuthCtx.Provider value={{ user, loading, signIn, signOut: () => { setToken(null); setUser(null) }, refresh, setUser }}>{children}</AuthCtx.Provider>
}
export const useAuth = () => useContext(AuthCtx)!
