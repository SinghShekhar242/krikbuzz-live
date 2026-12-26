
import { useEffect, useState } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import socket from '../socket'
import './MatchDetails.css'
import MatchEngagement from "../components/MatchEngagement";

const API =
  import.meta.env.VITE_API_URL || "http://localhost:5000/api";


const countryCodes = {
  India: 'in',
  Australia: 'au',
  England: 'gb-eng',
  Pakistan: 'pk',
  Nepal: 'np',
  Bangladesh: 'bd',
  'South Africa': 'za',
  'New Zealand': 'nz',
  'Sri Lanka': 'lk',
  Afghanistan: 'af',
  Ireland: 'ie',
  Zimbabwe: 'zw',
  Scotland: 'gb-sct',
  Netherlands: 'nl',
  Namibia: 'na',
  Oman: 'om',
  UAE: 'ae',
  Canada: 'ca',
  USA: 'us',
  Japan: 'jp',
}

const franchiseTeams = {
  'Mumbai Tigers': { logo: '🐯', className: 'tigers' },
  'Chennai Kings': { logo: '🦁', className: 'kings' },
  'Mumbai Strikers': { logo: '⚡', className: 'strikers' },
  'Delhi Warriors': { logo: '🛡️', className: 'warriors' },
}

function TeamIdentity({ team }) {
  const countryCode = countryCodes[team]
  const franchise = franchiseTeams[team]

  if (countryCode) {
    return (
      <img
        className="match-team-flag"
        src={`https://flagcdn.com/w160/${countryCode}.png`}
        alt={`${team} flag`}
      />
    )
  }

  if (franchise) {
    return (
      <div className={`match-team-crest ${franchise.className}`}>
        {franchise.logo}
      </div>
    )
  }

  return <div className="match-team-crest">🏏</div>
}


