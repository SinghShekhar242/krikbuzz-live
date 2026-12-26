-- CreateEnum
CREATE TYPE "MatchResultType" AS ENUM ('WON', 'TIED', 'DRAWN', 'NO_RESULT');

-- AlterTable
ALTER TABLE "Innings" ADD COLUMN     "targetRuns" INTEGER;

-- AlterTable
ALTER TABLE "Match" ADD COLUMN     "resultSummary" TEXT,
ADD COLUMN     "resultType" "MatchResultType",
ADD COLUMN     "winnerTeam" TEXT;
