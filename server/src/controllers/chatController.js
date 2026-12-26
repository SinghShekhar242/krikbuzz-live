import prisma from "../config/database.js";

export const getChatMessages = async (req, res) => {
  try {
    const { matchId } = req.params;

    const match = await prisma.match.findUnique({
      where: { id: matchId },
      select: { id: true },
    });

    if (!match) {
      return res.status(404).json({ message: "Match not found" });
    }

    const messages = await prisma.chatMessage.findMany({
      where: { matchId },
      include: {
        user: {
          select: { id: true, name: true },
        },
      },
      orderBy: { createdAt: "desc" },
      take: 50,
    });

    return res.json({ messages: messages.reverse() });
  } catch (error) {
    console.error("Chat history error:", error);
    return res.status(500).json({
      message: "Unable to fetch chat messages",
    });
  }
};

export const sendChatMessage = async (req, res) => {
  try {
    const { matchId } = req.params;
    const text = req.body.text?.trim();

    if (!text || typeof text !== "string" || text.length > 500) {
      return res.status(400).json({
        message: "Message must contain 1–500 characters",
      });
    }

    const match = await prisma.match.findUnique({
      where: { id: matchId },
      select: { id: true },
    });

    if (!match) {
      return res.status(404).json({ message: "Match not found" });
    }

    const message = await prisma.chatMessage.create({
      data: {
        matchId,
        userId: req.user.id,
        text,
      },
      include: {
        user: {
          select: { id: true, name: true },
        },
      },
    });

    req.app.get("io")
      .to(`match:${matchId}`)
      .emit("chat:message", message);

    return res.status(201).json({ message });
  } catch (error) {
    console.error("Send chat message error:", error);
    return res.status(500).json({
      message: "Unable to send message",
    });
  }
};