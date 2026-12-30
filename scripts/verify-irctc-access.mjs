/**
 * Stage 3 verification script:
 * Tests whether standard server-side fetch() (without browser cookies or Akamai sensor JS)
 * can access the IRCTC schedule and online-charts endpoints.
 */

const TIMEOUT_MS = 30000;

async function timedFetch(label, url, options = {}) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), TIMEOUT_MS);
  const started = Date.now();

  try {
    const res = await fetch(url, { ...options, signal: controller.signal });
    const ms = Date.now() - started;
    const contentType = res.headers.get("content-type") || "";
    const text = await res.text();

    let json = null;
    try {
      json = JSON.parse(text);
    } catch {
      // Response is not JSON (e.g. HTML block page or 504 gateway error)
    }

    console.log(`\n[${label}]`);
    console.log(`  Status: ${res.status} ${res.statusText} (${ms} ms)`);
    console.log(`  Content-Type: ${contentType}`);

    if (json && typeof json === "object") {
      console.log(`  JSON keys: ${Object.keys(json).join(", ")}`);
    } else {
      const preview = text.replace(/\s+/g, " ").slice(0, 180);
      console.log(`  Body preview: ${preview}`);
    }

    return { ok: res.ok, status: res.status, json };
  } catch (err) {
    const ms = Date.now() - started;
    console.log(`\n[${label}]`);
    console.log(`  Error after ${ms} ms: ${err.name}: ${err.message}`);
    return { ok: false, status: 0, json: null };
  } finally {
    clearTimeout(timer);
  }
}

async function main() {
  const trainNo = process.argv[2] || "12657";
  const jDate = process.argv[3] || "2026-12-17";
  const boardingStation = process.argv[4] || "MAS";
  const requestedCls = process.argv[5] || "";

  console.log(`Testing IRCTC endpoints via Node fetch() for train=${trainNo}, jDate=${jDate}, boarding=${boardingStation}`);

  // 1. Schedule enquiry
  const sched = await timedFetch(
    "1. trnscheduleenquiry",
    `https://www.irctc.co.in/eticketing/protected/mapps1/trnscheduleenquiry/${trainNo}`,
    {
      method: "GET",
      headers: {
        accept: "application/json, text/plain, */*",
        bmirak: "webbm",
        greq: String(Date.now()),
        referer: "https://www.irctc.co.in/online-charts/",
      },
    }
  );
  if (sched.json?.stationList) {
    console.log(`  stationList count: ${sched.json.stationList.length}`);
  }

  // 2. Train composition
  const comp = await timedFetch(
    "2. trainComposition",
    "https://www.irctc.co.in/online-charts/api/trainComposition",
    {
      method: "POST",
      headers: {
        accept: "application/json",
        "content-type": "application/json",
        origin: "https://www.irctc.co.in",
        referer: "https://www.irctc.co.in/online-charts/",
      },
      body: JSON.stringify({ trainNo, jDate, boardingStation }),
    }
  );
  if (Array.isArray(comp.json?.cdd)) {
    console.log(`  coaches (cdd) count: ${comp.json.cdd.length}`);
    console.log(`  remote: ${comp.json.remote}, trainStartDate: ${comp.json.trainStartDate}`);
  }

  // 3. Vacant berth
  const remoteStation = comp.json?.remote || boardingStation;
  const trainSourceStation = comp.json?.from || boardingStation;
  const chartDate = comp.json?.trainStartDate || jDate;
  const cls = requestedCls || comp.json?.cdd?.find((c) => c.vacantBerths > 0)?.classCode || "1A";

  const vacant = await timedFetch(
    `3. vacantBerth (cls=${cls})`,
    "https://www.irctc.co.in/online-charts/api/vacantBerth",
    {
      method: "POST",
      headers: {
        accept: "application/json",
        "content-type": "application/json",
        origin: "https://www.irctc.co.in",
        referer: "https://www.irctc.co.in/online-charts/traincomposition",
      },
      body: JSON.stringify({
        trainNo,
        boardingStation,
        remoteStation,
        trainSourceStation,
        jDate: chartDate,
        cls,
        chartType: "1",
      }),
    }
  );
  if (Array.isArray(vacant.json?.vbd)) {
    console.log(`  vacant berths (vbd) count: ${vacant.json.vbd.length}`);
    if (vacant.json.vbd[0]) {
      console.log(`  sample vbd[0]: ${JSON.stringify(vacant.json.vbd[0])}`);
    }
  }
}

main();
