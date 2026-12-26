
import { useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { useAuth } from '../context/AuthContext'
import './Auth.css'

export default function Login() {
  const { login } = useAuth()
  const navigate = useNavigate()

  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useState('')
  const [submitting, setSubmitting] = useState(false)

  async function handleSubmit(e) {
    e.preventDefault()
    setError('')
    setSubmitting(true)

    try {
      await login(email, password)
      navigate('/')
    } catch (err) {
      setError(err.message)
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <main className="auth-page">
      <div className="auth-container">

        <Link to="/" className="auth-logo">
          <span className="auth-logo-mark">K</span>
          <span>KRIK<span>BUZZ</span></span>
        </Link>

        <section className="auth-card">
          <p className="auth-kicker">WELCOME BACK</p>

          <h1>Login to Krikbuzz</h1>

          <p className="auth-description">
            Sign in to predict, chat and follow every moment of the game.
          </p>

          <form className="auth-form" onSubmit={handleSubmit}>
            <label>Email address</label>
            <input
              type="email"
              placeholder="Enter your email"
              value={email}
              onChange={e => setEmail(e.target.value)}
              required
            />

            <label>Password</label>
            <input
              type="password"
              placeholder="Enter your password"
              value={password}
              onChange={e => setPassword(e.target.value)}
              required
            />

            {error && <div className="auth-error">{error}</div>}

            <button
              className="auth-submit"
              type="submit"
              disabled={submitting}
            >
              {submitting ? 'LOGGING IN...' : 'LOGIN →'}
            </button>
          </form>

          <p className="auth-switch">
            Don't have an account? <Link to="/signup">Sign up</Link>
          </p>
        </section>

        <Link to="/" className="auth-back">
          ← Back to Krikbuzz
        </Link>
      </div>
    </main>
  )
}
