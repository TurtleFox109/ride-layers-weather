// Live forecast from Open-Meteo (https://open-meteo.com). No key needed.
// Its free service is for non-commercial use only: https://open-meteo.com/en/pricing
const US = Object.fromEntries('AL:Alabama,AK:Alaska,AZ:Arizona,AR:Arkansas,CA:California,CO:Colorado,CT:Connecticut,DE:Delaware,DC:District of Columbia,FL:Florida,GA:Georgia,HI:Hawaii,ID:Idaho,IL:Illinois,IN:Indiana,IA:Iowa,KS:Kansas,KY:Kentucky,LA:Louisiana,ME:Maine,MD:Maryland,MA:Massachusetts,MI:Michigan,MN:Minnesota,MS:Mississippi,MO:Missouri,MT:Montana,NE:Nebraska,NV:Nevada,NH:New Hampshire,NJ:New Jersey,NM:New Mexico,NY:New York,NC:North Carolina,ND:North Dakota,OH:Ohio,OK:Oklahoma,OR:Oregon,PA:Pennsylvania,RI:Rhode Island,SC:South Carolina,SD:South Dakota,TN:Tennessee,TX:Texas,UT:Utah,VT:Vermont,VA:Virginia,WA:Washington,WV:West Virginia,WI:Wisconsin,WY:Wyoming'.split(',').map(x => x.split(':')));

async function getJSON(url, signal) {
  const limit = AbortSignal.timeout(15000);
  const r = await fetch(url, { signal: signal && AbortSignal.any ? AbortSignal.any([signal, limit]) : limit });
  const j = await r.json().catch(() => null);
  if (!r.ok || !j) throw { code: r.status === 429 ? 'rate_limited' : r.status === 400 ? 'range' : 'down' };
  return j;
}

// "Portland, ME" → searches Portland, then prefers the match in Maine.
async function findPlace(text, signal) {
  const [name, ...rest] = text.split(',').map(s => s.trim()).filter(Boolean);
  const j = await getJSON('https://geocoding-api.open-meteo.com/v1/search?count=50&language=en&format=json&name=' + encodeURIComponent(name || text), signal);
  const all = j.results || [];
  const same = (r, w) => [r.admin1, r.admin2, r.country, r.country_code].some(v => v && v.toLowerCase() === w.toLowerCase())
    || (r.country_code === 'US' && r.admin1 === US[w.toUpperCase()]);
  const hit = rest.length ? all.find(r => rest.every(w => same(r, w))) : all[0];
  if (!hit) throw { code: 'noplace' };
  return { lat: hit.latitude, lon: hit.longitude, name: [hit.name, hit.admin1, hit.country_code].filter(Boolean).join(', ') };
}

const HOUR = 3600e3;
// Turns hourly figures into the three stages. Times are local to the ride, so they are all read as if UTC.
function stages(h, ride) {
  const times = h.time.map(t => Date.parse(t + ':00Z')), start = Date.parse(`${ride.date}T${ride.time}:00Z`);
  const at = (key, ms) => {
    const x = (ms - times[0]) / HOUR, i = Math.floor(x), a = h[key][i], b = h[key][Math.min(i + 1, times.length - 1)];
    return a == null || b == null ? NaN : a + (b - a) * (x - i);
  };
  return [0, 1, 2].map(n => {
    const ms = start + ride.hours * HOUR * n / 2, i = Math.floor((ms - times[0]) / HOUR);
    // Rain for this third of the ride. Each figure covers the hour that ends at its time.
    const from = start + ride.hours * HOUR * n / 3, to = start + ride.hours * HOUR * (n + 1) / 3;
    const idx = times.map((t, k) => k).filter(k => times[k] > from && times[k] - HOUR < to);
    const top = key => Math.max(0, ...idx.map(k => h[key][k] ?? 0));
    const mm = top('precipitation'), prob = top('precipitation_probability');
    const rain = (mm >= 0.1 && prob >= 55) || prob >= 70 ? (top('snowfall') > 0 ? 'snow' : mm >= 2.5 ? 'heavy' : 'light') : prob >= 25 || mm >= 0.1 ? 'chance' : 'dry';
    return { t: Math.round(at('temperature_2m', ms)), wind: Math.round(at('wind_speed_10m', ms)), gust: Math.round(top('wind_gusts_10m')), rain,
      sky: h.is_day[i] === 0 ? 'dark' : h.cloud_cover[i] < 60 ? 'sun' : 'cloud' };
  });
}

async function forecast(place, ride, signal) {
  const end = new Date(Date.parse(`${ride.date}T${ride.time}:00Z`) + (ride.hours + 1) * HOUR).toISOString().slice(0, 10);
  const j = await getJSON(`https://api.open-meteo.com/v1/forecast?latitude=${place.lat}&longitude=${place.lon}&hourly=temperature_2m,precipitation,precipitation_probability,snowfall,wind_speed_10m,wind_gusts_10m,cloud_cover,is_day&temperature_unit=fahrenheit&wind_speed_unit=mph&timezone=auto&start_date=${ride.date}&end_date=${end}`, signal);
  const points = stages(j.hourly, ride);
  if (points.some(p => !isFinite(p.t) || !isFinite(p.wind))) throw { code: 'range' };
  return points;
}

// Rounded to 0.01°, roughly a kilometre, which is plenty for weather.
const locate = () => new Promise((ok, no) => navigator.geolocation
  ? navigator.geolocation.getCurrentPosition(p => ok({ lat: +p.coords.latitude.toFixed(2), lon: +p.coords.longitude.toFixed(2), name: 'your location' }),
      e => no({ code: e.code === 1 ? 'denied' : 'nogps' }), { maximumAge: 10 * 60e3, timeout: 15000 })
  : no({ code: 'nogps' }));
if (typeof module !== 'undefined') module.exports = { findPlace, stages, forecast };
