
import prisma from "../config/database.js";
import { calculateDelivery } from "./scoringService.js";
import {
  getMatchRules,
  isInningsComplete,
} from "./matchRules.js";
import { settleOverPredictions } from "./predictionService.js";

const DELIVERY_INTERVAL = 3000;
const OVER_BREAK_INTERVAL = 8000;

const simulatorTimers = new Map();
const runningSimulators = new Set();
const battingStates = new Map();

let io = null;

export const setSocketServer = (socketServer) => {
  io = socketServer;
};
let demoMatchCompletionHandler = null;

export const setDemoMatchCompletionHandler = (handler) => {
  demoMatchCompletionHandler = handler;
};

const BATSMEN = [
  "Arjun Sharma",
  "Rohan Patel",
  "Vikram Singh",
  "Karan Mehta",
  "Aditya Rao",
  "Manish Kumar",
  "Sahil Desai",
  "Dev Patel",
  "Nikhil Joshi",
  "Rahul Nair",
  "Aakash Mehta",
];

const BOWLERS = [
  "Rahul Verma",
  "Aman Khan",
  "Siddharth Rao",
  "Dev Malhotra",
];

const createInitialBattingState = () => ({
  striker: BATSMEN[0],
  nonStriker: BATSMEN[1],
  nextBatsmanIndex: 2,
});

const cloneBattingState = (state) => ({ ...state });

const getBattingState = (matchId) => {
  if (!battingStates.has(matchId)) {
    battingStates.set(matchId, createInitialBattingState());
  }

  return battingStates.get(matchId);
};

const rotateStrike = (state) => {
  [state.striker, state.nonStriker] = [
    state.nonStriker,
    state.striker,
  ];
};

const replaceDismissedBatsman = (state, dismissedPlayer) => {
  if (state.nextBatsmanIndex >= BATSMEN.length) {
    return;
  }

  const nextBatsman = BATSMEN[state.nextBatsmanIndex++];

  if (state.striker === dismissedPlayer) {
    state.striker = nextBatsman;
  } else if (state.nonStriker === dismissedPlayer) {
    state.nonStriker = nextBatsman;
  }
};

const weightedPick = (options) => {
  const totalWeight = options.reduce(
    (sum, option) => sum + option.weight,
    0
  );

  let random = Math.random() * totalWeight;

  for (const option of options) {
    random -= option.weight;
    if (random < 0) return option.value;
  }

  return options[options.length - 1].value;
};

export const generateDelivery = () => {
  const outcome = weightedPick([
    { value: "DOT", weight: 30 },
    { value: "ONE", weight: 30 },
    { value: "TWO", weight: 12 },
    { value: "THREE", weight: 2 },
    { value: "FOUR", weight: 12 },
    { value: "SIX", weight: 5 },
    { value: "WICKET", weight: 5 },
    { value: "WIDE", weight: 3 },
    { value: "NO_BALL", weight: 1 },
  ]);

  const outcomes = {
    DOT: { batterRuns: 0 },
    ONE: { batterRuns: 1 },
    TWO: { batterRuns: 2 },
    THREE: { batterRuns: 3 },
    FOUR: { batterRuns: 4 },
    SIX: { batterRuns: 6 },

    WICKET: (() => {
      const wicketType = weightedPick([
        { value: "BOWLED", weight: 30 },
        { value: "CAUGHT", weight: 30 },
        { value: "LBW", weight: 15 },
        { value: "STUMPED", weight: 10 },
        { value: "RUN_OUT", weight: 15 },
      ]);

      return {
        batterRuns: 0,
        wickets: 1,
        wicketType,
        dismissedEnd:
          wicketType === "RUN_OUT"
            ? weightedPick([
                { value: "STRIKER", weight: 80 },
                { value: "NON_STRIKER", weight: 20 },
              ])
            : "STRIKER",
      };
    })(),

    WIDE: {
      extraType: "WIDE",
      extraRuns: 0,
    },

    NO_BALL: {
      batterRuns: 0,
      extraType: "NO_BALL",
      extraRuns: 0,
    },
  };

  return outcomes[outcome];
};

