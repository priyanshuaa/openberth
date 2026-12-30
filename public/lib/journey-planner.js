function getStationCode(station) {
  if (typeof station === "string") {
    return station.trim().toUpperCase();
  }

  return String(
    station?.code || station?.stationCode || ""
  ).trim().toUpperCase();
}

function getBerthIdentity(berth, index) {
  const classCode = String(berth.classCode || "").trim();
  const coach = String(berth.coachName || "").trim();
  const number = berth.berthNumber;
  const code = String(berth.berthCode || "").trim();
  const cabin = String(berth.cabinCoupeNo || "").trim();

  if (!coach || number == null) {
    return `${classCode}|${coach}|${code}|${cabin}|${berth.from}|${berth.to}|${index}`;
  }

  return `${classCode}|${coach}|${number}|${code}|${cabin}`;
}

function prepareBerths(berths, stationIndex) {
  const groups = new Map();

  for (const [index, berth] of berths.entries()) {
    const from = String(berth.from || "").trim().toUpperCase();
    const to = String(berth.to || "").trim().toUpperCase();

    const fromIndex = stationIndex.get(from);
    const toIndex = stationIndex.get(to);

    if (
      fromIndex === undefined ||
      toIndex === undefined ||
      fromIndex >= toIndex
    ) {
      continue;
    }

    const key = getBerthIdentity(berth, index);

    if (!groups.has(key)) {
      groups.set(key, []);
    }

    groups.get(key).push({
      ...berth,
      key,
      from,
      to,
      fromIndex,
      toIndex,
    });
  }

  const result = [];

  // Merge overlapping or consecutive vacant segments
  // belonging to the same physical berth.
  for (const [key, segments] of groups) {
    segments.sort((a, b) =>
      a.fromIndex - b.fromIndex || a.toIndex - b.toIndex
    );

    const merged = [];

    for (const segment of segments) {
      const previous = merged[merged.length - 1];

      if (previous && segment.fromIndex <= previous.toIndex) {
        if (segment.toIndex > previous.toIndex) {
          previous.toIndex = segment.toIndex;
          previous.to = segment.to;
        }
      } else {
        merged.push({ ...segment, key });
      }
    }

    result.push(...merged);
  }

  return result;
}

function makeLeg(berth, stations, fromIndex, toIndex) {
  return {
    classCode: berth.classCode || null,
    coachName: berth.coachName || null,
    berthNumber: berth.berthNumber ?? null,
    berthCode: berth.berthCode || null,
    cabinCoupe: berth.cabinCoupe || null,

    fromStation: getStationCode(stations[fromIndex]),
    toStation: getStationCode(stations[toIndex]),

    vacantFrom: berth.from,
    vacantTo: berth.to,
  };
}

function pathSignature(legs) {
  return legs.map((leg) => [
    leg.classCode,
    leg.coachName,
    leg.berthNumber,
    leg.fromStation,
    leg.toStation,
  ].join("|")).join(">");
}

export function findJourneyOptions({
  stations,
  berths,
  boardingStation,
  destinationStation,
  maxChanges = 4,
  maxOptions = 20,
  sameClassOnly = true,
}) {
  if (!Array.isArray(stations) || stations.length < 2) {
    throw new TypeError("A valid station sequence is required.");
  }

  if (!Array.isArray(berths)) {
    throw new TypeError("Berths must be an array.");
  }

  const codes = stations.map(getStationCode);

  if (codes.some((code) => !code)) {
    throw new TypeError("Every station must have a station code.");
  }

  const stationIndex = new Map();

  codes.forEach((code, index) => {
    if (!stationIndex.has(code)) {
      stationIndex.set(code, index);
    }
  });

  const boarding = String(boardingStation || "").trim().toUpperCase();
  const destination = String(destinationStation || "").trim().toUpperCase();

  const startIndex = stationIndex.get(boarding);
  const destinationIndex = stationIndex.get(destination);

  if (
    startIndex === undefined ||
    destinationIndex === undefined ||
    startIndex >= destinationIndex
  ) {
    throw new TypeError("Invalid boarding or destination station.");
  }

  if (!Number.isInteger(maxChanges) || maxChanges < 0) {
    throw new TypeError("maxChanges must be a non-negative integer.");
  }

  if (!Number.isInteger(maxOptions) || maxOptions < 1) {
    throw new TypeError("maxOptions must be a positive integer.");
  }

  const prepared = prepareBerths(berths, stationIndex);

  const groups = sameClassOnly
    ? [...new Set(prepared.map((b) => String(b.classCode || "").trim()))].map((cls) =>
        prepared.filter((b) => String(b.classCode || "").trim() === cls)
      )
    : [prepared];

  const solutions = [];
  const solutionSignatures = new Set();

  for (const pool of groups) {
    const eligible = pool.filter(
      (b) => b.fromIndex <= startIndex && b.toIndex > startIndex
    );

    // Breadth-first search: each transition represents one berth change.
    const queue = eligible.map((segment) => ({
      segment,
      startIndex,
      completedLegs: [],
    }));

    let head = 0;
    let groupMinChanges = null;
    const visited = new Map();

    while (head < queue.length) {
      const state = queue[head++];
      const changes = state.completedLegs.length;

      if (groupMinChanges !== null && changes > groupMinChanges) {
        break;
      }

      // Can the current berth carry the user to the destination?
      if (state.segment.toIndex >= destinationIndex) {
        const legs = [
          ...state.completedLegs,
          makeLeg(
            state.segment,
            stations,
            state.startIndex,
            destinationIndex
          ),
        ];

        const signature = pathSignature(legs);

        if (!solutionSignatures.has(signature)) {
          groupMinChanges = changes;
          solutionSignatures.add(signature);

          solutions.push({
            berthChanges: changes,
            legs,
          });
        }

        continue;
      }

      if (changes >= maxChanges) {
        continue;
      }

      // Try transferring to another berth at a station
      // where both berths are available.
      for (const next of pool) {
        if (next.key === state.segment.key) {
          continue;
        }

        const transferIndex = Math.max(
          state.startIndex + 1,
          next.fromIndex
        );

        if (
          transferIndex > state.segment.toIndex ||
          transferIndex >= next.toIndex ||
          transferIndex >= destinationIndex
        ) {
          continue;
        }

        const completedLegs = [
          ...state.completedLegs,
          makeLeg(
            state.segment,
            stations,
            state.startIndex,
            transferIndex
          ),
        ];

        const stateKey = `${next.key}|${transferIndex}`;
        const count = visited.get(stateKey) || 0;

        if (count >= maxOptions) {
          continue;
        }

        visited.set(stateKey, count + 1);

        queue.push({
          segment: next,
          startIndex: transferIndex,
          completedLegs,
        });
      }
    }
  }

  solutions.sort((a, b) => a.berthChanges - b.berthChanges);
  const minimumChanges = solutions.length > 0 ? solutions[0].berthChanges : null;

  const directMatches = solutions.filter(
    (option) => option.legs.length === 1
  );

  const seatHoppingOptions = solutions.filter(
    (option) => option.legs.length > 1
  );

  return {
    journey: {
      boardingStation: boarding,
      destinationStation: destination,
    },

    minimumBerthChanges: minimumChanges,
    directMatches,
    seatHoppingOptions,
    options: solutions.slice(0, maxOptions),

    message:
      solutions.length > 0
        ? minimumChanges === 0
          ? "Direct vacant berths found."
          : `Journey options found with ${minimumChanges} berth change(s).`
        : "No continuous berth combination found for this journey.",
  };
}