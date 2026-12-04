"use strict";
// Web Worker: fetches NOAA tide / water-temperature data and computes the moon phase,
// then posts an HTML snippet back.  Use from a page with:
//   const w = new Worker("tides-moon.js")
//   w.onmessage = e => { document.getElementById("almanac").innerHTML = e.data }
// (It is NOT loaded by sky.html.)

const STATION = '8443970'
const API = 'https://api.tidesandcurrents.noaa.gov/api/prod/datagetter'
const STATION_URL = 'https://tidesandcurrents.noaa.gov/stationhome.html?id=' + STATION

function pad(n) {
  return String(n).padStart(2, '0')
}

// NOAA wants local "yyyyMMdd HH:mm" (we use lst_ldt), so build it from local fields, not toISOString (UTC)
function getTS(date) {
  return date.getFullYear() + pad(date.getMonth() + 1) + pad(date.getDate()) +
    ' ' + pad(date.getHours()) + ':' + pad(date.getMinutes())
}

function escapeHtml(s) {
  return String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;')
}

async function fetchNoaa(params) {
  const query = new URLSearchParams({
    station: STATION, units: 'english', time_zone: 'lst_ldt',
    application: 'web_services', format: 'json', ...params
  })
  const response = await fetch(API + '?' + query)
  if (!response.ok) throw new Error('NOAA HTTP ' + response.status)
  const json = await response.json()
  if (json.error) throw new Error(json.error.message)
  return json
}

async function getTides() {
  const today = new Date()
  const tomorrow = new Date(today.getTime() + 24 * 60 * 60 * 1000)
  const json = await fetchNoaa({
    begin_date: getTS(today), end_date: getTS(tomorrow),
    product: 'predictions', interval: '15', datum: 'mllw'
  })
  return getTidesLink(json.predictions)
}

// first two turning points (low or high) in the series
function findExtremes(predictions) {
  const v = predictions.map(p => Number(p.v))
  const found = []
  for (let i = 1; i < v.length - 1 && found.length < 2; i++) {
    if (v[i] <= v[i - 1] && v[i] < v[i + 1]) found.push({ type: 'L', p: predictions[i] })
    else if (v[i] >= v[i - 1] && v[i] > v[i + 1]) found.push({ type: 'H', p: predictions[i] })
  }
  return found
}

function getTidesLink(predictions) {
  const extremes = findExtremes(predictions || [])
  if (extremes.length < 2) return ''
  const [first, second] = extremes
  const timeOf = e => removeLeadingZero(e.p.t.substr(11))
  const detail = (label, e) => label + ': ' + e.p.v + ' ft, @ ' + e.p.t
  const label = e => e.type === 'L' ? 'Low tide' : 'High tide'
  const arrow = first.type === 'L' ? ' ⬇️' : ' ⬆️'
  const nextTide = timeOf(first) + arrow + '<br>' + timeOf(second) + ' ' + second.type
  const details = detail(label(first), first) + ';\n  ' + detail(label(second), second)
  return '<a href="' + STATION_URL + '" title="' + escapeHtml(details) + '">' + nextTide + '</a>'
}

function removeLeadingZero(time) {
  return time.charAt(0) === '0' ? '&nbsp; ' + time.substr(1) : time
}

async function getWaterTemperature() {
  const today = new Date()
  const yesterday = new Date(today.getTime() - 24 * 60 * 60 * 1000)
  const json = await fetchNoaa({
    begin_date: getTS(yesterday), end_date: getTS(today),
    product: 'water_temperature', interval: 'h'
  })
  if (!Array.isArray(json.data)) return ''
  return getWaterTemperatureLink(json.data)
}

function getWaterTemperatureLink(data) {
  const temps = data.map(d => Number(d.v)).filter(t => t !== 0 && !Number.isNaN(t))
  if (temps.length === 0) return ''
  const min = Math.min(...temps)
  const max = Math.max(...temps)
  const average = Math.round(temps.reduce((a, b) => a + b, 0) / temps.length)
  const details = 'Last 24 hr. min/max/ave\nwater temp: ' + Math.round(min) + '/' + Math.round(max) + '/' + average
  return '<a href="' + STATION_URL + '" title="' + escapeHtml(details) + '">' + average + '°</a>'
}

function getMoonPhase() {
  // May 4 2019 6:45 pm; selected arbitrarily from https://www.timeanddate.com/moon/phases/usa/boston
  const newMoonMs = new Date(2019, 4, 4, 18, 45, 0, 0).getTime()
  // 29 d 12 h 44 m 2.8016 s   https://en.wikipedia.org/wiki/Lunar_month
  const synodicMs = 29 * 24 * 60 * 60000 + 12 * 60 * 60000 + 44 * 60000 + 2802
  const periods = (Date.now() - newMoonMs) / synodicMs
  const fraction = periods - Math.floor(periods)

  const phases = [[.12, '🌑'], [.21, '🌒'], [.31, '🌓'], [.38, '🌔'],
                  [.62, '🌕'], [.69, '🌖'], [.79, '🌗'], [.88, '🌘']]
  const match = phases.find(([limit]) => fraction <= limit)
  const emoji = match ? match[1] : '🌑'
  const trend = fraction < .5 ? ' ⬆️' : ' ⬇️'

  let nextFullMs = newMoonMs + Math.floor(periods) * synodicMs + synodicMs / 2
  if (fraction > .5) nextFullMs += synodicMs
  const nextFull = new Date(nextFullMs).toLocaleDateString(undefined, { weekday: 'short', month: 'short', day: 'numeric' })
  return '<a href="https://www.almanac.com/astronomy/moon/calendar/MA/Boston" title="full moon on ' +
    escapeHtml(nextFull) + '">' + emoji + trend + '</a>'
}

async function buildAlmanac() {
  // one failed NOAA call shouldn't hide the rest
  const [tides, temperature] = await Promise.all([
    getTides().catch(err => { console.log('tides: ' + err.message); return '' }),
    getWaterTemperature().catch(err => { console.log('water temp: ' + err.message); return '' })
  ])
  return '<table><tr><td> &emsp; &emsp; </td><td>' + tides + '<br>' + temperature +
    '</td><td> &emsp; &emsp; </td><td>' + getMoonPhase() + '</td></tr></table>'
}

buildAlmanac()
  .then(html => self.postMessage(html))
  .catch(err => self.postMessage('almanac ERR: ' + err.message))
