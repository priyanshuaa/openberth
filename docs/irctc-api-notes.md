# IRCTC Online Charts & Schedule API Research Notes

> **Status:** Stage 2 (Browser Research) & Stage 3a (Local Non-Browser `fetch()` Verification) Complete — **Stage 3b (Deployed Cloudflare Edge IP Check Pending)**  
> **Observed Date:** 2026-12-17 (~20:24–21:55 IST) via `https://www.irctc.co.in/online-charts/` and `scripts/verify-irctc-access.mjs`  
> **Disclaimer:** These endpoints are internal IRCTC web application endpoints, **not** official public developer APIs. IRCTC's Terms of Service prohibit automated scraping, bots, and unauthorized programmatic extraction. Do not store cookies, session tokens, or passenger PII, and do not attempt to bypass anti-bot protections.

---

## 1. High-Level Flow (How IRCTC Online Charts Works)

1. **Train List (Autocomplete):** `GET /eticketing/trainList` loads the train list on initial page load.
2. **Train Schedule & Stations:** `GET /eticketing/protected/mapps1/trnscheduleenquiry/<trainNo>` returns the ordered station list (`stationList`), departure/arrival times, `dayCount`, and `stnSerialNumber`.
3. **Train Composition & Chart Status:** `POST /online-charts/api/trainComposition` returns the list of coaches (`cdd`), summary end-to-end vacant berth counts per coach, charting station metadata (`remote`, `nextRemote`, `trainStartDate`), and First/Second chart flags (`chartStatusResponseDto`).
4. **Vacant Berths by Class:** `POST /online-charts/api/vacantBerth` returns every vacant berth segment (`vbd[]`, with `from` and `to` station codes) for a given class (`cls`).
5. **Coach Layout & Segment Occupancy (Optional Drill-Down):** `POST /online-charts/api/coachComposition` returns every berth (`bdd[]`) in a single coach with split-leg occupancy (`bsd[]`). Note: clicking a coach with `0` end-to-end vacant berths in the UI did not trigger an API call.

> **Important UI difference for SeatKhoj:**  
> IRCTC's own `/online-charts/` UI has **no Destination Station selector** — it only accepts Train, Journey Date, and Boarding Station. However, `vacantBerth` returns exact `from` and `to` station codes for each vacant berth segment, which can be matched against `trnscheduleenquiry`'s ordered `stationList` to filter berths that cover a user's **Boarding → Destination** segment.

---

## 2. Verified Endpoint Details