export default function MatchDetails() {
  const { id } = useParams()
  const navigate = useNavigate()

  const [match, setMatch] = useState(null)
  const [balls, setBalls] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
 const [selectedInnings, setSelectedInnings] = useState(1);
 const [showAllCommentary, setShowAllCommentary] = useState(false);

  useEffect(() => {
    let active = true

    async function loadMatch() {
      try {
        const response = await fetch(`${API}/matches/${id}`)

        if (!response.ok) {
          throw new Error('Match not found')
        }

        const data = await response.json()

        if (active) setMatch(data)
      } catch (err) {
        if (active) setError(err.message)
      } finally {
        if (active) setLoading(false)
      }
    }

    async function loadBalls() {
      try {
        const response = await fetch(`${API}/matches/${id}/balls`)
        if (!response.ok) return

        const data = await response.json()

        if (active) setBalls(data.balls || [])
      } catch (err) {
        console.error('Could not load ball feed:', err)
      }
    }

    loadMatch()
    loadBalls()

    return () => {
      active = false
    }
  }, [id])

  

  useEffect(() => {
    function joinMatch() {
      socket.emit('match:join', id)
    }

    function handleMatchUpdate(update) {
      if (update.matchId !== id) return

      setMatch(current => {
        if (!current) return current

        return {
          ...current,
          status: update.matchCompleted
            ? 'COMPLETED'
            : current.status,
          scoreboard: update.scoreboard
            ? { ...current.scoreboard, ...update.scoreboard }
            : current.scoreboard,
        }
      })

      if (update.ball) {
        setBalls(current => {
          if (current.some(ball => ball.id === update.ball.id)) {
            return current
          }

          return [...current, update.ball]
        })
      }
    }

    socket.on('connect', joinMatch)
    socket.on('match:update', handleMatchUpdate)

    if (socket.connected) joinMatch()

    return () => {
      socket.emit('match:leave', id)
      socket.off('connect', joinMatch)
      socket.off('match:update', handleMatchUpdate)
    }
  }, [id])

  if (loading) {
    return <div className="match-details-message">Loading match...</div>
  }

  if (error || !match) {
    return (
      <div className="match-details-message">
        <h2>{error || 'Match not found'}</h2>
        <button onClick={() => navigate('/')}>Back to Home</button>
      </div>
    )
  }

  const scoreboard = match.scoreboard || {}
  const inningsSummary = match.inningsSummary || []
  const selectedInningsBalls = balls.filter(
  (ball) => ball.inningsId === match.innings?.find(
    (innings) => innings.inningsNumber === selectedInnings
  )?.id
)

const latestOverNumber = selectedInningsBalls.length
  ? Math.max(...selectedInningsBalls.map(ball => ball.overNumber))
  : -1;

const visibleCommentary = showAllCommentary
  ? selectedInningsBalls
  : selectedInningsBalls.filter(
      ball => ball.overNumber === latestOverNumber
    );

  function ballLabel(ball) {
    if (ball.wickets > 0) return 'W'
    if (ball.extraType === 'WIDE') return 'WD'
    if (ball.extraType === 'NO_BALL') return 'NB'
    return ball.runs
  }

  return (
    <main className="match-details-page">
      <header className="match-details-header">
        <button onClick={() => navigate('/')}>
          ← Back to Home
        </button>
        <span>KRIKBUZZ MATCH CENTRE</span>
      </header>

      <section className="match-details-hero">
        <div className="match-details-meta">
          <span>{match.format} CRICKET</span>
          <span className={`match-details-status ${match.status.toLowerCase()}`}>
            {match.status === 'LIVE' ? '● LIVE' : match.status}
          </span>
        </div>

        <div className="match-details-teams">
          <div>
            <TeamIdentity team={match.teamA} />
            <h2>{match.teamA}</h2>
          </div>

          <strong className="match-details-vs">VS</strong>

          <div>
            <TeamIdentity team={match.teamB} />
            <h2>{match.teamB}</h2>
          </div>
        </div>

        <div className="match-details-score">
          <strong>
            {scoreboard.runs ?? 0}/{scoreboard.wickets ?? 0}
          </strong>
          <span>{scoreboard.overs ?? '0.0'} OVERS</span>
          <small>RUN RATE: {scoreboard.runRate ?? 0}</small>
        </div>

        {match.resultSummary && (
          <p className="match-details-result">{match.resultSummary}</p>
        )}
      </section>

{inningsSummary.length > 0 && (
  <section className="match-details-scorecard">
    <div className="match-details-section-heading">
      <div>
        <span>INNINGS BREAKDOWN</span>
        <h2>Match Scorecard</h2>
      </div>
      <span>{inningsSummary.length} Innings</span>
    </div>

    <div className="innings-score-list">
      {inningsSummary.map((innings) => {
        const battingTeam =
          innings.inningsNumber % 2 === 1
            ? match.teamA
            : match.teamB

        return (
          <article
            className="innings-score-card"
            key={innings.inningsNumber}
          >
            <div className="innings-score-top">
              <div>
                <span>INNINGS {innings.inningsNumber}</span>
                <h3>{battingTeam}</h3>
              </div>

              <strong>
                {innings.totalRuns}/{innings.wickets}
              </strong>
            </div>

            <div className="innings-score-details">
              <span>OVERS <strong>{innings.overs}</strong></span>
              <span>RUN RATE <strong>{innings.runRate}</strong></span>
              {innings.targetRuns != null && (
                <span>TARGET <strong>{innings.targetRuns}</strong></span>
              )}
            </div>

            <div className={`innings-status ${innings.status.toLowerCase()}`}>
              {innings.status.replace('_', ' ')}
            </div>
          </article>
        )
      })}
    </div>
  </section>
)}


      <section className="match-details-commentary">
        <div className="match-details-section-heading">
          <div>
            <span>MATCH UPDATES</span>
            <h2>Ball-by-ball commentary</h2>
          </div>
          <span>{balls.length} deliveries</span>
        </div>

        <div className="innings-tabs">
          {selectedInningsBalls.length > 0 && (
  <div className="commentary-controls">
    <span>
      {showAllCommentary
        ? "Showing all deliveries"
        : `Latest over: ${latestOverNumber + 1}`}
    </span>

    <button
      onClick={() => setShowAllCommentary(!showAllCommentary)}
    >
      {showAllCommentary
        ? "Show latest over"
        : "View all commentary"}
    </button>
  </div>
)}
  {inningsSummary.map((innings) => (
    <button
      key={innings.inningsNumber}
      className={
        selectedInnings === innings.inningsNumber ? 'active' : ''
      }
      onClick={() => setSelectedInnings(innings.inningsNumber)}
    >
      Innings {innings.inningsNumber}
      <span>
        {innings.totalRuns}/{innings.wickets}
      </span>
    </button>
  ))}
</div>

        {selectedInningsBalls.length === 0 ? (
          <p className="match-details-empty">
            No deliveries available yet.
          </p>
        ) : (
          <div className="match-details-ball-list">
            {[...visibleCommentary].reverse().map(ball => (
              <article className="match-details-ball" key={ball.id}>
                <span className="match-details-over">
                  {ball.overNumber}.{ball.ballNumber}
                </span>
                <strong className={ball.wickets > 0 ? 'wicket' : ''}>
                  {ballLabel(ball)}
                </strong>
                <span>
                  {ball.wickets > 0
                    ? `${ball.dismissedPlayer || 'Wicket'} dismissed`
                    : `${ball.batsman || 'Batsman'} — ${ball.runs} run(s)`}
                </span>
              </article>
            ))}
          </div>
        )}
      </section>
      <MatchEngagement
  matchId={id}
  status={match.status}
/>
    </main>
  )
}
