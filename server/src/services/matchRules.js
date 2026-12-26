
const MATCH_RULES = {
  T20: {
    maxOvers: 20,
    maxWickets: 10,
    totalInnings: 2,
    scheduledDays: 1,
  },

  ODI: {
    maxOvers: 50,
    maxWickets: 10,
    totalInnings: 2,
    scheduledDays: 1,
  },

  TEST: {
    maxOvers: null,
    maxWickets: 10,
    totalInnings: 4,
    scheduledDays: 5,
  },
};

export const getMatchRules = (format) => {
  const rules = MATCH_RULES[format];

  if (!rules) {
    throw new Error("Unsupported match format");
  }

  return rules;
};

export const isInningsComplete = ({
  format,
  wickets,
  legalBalls,
  declared = false,
}) => {
  const rules = getMatchRules(format);

  if (wickets >= rules.maxWickets || declared) {
    return true;
  }

  if (rules.maxOvers !== null) {
    return legalBalls >= rules.maxOvers * 6;
  }

  return false;
};
