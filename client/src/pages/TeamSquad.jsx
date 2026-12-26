
import { useEffect, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import './TeamSquad.css'

const API =
  import.meta.env.VITE_API_URL || "http://localhost:5000/api";

function TeamSquad() {
  const { teamId } = useParams()
  const [team, setTeam] = useState(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  useEffect(() => {
    let active = true

    async function fetchTeam() {
      try {
        const response = await fetch(`${API}/teams/${teamId}`)

        if (!response.ok) {
          throw new Error('Unable to load team details')
        }

        const data = await response.json()

        if (active) {
          setTeam(data.team)
        }
      } catch (err) {
        if (active) setError(err.message)
      } finally {
        if (active) setLoading(false)
      }
    }

    fetchTeam()

    return () => {
      active = false
    }
  }, [teamId])

  if (loading) {
    return <div className="team-squad-page">Loading team...</div>
  }

  if (error || !team) {
    return (
      <div className="team-squad-page">
        <Link to="/squads">← Back to Squads</Link>
        <p>{error || 'Team not found'}</p>
      </div>
    )
  }

  const roleOrder = [
    'BATSMAN',
    'WICKET_KEEPER',
    'ALL_ROUNDER',
    'BOWLER',
  ]

  const roleLabels = {
    BATSMAN: 'Batters',
    WICKET_KEEPER: 'Wicket Keepers',
    ALL_ROUNDER: 'All Rounders',
    BOWLER: 'Bowlers',
  }

  return (
    <div className="team-squad-page">
      <Link to="/squads" className="team-back-link">
        ← All Teams
      </Link>

      <header className="team-squad-header">
        <span className="team-squad-kicker">KRIKBUZZ LIVE · SQUADS</span>
        <h1>{team.name}</h1>
        <p>
          {team.country || 'Cricket Team'} · {team.players.length} Players
        </p>
      </header>

      {team.players.length === 0 ? (
        <div className="team-empty">
          No players have been added to this squad yet.
        </div>
      ) : (
        roleOrder.map(role => {
          const players = team.players.filter(
            player => player.role === role
          )

          if (!players.length) return null

          return (
            <section className="player-group" key={role}>
              <div className="player-group-heading">
                <h2>{roleLabels[role]}</h2>
                <span>{players.length} Players</span>
              </div>

              <div className="players-grid">
                {players.map(player => (
                  <Link
                    to={`/players/${player.id}`}
                    className="player-card"
                    key={player.id}
                  >
                    <div className="player-avatar">
                      {player.image ? (
                        <img src={player.image} alt={player.name} />
                      ) : (
                        <span>🏏</span>
                      )}
                    </div>

                    <div className="player-card-info">
                      <h3>{player.name}</h3>
                      <p>{roleLabels[player.role]}</p>
                      {player.jerseyNumber != null && (
                        <span>Jersey #{player.jerseyNumber}</span>
                      )}
                    </div>

                    <span className="player-card-arrow">↗</span>
                  </Link>
                ))}
              </div>
            </section>
          )
        })
      )}
    </div>
  )
}

export default TeamSquad
