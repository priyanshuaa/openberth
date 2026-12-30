import { findJourneyOptions } from "./lib/journey-planner.js";
import { classifyBerthSegment, formatBerthItem } from "./lib/irctc-utils.js";

const trainNoInput = document.getElementById("train-no");
const loadStationsBtn = document.getElementById("load-stations-btn");
const journeyDateInput = document.getElementById("journey-date");
const trainMetaEl = document.getElementById("train-meta");
const boardingSelect = document.getElementById("boarding-station");
const destSelect = document.getElementById("dest-station");
const findBtn = document.getElementById("find-btn");
const demoBtn = document.getElementById("demo-btn");
const searchForm = document.getElementById("search-form");

const statusBanner = document.getElementById("status-banner");
const resultsSection = document.getElementById("results-section");
const chartSummaryEl = document.getElementById("chart-summary");
const noticesBox = document.getElementById("notices-box");
const journeySection = document.getElementById("journey-section");
const journeyStatus = document.getElementById("journey-status");
const journeySummary = document.getElementById("journey-change-summary");
const journeyResults = document.getElementById("journey-results");
const classTbody = document.getElementById("class-tbody");
const classFilter = document.getElementById("class-filter");
const fullHeading = document.getElementById("full-heading");
const fullTbody = document.getElementById("full-tbody");
const partialHeading = document.getElementById("partial-heading");
const partialTbody = document.getElementById("partial-tbody");

const BERTH_LABELS = {
  L: "Lower",
  M: "Middle",
  U: "Upper",
  P: "Side Lower",
  R: "Side Upper",
  S: "Seat",
  "-": "-",
};

const state = {
  schedule: null,
  composition: null,
  query: null,
  classStates: new Map(),
  fullMatches: [],
  partialMatches: [],
  activeSearchId: 0,
};

function getTodayLocalDate() {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, "0");
  const d = String(now.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

journeyDateInput.value = getTodayLocalDate();

function setStatus(message, type = "info") {
  if (!message) {
    statusBanner.hidden = true;
    statusBanner.textContent = "";
    statusBanner.className = "status";
    return;
  }
  statusBanner.hidden = false;
  statusBanner.textContent = message;
  statusBanner.className = `status ${type}`;
}

function clearStations() {
  state.schedule = null;
  trainMetaEl.hidden = true;
  trainMetaEl.textContent = "";
  boardingSelect.innerHTML = '<option value="">Enter train number first</option>';
  boardingSelect.disabled = true;
  destSelect.innerHTML = '<option value="">Select boarding station first</option>';
  destSelect.disabled = true;
  findBtn.disabled = true;
}

function formatStationLabel(station) {
  const time = station.departureTime !== "--" ? `Dep ${station.departureTime}` : `Arr ${station.arrivalTime}`;
  return `${station.code} — ${station.name} (${time}, Day ${station.dayCount})`;
}

function populateBoardingStations(stations) {
  boardingSelect.innerHTML = "";
  const selectable = stations.slice(0, -1);
  for (const st of selectable) {
    const opt = document.createElement("option");
    opt.value = st.code;
    opt.textContent = formatStationLabel(st);
    if (st.boardingDisabled) {
      opt.disabled = true;
      opt.textContent += " [Boarding disabled]";
    }
    boardingSelect.appendChild(opt);
  }
  boardingSelect.disabled = selectable.length === 0;
  populateDestinationStations();
}

function populateDestinationStations() {
  destSelect.innerHTML = "";
  if (!state.schedule) {
    destSelect.disabled = true;
    findBtn.disabled = true;
    return;
  }

  const boardingCode = boardingSelect.value;
  const boardingStation = state.schedule.stations.find((s) => s.code === boardingCode);
  if (!boardingStation) {
    destSelect.disabled = true;
    findBtn.disabled = true;
    return;
  }

  const laterStations = state.schedule.stations.filter((s) => s.serial > boardingStation.serial);
  for (const st of laterStations) {
    const opt = document.createElement("option");
    opt.value = st.code;
    const time = st.arrivalTime !== "--" ? `Arr ${st.arrivalTime}` : `Dep ${st.departureTime}`;
    opt.textContent = `${st.code} — ${st.name} (${time}, Day ${st.dayCount})`;
    destSelect.appendChild(opt);
  }

  if (laterStations.length > 0) {
    destSelect.value = laterStations[laterStations.length - 1].code;
    destSelect.disabled = false;
    findBtn.disabled = false;
  } else {
    destSelect.disabled = true;
    findBtn.disabled = true;
  }
}

const IRCTC_ORIGIN = "https://www.irctc.co.in";
const SCHEDULE_TIMEOUT_MS = 15000;
const COMPOSITION_TIMEOUT_MS = 25000;
const VACANT_BERTH_TIMEOUT_MS = 25000;

async function fetchIrctcJson(url, options, timeoutMs, label) {
  const maxAttempts = 2;

  for (let attempt = 1; attempt <= maxAttempts; attempt++) {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), timeoutMs);

    try {
      const res = await fetch(url, { ...options, signal: controller.signal });
      const data = await res.json().catch(() => null);

      if (!res.ok) {
        throw new Error(`IRCTC ${label} returned HTTP ${res.status}.`);
      }
      if (!data || typeof data !== "object") {
        throw new Error(`IRCTC ${label} returned an unreadable response.`);
      }
      return data;
    } catch (err) {
      const isTimeout = err?.name === "AbortError";
      const isTransient = isTimeout || err?.name === "TypeError";
      if (attempt < maxAttempts && isTransient) {
        await new Promise((r) => setTimeout(r, 400));
        continue;
      }
      if (isTimeout) {
        throw new Error(`IRCTC ${label} did not respond within ${Math.round(timeoutMs / 1000)}s.`);
      }
      throw err;
    } finally {
      clearTimeout(timer);
    }
  }
}

