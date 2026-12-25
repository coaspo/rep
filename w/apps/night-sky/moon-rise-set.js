const MS_PER_MIN = 60000;
//const MS_PER_DAY = 86400000;
const MIN_PER_HOUR = 60;
//const MIN_PER_DAY = 1440;
const HOURS_PER_HALF_DAY = 12;
const PERCENT_SCALE = 100;
const HALF = 0.5;
const UNITY = 1;
const ZERO = 0;
const DOUBLE = 2;
const PAD_WIDTH = 2;
const HALF_CIRCLE_DEG = 180;
const DEG_TO_RAD = Math.PI / HALF_CIRCLE_DEG;
const UNIX_EPOCH_JD = 2440587.5;
const J2000_JD = 2451545.0;
const DAYS_PER_CENTURY = 36525;
const EARTH_RADIUS_KM = 6378.14;
const AU_KM = 149597870.7;
const PARALLAX_FACTOR = 0.7275;
const REFRACTION_DEG = 0.5667;
const SCAN_STEP_MIN = 10;
const SCAN_STEP_MS = SCAN_STEP_MIN * MS_PER_MIN;
const MAX_SEARCH_DAYS = 15;
const MAX_SEARCH_MS = MAX_SEARCH_DAYS * MS_PER_DAY;
const BISECTION_STEPS = 16;

// Meeus Ch. 47 lunar orbital elements (degrees & deg/century)
const LP_0 = 218.3164477, LP_RATE = 481267.88123421;
const D_0 = 297.8501921, D_RATE = 445267.1114034;
const M_0 = 357.5291092, M_RATE = 35999.0502909;
const MP_0 = 134.9633964, MP_RATE = 477198.8675055;
const F_0 = 93.2720950, F_RATE = 483202.0175233;

// Lunar ecliptic longitude perturbation coefficients (degrees)
const LON_C1 = 6.288774, LON_C2 = 1.274027, LON_C3 = 0.658314, LON_C4 = 0.213618;
const LON_C5 = 0.185116, LON_C6 = 0.114332, LON_C7 = 0.058793, LON_C8 = 0.057066;
const LON_C9 = 0.053322, LON_C10 = 0.045758, LON_C11 = 0.040923, LON_C12 = 0.034720;
const LON_C13 = 0.030383;

// Lunar ecliptic latitude perturbation coefficients (degrees)
const LAT_C1 = 5.128122, LAT_C2 = 0.280602, LAT_C3 = 0.277693, LAT_C4 = 0.173237;
const LAT_C5 = 0.055413, LAT_C6 = 0.046271, LAT_C7 = 0.032573, LAT_C8 = 0.017198;

// Lunar distance coefficients (km)
const DIST_0 = 385000.56, DIST_C1 = 20905.355, DIST_C2 = 3699.111, DIST_C3 = 2955.968, DIST_C4 = 569.925;

// Obliquity & GMST constants
const OBLIQ_0 = 23.439291, OBLIQ_RATE = 0.0130042;
const GMST_0 = 280.46061837, GMST_RATE = 360.98564736629, GMST_T2 = 0.000387933;

// Solar longitude & Earth-Sun distance constants
const LS_0 = 280.46646, LS_RATE = 36000.76983;
const SOL_C1 = 1.914602, SOL_C1_RATE = 0.004817, SOL_C2 = 0.019993;
const RS_0 = 1.00014, RS_C1 = 0.01671;

function getLunarState(lat, lon, ms) {
  const φ = lat * DEG_TO_RAD;
  const jd = ms / MS_PER_DAY + UNIX_EPOCH_JD;
  const T = (jd - J2000_JD) / DAYS_PER_CENTURY;

  const Lp = LP_0 + LP_RATE * T;
  const D = (D_0 + D_RATE * T) * DEG_TO_RAD;
  const M = (M_0 + M_RATE * T) * DEG_TO_RAD;
  const Mp = (MP_0 + MP_RATE * T) * DEG_TO_RAD;
  const F = (F_0 + F_RATE * T) * DEG_TO_RAD;

  const λDeg =
    Lp +
    LON_C1 * Math.sin(Mp) +
    LON_C2 * Math.sin(DOUBLE * D - Mp) +
    LON_C3 * Math.sin(DOUBLE * D) +
    LON_C4 * Math.sin(DOUBLE * Mp) -
    LON_C5 * Math.sin(M) -
    LON_C6 * Math.sin(DOUBLE * F) +
    LON_C7 * Math.sin(DOUBLE * D - DOUBLE * Mp) +
    LON_C8 * Math.sin(DOUBLE * D - M - Mp) +
    LON_C9 * Math.sin(DOUBLE * D + Mp) +
    LON_C10 * Math.sin(DOUBLE * D - M) -
    LON_C11 * Math.sin(M - Mp) -
    LON_C12 * Math.sin(D) -
    LON_C13 * Math.sin(M + Mp);

  const βDeg =
    LAT_C1 * Math.sin(F) +
    LAT_C2 * Math.sin(Mp + F) +
    LAT_C3 * Math.sin(Mp - F) +
    LAT_C4 * Math.sin(DOUBLE * D - F) +
    LAT_C5 * Math.sin(DOUBLE * D - Mp + F) +
    LAT_C6 * Math.sin(DOUBLE * D - Mp - F) +
    LAT_C7 * Math.sin(DOUBLE * D + F) +
    LAT_C8 * Math.sin(DOUBLE * Mp + F);

  const distKm =
    DIST_0 -
    DIST_C1 * Math.cos(Mp) -
    DIST_C2 * Math.cos(DOUBLE * D - Mp) -
    DIST_C3 * Math.cos(DOUBLE * D) -
    DIST_C4 * Math.cos(DOUBLE * Mp);

  const λ = λDeg * DEG_TO_RAD;
  const β = βDeg * DEG_TO_RAD;
  const ε = (OBLIQ_0 - OBLIQ_RATE * T) * DEG_TO_RAD;

  const δ = Math.asin(Math.sin(β) * Math.cos(ε) + Math.cos(β) * Math.sin(ε) * Math.sin(λ));
  const α = Math.atan2(Math.sin(λ) * Math.cos(ε) - Math.tan(β) * Math.sin(ε), Math.cos(λ));

  const gmstDeg = GMST_0 + GMST_RATE * (jd - J2000_JD) + GMST_T2 * T * T;
  const H = (gmstDeg + lon) * DEG_TO_RAD - α;
  const h = Math.asin(Math.sin(φ) * Math.sin(δ) + Math.cos(φ) * Math.cos(δ) * Math.cos(H));

  const π = Math.asin(EARTH_RADIUS_KM / distKm);
  const h0 = PARALLAX_FACTOR * π - REFRACTION_DEG * DEG_TO_RAD;

  return { altDiff: h - h0, λ, β, M, T, distKm };
}

