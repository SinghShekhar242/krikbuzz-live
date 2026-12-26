import express from 'express'
import {
  getTeams,
  getTeamById,
  getPlayers,
  getPlayerById,
} from '../controllers/teamController.js'

const router = express.Router()

router.get('/', getTeams)
router.get('/players/:playerId', getPlayerById)
router.get('/:teamId/players', getPlayers)
router.get('/:teamId', getTeamById)

export default router