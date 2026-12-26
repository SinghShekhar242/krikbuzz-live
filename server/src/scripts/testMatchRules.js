
import {
  getMatchRules,
  isInningsComplete,
} from "../services/matchRules.js";

const formats = ["T20", "ODI", "TEST"];

for (const format of formats) {
  console.log(`\nTesting ${format}`);

  const rules = getMatchRules(format);

  console.log("Rules:", rules);

  console.log(
    "10 wickets ends innings:",
    isInningsComplete({
      format,
      wickets: 10,
      legalBalls: 30,
    })
  );
}

console.log(
  "\nT20 after 20 overs:",
  isInningsComplete({
    format: "T20",
    wickets: 5,
    legalBalls: 120,
  })
);

console.log(
  "ODI after 50 overs:",
  isInningsComplete({
    format: "ODI",
    wickets: 5,
    legalBalls: 300,
  })
);

console.log(
  "Test after 90 overs:",
  isInningsComplete({
    format: "TEST",
    wickets: 5,
    legalBalls: 540,
  })
);