async function fetchScheduleDirect(trainNo) {
  const data = await fetchIrctcJson(
    `${IRCTC_ORIGIN}/eticketing/protected/mapps1/trnscheduleenquiry/${trainNo}`,
    {
      method: "GET",
      headers: {
        accept: "application/json, text/plain, */*",
        bmirak: "webbm",
        greq: String(Date.now()),
      },
    },
    SCHEDULE_TIMEOUT_MS,
    "train schedule"
  );

  if (data.errorMessage || !Array.isArray(data.stationList) || data.stationList.length === 0) {
    throw new Error(data.errorMessage || `No schedule found for train ${trainNo}.`);
  }

  const stations = [...data.stationList]
    .map((s) => ({
      code: String(s.stationCode || "").trim().toUpperCase(),
      name: String(s.stationName || "").trim(),
      arrivalTime: s.arrivalTime || "--",
      departureTime: s.departureTime || "--",
      haltTime: s.haltTime || "--",
      distanceKm: Number(s.distance || 0),
      dayCount: Number(s.dayCount || 1),
      serial: Number(s.stnSerialNumber || 0),
      boardingDisabled: String(s.boardingDisabled).toLowerCase() === "true",
    }))
    .filter((s) => s.code && s.serial > 0)
    .sort((a, b) => a.serial - b.serial);

  return {
    trainNumber: String(data.trainNumber || trainNo),
    trainName: String(data.trainName || "").trim(),
    stationFrom: String(data.stationFrom || "").trim(),
    stationTo: String(data.stationTo || "").trim(),
    stations,
  };
}

async function fetchCompositionDirect(trainNo, jDate, boardingStation) {
  const composition = await fetchIrctcJson(
    `${IRCTC_ORIGIN}/online-charts/api/trainComposition`,
    {
      method: "POST",
      headers: {
        accept: "application/json, text/plain, */*",
        "content-type": "application/json",
        bmirak: "webbm",
        greq: String(Date.now()),
      },
      body: JSON.stringify({ trainNo, jDate, boardingStation }),
    },
    COMPOSITION_TIMEOUT_MS,
    "train composition"
  );

  const chartStatus = composition.chartStatusResponseDto || {};
  const coaches = Array.isArray(composition.cdd) ? composition.cdd : [];

  if (composition.error || coaches.length === 0) {
    return {
      chartPrepared: false,
      chartMessage:
        composition.error || "Reservation chart is not prepared yet for this train/date/station.",
      train: {
        number: trainNo,
        name: composition.trainName || "",
        from: composition.from || null,
        to: composition.to || null,
        startDate: composition.trainStartDate || jDate,
        remote: composition.remote || null,
        nextRemote: composition.nextRemote || null,
        chartOneDate: composition.chartOneDate || null,
        chartTwoDate: composition.chartTwoDate || null,
        chartOneFlag: chartStatus.chartOneFlag ?? null,
        chartTwoFlag: chartStatus.chartTwoFlag ?? null,
      },
      classes: [],
      coaches: [],
    };
  }

  const classes = [...new Set(coaches.map((c) => String(c.classCode || "").trim()).filter(Boolean))];
  return {
    chartPrepared: true,
    chartMessage: null,
    train: {
      number: String(composition.trainNo || trainNo),
      name: String(composition.trainName || "").trim(),
      from: String(composition.from || "").trim(),
      to: String(composition.to || "").trim(),
      startDate: composition.trainStartDate || jDate,
      remote: composition.remote || boardingStation,
      nextRemote: composition.nextRemote || null,
      chartOneDate: composition.chartOneDate || null,
      chartTwoDate: composition.chartTwoDate || null,
      chartOneFlag: chartStatus.chartOneFlag ?? null,
      chartTwoFlag: chartStatus.chartTwoFlag ?? null,
    },
    classes,
    coaches: coaches.map((c) => ({
      coachName: c.coachName,
      classCode: c.classCode,
      vacantBerths: Number(c.vacantBerths || 0),
    })),
  };
}

