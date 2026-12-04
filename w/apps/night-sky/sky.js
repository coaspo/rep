"use strict";

function degrees(rad) {
  return rad * 180 / Math.PI
}
function radians(deg) {
  return deg * Math.PI / 180
}
function wrap(x, period) {
  return ((x % period) + period) % period
}

class Earth {
  static LATITUDE = radians(42.5)
  static LONGITUDE_WEST = 71.06 // degrees west of Greenwich (Boston area)
}

// Standard-time UTC offset (minutes, positive west) for the date's year, e.g. 300 for US Eastern
function standardOffsetMinutes(date) {
  const y = date.getFullYear()
  return Math.max(new Date(y, 0, 1).getTimezoneOffset(), new Date(y, 6, 1).getTimezoneOffset())
}
function isDst(date) {
  return date.getTimezoneOffset() < standardOffsetMinutes(date)
}

class Sun {
  constructor(date) {
    this.hourAngle = Sun.hourAngle(date)
    this.declination = Sun.declination(date)
    this.setSunsetSunrise(Earth.LATITUDE, date)
  }
  // Local clock hour of solar noon (about 11.74 = 11:44 standard time at Boston, +1 during DST)
  static solarNoonHour(date) {
    const stdMeridianWest = standardOffsetMinutes(date) / 60 * 15
    const noonStandard = 12 - (stdMeridianWest - Earth.LONGITUDE_WEST) * 4 / 60
    return noonStandard + (isDst(date) ? 1 : 0)
  }
  // Degrees, 0 at solar midnight, 180 at solar noon
  static hourAngle(date) {
    const hours = date.getHours() + date.getMinutes() / 60
    const solarMidnight = Sun.solarNoonHour(date) - 12
    return wrap((hours - solarMidnight) / 24 * 360, 360)
  }
  static declination(date) {
    const jan1Date = new Date(date.getFullYear(), 0, 1, 0, 0, 0, 0)
    const days = (date - jan1Date) / 1000 / 60 / 60 / 24
    // https://en.wikipedia.org/wiki/Position_of_the_Sun
    return -Math.asin(0.39779 * Math.cos(radians(0.98565) * (days + 10) +
      radians(1.914) * Math.sin(radians(0.98565) * (days - 2))))
  }
  setSunsetSunrise(latitude, date) {
    const sin_a = Math.sin(radians(-.83))
    const sin_f = Math.sin(latitude)
    const cos_f = Math.cos(latitude)
    const sin_d = Math.sin(this.declination)
    const cos_d = Math.cos(this.declination)
    const cosH = Math.min(1, Math.max(-1, (sin_a - sin_f * sin_d) / (cos_f * cos_d)))
    const halfDayHours = degrees(Math.acos(cosH)) / 15
    const noon = Sun.solarNoonHour(date)
    this.sunriseHour = noon - halfDayHours
    this.sunsetHour = noon + halfDayHours
    const hours = date.getHours() + date.getMinutes() / 60
    this.isDown = hours < this.sunriseHour || hours > this.sunsetHour
    this.sunriseTime = Sun.hourMin(this.sunriseHour)
    this.sunsetTime = Sun.hourMin(this.sunsetHour)
  }
  static hourMin(decimalTime) {
    const total = Math.round(decimalTime * 60)
    const hour = Math.floor(total / 60) % 24
    const minute = total % 60
    return (hour % 12 || 12) + ':' + String(minute).padStart(2, '0')
  }
}

class NorthSky {
  static EQUATOR_RADIUS = 229 // for Betelgeuse  R*cos(7.25 deg)=227 pixels
  static CENTER = 262

  static updateNorthSkyCanvas(sun) {
    const c = document.getElementById("backgrd")
    const ctx = c.getContext("2d")
    ctx.save()
    ctx.beginPath()
    // clockwise polygon covers image
    ctx.moveTo(0, 0)
    ctx.lineTo(c.width, 0)
    ctx.lineTo(c.width, c.height)
    ctx.lineTo(0, c.height)
    ctx.closePath()
    // hole to image is counter-clockwise when sun is down
    const cx = 261, cy = 332, rx = 214, ry = 180
    ctx.moveTo(cx + rx, cy) // start the ellipse as its own subpath (no stray connecting line)
    ctx.ellipse(cx, cy, rx, ry, 0, 0, 2 * Math.PI, sun.isDown)
    ctx.closePath()
    const backColor = sun.isDown ? 'black' : 'blue'
    ctx.fillStyle = backColor
    ctx.globalAlpha = sun.isDown ? .2 : .1
    ctx.fill()
    ctx.globalAlpha = 1

    const y = NorthSky.CENTER + NorthSky.EQUATOR_RADIUS * Math.sin(Earth.LATITUDE)
    ctx.font = "20px Arial"
    ctx.fillStyle = backColor
    ctx.fillText("Z", 262, y)
    ctx.fillText("N", 262, 172)
    ctx.fillText("S", 262, 502)
    ctx.fillText("E", 54, 350)
    ctx.fillText("W", 449, 350)
    ctx.restore()
  }
  static sunRadius(sun) {
    const sunRadiusMin = NorthSky.EQUATOR_RADIUS * Math.cos(Earth.LATITUDE + sun.declination)
    // .5 is arbitrary
    return sunRadiusMin + Math.abs(.5 * NorthSky.EQUATOR_RADIUS * Math.cos(radians(sun.hourAngle) / 2))
  }
  static update(date, sun) {
    NorthSky.clearCanvas()
    NorthSky.rotate(date)
    document.getElementById('date').textContent = NorthSky.dateAmPm(date)
    NorthSky.drawDisc(sun.hourAngle, NorthSky.sunRadius(sun))
    NorthSky.updateNorthSkyCanvas(sun)
  }
  static rotate(date) {
    const angle = NorthSky.daysAngle(date) + Sun.hourAngle(date)
    // template string: a negative angle must not become 'rotate(--78deg)' (invalid CSS)
    document.getElementById('stars').style.transform = `rotate(${-angle}deg)`
  }
  static dateAmPm(date) {
    let hours = date.getHours()
    const minutes = String(date.getMinutes()).padStart(2, '0')
    const ampm = hours >= 12 ? 'PM' : 'AM'
    hours = hours % 12 || 12 // hour '0' should be '12'
    return date.toDateString() + ' ' + hours + ':' + minutes + ' ' + ampm
  }
  static daysAngle(date) {
    const spring_equinox_date = new Date(date.getFullYear(), 2, 21, 0, 0, 0, 0)
    const days = (date - spring_equinox_date) / 1000 / 60 / 60 / 24
    return (days / 365) * 360
  }
  static clearCanvas() {
    const c = document.getElementById("backgrd")
    c.getContext("2d").clearRect(0, 0, c.width, c.height)
  }
  static drawDisc(angle, pixelRadius) {
    const ctx = document.getElementById("backgrd").getContext("2d")
    const a = radians(180 + angle)
    const x = NorthSky.CENTER + Math.round(pixelRadius * Math.sin(a))
    const y = NorthSky.CENTER + Math.round(pixelRadius * Math.cos(a))
    ctx.save()
    ctx.beginPath()
    ctx.fillStyle = 'red'
    ctx.arc(x, y, 5, 0, 2 * Math.PI)
    ctx.fill()
    ctx.beginPath()
    ctx.setLineDash([10, 5]) // dashes, spaces
    ctx.lineWidth = 1
    ctx.strokeStyle = 'red'
    ctx.moveTo(NorthSky.CENTER, NorthSky.CENTER)
    ctx.lineTo(x, y)
    ctx.stroke()
    ctx.restore()
  }
}

