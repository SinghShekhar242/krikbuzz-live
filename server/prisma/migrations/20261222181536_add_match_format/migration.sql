-- CreateEnum
CREATE TYPE "MatchFormat" AS ENUM ('T20', 'ODI', 'TEST');

-- AlterTable
ALTER TABLE "Match" ADD COLUMN     "format" "MatchFormat" NOT NULL DEFAULT 'T20';
