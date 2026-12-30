import assert from "node:assert/strict";
import { findJourneyOptions } from "../public/lib/journey-planner.js";

const stations = ["A", "B", "C", "D", "E"];

const berth = (coach, number, from, to) => ({
  classCode: "3A",
  coachName: coach,
  berthNumber: number,
  berthCode: "L",
  from,
  to,
});

// Test 1: One berth covers the entire journey.
{
  const result = findJourneyOptions({
    stations,
    boardingStation: "A",
    destinationStation: "E",
    berths: [berth("B1", 12, "A", "E")],
  });

  assert.equal(result.minimumBerthChanges, 0);
  assert.equal(result.directMatches.length, 1);
}

// Test 2: One berth change is needed.
{
  const result = findJourneyOptions({
    stations,
    boardingStation: "A",
    destinationStation: "E",
    berths: [
      berth("B1", 12, "A", "C"),
      berth("B2", 21, "B", "E"),
    ],
  });

  assert.equal(result.minimumBerthChanges, 1);
  assert.equal(result.seatHoppingOptions[0].legs.length, 2);
}

// Test 3: Two berth changes are needed.
{
  const result = findJourneyOptions({
    stations,
    boardingStation: "A",
    destinationStation: "E",
    berths: [
      berth("B1", 12, "A", "B"),
      berth("B2", 21, "B", "D"),
      berth("B3", 31, "D", "E"),
    ],
  });

  assert.equal(result.minimumBerthChanges, 2);
  assert.equal(result.seatHoppingOptions[0].legs.length, 3);
}

// Test 4: No continuous journey is possible.
{
  const result = findJourneyOptions({
    stations,
    boardingStation: "A",
    destinationStation: "E",
    berths: [
      berth("B1", 12, "A", "B"),
      berth("B2", 21, "C", "E"),
    ],
  });

  assert.equal(result.minimumBerthChanges, null);
  assert.equal(result.options.length, 0);
}

// Test 5: Same-class-only by default (does not mix SL and 3A).
{
  const result = findJourneyOptions({
    stations,
    boardingStation: "A",
    destinationStation: "E",
    berths: [
      { classCode: "SL", coachName: "S1", berthNumber: 1, berthCode: "L", from: "A", to: "C" },
      { classCode: "3A", coachName: "B1", berthNumber: 2, berthCode: "U", from: "B", to: "E" },
    ],
  });

  assert.equal(result.minimumBerthChanges, null);
  assert.equal(result.options.length, 0);
}

// Test 6: Invalid journey is rejected.
{
  assert.throws(() =>
    findJourneyOptions({
      stations,
      boardingStation: "A",
      destinationStation: "Z",
      berths: [],
    })
  );
}

console.log("All journey planner tests passed.");