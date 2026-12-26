
import { useEffect, useMemo, useState } from 'react'
import {
  useNavigate,
  Routes,
  Route,
} from 'react-router-dom'

import socket from './socket'
import './App.css'
import MatchDetails from './pages/MatchDetails'
import Squads from './pages/Squads'
import TeamSquad from './pages/TeamSquad'
import PlayerProfile from './pages/PlayerProfile'
import Login from './pages/Login'
import Signup from './pages/Signup'
import { useAuth } from './context/AuthContext'

const API =
  import.meta.env.VITE_API_URL || "http://localhost:5000/api";

const navigation = [
  ['Fixtures', '#fixtures'],
  ['Squads', '/squads'],
  ['News', '#news'],
  ['Press Release', '#news'],
  ['Gallery', '#gallery'],
  ['About Us', '#about'],
]

// Country flags for international teams.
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

// Franchise team badges.
const franchiseTeams = {
  'Mumbai Tigers': {
    logo: '🐯',
    className: 'tigers',
  },
  'Chennai Kings': {
    logo: '🦁',
    className: 'kings',
  },
  'Mumbai Strikers': {
    logo: '⚡',
    className: 'strikers',
  },
  'Delhi Warriors': {
    logo: '🛡️',
    className: 'warriors',
  },
}

function TeamIdentity({ team, featured = false }) {
  const countryCode = countryCodes[team]
  const franchise = franchiseTeams[team]

  if (countryCode) {
    return (
      <img
        className={`team-flag ${featured ? 'featured-flag' : ''}`}
        src={`https://flagcdn.com/w80/${countryCode}.png`}
        alt={`${team} flag`}
        loading="lazy"
      />
    )
  }

  if (franchise) {
    return (
      <div
        className={`team-crest ${franchise.className} ${
          featured ? 'featured-crest' : ''
        }`}
        title={team}
        aria-label={`${team} logo`}
      >
        <span>{franchise.logo}</span>
      </div>
    )
  }

  return (
    <div className="team-crest default-crest">
      <span>🏏</span>
    </div>
  )
}