*(Note: Browser network inspection omits POST request bodies; POST payload field names below were verified directly from IRCTC's frontend bundle `main.d3ec0804.chunk.js` and cross-checked against observed `content-length` header sizes. Cookies, session tokens, and any personal data are omitted.)*

### A. Train Autocomplete List
- **URL:** `https://www.irctc.co.in/eticketing/trainList`
- **Method:** `GET`
- **Observed Status:** `200`
- **Notable Headers:** `referer: https://www.irctc.co.in/online-charts/`

---

### B. Train Schedule (`trnscheduleenquiry`)
- **URL:** `https://www.irctc.co.in/eticketing/protected/mapps1/trnscheduleenquiry/<trainNo>`
- **Method:** `GET`
- **Observed Status:** `200` (tested on `22362`, `12951`, `12802`, `12621`, `12657`)
- **Required Custom Headers (observed & confirmed in `main.d3ec0804.chunk.js`):**
  - `bmirak`: `webbm`
  - `greq`: `<epoch_ms>` (e.g. `1797519307616`)
  - `accept`: `application/json, text/plain, */*`
  - `referer`: `https://www.irctc.co.in/online-charts/`

**Sanitised Sample Response (`12657`):**
```json
{
  "trainNumber": "12657",
  "trainName": "MAS SBC SF MAIL",
  "stationFrom": "MAS",
  "stationTo": "SBC",
  "stationList": [
    {
      "stationCode": "MAS",
      "stationName": "MGR CHENNAI CTL",
      "arrivalTime": "--",
      "departureTime": "22:50",
      "routeNumber": "1",
      "haltTime": "--",
      "distance": "0",
      "dayCount": "1",
      "stnSerialNumber": "1",
      "boardingDisabled": "false",
      "status": "ACTIVE"
    },
    {
      "stationCode": "AJJ",
      "stationName": "ARAKKONAM JN.",
      "arrivalTime": "23:43",
      "departureTime": "23:45",
      "routeNumber": "1",
      "haltTime": "02:00",
      "distance": "69",
      "dayCount": "1",
      "stnSerialNumber": "2",
      "boardingDisabled": "false",
      "status": "ACTIVE"
    }
  ]
}
```
*(Other observed top-level keys: `trainOwner`, `trainRunsOnMon`..`trainRunsOnSun`, `serverId`, `timeStamp`, `duration`.)*

---

### C. Train Composition (`trainComposition`)
- **URL:** `https://www.irctc.co.in/online-charts/api/trainComposition`
- **Method:** `POST`
- **Observed Statuses:** `200` (working charts), `504` (Gateway Timeout on `12951` `BRC`), or stalled at status `0` (`22362` `NDLS`, `12802` `ANVT`, `12621` `BZA`)
- **Request Headers:**
  - `accept`: `application/json`
  - `content-type`: `application/json`
  - `origin`: `https://www.irctc.co.in/`
  - `referer`: `https://www.irctc.co.in/online-charts/`

**Request Payload (`YYYY-MM-DD` date format):**
```json
{
  "trainNo": "12657",
  "jDate": "2026-12-17",
  "boardingStation": "MAS"
}
```

**Sanitised Sample Response (`12657`, Boarding `MAS`, First Chart):**
```json
{
  "cdd": [
    {
      "coachName": "A1",
      "classCode": "2A",
      "positionFromEngine": 0,
      "vacantBerths": 7
    },
    {
      "coachName": "B1",
      "classCode": "3A",
      "positionFromEngine": 0,
      "vacantBerths": 19
    },
    {
      "coachName": "H1",
      "classCode": "1A",
      "positionFromEngine": 0,
      "vacantBerths": 6
    }
  ],
  "trainNo": "12657",
  "trainName": "MAS SBC SF MAIL",
  "from": "MAS",
  "to": "SBC",
  "trainStartDate": "2026-12-17",
  "remoteLocationChartDate": "2026-12-17",
  "remote": "MAS",
  "nextRemote": "SBC",
  "avlRemoteForBooking": null,
  "destinationStation": null,
  "chartOneDate": "2026-12-17 12:56:24",
  "chartTwoDate": null,
  "error": null,
  "chartStatusResponseDto": {
    "chartOneFlag": 3,
    "chartTwoFlag": 0,
    "remoteStationCode": "MAS",
    "trainStartDate": "2026-12-17",
    "messageType": "S",
    "chartStatus": "S",
    "messageIndex": 1
  }
}
```

---

### D. Vacant Berths (`vacantBerth`)
- **URL:** `https://www.irctc.co.in/online-charts/api/vacantBerth`
- **Method:** `POST`
- **Observed Status:** `200`
- **Request Headers:**
  - `accept`: `application/json`
  - `content-type`: `application/json`
  - `origin`: `https://www.irctc.co.in/`
  - `referer`: `https://www.irctc.co.in/online-charts/traincomposition`

**Request Payload:**
```json
{
  "trainNo": "12657",
  "boardingStation": "MAS",
  "remoteStation": "MAS",
  "trainSourceStation": "MAS",
  "jDate": "2026-12-17",
  "cls": "1A",
  "chartType": "1"
}
```
*(Values for `remoteStation`, `trainSourceStation`, and `jDate`/`trainStartDate` come from `trainComposition` response fields `remote`, `from`, and `trainStartDate`.)*

**Sanitised Sample Response (`12657`, Boarding `MAS`, Class `1A`, First Chart):**
```json
{
  "vbd": [
    {
      "coachName": "H1",
      "cabinCoupe": "CABIN",
      "cabinCoupeNo": "67",
      "berthCode": "U",
      "berthNumber": 8,
      "from": "MAS",
      "to": "SBC",
      "splitNo": 1
    },
    {
      "coachName": "H1",
      "cabinCoupe": "COUPE",
      "cabinCoupeNo": "69",
      "berthCode": "U",
      "berthNumber": 14,
      "from": "BWT",
      "to": "SBC",
      "splitNo": 2
    }
  ]
}
```

**Sanitised Sample Response (`12951`, Boarding `MMCT`, Class `3A`, Second Chart):**
```json
{
  "vbd": [
    {
      "coachName": "B11",
      "berthCode": " ",
      "berthNumber": 26,
      "from": "MMCT",
      "to": "ST",
      "splitNo": 1
    },
    {
      "coachName": "B3",
      "berthCode": " ",
      "berthNumber": 44,
      "from": "ST",
      "to": "NDLS",
      "splitNo": 2
    }
  ]
}
```

**Empty / No-Vacancy Response (`12657`, Boarding `BWT`, Class `1A`):**
```json
{
  "vbd": [],
  "error": "No Record Found"
}
```

**Key Observations on `vbd[]`:**
- The class (`cls`) is **not** repeated inside `vbd[]` items; it comes from the request parameter.
- `cabinCoupe` and `cabinCoupeNo` appear in `1A` (and `cabinCoupeNo` in `SL`), whereas in `3A` they may be omitted.
- `berthCode` can be `"L"`, `"M"`, `"U"`, `"P"`, or `" "` (blank string in Second Chart `3A`), or omitted in some `1A` records.
- Even when `trainComposition` shows `vacantBerths: 0` for every coach (as on `12621` `MAS` and `12951` `MMCT`), `vacantBerth` can still return **many partial-route vacant berths** (e.g., `148` in `SL` on `12621`, `90` in `3A` on `12951`).

---

### E. Coach Composition (`coachComposition`)
- **URL:** `https://www.irctc.co.in/online-charts/api/coachComposition`
- **Method:** `POST`
- **Observed Status:** `200` (latency varied widely: `H1 1A` ~29ms vs `B1 3A` ~21s)
- **Request Headers:**
  - `accept`: `application/json`
  - `content-type`: `application/json`
  - `origin`: `https://www.irctc.co.in/`
  - `referer`: `https://www.irctc.co.in/online-charts/traincomposition`

**Request Payload:**
```json
{
  "trainNo": "12657",
  "boardingStation": "MAS",
  "remoteStation": "MAS",
  "trainSourceStation": "MAS",
  "jDate": "2026-12-17",
  "coach": "B1",
  "cls": "3A"
}
```

**Sanitised Sample Response (`12657`, Coach `B1`, Class `3A`):**
```json
{
  "bdd": [
    {
      "cabinCoupeNameNo": "1",
      "berthCode": "L",
      "berthNo": 1,
      "from": "MAS",
      "to": "SBC",
      "bsd": [
        {
          "splitNo": 1,
          "from": "MAS",
          "to": "SBC",
          "quota": "HP",
          "occupancy": true
        }
      ],
      "enable": true
    },
    {
      "cabinCoupeNameNo": "1",
      "berthCode": "M",
      "berthNo": 2,
      "from": "MAS",
      "to": "SBC",
      "bsd": [
        {
          "splitNo": 1,
          "from": "MAS",
          "to": "BNCE",
          "quota": "HP",
          "occupancy": true
        },
        {
          "splitNo": 2,
          "from": "BNCE",
          "to": "SBC",
          "quota": "HP",
          "occupancy": false
        }
      ],
      "enable": true
    }
  ]
}
```
*(In `1A` coach `H1`, `bdd[]` items also included `"cabinCoupe": "CABIN"` or `"COUPE"`.)*

---

## 3. Boarding Station, Day-Count & Segment Behaviour

1. **Same Charting Zone & Same Day (`12657` `MAS` → `AJJ`, both Day 1 on `2026-12-17`):**
   - `trainComposition` and `vacantBerth` returned the same `remote` (`MAS`) and the same 7 `1A` vacant berths (including both `MAS → SBC` and `BWT → SBC`).
   - That means `vacantBerth` returns **all** vacant segments in that charting zone (`remote`), **not** filtered to only segments starting at `AJJ` or ending at the user's destination.
   - **Implication for SeatKhoj:** Our backend/frontend must compare `from` and `to` in `vbd[]` against `stnSerialNumber` in `trnscheduleenquiry`'s `stationList` to filter berths valid for `[boardingStation → destStation]`.
2. **Day-2 Boarding Station (`12657` `MAS` → `BWT`, `BWT` departs `02:55` on Day 2):**
   - When `BWT` was selected with journey date `2026-12-17`, `trainComposition` shifted `trainStartDate` to `"2026-12-16"` and returned Second Chart mode (`chartTwoFlag: 1`).
3. **Reliability / Latency Observed Even in a Real Browser:**
   - Several trains/stations stalled at status `0` or returned `504 Gateway Timeout` (`22362 NDLS`, `12802 ANVT`, `12951 BRC`, `12621 BZA`), and `coachComposition` for `3A` took ~21 seconds.

---

## 4. Bot Protection, `robots.txt` & Policy Notes

- **`robots.txt`:** `GET https://www.irctc.co.in/robots.txt` returned HTTP `404` and redirected to `/nget/error`.
- **Anti-Bot Telemetry:** In the browser session, background `POST` requests fired periodically to an Akamai Bot Manager endpoint (`/fnMbylWgjDdQVEU75r-JGUDZL3o/...`, returning `201`/`202`).
- **Usage Policy:** IRCTC does not offer a free public developer API for online charts and prohibits automated scraping/bots in its Terms of Service.

---

## 5. Stage 3 Non-Browser Verification & Remaining Uncertainties

### Verified via `scripts/verify-irctc-access.mjs` (Node `v24.20.0` `fetch()`, no cookies)
Tested against train `12657`, `jDate: "2026-12-17"`, `boardingStation: "MAS"`:
- **`trnscheduleenquiry/12657`:** `200 OK` (`286 ms` / `473 ms`, `stationList` count: `8`).
- **`trainComposition`:** `200 OK` (`92 ms` / `176 ms`, `cdd` count: `15`).
- **`vacantBerth` (`cls=1A`):** `200 OK` (`150 ms`, `vbd` count: `7`).
- **`vacantBerth` (`cls=2A`):** Timed out after `15019 ms` (`AbortError`) on the first run, showing IRCTC's origin can hang or stall per class/request just as observed in the browser.

**Takeaway:** None of these three endpoints required browser cookies or Akamai sensor telemetry when called from a residential IP with standard JSON headers and `bmirak: webbm` / `greq`. However, the backend must use per-request timeouts and handle partial per-class failures gracefully (so one slow class like `2A` does not break results for `1A`/`3A`/`SL`).

### Remaining Uncertainties
1. **Cloudflare Pages Edge IPs (Production):**
   - Local `fetch()` ran from a local/residential IP. Deployed Cloudflare Pages Functions run from Cloudflare datacenter IPs, which IRCTC/Akamai could still block (`403 Forbidden`) or rate-limit in production.
2. **`chartType` value in Second Chart mode (`"1"` vs `"2"`):**
   - Observed requests sent `"chartType": "1"`; we should verify whether Second Chart queries ever require `"chartType": "2"`.
3. **Per-class `vacantBerth` fan-out:**
   - `vacantBerth` is queried once per class (`1A`, `2A`, `3A`, `SL`, etc.), so querying all classes on a train requires multiple requests.
