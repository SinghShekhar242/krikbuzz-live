import prisma from '../config/database.js'

export const getTeams = async (req, res) => {
  try {
    const teams = await prisma.team.findMany({
      include: {
        _count: {
          select: { players: true },
        },
      },
      orderBy: { name: 'asc' },
    })

    res.json({ teams })
  } catch (error) {
    console.error('Get teams error:', error)
    res.status(500).json({ message: 'Failed to fetch teams' })
  }
}

export const getTeamById = async (req, res) => {
  try {
    const team = await prisma.team.findUnique({
      where: { id: req.params.teamId },
      include: { players: true },
    })

    if (!team) {
      return res.status(404).json({ message: 'Team not found' })
    }

    res.json({ team })
  } catch (error) {
    console.error('Get team error:', error)
    res.status(500).json({ message: 'Failed to fetch team' })
  }
}

export const getPlayers = async (req, res) => {
  try {
    const players = await prisma.player.findMany({
      where: { teamId: req.params.teamId },
      orderBy: { name: 'asc' },
    })

    res.json({ players })
  } catch (error) {
    console.error('Get players error:', error)
    res.status(500).json({ message: 'Failed to fetch players' })
  }
}

export const getPlayerById = async (req, res) => {
  try {
    const player = await prisma.player.findUnique({
      where: { id: req.params.playerId },
      include: { team: true },
    })

    if (!player) {
      return res.status(404).json({ message: 'Player not found' })
    }

    res.json({ player })
  } catch (error) {
    console.error('Get player error:', error)
    res.status(500).json({ message: 'Failed to fetch player' })
  }
}