
import { createContext, useContext, useEffect, useState } from 'react'

const AuthContext = createContext(null)
const API =
  import.meta.env.VITE_API_URL || "http://localhost:5000/api";

export function AuthProvider({ children }) {
  const [user, setUser] = useState(() => {
    try {
      return JSON.parse(localStorage.getItem('krikbuzz_user')) || null
    } catch {
      return null
    }
  })

  const [token, setToken] = useState(
    () => localStorage.getItem('krikbuzz_token') || ''
  )

  const [loading, setLoading] = useState(true)

  useEffect(() => {
    if (!token) {
      setUser(null)
      localStorage.removeItem('krikbuzz_user')
    }
    setLoading(false)
  }, [token])

  async function login(email, password) {
    const response = await fetch(`${API}/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email, password }),
    })

    const data = await response.json()

    if (!response.ok) {
      throw new Error(data.message || 'Login failed')
    }

    if (!data.token || !data.user) {
      throw new Error('Invalid login response from server')
    }

    localStorage.setItem('krikbuzz_token', data.token)
    localStorage.setItem('krikbuzz_user', JSON.stringify(data.user))

    setToken(data.token)
    setUser(data.user)

    return data.user
  }

  async function signup(name, email, password) {
    const response = await fetch(`${API}/auth/signup`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ name, email, password }),
    })

    const data = await response.json()

    if (!response.ok) {
      throw new Error(data.message || 'Signup failed')
    }

    if (!data.token || !data.user) {
      throw new Error('Invalid signup response from server')
    }

    localStorage.setItem('krikbuzz_token', data.token)
    localStorage.setItem('krikbuzz_user', JSON.stringify(data.user))

    setToken(data.token)
    setUser(data.user)

    return data.user
  }

  function logout() {
    localStorage.removeItem('krikbuzz_token')
    localStorage.removeItem('krikbuzz_user')
    localStorage.removeItem('token')

    setToken('')
    setUser(null)
  }

  return (
    <AuthContext.Provider
      value={{ user, token, loading, login, signup, logout, isAuthenticated: !!token }}
    >
      {children}
    </AuthContext.Provider>
  )
}

export function useAuth() {
  return useContext(AuthContext)
}