async function fetchClassVacanciesDirect({
  trainNo,
  boarding,
  destination,
  cls,
  remote,
  source,
  chartDate,
}) {
  const stationSerialMap = new Map((state.schedule?.stations || []).map((s) => [s.code, s.serial]));
  const boardingSerial = stationSerialMap.get(boarding);
  const destSerial = stationSerialMap.get(destination);

  if (!Number.isFinite(boardingSerial) || !Number.isFinite(destSerial) || boardingSerial >= destSerial) {
    throw new Error(`Invalid route segment ${boarding} -> ${destination}.`);
  }

  const resp = await fetchIrctcJson(
    `${IRCTC_ORIGIN}/online-charts/api/vacantBerth`,
    {
      method: "POST",
      headers: {
        accept: "application/json, text/plain, */*",
        "content-type": "application/json",
        bmirak: "webbm",
        greq: String(Date.now()),
      },
      body: JSON.stringify({
        trainNo,
        boardingStation: boarding,
        remoteStation: remote || boarding,
        trainSourceStation: source || boarding,
        jDate: chartDate,
        cls,
        chartType: "1",
      }),
    },
    VACANT_BERTH_TIMEOUT_MS,
    `vacant berths (${cls})`
  );

  const list = Array.isArray(resp.vbd) ? resp.vbd : [];
  const fullMatches = [];
  const partialMatches = [];

  for (const item of list) {
    const matchType = classifyBerthSegment(item, stationSerialMap, boardingSerial, destSerial);
    if (matchType === "full") {
      fullMatches.push(formatBerthItem(item, cls, "full"));
    } else if (matchType === "partial") {
      partialMatches.push(formatBerthItem(item, cls, "partial"));
    }
  }

  return {
    classCode: cls,
    rawVacantCount: list.length,
    error: resp.error && list.length === 0 ? resp.error : null,
    fullMatches,
    partialMatches,
  };
}

async function loadTrainSchedule() {
  const trainNo = trainNoInput.value.trim();
  if (!/^\d{5}$/.test(trainNo)) {
    clearStations();
    setStatus("Please enter a valid 5-digit train number.", "error");
    return;
  }

  setStatus(`Loading route for train ${trainNo}...`, "info");
  loadStationsBtn.disabled = true;
  clearStations();

  try {
    const schedule = await fetchScheduleDirect(trainNo);
    state.schedule = schedule;
    trainMetaEl.hidden = false;
    trainMetaEl.textContent = `${schedule.trainNumber} — ${schedule.trainName} (${schedule.stationFrom} → ${schedule.stationTo}, ${schedule.stations.length} stops)`;
    populateBoardingStations(schedule.stations);
    setStatus("");
  } catch (err) {
    setStatus(err.message, "error");
  } finally {
    loadStationsBtn.disabled = false;
  }
}

function renderChartSummary() {
  const comp = state.composition;
  const q = state.query;
  if (!comp || !q) return;

  const t = comp.train;
  const chartTypeText = t.chartTwoDate
    ? `Second chart prepared: ${t.chartTwoDate} (First chart: ${t.chartOneDate || "-"})`
    : t.chartOneDate
      ? `First chart prepared: ${t.chartOneDate}`
      : "Chart status available";

  chartSummaryEl.innerHTML = "";
  const lines = [
    `${t.number} — ${t.name} | Segment: ${q.boarding} → ${q.destination} on ${q.jDate}`,
    `${chartTypeText} | Charting station: ${t.remote || "-"} (Next: ${t.nextRemote || "-"})`,
  ];
  for (const text of lines) {
    const p = document.createElement("p");
    p.textContent = text;
    chartSummaryEl.appendChild(p);
  }
}

