import assert from "node:assert/strict";
import {
  classifyBerthSegment,
  formatBerthItem,
  normalizeDate,
  normalizeStationCode,
  normalizeTrainNo,
} from "../public/lib/irctc-utils.js";

// 1. Input normalization tests
assert.equal(normalizeTrainNo(" 12657 "), "12657");
assert.throws(() => normalizeTrainNo("1234"), Error);
assert.throws(() => normalizeTrainNo("abcde"), Error);

assert.equal(normalizeDate("2026-12-17"), "2026-12-17");
assert.throws(() => normalizeDate("17-12-2026"), Error);

assert.equal(normalizeStationCode(" mas "), "MAS");
assert.throws(() => normalizeStationCode(""), Error);

// 2. Segment classification tests
const serials = new Map([
  ["MAS", 1],
  ["AJJ", 2],
  ["KPD", 3],
  ["BWT", 4],
  ["BNC", 5],
  ["SBC", 6],
]);

assert.equal(classifyBerthSegment({ from: "MAS", to: "SBC" }, serials, 2, 5), "full");
assert.equal(classifyBerthSegment({ from: "AJJ", to: "BNC" }, serials, 2, 5), "full");
assert.equal(classifyBerthSegment({ from: "MAS", to: "KPD" }, serials, 2, 5), "partial");
assert.equal(classifyBerthSegment({ from: "BWT", to: "SBC" }, serials, 2, 5), "partial");
assert.equal(classifyBerthSegment({ from: "KPD", to: "BWT" }, serials, 2, 5), "partial");
assert.equal(classifyBerthSegment({ from: "MAS", to: "AJJ" }, serials, 2, 5), null);
assert.equal(classifyBerthSegment({ from: "BNC", to: "SBC" }, serials, 2, 5), null);
assert.equal(classifyBerthSegment({ from: "UNKNOWN", to: "SBC" }, serials, 2, 5), null);

// 3. Berth formatting test
const formatted = formatBerthItem(
  { coachName: "B1", berthNumber: 12, berthCode: "L", from: "mas", to: "sbc", splitNo: 1 },
  "3A",
  "full"
);
assert.equal(formatted.classCode, "3A");
assert.equal(formatted.from, "MAS");
assert.equal(formatted.to, "SBC");
assert.equal(formatted.matchType, "full");

console.log("All unit and segment tests passed.");
