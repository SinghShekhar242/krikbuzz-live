
import prisma from "../config/database.js";
import { getMatchRules } from "./matchRules.js";
import { randomUUID } from "node:crypto";

export const initializeDemoMatch = async () => {
  // Reuse an existing live demo match if one exists.
  const existingMatch = await prisma.match.findFirst({
    where: {
      status: "LIVE",
      OR: [
        { id: "demo" },
        { id: { startsWith: "demo-" } },
      ],
    },
    orderBy: {
      createdAt: "desc",
    },
  });

  if (existingMatch) {
    const innings = await prisma.innings.findUnique({
      where: {
        matchId_inningsNumber: {
          matchId: existingMatch.id,
          inningsNumber: existingMatch.currentInnings,
        },
      },
    });

    console.log("Existing live demo match found:", existingMatch.id);

    return { match: existingMatch, innings };
  }

  // Create a fresh demo match without deleting previous match history.
  const matchId = `demo-${randomUUID()}`;

  const result = await prisma.$transaction(async (tx) => {
    const match = await tx.match.create({
      data: {
        id: matchId,
        teamA: "Mumbai Strikers",
        teamB: "Delhi Warriors",
        format: "T20",
        status: "LIVE",
        currentInnings: 1,
        nextSeq: 0,
      },
    });

    const innings = await tx.innings.create({
      data: {
        matchId,
        inningsNumber: 1,
        totalRuns: 0,
        wickets: 0,
        legalBalls: 0,
        status: "IN_PROGRESS",
      },
    });

    return { match, innings };
  });

  console.log("New demo match created:", matchId);

  return result;
};
export const getAllMatches = async () => {
  const matches = await prisma.match.findMany({
    orderBy: {
      createdAt: "desc",
    },
    include: {
      innings: true,
    },
  });

  return matches.map((match) => {
    const currentInnings = match.innings.find(
      (innings) =>
        innings.inningsNumber === match.currentInnings
    );

    const runs = currentInnings?.totalRuns ?? 0;
    const wickets = currentInnings?.wickets ?? 0;
    const legalBalls = currentInnings?.legalBalls ?? 0;

    const overs = `${Math.floor(legalBalls / 6)}.${legalBalls % 6}`;

    const runRate =
      legalBalls > 0
        ? Number((runs / (legalBalls / 6)).toFixed(2))
        : 0;

    return {
      ...match,
      scoreboard: {
        runs,
        wickets,
        legalBalls,
        overs,
        runRate,
      },
    };
  });
};

export const getMatchById = async (matchId) => {
  const match = await prisma.match.findUnique({
    where: { id: matchId },
    include: {
      innings: {
        orderBy: {
          inningsNumber: 'asc',
        },
      },
    },
  });

  if (!match) {
    return null;
  }

  const currentInnings = match.innings.find(
    (innings) =>
      innings.inningsNumber === match.currentInnings
  );

  const runs = currentInnings?.totalRuns ?? 0;
  const wickets = currentInnings?.wickets ?? 0;
  const legalBalls = currentInnings?.legalBalls ?? 0;

  const overs = `${Math.floor(legalBalls / 6)}.${legalBalls % 6}`;

  const runRate =
    legalBalls > 0
      ? Number((runs / (legalBalls / 6)).toFixed(2))
      : 0;

  const inningsSummary = match.innings.map((innings) => ({
    inningsNumber: innings.inningsNumber,
    totalRuns: innings.totalRuns,
    wickets: innings.wickets,
    legalBalls: innings.legalBalls,
    overs: `${Math.floor(innings.legalBalls / 6)}.${innings.legalBalls % 6}`,
    runRate:
      innings.legalBalls > 0
        ? Number(
            (innings.totalRuns / (innings.legalBalls / 6)).toFixed(2)
          )
        : 0,
    status: innings.status,
    targetRuns: innings.targetRuns,
  }));

  return {
    ...match,
    inningsSummary,
    scoreboard: {
      runs,
      wickets,
      legalBalls,
      overs,
      runRate,
    },
  };
};

export const getMatchBalls = async (matchId, since) => {
  const match = await prisma.match.findUnique({
    where: { id: matchId },
    select: { id: true },
  });

  if (!match) {
    return null;
  }

  const balls = await prisma.ball.findMany({
    where: {
      matchId,
      seq: {
        gt: since,
      },
    },
    orderBy: {
      seq: "asc",
    },
  });

  return balls;
};
export const createMatch = async ({
  teamA,
  teamB,
  format,
}) => {
  // Validate match format and get its rules.
  const rules = getMatchRules(format);

  // Validate team names.
  if (
    typeof teamA !== "string" ||
    typeof teamB !== "string" ||
    !teamA.trim() ||
    !teamB.trim()
  ) {
    throw new Error("Both team names are required");
  }

  if (teamA.trim().toLowerCase() === teamB.trim().toLowerCase()) {
    throw new Error("Teams must be different");
  }

  const match = await prisma.$transaction(async (tx) => {
    const newMatch = await tx.match.create({
      data: {
        id: crypto.randomUUID(),
        teamA: teamA.trim(),
        teamB: teamB.trim(),
        format,
        status: "UPCOMING",
        currentInnings: 1,
        nextSeq: 0,
      },
    });

    await tx.innings.create({
      data: {
        matchId: newMatch.id,
        inningsNumber: 1,
        totalRuns: 0,
        wickets: 0,
        legalBalls: 0,
        status: "IN_PROGRESS",
      },
    });

    return newMatch;
  });

  return {
    ...match,
    rules,
  };
};
export const startMatch = async (matchId) => {
  return prisma.$transaction(async (tx) => {
    const match = await tx.match.findUnique({
      where: { id: matchId },
    });

    if (!match) {
      throw new Error("Match not found");
    }

    if (match.status !== "UPCOMING") {
      throw new Error("Only upcoming matches can be started");
    }

    const innings = await tx.innings.findUnique({
      where: {
        matchId_inningsNumber: {
          matchId,
          inningsNumber: 1,
        },
      },
    });

    if (!innings) {
      throw new Error("First innings not found");
    }

    await tx.innings.update({
      where: { id: innings.id },
      data: { status: "IN_PROGRESS" },
    });

    const updatedMatch = await tx.match.update({
      where: { id: matchId },
      data: { status: "LIVE" },
    });

    return updatedMatch;
  });
};