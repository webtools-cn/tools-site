// Solar position: NOAA / Meeus equations, east longitude positive.
// https://gml.noaa.gov/grad/solcalc/calcdetails.html
// Work in absolute milliseconds until formatting events at the destination.
const solarTime = (() => {
  const minute = 60000;
  const day = 1440 * minute;
  const rad = Math.PI / 180;
  const mod = (x, n) => ((x % n) + n) % n;
  const {sin, cos, tan, asin, atan2} = Math;

  function position(ms, latitude, longitude) {
    const t = (ms / day + 2440587.5 - 2451545) / 36525;
    const meanLon = mod(280.46646 + t * (36000.76983 + 0.0003032 * t), 360);
    const anomaly = (357.52911 + t * (35999.05029 - 0.0001537 * t)) * rad;
    const eccentricity = 0.016708634 - t * (0.000042037 + 0.0000001267 * t);
    const center = sin(anomaly) * (1.914602 - t * (0.004817 + 0.000014 * t))
      + sin(2 * anomaly) * (0.019993 - 0.000101 * t) + sin(3 * anomaly) * 0.000289;
    const omega = (125.04 - 1934.136 * t) * rad;
    const lambda = (meanLon + center - 0.00569 - 0.00478 * sin(omega)) * rad;
    const seconds = 21.448 - t * (46.815 + t * (0.00059 - 0.001813 * t));
    const tilt = (23 + (26 + seconds / 60) / 60 + 0.00256 * cos(omega)) * rad;
    const dec = asin(sin(tilt) * sin(lambda));
    const y = tan(tilt / 2) ** 2;
    const l = meanLon * rad;
    const eqMinutes = 4 / rad * (y * sin(2 * l) - 2 * eccentricity * sin(anomaly)
      + 4 * eccentricity * y * sin(anomaly) * cos(2 * l)
      - y * y * sin(4 * l) / 2 - 1.25 * eccentricity ** 2 * sin(2 * anomaly));
    const ha = mod(ms / minute / 4 + eqMinutes / 4 + longitude, 360) - 180;
    const h = ha * rad, phi = latitude * rad;
    const dot = sin(phi) * sin(dec) + cos(phi) * cos(dec) * cos(h);
    const elevation = asin(Math.min(1, Math.max(-1, dot))) / rad;
    const azimuth = mod(atan2(sin(h), cos(h) * sin(phi) - tan(dec) * cos(phi)) / rad + 180, 360);
    return {elevation, azimuth, ha};
  }

  // Find the first timestamp satisfying a monotone predicate in a bracket.
  function crossing(lo, hi, test) {
    while (hi - lo > 1) {
      const mid = Math.floor((lo + hi) / 2);
      if (test(mid)) hi = mid;
      else lo = mid;
    }
    return hi;
  }

  function clock(timeZone) {
    const dates = new Intl.DateTimeFormat('en-CA', {
      timeZone, year: 'numeric', month: '2-digit', day: '2-digit'
    });
    const times = new Intl.DateTimeFormat('en-GB', {
      timeZone, hour: '2-digit', minute: '2-digit', hourCycle: 'h23'
    });
    function date(ms) {
      const fields = {};
      for (const part of dates.formatToParts(ms)) fields[part.type] = part.value;
      return `${fields.year}-${fields.month}-${fields.day}`;
    }
    // Searching for the date boundary also handles zones where 00:00 is
    // skipped. The next local midnight may be 23 or 25 hours away.
    function midnight(iso) {
      const utc = Date.parse(iso + 'T00:00:00Z');
      return crossing(utc - 2 * day, utc + 2 * day, ms => date(ms) >= iso);
    }
    function time(ms, end) {
      const rounded = Math.round(ms / minute) * minute;
      return rounded >= end ? '24:00' : times.format(rounded);
    }
    return {date, midnight, time};
  }

  function calculate(iso, lat, lon, zone) {
    const next = new Date(Date.parse(iso + 'T00:00:00Z') + day).toISOString().slice(0, 10);
    const start = zone.midnight(iso), end = zone.midnight(next);
    if (start >= end || zone.date(start) !== iso) return null;
    const sun = ms => position(ms, lat, lon);
    const altitude = ms => sun(ms).elevation;
    const ascending = ms => altitude(ms + 1000) > altitude(ms - 1000);
    // Split at elevation extrema so brief polar twilight is not lost between
    // samples. Solar noon is the meridian transit, not a fixed wall time.
    const turns = [start], noons = [];
    let rising = ascending(start);
    let angle = sun(start).ha;
    for (let a = start; a < end; a += 30 * minute) {
      const b = Math.min(a + 30 * minute, end);
      const up = ascending(b), hourAngle = sun(b).ha;
      if (rising !== up) turns.push(crossing(a, b, ms => ascending(ms) === up));
      if (angle <= 0 && hourAngle > 0) noons.push(crossing(a, b, ms => sun(ms).ha >= 0));
      rising = up;
      angle = hourAngle;
    }
    turns.push(end);
    const events = {rise: [], set: [], dawn: [], dusk: [], noons};
    const bands = {morningBlue: [], eveningBlue: [], morningGold: [], eveningGold: []};
    let daylight = 0, civil = 0, gold = 0, blue = 0;
    for (let i = 1; i < turns.length; i++) {
      const a = turns[i - 1], b = turns[i];
      const first = altitude(a), last = altitude(b);
      const up = last > first;
      const cuts = [a];
      for (const level of [-18, -6, -4, -0.833, 6]) {
        if (level < Math.min(first, last) || level > Math.max(first, last)) continue;
        const t = level === first ? a : crossing(a, b, ms => up ? altitude(ms) >= level : altitude(ms) <= level);
        cuts.push(t);
        if (t >= end) continue;
        if (level === -0.833) events[up ? 'rise' : 'set'].push(t);
        if (level === -18) events[up ? 'dawn' : 'dusk'].push(t);
      }
      cuts.push(b);
      cuts.sort((x, y) => x - y);
      for (let j = 1; j < cuts.length; j++) {
        const from = cuts[j - 1], to = cuts[j];
        if (from === to) continue;
        const h = altitude((from + to) / 2);
        const length = to - from;
        if (h >= -0.833) daylight += length;
        else if (h >= -6) civil += length;
        const isBlue = h >= -6 && h < -4;
        const isGold = h >= -4 && h < 6;
        if (!isBlue && !isGold) continue;
        const key = (up ? 'morning' : 'evening') + (isBlue ? 'Blue' : 'Gold');
        const intervals = bands[key];
        const previous = intervals[intervals.length - 1];
        if (previous && previous[1] === from) previous[1] = to;
        else intervals.push([from, to]);
        if (isBlue) blue += length;
        else gold += length;
      }
    }
    const polar = events.rise.length || events.set.length ? null : daylight ? 'day' : 'night';
    const azimuth = events.rise.length && Math.abs(lat) < 90 ? sun(events.rise[0]).azimuth : null;
    return {start, end, events, bands, daylight, civil, gold, blue, polar, azimuth,
      elevation: noons.length ? altitude(noons[0]) : null};
  }

  return {clock, calculate};
})();