// Complete an innings and create the next innings when required.
const advanceInnings = async (tx, match, innings) => {
  const rules = getMatchRules(match.format);

  await tx.innings.update({
    where: { id: innings.id },
    data: {
      status: "COMPLETED",
      completedAt: new Date(),
    },
  });

  // In a limited-overs match, the second innings completes the match.
  if (match.format !== "TEST" && match.currentInnings === 2) {
    const firstInnings = await tx.innings.findUnique({
      where: {
        matchId_inningsNumber: {
          matchId: match.id,
          inningsNumber: 1,
        },
      },
    });

    let resultType;
    let winnerTeam = null;
    let resultSummary;

    if (innings.totalRuns > firstInnings.totalRuns) {
      resultType = "WON";
      winnerTeam = match.teamB;
      resultSummary = `${match.teamB} won the match`;
    } else if (innings.totalRuns === firstInnings.totalRuns) {
      resultType = "TIED";
      resultSummary = "Match tied";
    } else {
      resultType = "WON";
      winnerTeam = match.teamA;
      resultSummary = `${match.teamA} won the match`;
    }

    await tx.match.update({
      where: { id: match.id },
      data: {
        status: "COMPLETED",
        winnerTeam,
        resultType,
        resultSummary,
      },
    });

    return {
      matchCompleted: true,
      nextInnings: null,
    };
  }

  if (match.currentInnings >= rules.totalInnings) {
    await tx.match.update({
      where: { id: match.id },
      data: { status: "COMPLETED" },
    });

    return {
      matchCompleted: true,
      nextInnings: null,
    };
  }

  const nextInningsNumber = match.currentInnings + 1;
  let targetRuns = null;

  if (match.format !== "TEST" && nextInningsNumber === 2) {
    targetRuns = innings.totalRuns + 1;
  }

  await tx.innings.upsert({
    where: {
      matchId_inningsNumber: {
        matchId: match.id,
        inningsNumber: nextInningsNumber,
      },
    },
    update: {
      targetRuns,
      status: "IN_PROGRESS",
    },
    create: {
      matchId: match.id,
      inningsNumber: nextInningsNumber,
      totalRuns: 0,
      wickets: 0,
      legalBalls: 0,
      targetRuns,
      status: "IN_PROGRESS",
    },
  });

  await tx.match.update({
    where: { id: match.id },
    data: { currentInnings: nextInningsNumber },
  });

  return {
    matchCompleted: false,
    nextInnings: nextInningsNumber,
  };
};

const buildScoreboard = (innings) => ({
  runs: innings.totalRuns,
  wickets: innings.wickets,
  legalBalls: innings.legalBalls,
  overs:
    `${Math.floor(innings.legalBalls / 6)}.` +
    `${innings.legalBalls % 6}`,
  runRate:
    innings.legalBalls === 0
      ? 0
      : Number(
          (innings.totalRuns / (innings.legalBalls / 6)).toFixed(2)
        ),
});

