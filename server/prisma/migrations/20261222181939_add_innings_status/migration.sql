-- CreateEnum
CREATE TYPE "InningsStatus" AS ENUM ('IN_PROGRESS', 'COMPLETED', 'DECLARED');

-- AlterTable
ALTER TABLE "Innings" ADD COLUMN     "completedAt" TIMESTAMP(3),
ADD COLUMN     "status" "InningsStatus" NOT NULL DEFAULT 'IN_PROGRESS';
