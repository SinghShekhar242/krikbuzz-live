
import { calculateDelivery } from "../services/scoringService.js";

const tests = [
  {
    name: "Dot ball",
    input: { batterRuns: 0 },
    expected: { runs: 0, isLegal: true },
  },
  {
    name: "Single",
    input: { batterRuns: 1 },
    expected: { runs: 1, isLegal: true },
  },
  {
    name: "Boundary",
    input: { batterRuns: 4 },
    expected: { runs: 4, isLegal: true },
  },
  {
    name: "Six",
    input: { batterRuns: 6 },
    expected: { runs: 6, isLegal: true },
  },
  {
    name: "Wide",
    input: { extraType: "WIDE", extraRuns: 0 },
    expected: { runs: 1, isLegal: false },
  },
  {
    name: "No ball",
    input: { extraType: "NO_BALL", extraRuns: 0 },
    expected: { runs: 1, isLegal: false },
  },
  {
    name: "Bye",
    input: { extraType: "BYE", extraRuns: 1 },
    expected: { runs: 1, isLegal: true },
  },
  {
    name: "Leg bye",
    input: { extraType: "LEG_BYE", extraRuns: 1 },
    expected: { runs: 1, isLegal: true },
  },
  {
    name: "Wicket",
    input: { wickets: 1, wicketType: "BOWLED" },
    expected: { runs: 0, wickets: 1, isLegal: true },
  },
];

let passed = 0;

for (const test of tests) {
  try {
    const result = calculateDelivery(test.input);

    const success = Object.entries(test.expected).every(
      ([key, value]) => result[key] === value
    );

    if (!success) {
      console.log("FAILED:", test.name, result);
    } else {
      console.log("PASSED:", test.name);
      passed++;
    }
  } catch (error) {
    console.log("FAILED:", test.name, error.message);
  }
}

console.log(`\n${passed}/${tests.length} tests passed`);