function renderNotices() {
  const messages = [];
  const comp = state.composition;
  if (comp?.train?.startDate && state.query?.jDate && comp.train.startDate !== state.query.jDate) {
    messages.push(
      `Train originates on ${comp.train.startDate} for boarding at ${state.query.boarding} on ${state.query.jDate}.`
    );
  }
  const timedOut = [...state.classStates.values()].filter((c) => c.status === "error");
  if (timedOut.length > 0) {
    messages.push(
      `Some classes did not respond (${timedOut.map((c) => c.classCode).join(", ")}). You can retry them individually below.`
    );
  }

  if (messages.length === 0) {
    noticesBox.hidden = true;
    noticesBox.innerHTML = "";
    return;
  }

  noticesBox.hidden = false;
  noticesBox.innerHTML = "";
  const ul = document.createElement("ul");
  for (const msg of messages) {
    const li = document.createElement("li");
    li.textContent = msg;
    ul.appendChild(li);
  }
  noticesBox.appendChild(ul);
}

function getCoachSummaryByClass(classCode) {
  const coaches = (state.composition?.coaches || []).filter((c) => c.classCode === classCode);
  const totalEndToEnd = coaches.reduce((sum, c) => sum + Number(c.vacantBerths || 0), 0);
  return `${totalEndToEnd} across ${coaches.length} coach(es)`;
}

function renderClassTable() {
  classTbody.innerHTML = "";
  for (const item of state.classStates.values()) {
    const tr = document.createElement("tr");

    const tdClass = document.createElement("td");
    tdClass.textContent = item.classCode;

    const tdChart = document.createElement("td");
    tdChart.textContent = getCoachSummaryByClass(item.classCode);

    const tdFull = document.createElement("td");
    tdFull.textContent = item.status === "done" ? String(item.fullCount) : "-";

    const tdPartial = document.createElement("td");
    tdPartial.textContent = item.status === "done" ? String(item.partialCount) : "-";

    const tdStatus = document.createElement("td");
    if (item.status === "pending") {
      tdStatus.textContent = "Queued";
    } else if (item.status === "loading") {
      tdStatus.textContent = "Checking IRCTC...";
    } else if (item.status === "done") {
      tdStatus.textContent = item.rawCount === 0 && item.note ? item.note : "Loaded";
    } else {
      tdStatus.textContent = item.note || "Failed";
      const retryBtn = document.createElement("button");
      retryBtn.type = "button";
      retryBtn.className = "retry-btn";
      retryBtn.textContent = "Retry";
      retryBtn.addEventListener("click", () => retrySingleClass(item.classCode));
      tdStatus.appendChild(retryBtn);
    }

    tr.append(tdClass, tdChart, tdFull, tdPartial, tdStatus);
    classTbody.appendChild(tr);
  }
}

function formatBerthType(code) {
  if (!code || code === "-") return "-";
  return BERTH_LABELS[code] ? `${code} (${BERTH_LABELS[code]})` : code;
}

function renderBerthRows(tbody, list, emptyText) {
  tbody.innerHTML = "";
  const selectedClass = classFilter.value;
  const filtered =
    selectedClass === "ALL" ? list : list.filter((b) => b.classCode === selectedClass);

  if (filtered.length === 0) {
    const tr = document.createElement("tr");
    const td = document.createElement("td");
    td.colSpan = 6;
    td.textContent = emptyText;
    tr.appendChild(td);
    tbody.appendChild(tr);
    return 0;
  }

  for (const b of filtered) {
    const tr = document.createElement("tr");
    const cabinText = [b.cabinCoupe, b.cabinCoupeNo].filter(Boolean).join(" ") || "-";
    const cells = [
      b.classCode,
      b.coachName,
      String(b.berthNumber ?? "-"),
      formatBerthType(b.berthCode),
      cabinText,
      `${b.from} → ${b.to}`,
    ];
    for (const val of cells) {
      const td = document.createElement("td");
      td.textContent = val;
      tr.appendChild(td);
    }
    tbody.appendChild(tr);
  }
  return filtered.length;
}

