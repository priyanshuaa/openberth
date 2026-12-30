/**
 * Pure IRCTC segment-matching and validation helpers.
 * Runs in both the browser and Node.js unit tests.
 */

export function normalizeTrainNo(value) {
  const cleaned = String(value || "").trim();
  if (!/^\d{5}$/.test(cleaned)) {
    throw new Error("Train number must be exactly 5 digits.");
  }
  return cleaned;
}

export function normalizeDate(value) {
  const cleaned = String(value || "").trim();
  if (!/^\d{4}-\d{2}-\d{2}$/.test(cleaned)) {
    throw new Error("Journey date must be in YYYY-MM-DD format.");
  }
  return cleaned;
}

export function normalizeStationCode(value, label = "Station") {
  const cleaned = String(value || "").trim().toUpperCase();
  if (!/^[A-Z0-9]{1,6}$/.test(cleaned)) {
    throw new Error(`${label} code is invalid.`);
  }
  return cleaned;
}

export function classifyBerthSegment(berth, stationSerialMap, boardingSerial, destSerial) {
  const fromCode = String(berth.from || "").trim().toUpperCase();
  const toCode = String(berth.to || "").trim().toUpperCase();
  const fromSerial = stationSerialMap.get(fromCode);
  const toSerial = stationSerialMap.get(toCode);

  if (!Number.isFinite(fromSerial) || !Number.isFinite(toSerial)) {
    return null;
  }
  if (fromSerial <= boardingSerial && toSerial >= destSerial) {
    return "full";
  }
  if (fromSerial < destSerial && toSerial > boardingSerial) {
    return "partial";
  }
  return null;
}

export function formatBerthItem(berth, classCode, matchType) {
  const rawCode = String(berth.berthCode || "").trim();
  return {
    classCode,
    coachName: String(berth.coachName || "").trim(),
    berthNumber: berth.berthNumber ?? null,
    berthCode: rawCode || "-",
    cabinCoupe: berth.cabinCoupe ? String(berth.cabinCoupe).trim() : null,
    cabinCoupeNo: berth.cabinCoupeNo ? String(berth.cabinCoupeNo).trim() : null,
    from: String(berth.from || "").trim().toUpperCase(),
    to: String(berth.to || "").trim().toUpperCase(),
    splitNo: berth.splitNo ?? null,
    matchType,
  };
}