// Save one delivery and update the scoreboard in a database transaction.
export const saveDelivery = async (matchId, delivery) => {
  const calculated = calculateDelivery(delivery);
  const existingState = getBattingState(matchId);

  let battingStateToSave = cloneBattingState(existingState);
  let resetBattingState = false;

  const result = await prisma.$transaction(async (tx) => {
    let match = await tx.match.findUnique({
      where: { id: matchId },
    });

    if (!match || match.status !== "LIVE") {
      throw new Error("Match is not available or live");
    }

    let innings = await tx.innings.findUnique({
      where: {
        matchId_inningsNumber: {
          matchId,
          inningsNumber: match.currentInnings,
        },
      },
    });

    if (!innings) {
      throw new Error("Current innings not found");
    }

    // Recovery path: advance if the previous innings was already complete.
    if (
      innings.status !== "IN_PROGRESS" ||
      isInningsComplete({
        format: match.format,
        wickets: innings.wickets,
        legalBalls: innings.legalBalls,
      })
    ) {
      const transition = await advanceInnings(tx, match, innings);

      if (transition.matchCompleted) {
        return {
          ball: null,
          matchCompleted: true,
          nextInnings: null,
          scoreboard: null,
        };
      }

      innings = await tx.innings.findUnique({
        where: {
          matchId_inningsNumber: {
            matchId,
            inningsNumber: transition.nextInnings,
          },
        },
      });

      match = {
        ...match,
        currentInnings: transition.nextInnings,
      };

      battingStateToSave = createInitialBattingState();
      resetBattingState = true;
    }

    const strikerBeforeDelivery = battingStateToSave.striker;
    const nonStrikerBeforeDelivery = battingStateToSave.nonStriker;

    const dismissedPlayer =
      calculated.wickets > 0
        ? delivery.dismissedEnd === "NON_STRIKER"
          ? nonStrikerBeforeDelivery
          : strikerBeforeDelivery
        : null;

    const updatedMatch = await tx.match.update({
      where: { id: matchId },
      data: { nextSeq: { increment: 1 } },
    });

    const overNumber = Math.floor(innings.legalBalls / 6);
    const ballNumber = (innings.legalBalls % 6) + 1;

    const ball = await tx.ball.create({
      data: {
        matchId,
        inningsId: innings.id,
        seq: updatedMatch.nextSeq,
        overNumber,
        ballNumber,
        batsman: strikerBeforeDelivery,
        nonStriker: nonStrikerBeforeDelivery,
        bowler: BOWLERS[overNumber % BOWLERS.length],
        dismissedPlayer,
        runs: calculated.runs,
        batterRuns: calculated.batterRuns,
        extras: calculated.extras,
        extraType: calculated.extraType,
        wickets: calculated.wickets,
        wicketType: calculated.wicketType,
        isLegal: calculated.isLegal,
      },
    });

    const updatedInnings = await tx.innings.update({
      where: { id: innings.id },
      data: {
        totalRuns: { increment: calculated.runs },
        wickets: { increment: calculated.wickets },
        legalBalls: {
          increment: calculated.isLegal ? 1 : 0,
        },
      },
    });

    // Update batting positions once for the delivery.
    if (calculated.wickets > 0) {
      replaceDismissedBatsman(battingStateToSave, dismissedPlayer);

      // Simplified run-out handling.
      if (
        calculated.wicketType === "RUN_OUT" &&
        calculated.runs % 2 !== 0
      ) {
        rotateStrike(battingStateToSave);
      }
    } else {
      const runningRuns =
        (calculated.batterRuns || 0) +
        (["BYE", "LEG_BYE"].includes(calculated.extraType)
          ? delivery.extraRuns || 0
          : 0);

      if (runningRuns % 2 !== 0) {
        rotateStrike(battingStateToSave);
      }
    }

    // Change ends at the end of every completed legal over.
    if (
      calculated.isLegal &&
      updatedInnings.legalBalls > 0 &&
      updatedInnings.legalBalls % 6 === 0
    ) {
      rotateStrike(battingStateToSave);
    }

    // A successful chase ends immediately.
    if (
      innings.targetRuns !== null &&
      updatedInnings.totalRuns >= innings.targetRuns
    ) {
      const wicketsRemaining = Math.max(0, 10 - updatedInnings.wickets);

      await tx.innings.update({
        where: { id: innings.id },
        data: {
          status: "COMPLETED",
          completedAt: new Date(),
        },
      });

      await tx.match.update({
        where: { id: matchId },
        data: {
          status: "COMPLETED",
          winnerTeam: match.teamB,
          resultType: "WON",
          resultSummary: `${match.teamB} won by ${wicketsRemaining} wickets`,
        },
      });

      return {
        ball,
        matchCompleted: true,
        nextInnings: null,
        scoreboard: buildScoreboard(updatedInnings),
      };
    }

    // Advance immediately after the final delivery of an innings.
    const inningsFinished = isInningsComplete({
      format: match.format,
      wickets: updatedInnings.wickets,
      legalBalls: updatedInnings.legalBalls,
    });

    let transition = null;

    if (inningsFinished) {
      transition = await advanceInnings(tx, match, updatedInnings);

      if (transition.nextInnings) {
        battingStateToSave = createInitialBattingState();
        resetBattingState = true;
      }
    }

    return {
      ball,
      matchCompleted: transition?.matchCompleted ?? false,
      nextInnings: transition?.nextInnings ?? null,
      scoreboard: buildScoreboard(updatedInnings),
    };
  });
  // Settle predictions after a completed over or innings.
if (result.ball) {
  const innings = await prisma.innings.findUnique({
    where: { id: result.ball.inningsId },
    select: {
      inningsNumber: true,
    },
  });

  const overCompleted =
    result.ball.isLegal &&
    result.scoreboard?.legalBalls > 0 &&
    result.scoreboard.legalBalls % 6 === 0;

  const inningsEnded =
    result.matchCompleted || result.nextInnings !== null;

  if (overCompleted || inningsEnded) {
    await settleOverPredictions({
      matchId,
      inningsId: result.ball.inningsId,
      inningsNumber: innings.inningsNumber,
      over: result.ball.overNumber,
    });
  }
}

  // Commit in-memory batting state only after the DB transaction succeeds.
  if (result.matchCompleted) {
    battingStates.delete(matchId);
  } else if (resetBattingState) {
    battingStates.set(matchId, createInitialBattingState());
  } else if (result.ball) {
    battingStates.set(matchId, battingStateToSave);
  }

  // Broadcast successful delivery updates.
  if (result.ball && io) {
    const update = {
      matchId,
      ball: result.ball,
      scoreboard: result.scoreboard,
      matchCompleted: result.matchCompleted,
      nextInnings: result.nextInnings,
    };

    io.to(`match:${matchId}`).emit('match:update', update);

    io.emit('matches:update', {
      matchId,
      scoreboard: result.scoreboard,
      matchCompleted: result.matchCompleted,
    });
  }

  return result;
};