function renderAllBerthTables() {
  const fullShown = renderBerthRows(
    fullTbody,
    state.fullMatches,
    "No full-journey vacant berths found for the selected filter."
  );
  const partialShown = renderBerthRows(
    partialTbody,
    state.partialMatches,
    "No partial-segment vacant berths found for the selected filter."
  );
  fullHeading.textContent = `Full Journey Vacant Berths (${fullShown})`;
  partialHeading.textContent = `Partial Segment Vacant Berths (${partialShown})`;
}
function getJourneyStationLabel(code) {
  const station = state.schedule?.stations.find(
    (s) => s.code === code
  );

  return station ? `${station.code} — ${station.name}` : code;
}

function renderJourneyPaths(data) {
  journeyResults.innerHTML = "";

  const options = data.options || [];

  if (options.length === 0) {
    journeySummary.textContent = "No complete path";
    journeyStatus.textContent =
      data.message || "No continuous berth combination found.";
    return;
  }

  const changes = data.minimumBerthChanges;

  journeySummary.textContent =
    changes === 0
      ? "Direct berth available"
      : `${changes} berth change${changes === 1 ? "" : "s"}`;

  journeyStatus.textContent =
    `${options.length} journey option(s) found.`;

  for (const option of options) {
    const card = document.createElement("article");
    card.className = "journey-card";

    const heading = document.createElement("h3");

    heading.textContent =
      option.berthChanges === 0
        ? "Direct journey"
        : `${option.berthChanges} berth change${option.berthChanges === 1 ? "" : "s"}`;

    card.appendChild(heading);

    const description = document.createElement("p");
    description.className = "journey-card-description";
    description.textContent =
      `${option.legs.length} berth section(s) · ` +
      `${option.berthChanges} change(s)`;

    card.appendChild(description);

    option.legs.forEach((leg, index) => {
      const legElement = document.createElement("div");
      legElement.className = "journey-leg";

      const berthTitle = document.createElement("strong");

      berthTitle.textContent = [
        leg.classCode || "Unknown class",
        leg.coachName || "Unknown coach",
        `Berth ${leg.berthNumber ?? "-"}`,
        leg.berthCode && leg.berthCode !== "-" ? `(${formatBerthType(leg.berthCode)})` : "",
      ].filter(Boolean).join(" · ");

      const route = document.createElement("p");
      route.textContent =
        `${getJourneyStationLabel(leg.fromStation)} → ` +
        `${getJourneyStationLabel(leg.toStation)}`;

      const legNumber = document.createElement("span");
      legNumber.className = "journey-leg-number";
      legNumber.textContent = `Section ${index + 1}`;

      legElement.append(legNumber, berthTitle, route);
      card.appendChild(legElement);
    });

    journeyResults.appendChild(card);
  }
}

function updateJourneyPaths(searchId) {
  if (!state.schedule || !state.query) return;

  journeyStatus.textContent = "Calculating journey combinations...";
  journeySummary.textContent = "";
  journeyResults.innerHTML = "";

  try {
    const data = findJourneyOptions({
      stations: state.schedule.stations,
      berths: [...state.fullMatches, ...state.partialMatches],
      boardingStation: state.query.boarding,
      destinationStation: state.query.destination,
      maxChanges: 4,
      maxOptions: 20,
    });

    if (searchId !== state.activeSearchId) return;

    renderJourneyPaths(data);
  } catch (err) {
    if (searchId !== state.activeSearchId) return;

    journeySummary.textContent = "Calculation failed";
    journeyStatus.textContent = err.message;
  }
}

function populateClassFilter(classes) {
  const prev = classFilter.value;
  classFilter.innerHTML = '<option value="ALL">All classes</option>';
  for (const cls of classes) {
    const opt = document.createElement("option");
    opt.value = cls;
    opt.textContent = cls;
    classFilter.appendChild(opt);
  }
  classFilter.value = classes.includes(prev) ? prev : "ALL";
}

