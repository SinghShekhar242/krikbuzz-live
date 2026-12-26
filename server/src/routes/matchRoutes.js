import express from "express";


import {
  getMatches,
  getSingleMatch,
  getBalls,
  createNewMatch,
  startExistingMatch,
} from "../controllers/matchController.js";

const router = express.Router();

router.get("/", getMatches);
router.get("/:id", getSingleMatch);
router.post("/", createNewMatch);
router.post("/:id/start", startExistingMatch);
router.get("/:id/balls", getBalls);

export default router;