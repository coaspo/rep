"use strict";

let currentDate = new Date()
let repeatTimer = null

// How fast (ms) each unit repeats while its button is held
const REPEAT_MS = { month: 800, day: 200, hour: 500, minute: 500 }

const STEPPERS = {
  minute: (d, n) => new Date(d.getFullYear(), d.getMonth(), d.getDate(), d.getHours(), d.getMinutes() + n, 0, 0),
  hour: (d, n) => new Date(d.getFullYear(), d.getMonth(), d.getDate(), d.getHours() + n, d.getMinutes(), 0, 0),
  day: (d, n) => new Date(d.getFullYear(), d.getMonth(), d.getDate() + n, d.getHours(), d.getMinutes(), 0, 0),
  month: (d, n) => {
    const total = d.getFullYear() * 12 + d.getMonth() + n
    const year = Math.floor(total / 12)
    const month = total - year * 12
    const daysInMonth = new Date(year, month + 1, 0).getDate()
    // clamp the day so Jan 31 + 1 month is Feb 28/29, not Mar 3
    return new Date(year, month, Math.min(d.getDate(), daysInMonth), d.getHours(), d.getMinutes(), 0, 0)
  }
}

function step(unit, increment) {
  currentDate = STEPPERS[unit](currentDate, increment)
  updateScreen(currentDate)
}

function startRepeat(unit, increment) {
  stopRepeat()
  step(unit, increment)
  repeatTimer = setInterval(() => step(unit, increment), REPEAT_MS[unit])
}

function stopRepeat() {
  if (repeatTimer !== null) {
    clearInterval(repeatTimer)
    repeatTimer = null
  }
}

function updateScreen(date) {
  const sun = new Sun(date)
  NorthSky.update(date, sun)
  SouthSky.update(date, sun)
  document.getElementById('sunrise').textContent = '🌅 ' + sun.sunriseTime
  document.getElementById('sunset').textContent = '🌇 ' + sun.sunsetTime
}

document.querySelectorAll('button[data-unit]').forEach(btn => {
  const unit = btn.dataset.unit
  const increment = Number(btn.dataset.step)
  btn.addEventListener('pointerdown', e => {
    if (e.button !== 0) return
    btn.setPointerCapture(e.pointerId) // pointerup still reaches us if the pointer drifts off the button
    startRepeat(unit, increment)
  })
  for (const type of ['pointerup', 'pointercancel', 'lostpointercapture']) {
    btn.addEventListener(type, stopRepeat)
  }
  // keyboard activation (Enter/Space) fires click with detail === 0; mouse clicks are handled above
  btn.addEventListener('click', e => {
    if (e.detail === 0) step(unit, increment)
  })
})

window.addEventListener('blur', stopRepeat)
document.addEventListener('visibilitychange', stopRepeat)
document.getElementById('stars').addEventListener('click', () => step('hour', 1))

updateScreen(currentDate)
// images may not have been ready for the first draw
window.addEventListener('load', () => updateScreen(currentDate))
