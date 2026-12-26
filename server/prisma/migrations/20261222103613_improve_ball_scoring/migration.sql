-- CreateEnum
CREATE TYPE "ExtraType" AS ENUM ('WIDE', 'NO_BALL', 'BYE', 'LEG_BYE', 'PENALTY');

-- CreateEnum
CREATE TYPE "WicketType" AS ENUM ('BOWLED', 'CAUGHT', 'LBW', 'RUN_OUT', 'STUMPED', 'HIT_WICKET', 'RETIRED_OUT', 'OTHER');

-- AlterTable
ALTER TABLE "Ball" ADD COLUMN     "batsman" TEXT,
ADD COLUMN     "batterRuns" INTEGER NOT NULL DEFAULT 0,
ADD COLUMN     "bowler" TEXT,
ADD COLUMN     "dismissedPlayer" TEXT,
ADD COLUMN     "extraType" "ExtraType",
ADD COLUMN     "nonStriker" TEXT,
ADD COLUMN     "wicketType" "WicketType";

-- CreateIndex
CREATE INDEX "Ball_inningsId_overNumber_idx" ON "Ball"("inningsId", "overNumber");
