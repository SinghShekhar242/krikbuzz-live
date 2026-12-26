
import dotenv from "dotenv";
import prisma from "../config/database.js";
import { initializeDemoMatch } from "../services/matchService.js";

dotenv.config();

try {
  await initializeDemoMatch();

  console.log("Demo match is ready!");
} catch (error) {
  console.error("Failed to initialize demo match:", error);
  process.exitCode = 1;
} finally {
  await prisma.$disconnect();
}
