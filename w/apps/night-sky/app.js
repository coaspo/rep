const MS_PER_DAY = 86400000;
const DAYS_PER_YEAR = 365;
const EQUINOX_DAY = 81;
const EOT_A = 9.87;
const EOT_B = 7.53;
const EOT_C = 1.5;
const AXIAL_TILT_DEG = 23.44;
const SUN_ALT_DEG = -0.833;
const MIN_SOLAR_NOON_UTC = 720;
const MIN_PER_DEG = 4;
const MIN_PER_DAY = 1440;

function getLocalOffset(date) {
  return -date.getTimezoneOffset();
}

function getSunRiseSunSet(lat, lon, date) {
  const φ = (lat * Math.PI) / 180; // φ: Latitude in radians
  const λ = lon;                   // λ: Longitude in degrees (East positive)

  const start = new Date(date.getFullYear(), 0, 0);
  const N = Math.floor((date - start) / MS_PER_DAY);
  const B = ((2 * Math.PI) / DAYS_PER_YEAR) * (N - EQUINOX_DAY);

  // Δtey: Equation of Time in minutes
  const Δtey = EOT_A * Math.sin(2 * B) - EOT_B * Math.cos(B) - EOT_C * Math.sin(B);

  // δ: Solar declination in radians
  const δ = ((AXIAL_TILT_DEG * Math.PI) / 180) * Math.sin(B);

  const Ho = (SUN_ALT_DEG * Math.PI) / 180; // Ho: Geometric altitude in radians
  const cos_Ho = (Math.sin(Ho) - Math.sin(φ) * Math.sin(δ)) / (Math.cos(φ) * Math.cos(δ));
  const Ho = (Math.acos(cos_Ho) * 180) / Math.PI;

  const ω = MIN_PER_DEG * Ho; // ω: Half-day duration in minutes
  const noon = MIN_SOLAR_NOON_UTC - MIN_PER_DEG * λ - Δtey + getLocalOffset(date);

  return { rise: noon - ω, set: noon + ω, length: 2 * ω };
}

function getSunriseSunsetDeltaT(lat, lon, date) {
  const today = getDaylightData(lat, lon, date);
  const yesterday = getDaylightData(lat, lon, new Date(date.getTime() - MS_PER_DAY));

  const formatClock = (mins) => {
    const total = (mins + MIN_PER_DAY) % MIN_PER_DAY;
    const h = Math.floor(total / 60) % 12 || 12;
    const m = Math.floor(total % 60).toString().padStart(2, "0");
    return `${h}:${m}`;
  };

  const diff = Math.round(today.length - yesterday.length);
  const sign = diff < 0 ? "-" : "+";
  const absDiff = Math.abs(diff);
  const dH = Math.floor(absDiff / 60);
  const dM = (absDiff % 60).toString().padStart(2, "0");

  return `Sunrise/sunset: ${formatClock(today.rise)}/${formatClock(today.set)} Δtyest: ${sign}${dH}:${dM}`;
}
