
import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import './Squads.css'

const API =
  import.meta.env.VITE_API_URL || "http://localhost:5000/api";

function Squads() {
  const [teams, setTeams] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  useEffect(() => {
    async function fetchTeams() {
      try {
        const response = await fetch(`${API}/teams`)

        if (!response.ok) {
          throw new Error('Unable to fetch teams')
        }

        const data = await response.json()
        setTeams(data.teams || [])
      } catch (err) {
        setError(err.message || 'Something went wrong')
      } finally {
        setLoading(false)
      }
    }

    fetchTeams()
  }, [])

  return (
    <div className="squads-page">
      <header className="squads-header">
        <Link to="/" className="squads-back">
          ← Back to Home
        </Link>

        <p className="squads-kicker">KRIKBUZZ LIVE · TEAMS</p>
        <h1>Team Squads</h1>
        <p className="squads-subtitle">
          Explore teams, discover players and get to know the squad.
        </p>
      </header>

      {loading && <p className="squads-message">Loading teams...</p>}

      {error && <p className="squads-message">{error}</p>}

      {!loading && !error && teams.length === 0 && (
        <p className="squads-message">
          No teams have been added yet.
        </p>
      )}

      <section className="squads-grid">
        {teams.map(team => (
          <Link
            to={`/squads/${team.id}`}
            className="squad-card"
            key={team.id}
          >
            <div className="squad-card-icon">🏏</div>

            <div className="squad-card-info">
              <h2>{team.name}</h2>
              <span>{team.shortName}</span>
              {team.country && <p>{team.country}</p>}
            </div>

            <div className="squad-card-bottom">
              <span>
                {team._count?.players ?? 0} Players
              </span>
              <span className="squad-arrow">↗</span>
            </div>
          </Link>
        ))}
      </section>
    </div>
  )
}

export default Squads
