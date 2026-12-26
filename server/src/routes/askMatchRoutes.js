import express from "express";
import { askMatch } from "../controllers/askMatchController.js";

const router = express.Router();

router.post("/:matchId", askMatch);

export default router;