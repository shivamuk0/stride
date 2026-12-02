const $ = (id) => document.getElementById(id);

/* ---------- 1. STATE: the values that change while you run ---------- */
let state = "idle";        // idle | running | paused
let steps = 0, sec = 0;    // step count and elapsed seconds
let gpsKm = 0, route = []; // GPS distance and list of [lat, lng] points
let timer = null, watchId = null;

/* ---------- 2. STORAGE: save activities in the browser ---------- */
const KEY = "stride_activities";
const load = () => { try { return JSON.parse(localStorage.getItem(KEY)) || []; } catch { return []; } };
const save = (list) => localStorage.setItem(KEY, JSON.stringify(list));

/* ---------- 3. MATH: distance and pace ---------- */
// Step length in metres, estimated from height (running strides are longer)
function strideM() {
  const h = Number($("height").value) || 170;
  return (h * ($("type").value === "run" ? 0.65 : 0.415)) / 100;
}
// Use GPS distance when we have it, otherwise steps x stride
const distanceKm = () => (gpsKm > 0 ? gpsKm : (steps * strideM()) / 1000);

// Haversine: distance in km between two lat/lng points on Earth
function haversine(a, b) {
  const r = Math.PI / 180;
  const x = Math.sin(((b[0] - a[0]) * r) / 2) ** 2 +
            Math.cos(a[0] * r) * Math.cos(b[0] * r) * Math.sin(((b[1] - a[1]) * r) / 2) ** 2;
  return 12742 * Math.asin(Math.sqrt(x));
}
const fmtTime = (s) => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;
function fmtPace(s, km) {
  if (!km) return "-";
  const p = s / km;
  return `${Math.floor(p / 60)}:${String(Math.round(p % 60)).padStart(2, "0")}`;
}

/* ---------- 4. SENSORS: steps from the phone, route from GPS ---------- */
let lastStep = 0, smooth = 0;
function onMotion(e) {
  const a = e.accelerationIncludingGravity;
  if (!a || state !== "running") return;
  const m = Math.hypot(a.x, a.y, a.z);          // total acceleration
  smooth = smooth * 0.8 + m * 0.2;               // running average
  // A step = a sharp peak above the average, at least 300 ms after the last one
  if (m - smooth > 2.2 && Date.now() - lastStep > 300) { lastStep = Date.now(); steps++; update(); }
}
function startGps() {
  if (!navigator.geolocation) return;
  watchId = navigator.geolocation.watchPosition((p) => {
    $("status").textContent = "📍 GPS on";
    if (state !== "running" || p.coords.accuracy > 40) return; // ignore weak signals
    const pt = [p.coords.latitude, p.coords.longitude], last = route[route.length - 1];
    if (last) { const d = haversine(last, pt); if (d < 0.003) return; gpsKm += d; } // ignore jitter under 3 m
    route.push(pt); update();
  }, () => { $("status").textContent = "GPS unavailable, using steps"; }, { enableHighAccuracy: true });
}

/* ---------- 5. CONTROLS: start, pause, finish ---------- */
async function start() {
  if (state !== "idle") return;
  // iPhones ask permission for motion sensors, and only inside a click handler
  if (typeof DeviceMotionEvent !== "undefined" && DeviceMotionEvent.requestPermission) {
    try { await DeviceMotionEvent.requestPermission(); } catch {}
  }
  state = "running";
  window.addEventListener("devicemotion", onMotion);
  startGps();
  timer = setInterval(() => { if (state === "running") { sec++; update(); } }, 1000);
}
function pause() {
  if (state === "running") { state = "paused"; $("pause").textContent = "Resume"; }
  else if (state === "paused") { state = "running"; $("pause").textContent = "Pause"; }
}
function finish() {
  if (state === "idle") return;
  clearInterval(timer);
  window.removeEventListener("devicemotion", onMotion);
  if (watchId !== null) navigator.geolocation.clearWatch(watchId);
  if (steps > 0 || sec >= 5) {
    const list = load();
    list.push({ ts: Date.now(), type: $("type").value, steps, sec, km: distanceKm(), route });
    save(list);
  }
  state = "idle"; steps = 0; sec = 0; gpsKm = 0; route = []; watchId = null;
  $("pause").textContent = "Pause"; $("status").textContent = "";
  update(); renderList();
}

/* ---------- 6. UI: draw numbers, list and route ---------- */
function update() {
  const km = distanceKm();
  $("dist").textContent = km.toFixed(2);
  $("steps").textContent = steps.toLocaleString();
  $("time").textContent = fmtTime(sec);
  $("pace").textContent = fmtPace(sec, km);
}
// Draw the route as an SVG line: green dot = start, red dot = finish
function routeSvg(p) {
  const lat = p.map((x) => x[0]), lng = p.map((x) => x[1]);
  const minLat = Math.min(...lat), maxLat = Math.max(...lat), minLng = Math.min(...lng), maxLng = Math.max(...lng);
  const k = Math.cos((lat[0] * Math.PI) / 180);            // shrink longitude so the shape is not stretched
  const w = Math.max((maxLng - minLng) * k, 1e-5), h = Math.max(maxLat - minLat, 1e-5);
  const s = Math.min(280 / w, 130 / h);
  const pts = p.map((x) => [(320 - w * s) / 2 + (x[1] - minLng) * k * s, (160 - h * s) / 2 + (maxLat - x[0]) * s]);
  const a = pts[0], b = pts[pts.length - 1];
  return `<svg viewBox="0 0 320 160" role="img" aria-label="Route">
    <polyline points="${pts.map((q) => q.join(",")).join(" ")}" fill="none" stroke="#ee0979" stroke-width="4" stroke-linecap="round" stroke-linejoin="round"/>
    <circle cx="${a[0]}" cy="${a[1]}" r="7" fill="#1aa36b"/><circle cx="${b[0]}" cy="${b[1]}" r="7" fill="#e5383b"/></svg>`;
}
function renderList() {
  const list = load().sort((a, b) => b.ts - a.ts);
  $("list").innerHTML = list.length ? list.map((a) => `
    <div class="card ${a.type}">
      <div class="act-top">
        <div class="ico">${a.type === "run" ? "🏃" : "🚶"}</div>
        <div class="act-info"><b>${a.km.toFixed(2)} km</b><small>${new Date(a.ts).toLocaleString()}</small></div>
        <button class="del" onclick="removeActivity(${a.ts})" aria-label="Delete activity">✕</button>
      </div>
      <div class="chips">
        <span class="chip t">⏱ ${fmtTime(a.sec)}</span>
        <span class="chip s">👟 ${a.steps} steps</span>
        <span class="chip p">⚡ ${fmtPace(a.sec, a.km)} /km</span>
      </div>
      ${a.route && a.route.length > 1 ? routeSvg(a.route) : ""}
    </div>`).join("") : '<p class="empty">No activities yet. Press Start! 🏁</p>';
}
function removeActivity(ts) { save(load().filter((a) => a.ts !== ts)); renderList(); }

/* ---------- 7. WIRE EVERYTHING UP ---------- */
$("start").onclick = start;
$("pause").onclick = pause;
$("finish").onclick = finish;
$("addSteps").onclick = () => { if (state === "running") { steps += 10; update(); } };
update(); renderList();
