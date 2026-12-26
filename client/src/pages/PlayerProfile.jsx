
import { useEffect, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import './PlayerProfile.css'

const API =
  import.meta.env.VITE_API_URL || "http://localhost:5000/api";

const roleLabels = {
  BATSMAN: 'Batter',
  BOWLER: 'Bowler',
  ALL_ROUNDER: 'All Rounder',
  WICKET_KEEPER: 'Wicket Keeper',
}

function PlayerProfile() {
  const { playerId } = useParams()
  const [player, setPlayer] = useState(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  useEffect(() => {
    let active = true

    async function fetchPlayer() {
      try {
        const response = await fetch(
          `${API}/teams/players/${playerId}`
        )

        if (!response.ok) {
          throw new Error('Unable to load player profile')
        }

        const data = await response.json()

        if (active) {
          setPlayer(data.player)
        }
      } catch (err) {
        if (active) setError(err.message)
      } finally {
        if (active) setLoading(false)
      }
    }

    fetchPlayer()

    return () => {
      active = false
    }
  }, [playerId])

  if (loading) {
    return <div className="player-profile-page">Loading player...</div>
  }

  if (error || !player) {
    return (
      <div className="player-profile-page">
        <Link to="/squads">← Back to Squads</Link>
        <p>{error || 'Player not found'}</p>
      </div>
    )
  }

  return (
    <div className="player-profile-page">
      <Link
        to={`/squads/${player.teamId}`}
        className="profile-back-link"
      >
        ← Back to {player.team.name}
      </Link>

      <section className="player-profile-card">
        <div className="profile-image">
          {player.image ? (
            <img src={player.image} alt={player.name} />
          ) : (
            <span>🏏</span>
          )}
        </div>

        <div className="profile-details">
          <span className="profile-kicker">
            KRIKBUZZ LIVE · PLAYER PROFILE
          </span>

          <h1>{player.name}</h1>

          <p className="profile-role">
            {roleLabels[player.role] || player.role}
          </p>

          <h2>{player.team.name}</h2>

          {player.nationality && (
            <p className="profile-nationality">
              {player.nationality}
            </p>
          )}
        </div>

        {player.jerseyNumber != null && (
          <div className="profile-jersey">
            <span>JERSEY</span>
            <strong>#{player.jerseyNumber}</strong>
          </div>
        )}
      </section>

      <section className="profile-information">
        <h2>Player Information</h2>

        <div className="profile-info-grid">
          <div className="profile-info-item">
            <span>Role</span>
            <strong>{roleLabels[player.role] || player.role}</strong>
          </div>

          <div className="profile-info-item">
            <span>Team</span>
            <strong>{player.team.name}</strong>
          </div>

          <div className="profile-info-item">
            <span>Nationality</span>
            <strong>{player.nationality || 'Not available'}</strong>
          </div>

          <div className="profile-info-item">
            <span>Batting Style</span>
            <strong>{player.battingStyle || 'Not available'}</strong>
          </div>

          <div className="profile-info-item">
            <span>Bowling Style</span>
            <strong>{player.bowlingStyle || 'Not available'}</strong>
          </div>

          <div className="profile-info-item">
            <span>Jersey Number</span>
            <strong>
              {player.jerseyNumber ?? 'Not available'}
            </strong>
          </div>
        </div>
      </section>
    </div>
  )
}

export default PlayerProfile
