import express from "express";
import { authenticate } from "../middleware/authMiddleware.js";
import {
  getChatMessages,
  sendChatMessage,
} from "../controllers/chatController.js";

const router = express.Router();

router.get("/:matchId", getChatMessages);
router.post("/:matchId", authenticate, sendChatMessage);

export default router;