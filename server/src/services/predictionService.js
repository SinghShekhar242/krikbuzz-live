import prisma from "../config/database.js";

const getPredictionBucket = (runs) => {
  if (runs <= 5) return "ZERO_TO_FIVE";
  if (runs <= 10) return "SIX_TO_TEN";
  return "ELEVEN_PLUS";
};

// The over number is zero-based, matching Ball.overNumber.
export const getNextPredictionOver = (innings) => {
  const completedOvers = Math.floor(innings.legalBalls / 6);
  const hasStartedCurrentOver = innings.legalBalls % 6 !== 0;

  return hasStartedCurrentOver
    ? completedOvers + 1
    : completedOvers;
};

export const createPrediction = async ({
  userId,
  matchId,
  bucket,
}) => {
  if (!["ZERO_TO_FIVE", "SIX_TO_TEN", "ELEVEN_PLUS"].includes(bucket)) {
    throw new Error("Invalid prediction bucket");
  }

  const match = await prisma.match.findUnique({
  where: { id: matchId },
});

if (!match || match.status !== "LIVE") {
  throw new Error("Predictions are only available for live matches");
}

  if (!match || match.status !== "LIVE") {
    throw new Error("Predictions are only available for live matches");
  }

  const innings = await prisma.innings.findUnique({
    where: {
      matchId_inningsNumber: {
        matchId,
        inningsNumber: match.currentInnings,
      },
    },
  });

  if (!innings || innings.status !== "IN_PROGRESS") {
    throw new Error("There is no active innings for this match");
  }

  const over = getNextPredictionOver(innings);

  const rules = {
    T20: 20,
    ODI: 50,
    TEST: null,
  };

  if (
    rules[match.format] !== null &&
    over >= rules[match.format]
  ) {
    throw new Error("There are no more overs available for predictions");
  }

  return prisma.prediction.upsert({
    where: {
      userId_matchId_innings_over: {
        userId,
        matchId,
        innings: match.currentInnings,
        over,
      },
    },
    update: { bucket, points: 0 },
    create: {
      userId,
      matchId,
      innings: match.currentInnings,
      over,
      bucket,
    },
  });
};

export const settleOverPredictions = async ({
  matchId,
  inningsId,
  inningsNumber,
  over,
}) => {
  const balls = await prisma.ball.findMany({
    where: {
      matchId,
      inningsId,
      overNumber: over,
    },
    select: {
      runs: true,
    },
  });

  if (!balls.length) return;

  const totalRuns = balls.reduce((sum, ball) => sum + ball.runs, 0);
  const actualBucket = getPredictionBucket(totalRuns);

  await prisma.prediction.updateMany({
    where: {
      matchId,
      innings: inningsNumber,
      over,
      points: 0,
      bucket: actualBucket,
    },
    data: { points: 10 },
  });
};

export const getLeaderboard = async () => {
  const rankings = await prisma.prediction.groupBy({
    by: ["userId"],
    _sum: { points: true },
    _count: { id: true },
    orderBy: {
      _sum: { points: "desc" },
    },
  });

  if (!rankings.length) return [];

  const users = await prisma.user.findMany({
    where: {
      id: { in: rankings.map((item) => item.userId) },
    },
    select: {
      id: true,
      name: true,
    },
  });

  const userMap = new Map(users.map((user) => [user.id, user]));

  return rankings
    .map((item) => ({
      userId: item.userId,
      name: userMap.get(item.userId)?.name || "Unknown fan",
      points: item._sum.points || 0,
      predictions: item._count.id,
    }))
    .sort((a, b) => b.points - a.points)
    .map((item, index) => ({
      rank: index + 1,
      ...item,
    }));
};