class SouthSky {
  static WIDTH = 1102  // pixel width of one full 24h of right ascension
  static HEIGHT = 375  // image height; the celestial equator is at HEIGHT/2

  static update(date, sun) {
    SouthSky.clearCanvas()
    SouthSky.drawSun(sun.hourAngle, sun.declination)
    SouthSky.updateSouthSkyCanvas(date, sun)
  }
  static updateSouthSkyCanvas(date, sun) {
    const W = SouthSky.WIDTH, H = SouthSky.HEIGHT
    const c = document.getElementById("backgrd2")
    const ctx = c.getContext("2d")
    ctx.save()
    ctx.beginPath()
    // clockwise polygon covers image
    ctx.moveTo(0, 0)
    ctx.lineTo(c.width, 0)
    ctx.lineTo(c.width, c.height)
    ctx.lineTo(0, c.height)
    ctx.closePath()

    const dayHours = sun.sunsetHour - sun.sunriseHour
    const jan1Date = new Date(date.getFullYear(), 0, 1, 0, 0, 0, 0)
    const days = (date - jan1Date) / 1000 / 60 / 60 / 24
    const hour = date.getHours() + date.getMinutes() / 60
    const x = wrap((days / 365.25 - (hour - 2.5) / 24 - 82 / 360) * W, W)
    const a = (24 - dayHours) / 24 * W / 2
    const y = (45 - degrees(Earth.LATITUDE)) * H / 90
    // hole to image is counter-clockwise when sun is down
    ctx.moveTo(552 + a, y) // start the ellipse as its own subpath
    ctx.ellipse(552, y, a, H, 0, 0, 2 * Math.PI, sun.isDown)
    ctx.closePath()

    ctx.fillStyle = sun.isDown ? 'black' : 'blue'
    ctx.globalAlpha = sun.isDown ? .2 : .1
    ctx.fill()
    ctx.restore()

    SouthSky.drawStarWindow(x)
  }
  static drawStarWindow(x) {
    const img = document.getElementById('stars2')
    if (!img.complete || img.naturalWidth === 0) return // not loaded yet; main.js redraws on load
    const c = document.getElementById("starWindow")
    const ctx = c.getContext("2d")
    // the strip is 2208 units wide; the file may be drawn at 1x (old JPEG) or 2x (SVG), so scale the source rectangle
    const s = img.naturalWidth / 2208
    // clear first: the SVG is transparent, so without this each redraw stacks on the last one
    ctx.fillStyle = '#fff'
    ctx.fillRect(0, 0, c.width, c.height)
    ctx.drawImage(img, x * s, 0, 1104 * s, SouthSky.HEIGHT * s, 0, 0, 1104, SouthSky.HEIGHT)
  }
  static clearCanvas() {
    const c = document.getElementById("backgrd2")
    c.getContext("2d").clearRect(0, 0, c.width, c.height)
  }
  static drawSun(hourAngle, declination) {
    const W = SouthSky.WIDTH, H = SouthSky.HEIGHT
    const ctx = document.getElementById("backgrd2").getContext("2d")
    const x = wrap(hourAngle / 360 * W, W)
    const y = H / 2 - degrees(declination) * H / 90 // north is up, equator at H/2
    ctx.save()
    ctx.beginPath()
    ctx.fillStyle = 'red'
    ctx.arc(x, y, 5, 0, 2 * Math.PI)
    ctx.fill()
    ctx.beginPath()
    ctx.setLineDash([10, 5]) // dashes, spaces
    ctx.lineWidth = 1
    ctx.strokeStyle = 'red'
    ctx.moveTo(x, 0)
    ctx.lineTo(x, y)
    ctx.stroke()
    ctx.restore()
  }
}