function App() {
  const navigate = useNavigate()

  const { user, logout } = useAuth()

  const [matches, setMatches] = useState([])
  const [selectedMatch, setSelectedMatch] = useState(null)
  const [balls, setBalls] = useState([])
  const [matchTab, setMatchTab] = useState('LIVE')
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  // Fetch matches when the website loads.
  useEffect(() => {
    let active = true

    async function fetchMatches() {
      try {
        const response = await fetch(`${API}/matches`)

        if (!response.ok) {
          throw new Error('API request failed')
        }

        const data = await response.json()

        if (!active) return

        const matchList = Array.isArray(data)
          ? data
          : data.matches || []

        setMatches(matchList)

        setSelectedMatch(current => {
          if (current && matchList.some(match => match.id === current.id)) {
            return matchList.find(match => match.id === current.id)
          }

          return (
            matchList.find(match => match.status === 'LIVE') ||
            matchList[0] ||
            null
          )
        })

        setError('')
      } catch {
        if (active) {
          setError(
            'Could not connect to the match server. Make sure your backend is running.'
          )
        }
      } finally {
        if (active) setLoading(false)
      }
    }

    fetchMatches()

    return () => {
      active = false
    }
  }, [])

  // Connect to Socket.IO and receive live match updates.
  useEffect(() => {
    function handleConnect() {
      console.log('Connected to Krikbuzz WebSocket:', socket.id)

      if (selectedMatch?.id) {
        socket.emit('match:join', selectedMatch.id)
      }
    }

    function handleDisconnect(reason) {
      console.log('WebSocket disconnected:', reason)
    }

    function handleMatchUpdate(update) {
      if (!update?.matchId) return

      setMatches(current =>
        current.map(match =>
          match.id === update.matchId
            ? {
                ...match,
                scoreboard: update.scoreboard || match.scoreboard,
                status: update.matchCompleted
                  ? 'COMPLETED'
                  : match.status,
              }
            : match
        )
      )

      setSelectedMatch(current =>
        current?.id === update.matchId
          ? {
              ...current,
              scoreboard: update.scoreboard || current.scoreboard,
              status: update.matchCompleted
                ? 'COMPLETED'
                : current.status,
            }
          : current
      )

      if (update.ball) {
        setBalls(current => {
          if (current.some(ball => ball.id === update.ball.id)) {
            return current
          }

          return [...current, update.ball]
        })
      }
    }

    function handleMatchesUpdate(update) {
      if (!update?.matchId) return

      setMatches(current =>
        current.map(match =>
          match.id === update.matchId
            ? {
                ...match,
                scoreboard: update.scoreboard || match.scoreboard,
                status: update.matchCompleted
                  ? 'COMPLETED'
                  : match.status,
              }
            : match
        )
      )
    }

    socket.on('connect', handleConnect)
    socket.on('disconnect', handleDisconnect)
    socket.on('match:update', handleMatchUpdate)
    socket.on('matches:update', handleMatchesUpdate)

    if (socket.connected) {
      handleConnect()
    }

    return () => {
      socket.off('connect', handleConnect)
      socket.off('disconnect', handleDisconnect)
      socket.off('match:update', handleMatchUpdate)
      socket.off('matches:update', handleMatchesUpdate)
    }
  }, [selectedMatch?.id])

  // Join the selected match room.
  useEffect(() => {
    if (!selectedMatch?.id) return

    const matchId = selectedMatch.id

    if (socket.connected) {
      socket.emit('match:join', matchId)
    }

    return () => {
      if (socket.connected) {
        socket.emit('match:leave', matchId)
      }
    }
  }, [selectedMatch?.id])

  // Fetch existing ball history.
  useEffect(() => {
    if (!selectedMatch?.id) {
      setBalls([])
      return
    }

    let active = true

    async function fetchBalls() {
      try {
        const response = await fetch(
          `${API}/matches/${selectedMatch.id}/balls`
        )

        if (!response.ok) {
          throw new Error('Ball feed unavailable')
        }

        const data = await response.json()

        if (active) {
          setBalls(data.balls || [])
        }
      } catch {
        if (active) setBalls([])
      }
    }

    setBalls([])
    fetchBalls()

    return () => {
      active = false
    }
  }, [selectedMatch?.id])

  // Filter matches according to the selected tab.
  const visibleMatches = useMemo(() => {
    if (matchTab === 'LIVE') {
      return matches.filter(match => match.status === 'LIVE')
    }

    if (matchTab === 'UPCOMING') {
      return matches.filter(match => match.status === 'UPCOMING')
    }

    return matches.filter(match => match.status === 'COMPLETED')
  }, [matches, matchTab])

  const latestBalls = [...balls].reverse().slice(0, 8)

  function scrollCarousel(direction) {
    const carousel = document.getElementById('match-carousel')

    if (carousel) {
      carousel.scrollBy({
        left: direction * 340,
        behavior: 'smooth',
      })
    }
  }

  function getBallLabel(ball) {
    if (ball.wickets > 0) return 'W'
    if (ball.extraType === 'WIDE') return 'WD'
    if (ball.extraType === 'NO_BALL') return 'NB'

    return ball.runs
  }

  function getBallStyle(ball) {
    if (ball.wickets > 0) return 'ball-wicket'
    if (ball.runs === 6) return 'ball-six'
    if (ball.runs === 4) return 'ball-four'

    return ''
  }

  function getScore(match) {
    if (!match || match.status === 'UPCOMING') {
      return 'Match upcoming'
    }

    const scoreboard = match.scoreboard

    if (!scoreboard) {
      return 'Score unavailable'
    }

    return `${scoreboard.runs ?? 0}/${scoreboard.wickets ?? 0} (${scoreboard.overs ?? '0.0'})`
  }

  // Match cards now navigate to their dedicated pages.
  function MatchCard({ match }) {
    const active = selectedMatch?.id === match.id

    return (
      <button
        className={`fixture-card ${active ? 'fixture-selected' : ''}`}
        onClick={() => navigate(`/matches/${match.id}`)}
      >
        <div className="fixture-card-top">
          <span>{match.format} CRICKET</span>

          <span className={`fixture-status ${(match.status || '').toLowerCase()}`}>
            {match.status === 'LIVE' ? '● LIVE' : match.status}
          </span>
        </div>

        <div className="fixture-teams">
          <div className="fixture-team">
            <TeamIdentity team={match.teamA} />
            <strong>{match.teamA}</strong>
          </div>

          <div className="fixture-team">
            <TeamIdentity team={match.teamB} />
            <strong>{match.teamB}</strong>
          </div>
        </div>

        <div className="fixture-score">
          {getScore(match)}
        </div>

        {match.status === 'COMPLETED' && (
          <div className="fixture-result">
            {match.resultSummary ||
              (match.winnerTeam
                ? `${match.winnerTeam} won`
                : 'Match completed')}
          </div>
        )}

        <div className="fixture-card-bottom">
          <span>
            {match.status === 'COMPLETED'
              ? 'FULL TIME'
              : match.status === 'LIVE'
                ? 'FOLLOW MATCH'
                : 'VIEW FIXTURE'}
          </span>

          <span>↗</span>
        </div>
      </button>
    )
  }

  // Homepage content.
  function HomePage() {
    return (
      <div className="site-shell">
       
<header className="site-header">
  <a className="site-logo" href="#home" aria-label="Krikbuzz home">
    <span className="logo-mark">K</span>
    <span className="logo-name">
      KRIK<span>BUZZ</span>
    </span>
  </a>

  <nav className="main-nav">
    {navigation.map(([label, href]) => (
      <a
        href={href}
        key={label}
        onClick={href.startsWith('/') ? (e) => {
          e.preventDefault()
          navigate(href)
        } : undefined}
      >
        {label}
      </a>
    ))}
  </nav>

  <div className="header-action">
    {user ? (
      <>
        <span>Welcome, {user.name}</span>
        <button onClick={logout}>Logout</button>
      </>
    ) : (
      <>
        <button onClick={() => navigate('/login')}>Login</button>
        <button onClick={() => navigate('/signup')}>Sign up</button>
      </>
    )}
  </div>
</header>


        <main id="home">
          {error && <div className="api-error">{error}</div>}

          {/* Match carousel */}
          <section className="fixtures-strip" id="fixtures">
            <div className="fixture-tabs">
              {['LIVE', 'UPCOMING', 'RESULTS'].map(tab => (
                <button
                  key={tab}
                  className={matchTab === tab ? 'active' : ''}
                  onClick={() => setMatchTab(tab)}
                >
                  {tab}

                  {tab === 'LIVE' &&
                    matches.some(match => match.status === 'LIVE') && (
                      <span className="tab-live-dot" />
                    )}
                </button>
              ))}
            </div>

            <div className="carousel-wrap">
              <button
                className="carousel-arrow left"
                onClick={() => scrollCarousel(-1)}
                aria-label="Previous matches"
              >
                ‹
              </button>

              <div className="match-carousel" id="match-carousel">
                {loading ? (
                  <div className="carousel-message">
                    Loading matches...
                  </div>
                ) : visibleMatches.length ? (
                  visibleMatches.map(match => (
                    <MatchCard key={match.id} match={match} />
                  ))
                ) : (
                  <div className="carousel-message">
                    No {matchTab.toLowerCase()} matches available.
                  </div>
                )}
              </div>

              <button
                className="carousel-arrow right"
                onClick={() => scrollCarousel(1)}
                aria-label="Next matches"
              >
                ›
              </button>
            </div>
          </section>

          {/* Hero banner - existing CSS background image */}
          <section className="hero-banner">
            <div className="hero-shade" />

            <div className="hero-content">
              <p className="hero-kicker">WELCOME TO KRIKBUZZ LIVE</p>

              <h1>
                Every moment.
                <br />
                <span>Every boundary.</span>
              </h1>

              <p className="hero-description">
                Your home for live cricket scores, match updates and everything
                happening on the field.
              </p>

              <a href="#fixtures" className="hero-button">
                EXPLORE MATCHES <span>→</span>
              </a>
            </div>

            <div className="hero-caption">THE HOME OF CRICKET</div>

            <div className="hero-pagination">
              <span />
              <i />
              <i />
              <i />
            </div>
          </section>

          {/* Quick navigation */}
          <section className="quick-links" aria-label="Explore Krikbuzz">
            <a href="#fixtures">
              <span className="quick-icon">◉</span>
              <span>FIXTURES</span>
            </a>

            <a href="#tournaments">
              <span className="quick-icon">♜</span>
              <span>TOURNAMENTS</span>
            </a>

            <a href="#squads">
              <span className="quick-icon">♟</span>
              <span>PLAYERS</span>
            </a>

            <a href="#gallery">
              <span className="quick-icon">▧</span>
              <span>GALLERY</span>
            </a>

            <a href="#news">
              <span className="quick-icon">▤</span>
              <span>NEWS</span>
            </a>
          </section>

          {/* Featured match centre */}
          <section className="content-section" id="scoreboard">
            <div className="content-heading">
              <div>
                <p className="section-kicker">MATCH CENTRE</p>

                <h2>
                  {selectedMatch
                    ? `${selectedMatch.teamA} vs ${selectedMatch.teamB}`
                    : 'Match centre'}
                </h2>
              </div>

              {selectedMatch && (
                <span
                  className={`large-status ${(
                    selectedMatch.status || ''
                  ).toLowerCase()}`}
                >
                  {selectedMatch.status}
                </span>
              )}
            </div>

            {selectedMatch ? (
              <div className="featured-score">
                <div className="featured-team">
                  <TeamIdentity team={selectedMatch.teamA} featured />
                  <h3>{selectedMatch.teamA}</h3>
                </div>

                <div className="featured-score-main">
                  <strong>
                    {selectedMatch.scoreboard
                      ? `${selectedMatch.scoreboard.runs}/${selectedMatch.scoreboard.wickets}`
                      : '—'}
                  </strong>

                  <span>
                    {selectedMatch.scoreboard?.overs ?? '—'} OVERS
                  </span>

                  <small>
                    RUN RATE {selectedMatch.scoreboard?.runRate ?? '—'}
                  </small>

                  {selectedMatch.resultSummary && (
                    <p>{selectedMatch.resultSummary}</p>
                  )}
                </div>

                <div className="featured-team">
                  <TeamIdentity team={selectedMatch.teamB} featured />
                  <h3>{selectedMatch.teamB}</h3>
                </div>
              </div>
            ) : (
              <p className="empty-copy">
                Select a match to see its score.
              </p>
            )}

            <div className="commentary-heading">
              <h3>Ball-by-ball updates</h3>
              <span>Latest deliveries</span>
            </div>

            <div className="commentary-list">
              {latestBalls.length ? (
                latestBalls.map(ball => (
                  <div className="commentary-row" key={ball.id}>
                    <span className="commentary-over">
                      {ball.overNumber}.{ball.ballNumber}
                    </span>

                    <span
                      className={`commentary-ball ${getBallStyle(ball)}`}
                    >
                      {getBallLabel(ball)}
                    </span>

                    <div>
                      <strong>
                        {ball.wickets > 0
                          ? `WICKET! ${
                              ball.dismissedPlayer ||
                              ball.batsman ||
                              'Batter'
                            } dismissed`
                          : ball.commentary ||
                            `${ball.batsman || 'Batter'} — ${ball.runs} run(s)`}
                      </strong>

                      <small>
                        {ball.bowler || 'Bowler'} ·{' '}
                        {ball.batsman || 'Batter'}
                      </small>
                    </div>
                  </div>
                ))
              ) : (
                <p className="empty-copy">
                  No ball updates available for this match.
                </p>
              )}
            </div>
          </section>

          {/* News section */}
          <section className="content-section editorial-section" id="news">
            <div className="content-heading">
              <div>
                <p className="section-kicker">AROUND THE GAME</p>
                <h2>Latest from Krikbuzz</h2>
              </div>
            </div>

            <div className="editorial-grid">
              <article className="editorial-card editorial-main">
                <div className="editorial-art cricket-art-one">
                  <span>🏏</span>
                </div>

                <div className="editorial-copy">
                  <span>FEATURED · KRIKBUZZ</span>
                  <h3>Follow every moment of the game</h3>
                  <p>
                    Live scores, match coverage and cricket updates — all in
                    one place.
                  </p>
                </div>
              </article>

              <article className="editorial-card">
                <div className="editorial-art cricket-art-two">
                  <span>🏆</span>
                </div>

                <div className="editorial-copy">
                  <span>TOURNAMENTS</span>
                  <h3>Follow the competition</h3>
                  <p>Stay close to the action.</p>
                </div>
              </article>

              <article className="editorial-card">
                <div className="editorial-art cricket-art-three">
                  <span>🎯</span>
                </div>

                <div className="editorial-copy">
                  <span>MATCH CENTRE</span>
                  <h3>Every delivery matters</h3>
                  <p>Track the game ball by ball.</p>
                </div>
              </article>
            </div>
          </section>

          {/* Lower navigation */}
          <section className="quick-links lower-links" id="tournaments">
            <a href="#fixtures">
              <span className="quick-icon">◷</span>
              <span>FIXTURES</span>
            </a>

            <a href="#tournaments">
              <span className="quick-icon">♜</span>
              <span>TOURNAMENTS</span>
            </a>

            <a href="#squads">
              <span className="quick-icon">♟</span>
              <span>PLAYERS</span>
            </a>

            <a href="#gallery">
              <span className="quick-icon">▧</span>
              <span>STADIUMS & GALLERY</span>
            </a>
          </section>

          <div id="squads" />
          <div id="gallery" />
        </main>

        {/* Footer */}
        <footer className="site-footer" id="about">
          <div className="footer-main">
            <div>
              <a className="site-logo footer-logo" href="#home">
                <span className="logo-mark">K</span>

                <span className="logo-name">
                  KRIK<span>BUZZ</span>
                </span>
              </a>

              <p>
                Your home for cricket. Follow the game, one delivery at a time.
              </p>
            </div>

            <div className="footer-column">
              <h4>EXPLORE</h4>
              <a href="#fixtures">Fixtures</a>
              <a href="#scoreboard">Live scores</a>
              <a href="#news">News</a>
            </div>

            <div className="footer-column">
              <h4>ABOUT</h4>
              <a href="#about">About Krikbuzz</a>
              <a href="#about">Contact</a>
              <a href="#about">Developer</a>
            </div>
          </div>

          <div className="footer-bottom">
            <span>
              © {new Date().getFullYear()} Krikbuzz Live. All rights reserved.
            </span>

            <span>MADE FOR THE LOVE OF CRICKET</span>
          </div>
        </footer>
      </div>
    )
  }

  return  (
  <Routes>
    <Route path="/" element={<HomePage />} />
    <Route path="/matches/:id" element={<MatchDetails />} />
    <Route path="/squads" element={<Squads />} />
    <Route path="/squads/:teamId" element={<TeamSquad />} />
    <Route path="/players/:playerId" element={<PlayerProfile />} />
    <Route path="/login" element={<Login />} />
    <Route path="/signup" element={<Signup />} />
  </Routes>
)
}

export default App
