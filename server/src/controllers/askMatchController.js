import prisma from "../config/database.js";

export const askMatch = async (req, res) => {
  try {
    const { matchId } = req.params;
    const question = req.body.question?.trim();

    if (
      typeof question !== "string" ||
      question.length < 2 ||
      question.length > 500
    ) {
      return res.status(400).json({
        message: "Question must contain 2–500 characters",
      });
    }

    const match = await prisma.match.findUnique({
      where: { id: matchId },
      include: {
        innings: {
          orderBy: { inningsNumber: "asc" },
        },
      },
    });

    if (!match) {
      return res.status(404).json({ message: "Match not found" });
    }

    const currentInnings = match.innings.find(
      (item) => item.inningsNumber === match.currentInnings
    );

    const recentBalls = currentInnings
      ? await prisma.ball.findMany({
          where: { inningsId: currentInnings.id },
          orderBy: { seq: "desc" },
          take: 12,
        })
      : [];

    const runs = currentInnings?.totalRuns ?? 0;
    const wickets = currentInnings?.wickets ?? 0;
    const legalBalls = currentInnings?.legalBalls ?? 0;
    const overs = `${Math.floor(legalBalls / 6)}.${legalBalls % 6}`;
    const runRate = legalBalls
      ? Number((runs / (legalBalls / 6)).toFixed(2))
      : 0;

    const firstInnings = match.innings.find(
      (item) => item.inningsNumber === 1
    );

    const target = currentInnings?.targetRuns ?? null;
    const runsNeeded = target !== null
      ? Math.max(0, target - runs)
      : null;

    const ballsRemaining = match.format === "TEST"
      ? null
      : Math.max(0, (match.format === "T20" ? 120 : 300) - legalBalls);

    const normalized = question.toLowerCase();
    let answer;

    if (/score|how many runs|wicket|current/.test(normalized)) {
      answer =
        `${match.teamA} vs ${match.teamB}: ` +
        `${runs}/${wickets} in ${overs} overs. ` +
        `Current run rate: ${runRate}.`;
    } else if (/target|chase|need|required/.test(normalized)) {
      answer = target === null
        ? "A target has not been set yet. The first innings is still in progress."
        : `${match.teamB} need ${runsNeeded} more runs to reach the target of ${target}.` +
          (ballsRemaining === null
            ? ""
            : ` ${ballsRemaining} legal balls remain in this innings.`);
    } else if (/run rate|rrr|required rate/.test(normalized)) {
      answer = target === null
        ? `The current run rate is ${runRate}. The target has not been set yet.`
        : `The current run rate is ${runRate}. ` +
          (ballsRemaining > 0
            ? `The required run rate is ${Number((runsNeeded / (ballsRemaining / 6)).toFixed(2))}.`
            : "No legal balls remain.");
    } else if (/last over|recent|last balls|commentary/.test(normalized)) {
      answer = recentBalls.length
        ? `Recent deliveries: ${recentBalls
            .reverse()
            .map((ball) => `${ball.overNumber}.${ball.ballNumber}: ${ball.runs} run(s)${ball.wickets ? ", wicket" : ""}`)
            .join(" | ")}`
        : "There are no deliveries recorded in this innings yet.";
    } else if (/winner|won|result/.test(normalized)) {
      answer = match.status === "COMPLETED"
        ? match.resultSummary || "The match is completed."
        : "The match is still in progress. There is no confirmed result yet.";
    } else {
      answer =
        `Current match context: ${match.teamA} vs ${match.teamB}. ` +
        `Innings ${match.currentInnings}: ${runs}/${wickets} in ${overs} overs, ` +
        `run rate ${runRate}. ` +
        (target !== null ? `Target: ${target}.` : "No target set yet.");
    }

    return res.json({
      question,
      answer,
      context: {
        matchId,
        status: match.status,
        format: match.format,
        innings: match.currentInnings,
        runs,
        wickets,
        overs,
        runRate,
        target,
        runsNeeded,
        firstInningsScore: firstInnings?.totalRuns ?? null,
      },
    });
  } catch (error) {
    console.error("Ask Match error:", error);
    return res.status(500).json({
      message: "Unable to answer your question",
    });
  }
};