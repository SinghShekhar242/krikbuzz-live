import prisma from "../config/database.js";
import {
  createPrediction,
  getLeaderboard,
} from "../services/predictionService.js";

export const submitPrediction = async (req, res) => {
  try {
    const { matchId, bucket } = req.body;

    if (!matchId || !bucket) {
      return res.status(400).json({
        message: "matchId and bucket are required",
      });
    }

    const prediction = await createPrediction({
      userId: req.user.id,
      matchId,
      bucket,
    });

    return res.status(201).json({
      message: "Prediction submitted",
      prediction,
    });
  } catch (error) {
    const clientErrors = [
      "Invalid prediction bucket",
      "Predictions are only available for live matches",
      "There is no active innings for this match",
      "There are no more overs available for predictions",
    ];

    return res.status(clientErrors.includes(error.message) ? 400 : 500).json({
      message: error.message || "Unable to submit prediction",
    });
  }
};

export const getMyPredictions = async (req, res) => {
  try {
    const predictions = await prisma.prediction.findMany({
      where: { userId: req.user.id },
      include: {
        match: {
          select: {
            id: true,
            teamA: true,
            teamB: true,
            format: true,
            status: true,
          },
        },
      },
      orderBy: { createdAt: "desc" },
    });

    return res.json({ predictions });
  } catch (error) {
    console.error("Get predictions error:", error);
    return res.status(500).json({
      message: "Unable to fetch predictions",
    });
  }
};

export const getLeaderboardData = async (req, res) => {
  try {
    const leaderboard = await getLeaderboard();
    return res.json({ leaderboard });
  } catch (error) {
    console.error("Leaderboard error:", error);
    return res.status(500).json({
      message: "Unable to fetch leaderboard",
    });
  }
};