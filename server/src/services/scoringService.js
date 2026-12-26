
export const calculateDelivery = (delivery) => {
  const {
    batterRuns = 0,
    extraType = null,
    extraRuns = 0,
    wickets = 0,
    wicketType = null,
  } = delivery;

  if (!Number.isInteger(batterRuns) || batterRuns < 0) {
    throw new Error("Invalid batter runs");
  }

  if (!Number.isInteger(extraRuns) || extraRuns < 0) {
    throw new Error("Invalid extra runs");
  }

  if (!Number.isInteger(wickets) || wickets < 0 || wickets > 1) {
    throw new Error("Invalid wicket count");
  }

  const validExtras = [
    null,
    "WIDE",
    "NO_BALL",
    "BYE",
    "LEG_BYE",
    "PENALTY",
  ];

  if (!validExtras.includes(extraType)) {
    throw new Error("Invalid extra type");
  }

  const validWickets = [
    null,
    "BOWLED",
    "CAUGHT",
    "LBW",
    "RUN_OUT",
    "STUMPED",
    "HIT_WICKET",
    "RETIRED_OUT",
    "OTHER",
  ];

  if (!validWickets.includes(wicketType)) {
    throw new Error("Invalid wicket type");
  }

  if ((extraType === "WIDE" || extraType === "BYE" ||
       extraType === "LEG_BYE" || extraType === "PENALTY") &&
      batterRuns > 0) {
    throw new Error("Invalid combination of batter runs and extras");
  }

  if (extraType === "WIDE" && wickets > 0 &&
      wicketType !== "RUN_OUT") {
    throw new Error("A wide can only produce a run out dismissal here");
  }

  if (extraType === "NO_BALL" &&
      wickets > 0 &&
      !["RUN_OUT", "RETIRED_OUT", "OTHER"].includes(wicketType)) {
    throw new Error("Invalid dismissal on a no-ball");
  }

  if (wickets > 0 && !wicketType) {
    throw new Error("Wicket type is required");
  }

  if (wickets === 0 && wicketType) {
    throw new Error("Wicket type requires a wicket");
  }

  const isLegal = !["WIDE", "NO_BALL"].includes(extraType);

  const totalRuns =
    batterRuns +
    extraRuns +
    (["WIDE", "NO_BALL"].includes(extraType) ? 1 : 0);

  return {
    runs: totalRuns,
    batterRuns,
    extras: totalRuns - batterRuns,
    wickets,
    wicketType,
    extraType,
    isLegal,
  };
};

