
import express from "express";
import cors from "cors";
import "dotenv/config";
import helmet from "helmet";
import morgan from "morgan";
import { createServer } from "http";
import { Server } from "socket.io";

import prisma from "./config/database.js";
import authRoutes from "./routes/authRoutes.js";
import matchRoutes from "./routes/matchRoutes.js";
import teamRoutes from "./routes/teamRoutes.js";
import predictionRoutes from "./routes/predictionRoutes.js";
import chatRoutes from "./routes/chatRoutes.js";
import askMatchRoutes from "./routes/askMatchRoutes.js";

import {
  initializeDemoMatch,
} from "./services/matchService.js";

import {
  startBallSimulator,
  stopAllBallSimulators,
  setSocketServer,
  setDemoMatchCompletionHandler,
} from "./services/ballSimulator.js";



const app = express();

const CLIENT_URL =
  process.env.CLIENT_URL || "http://localhost:5173";

app.use(helmet());

const allowedOrigins = [
  "http://localhost:5173",
  "https://krikbuzz-live-orpin-eight.vercel.app",
];

app.use(
  cors({
    origin: allowedOrigins,
    credentials: true,
  })
);

app.use(express.json());
app.use(morgan("dev"));

app.use("/api/auth", authRoutes);
app.use("/api/matches", matchRoutes);
app.use("/api/teams", teamRoutes);
app.use("/api/predictions", predictionRoutes);
app.use("/api/chat", chatRoutes);
app.use("/api/ask", askMatchRoutes);

app.get("/", (req, res) => {
  res.json({
    message: "Welcome to Krikbuzz Live API",
  });
});

app.get("/api/health", async (req, res) => {
  try {
    await prisma.$queryRaw`SELECT 1`;

    res.status(200).json({
      status: "ok",
      database: "connected",
    });
  } catch (error) {
    console.error("Database connection failed:", error);

    res.status(500).json({
      status: "error",
      database: "disconnected",
    });
  }
});

// Create HTTP server.
const httpServer = createServer(app);

// Attach Socket.IO.
const io = new Server(httpServer, {
  cors: {
    origin: allowedOrigins,
    methods: ["GET", "POST"],
    credentials: true,
  },
});
// Make Socket.IO available to the ball simulator.
setSocketServer(io);
// Restart the demo match automatically after completion.
setDemoMatchCompletionHandler(async () => {
  const { match } = await initializeDemoMatch();

  console.log("[DEMO] Starting fresh demo match:", match.id);

  startBallSimulator(match.id);
});

// Make Socket.IO accessible inside Express routes.
app.set("io", io);

// Handle WebSocket connections.
io.on("connection", (socket) => {
  console.log(`[SOCKET] Client connected: ${socket.id}`);

  // Subscribe to updates for a particular match.
  socket.on("match:join", (matchId) => {
    if (typeof matchId !== "string" || !matchId.trim()) {
      return;
    }

    socket.join(`match:${matchId}`);

    console.log(
      `[SOCKET] ${socket.id} joined match:${matchId}`
    );
  });

  // Unsubscribe from match updates.
  socket.on("match:leave", (matchId) => {
    if (typeof matchId !== "string" || !matchId.trim()) {
      return;
    }

    socket.leave(`match:${matchId}`);
  });

  socket.on("disconnect", (reason) => {
    console.log(
      `[SOCKET] Client disconnected: ${socket.id} (${reason})`
    );
  });
});

const PORT = process.env.PORT || 5000;

const startServer = async () => {
  try {
    // Ensure demo match exists.
    // Ensure demo match exists.
await initializeDemoMatch();

// Find all currently live matches.
const liveMatches = await prisma.match.findMany({
  where: {
    status: "LIVE",
  },
  select: {
    id: true,
    teamA: true,
    teamB: true,
  },
});

console.log(
  `[SIMULATOR] Found ${liveMatches.length} live match(es).`
);

// Start a simulator for every live match.
for (const match of liveMatches) {
  console.log(
    `[SIMULATOR] Starting: ${match.teamA} vs ${match.teamB}`
  );

  startBallSimulator(match.id);
}

    httpServer.listen(PORT, () => {
      console.log(`Krikbuzz Live API running on port ${PORT}`);
      console.log("Krikbuzz Live WebSocket server is ready.");
    });

   const shutdown = async () => {
  console.log("Shutting down Krikbuzz Live...");

  stopAllBallSimulators();

  io.close(async () => {
    await prisma.$disconnect();
    console.log("Database disconnected.");
    process.exit(0);
  });
};

    process.on("SIGINT", shutdown);
    process.on("SIGTERM", shutdown);

  } catch (error) {
    console.error("Server startup failed:", error);

    io.close();

    await prisma.$disconnect();
    process.exit(1);
  }
};

startServer();