async function queryClassVacancies(cls, searchId) {
  const q = state.query;
  const comp = state.composition;
  const entry = state.classStates.get(cls);
  if (!entry || !q || !comp) return;

  entry.status = "loading";
  entry.note = "";
  renderClassTable();

  try {
    const data = await fetchClassVacanciesDirect({
      trainNo: q.trainNo,
      boarding: q.boarding,
      destination: q.destination,
      cls,
      remote: comp.train.remote || "",
      source: comp.train.from || "",
      chartDate: comp.train.startDate || q.jDate,
    });
    if (searchId !== state.activeSearchId) return;

    state.fullMatches = state.fullMatches
      .filter((b) => b.classCode !== cls)
      .concat(data.fullMatches || []);
    state.partialMatches = state.partialMatches
      .filter((b) => b.classCode !== cls)
      .concat(data.partialMatches || []);

    entry.status = "done";
    entry.fullCount = (data.fullMatches || []).length;
    entry.partialCount = (data.partialMatches || []).length;
    entry.rawCount = data.rawVacantCount || 0;
    entry.note = data.error || "";
  } catch (err) {
    if (searchId !== state.activeSearchId) return;
    entry.status = "error";
    entry.note = err.message;
  }

  renderClassTable();
  renderAllBerthTables();
  renderNotices();
}

async function retrySingleClass(cls) {
  const searchId = state.activeSearchId;
  setStatus(`Retrying class ${cls}...`, "info");
  await queryClassVacancies(cls, searchId);
await updateJourneyPaths(searchId);
  if (searchId === state.activeSearchId) {
    setStatus("");
  }
}

