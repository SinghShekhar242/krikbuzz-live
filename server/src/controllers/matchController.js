import {
  getAllMatches,
  getMatchById,
  getMatchBalls,
  createMatch,
  startMatch,
} from "../services/matchService.js";
import { startBallSimulator } from "../services/ballSimulator.js";


export const getMatches = async (req, res) => {
  try {
    const matches = await getAllMatches();
    res.status(200).json(matches);
  } catch (error) {
    console.error("Get matches error:", error);
    res.status(500).json({
      message: "Unable to fetch matches",
    });
  }
};
export const getSingleMatch = async (req, res) => {
  try {
    const { id } = req.params;

    const match = await getMatchById(id);

    if (!match) {
      return res.status(404).json({
        message: "Match not found",
      });
    }

    return res.status(200).json(match);
  } catch (error) {
    console.error("Get single match error:", error);

    return res.status(500).json({
      message: "Unable to fetch match",
    });
  }
};
export const getBalls = async (req, res) => {
  try {
    const { id } = req.params;
    const since = Number(req.query.since ?? 0);

    if (!Number.isSafeInteger(since) || since < 0) {
      return res.status(400).json({
        message: "since must be a non-negative integer",
      });
    }

    const balls = await getMatchBalls(id, since);

    if (balls === null) {
      return res.status(404).json({
        message: "Match not found",
      });
    }

    return res.status(200).json({ balls });
  } catch (error) {
    console.error("Get balls error:", error);
    return res.status(500).json({
      message: "Unable to fetch balls",
    });
  }
};
export const createNewMatch = async (req, res) => {
  try {
    const { teamA, teamB, format } = req.body;

    if (!["T20", "ODI", "TEST"].includes(format)) {
      return res.status(400).json({
        message: "Format must be T20, ODI or TEST",
      });
    }

    const match = await createMatch({
      teamA,
      teamB,
      format,
    });

    return res.status(201).json({
      message: "Match created successfully",
      match,
    });
  } catch (error) {
    console.error("Create match error:", error);

    return res.status(400).json({
      message: error.message || "Unable to create match",
    });
  }
};
export const startExistingMatch = async (req, res) => {
  try {
    const { id } = req.params;

    // Change match status to LIVE
    const match = await startMatch(id);

    // Start simulator for this specific match
    startBallSimulator(id);

    return res.status(200).json({
      message: "Match started successfully",
      match,
    });
  } catch (error) {
    console.error("Start match error:", error);

    const statusCode =
      error.message === "Match not found" ? 404 : 400;

    return res.status(statusCode).json({
      message: error.message || "Unable to start match",
    });
  }
};