function bisectCrossing(lat, lon, lo, hi, isRise) {
  for (let i = ZERO; i < BISECTION_STEPS; i++) {
    const mid = (lo + hi) * HALF;
    const midVal = getLunarState(lat, lon, mid).altDiff;
    if ((isRise && midVal < ZERO) || (!isRise && midVal > ZERO)) lo = mid;
    else hi = mid;
  }
  return (lo + hi) * HALF;
}

function findNextCrossing(lat, lon, startMs, endMs, isRise) {
  let prevMs = startMs;
  let prevVal = getLunarState(lat, lon, prevMs).altDiff;

  for (let t = startMs + SCAN_STEP_MS; t <= endMs; t += SCAN_STEP_MS) {
    const val = getLunarState(lat, lon, t).altDiff;
    const crossed = isRise ? prevVal < ZERO && val >= ZERO : prevVal > ZERO && val <= ZERO;
    if (crossed) return bisectCrossing(lat, lon, prevMs, t, isRise);
    prevMs = t;
    prevVal = val;
  }
  return null;
}

function findPrevRise(lat, lon, beforeMs) {
  let laterMs = beforeMs;
  let laterVal = getLunarState(lat, lon, laterMs).altDiff;
  const minMs = beforeMs - MAX_SEARCH_MS;

  for (let t = beforeMs - SCAN_STEP_MS; t >= minMs; t -= SCAN_STEP_MS) {
    const val = getLunarState(lat, lon, t).altDiff;
    if (val < ZERO && laterVal >= ZERO) return bisectCrossing(lat, lon, t, laterMs, true);
    laterMs = t;
    laterVal = val;
  }
  return null;
}

function getIlluminationPercent(lat, lon, ms) {
  const { λ, β, M, T, distKm } = getLunarState(lat, lon, ms);
  const Ls = LS_0 + LS_RATE * T;
  const C = (SOL_C1 - SOL_C1_RATE * T) * Math.sin(M) + SOL_C2 * Math.sin(DOUBLE * M);
  const λs = (Ls + C) * DEG_TO_RAD;
  const Rs = AU_KM * (RS_0 - RS_C1 * Math.cos(M));

  const cosΨ = Math.cos(β) * Math.cos(λ - λs);
  const sinΨ = Math.sqrt(Math.max(ZERO, UNITY - cosΨ * cosΨ));
  const i = Math.atan2(Rs * sinΨ, distKm - Rs * cosΨ);
  return Math.round((UNITY + Math.cos(i)) * HALF * PERCENT_SCALE);
}

function getMoonRiseSunsetDeltaT(lat, lon, date) {
  const todayStart = new Date(date.getFullYear(), date.getMonth(), date.getDate()).getTime();
  const todayEnd = todayStart + MS_PER_DAY;
  const todayRise = findNextCrossing(lat, lon, todayStart, todayEnd, true);
  const currentRise = todayRise !== null ? todayRise : findPrevRise(lat, lon, todayStart);
  const nextSet = findNextCrossing(lat, lon, currentRise + MS_PER_MIN, currentRise + MAX_SEARCH_MS, false);
  const prevRise = findPrevRise(lat, lon, currentRise - MS_PER_MIN);

  const formatClock = (ms) => {
    const d = new Date(Math.round(ms / MS_PER_MIN) * MS_PER_MIN);
    const h24 = d.getHours();
    const period = h24 >= HOURS_PER_HALF_DAY ? "PM" : "AM";
    const h = h24 % HOURS_PER_HALF_DAY || HOURS_PER_HALF_DAY;
    const m = d.getMinutes().toString().padStart(PAD_WIDTH, "0");
    return `${h}:${m}${period}`;
  };

  const currIllum = getIlluminationPercent(lat, lon, currentRise);
  const prevIllum = getIlluminationPercent(lat, lon, prevRise);
  const dill = currIllum - prevIllum;
  const dillSign = dill < ZERO ? "-" : "+";

  const diffMins = Math.round((currentRise - prevRise) / MS_PER_MIN) - MIN_PER_DAY;
  const dtSign = diffMins < ZERO ? "-" : "+";
  const absDiff = Math.abs(diffMins);
  const dH = Math.floor(absDiff / MIN_PER_HOUR);
  const dM = (absDiff % MIN_PER_HOUR).toString().padStart(PAD_WIDTH, "0");

  return `Moonrise/moonset ${formatClock(currentRise)}/${formatClock(nextSet)} ${currIllum}% Dt:${dtSign}${dH}:${dM} Dill:${dillSign}${Math.abs(dill)}%`;
}