async function handleSearchSubmit(event) {
  event.preventDefault();
  if (!state.schedule) {
    setStatus("Load a train's stations first.", "error");
    return;
  }

  const trainNo = trainNoInput.value.trim();
  const jDate = journeyDateInput.value;
  const boarding = boardingSelect.value;
  const destination = destSelect.value;

  if (!jDate || !boarding || !destination) {
    setStatus("Please select date, boarding station, and destination station.", "error");
    return;
  }

  const searchId = ++state.activeSearchId;
  state.query = { trainNo, jDate, boarding, destination };
  state.composition = null;
  state.classStates.clear();
  state.fullMatches = [];
  state.partialMatches = [];
  resultsSection.hidden = true;
  findBtn.disabled = true;

  setStatus(`Checking chart status for train ${trainNo} at ${boarding}...`, "info");

  try {
    const comp = await fetchCompositionDirect(trainNo, jDate, boarding);
    if (searchId !== state.activeSearchId) return;

    state.composition = comp;

    if (!comp.chartPrepared) {
      setStatus(comp.chartMessage || "Reservation chart is not prepared yet.", "error");
      findBtn.disabled = false;
      return;
    }

    for (const cls of comp.classes) {
      state.classStates.set(cls, {
        classCode: cls,
        status: "pending",
        fullCount: 0,
        partialCount: 0,
        rawCount: 0,
        note: "",
      });
    }

   resultsSection.hidden = false;
journeySection.hidden = false;

journeyStatus.textContent =
  "Waiting for vacancy information...";

journeySummary.textContent = "";
journeyResults.innerHTML = "";

populateClassFilter(comp.classes);
    renderChartSummary();
    renderClassTable();
    renderAllBerthTables();
    renderNotices();

    // Query one class at a time to avoid IRCTC concurrency timeouts
    for (let i = 0; i < comp.classes.length; i++) {
      if (searchId !== state.activeSearchId) return;
      const cls = comp.classes[i];
      setStatus(`Checking vacant berths for ${cls} (${i + 1} of ${comp.classes.length})...`, "info");
      await queryClassVacancies(cls, searchId);
    }
await updateJourneyPaths(searchId);

    if (searchId === state.activeSearchId) {
      setStatus("");
    }
  } catch (err) {
    if (searchId === state.activeSearchId) {
      setStatus(err.message, "error");
    }
  } finally {
    if (searchId === state.activeSearchId) {
      findBtn.disabled = false;
    }
  }
}
async function loadDemoData() {
  const searchId = ++state.activeSearchId;
  const demoDate = getTodayLocalDate();

  const stations = [
    {
      code: "RJPB",
      name: "Rajendra Nagar Terminal",
      serial: 1,
      dayCount: "1",
      arrivalTime: "--",
      departureTime: "20:00",
      boardingDisabled: false,
    },
    {
      code: "DDU",
      name: "Pt. Deen Dayal Upadhyaya Junction",
      serial: 2,
      dayCount: "1",
      arrivalTime: "23:00",
      departureTime: "23:10",
      boardingDisabled: false,
    },
    {
      code: "PRYJ",
      name: "Prayagraj Junction",
      serial: 3,
      dayCount: "2",
      arrivalTime: "02:00",
      departureTime: "02:10",
      boardingDisabled: false,
    },
    {
      code: "CNB",
      name: "Kanpur Central",
      serial: 4,
      dayCount: "2",
      arrivalTime: "06:00",
      departureTime: "06:10",
      boardingDisabled: false,
    },
    {
      code: "NDLS",
      name: "New Delhi",
      serial: 5,
      dayCount: "2",
      arrivalTime: "11:00",
      departureTime: "--",
      boardingDisabled: false,
    },
  ];

  // Synthetic data only. These are NOT actual available berths.
  const demoBerths = [
    {
      classCode: "3A",
      coachName: "B1",
      berthNumber: 12,
      berthCode: "L",
      from: "RJPB",
      to: "DDU",
    },
    {
      classCode: "3A",
      coachName: "B2",
      berthNumber: 21,
      berthCode: "U",
      from: "DDU",
      to: "NDLS",
    },
    {
      classCode: "SL",
      coachName: "S1",
      berthNumber: 14,
      berthCode: "M",
      from: "RJPB",
      to: "PRYJ",
    },
    {
      classCode: "SL",
      coachName: "S2",
      berthNumber: 8,
      berthCode: "L",
      from: "PRYJ",
      to: "NDLS",
    },
    {
      classCode: "3A",
      coachName: "B3",
      berthNumber: 3,
      berthCode: "U",
      from: "RJPB",
      to: "CNB",
    },
    {
      classCode: "3A",
      coachName: "B4",
      berthNumber: 11,
      berthCode: "L",
      from: "CNB",
      to: "NDLS",
    },
  ];

  state.schedule = {
    trainNumber: "12345",
    trainName: "OpenBerth Demo Express",
    stationFrom: "RJPB",
    stationTo: "NDLS",
    stations,
  };

  state.query = {
    trainNo: "12345",
    jDate: demoDate,
    boarding: "RJPB",
    destination: "NDLS",
  };

  state.composition = {
    chartPrepared: true,
    classes: ["3A", "SL"],
    train: {
      number: "12345",
      name: "OpenBerth Demo Express",
      from: "RJPB",
      to: "NDLS",
      startDate: demoDate,
      remote: "RJPB",
      nextRemote: "NDLS",
      chartOneDate: "DEMO DATA",
      chartTwoDate: null,
    },
    coaches: [
      { coachName: "B1", classCode: "3A", vacantBerths: 0 },
      { coachName: "B2", classCode: "3A", vacantBerths: 0 },
      { coachName: "B3", classCode: "3A", vacantBerths: 0 },
      { coachName: "B4", classCode: "3A", vacantBerths: 0 },
      { coachName: "S1", classCode: "SL", vacantBerths: 0 },
      { coachName: "S2", classCode: "SL", vacantBerths: 0 },
    ],
  };

  state.classStates.clear();

  state.fullMatches = [];
  state.partialMatches = demoBerths;

  for (const cls of ["3A", "SL"]) {
    const classBerths = demoBerths.filter(
      (berth) => berth.classCode === cls
    );

    state.classStates.set(cls, {
      classCode: cls,
      status: "done",
      fullCount: 0,
      partialCount: classBerths.length,
      rawCount: classBerths.length,
      note: "",
    });
  }

  trainNoInput.value = "12345";
  journeyDateInput.value = demoDate;

  trainMetaEl.hidden = false;
  trainMetaEl.textContent =
    "12345 — OpenBerth Demo Express (RJPB → NDLS, 5 stops)";

  populateBoardingStations(stations);
  boardingSelect.value = "RJPB";
  populateDestinationStations();

  resultsSection.hidden = false;
  journeySection.hidden = false;

  populateClassFilter(["3A", "SL"]);
  renderChartSummary();
  renderClassTable();
  renderAllBerthTables();
  renderNotices();

  setStatus(
    "Demo mode: using synthetic data. No live IRCTC availability.",
    "info"
  );

  await updateJourneyPaths(searchId);
}
trainNoInput.addEventListener("input", () => {
  const digits = trainNoInput.value.replace(/\D/g, "").slice(0, 5);
  trainNoInput.value = digits;
  if (digits.length === 5) {
    loadTrainSchedule();
  } else if (state.schedule) {
    clearStations();
  }
});

loadStationsBtn.addEventListener("click", loadTrainSchedule);
boardingSelect.addEventListener("change", populateDestinationStations);
classFilter.addEventListener("change", renderAllBerthTables);
searchForm.addEventListener("submit", handleSearchSubmit);
demoBtn.addEventListener("click", loadDemoData);