// Run one simulator loop per live match.
const runSimulatorLoop = async (matchId) => {
  if (!runningSimulators.has(matchId)) return;

  const startedAt = Date.now();
  let completedOver = false;

  try {
    const result = await saveDelivery(matchId, generateDelivery());

    completedOver =
      result.ball?.isLegal === true &&
      result.scoreboard?.legalBalls > 0 &&
      result.scoreboard.legalBalls % 6 === 0;

    if (result.ball) {
      console.log(
        `[${matchId}] Seq ${result.ball.seq} | ` +
          `${result.scoreboard.runs}/${result.scoreboard.wickets} | ` +
          `${result.scoreboard.overs} overs`
      );
    }

    if (result.nextInnings) {
      console.log(`[${matchId}] Innings ${result.nextInnings} started`);
    }

    if (result.matchCompleted) {
  console.log(`[${matchId}] Match completed`);

  stopBallSimulator(matchId);

  // Automatically create another demo match.
  if (
    (matchId === "demo" || matchId.startsWith("demo-")) &&
    demoMatchCompletionHandler
  ) {
    try {
      await demoMatchCompletionHandler();
    } catch (error) {
      console.error("[DEMO] Could not restart demo match:", error);
    }
  }

  return;
}
  } catch (error) {
    console.error(`[${matchId} SIMULATOR ERROR]`, error);
  }

  if (runningSimulators.has(matchId)) {
    const elapsed = Date.now() - startedAt;
    const nextDelay = completedOver
      ? OVER_BREAK_INTERVAL
      : DELIVERY_INTERVAL;

    const timer = setTimeout(
      () => runSimulatorLoop(matchId),
      Math.max(0, nextDelay - elapsed)
    );

    simulatorTimers.set(matchId, timer);
  }
};

export const startBallSimulator = (matchId) => {
  if (runningSimulators.has(matchId)) {
    console.log(`[${matchId}] Simulator already running`);
    return;
  }

  runningSimulators.add(matchId);
  console.log(`[${matchId}] Simulator starting...`);
  runSimulatorLoop(matchId);
};

export const stopBallSimulator = (matchId) => {
  runningSimulators.delete(matchId);

  const timer = simulatorTimers.get(matchId);
  if (timer) {
    clearTimeout(timer);
    simulatorTimers.delete(matchId);
  }

  console.log(`[${matchId}] Simulator stopped`);
};

export const stopAllBallSimulators = () => {
  for (const matchId of [...runningSimulators]) {
    stopBallSimulator(matchId);
  }
};
