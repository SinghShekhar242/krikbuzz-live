import express from "express";
import { authenticate } from "../middleware/authMiddleware.js";
import {
  submitPrediction,
  getMyPredictions,
  getLeaderboardData,
} from "../controllers/predictionController.js";

const router = express.Router();

router.get("/leaderboard", getLeaderboardData);
router.get("/mine", authenticate, getMyPredictions);
router.post("/", authenticate, submitPrediction);

export default router;