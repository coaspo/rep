const MS_PER_DAY = 86400000;
const DAYS_PER_YEAR = 365;
const VERNAL_EQUINOX_DAY = 81;
const EARTH_AXIAL_TILT_DEG = 23.44;
const SUN_ALTITUDE_DEG = -0.833;
const MINUTES_PER_DAY = 1440;
const NOON_MINUTES = 720;
const MINUTES_PER_HOUR = 60;
const MINUTES_PER_DEGREE = 4;
const EOT_C1 = 9.87;
const EOT_C2 = 7.53;
const EOT_C3 = 1.5;

function getLocalTimezoneOffsetMinutes() {
  return -new Date().getTimezoneOffset(); // Local UTC offset including current DST, in minutes
}

function getSolarData(lat, lon, date) {
  const rad = Math.PI / 180;
  const φ = lat * rad; // φ: observer latitude in radians
  const λ = lon; // λ: observer longitude in degrees (+East, -West)
  const ho = SUN_ALTITUDE_DEG * rad; // ho: geometric altitude angle of the sun's center in radians
  const N = Math.floor((Date.UTC(date.getFullYear(), date.getMonth(), date.getDate()) - Date.UTC(date.getFullYear(), 0, 0)) / MS_PER_DAY); // N: day of year
  const B = ((2 * Math.PI) / DAYS_PER_YEAR) * (N - VERNAL_EQUINOX_DAY); // B: orbital angle in radians
  const Δtey = EOT_C1 * Math.sin(2 * B) - EOT_C2 * Math.cos(B) - EOT_C3 * Math.sin(B); // Δtey: equation of time in minutes
  const δ = Math.asin(Math.sin(EARTH_AXIAL_TILT_DEG * rad) * Math.sin(B)); // δ: solar declination in radians
  const cosHo = (Math.sin(ho) - Math.sin(φ) * Math.sin(δ)) / (Math.cos(φ) * Math.cos(δ)); // cos(Ho): cosine of sunrise hour angle
  const Ho = Math.acos(cosHo) / rad; // Ho: sunrise hour angle in degrees
  const ω = MINUTES_PER_DEGREE * Ho; // ω: half-daylight duration in minutes
  const solarNoonUTC = NOON_MINUTES - MINUTES_PER_DEGREE * λ - Δtey; // Solar noon in minutes from 00:00 UTC
  return { solarNoonUTC, ω, daylight: 2 * ω };
}

function getSunriseSunsetDeltaT(lat, lon, date) {
  const today = getSolarData(lat, lon, date);
  const yesterday = getSolarData(lat, lon, new Date(date.getFullYear(), date.getMonth(), date.getDate() - 1));
  const offset = getLocalTimezoneOffsetMinutes();

  const fmt12 = (mins) => {
    const m = ((Math.round(mins) % MINUTES_PER_DAY) + MINUTES_PER_DAY) % MINUTES_PER_DAY;
    return `${Math.floor(m / MINUTES_PER_HOUR) % 12 || 12}:${String(m % MINUTES_PER_HOUR).padStart(2, "0")}`;
  };

  const diff = Math.round(today.daylight - yesterday.daylight); // Δtyest: daylight change from yesterday in minutes
  const sign = diff > 0 ? "+" : diff < 0 ? "-" : "";
  const absDiff = Math.abs(diff);
  const Δtyest = `${sign}${Math.floor(absDiff / MINUTES_PER_HOUR)}:${String(absDiff % MINUTES_PER_HOUR).padStart(2, "0")}`;

  return `Sunrise/sunset: ${fmt12(today.solarNoonUTC - today.ω + offset)}/${fmt12(today.solarNoonUTC + today.ω + offset)} Δtyest: ${Δtyest}`;
}
