const checkpoints = [
  { lat: 49.0586544, lon: 14.4302739, name: "Start", emoji: "🚩",
    title: "Začínáme výpravu", text: "Jste na startu. Pokračujte po cestě k bodu 2.", type: "visit" },
  { lat: 49.0587811, lon: 14.4321486, name: "Bod 2", emoji: "📍",
    title: "Dorazili jste k bodu 2", text: "Příchod zaznamenán. Tady není žádný úkol. Pokračujte po cestě k bodu 3.", type: "visit" },
  { lat: 49.0570028, lon: 14.4316631, name: "Bod 3", emoji: "📍",
    title: "Dorazili jste k bodu 3", text: "Příchod zaznamenán. Tady není žádný úkol. Další zastávkou je Studna přání na bodě 4.", type: "visit" },
  { lat: 49.0582975, lon: 14.4300175, name: "Studna přání", emoji: "💧",
    title: "Hádanka studny",
    text: "Strážce ukryl list za číselnou hádanku: Kolik stran má trojúhelník?",
    video: "assets/video-studna-prani.mp4",
    type: "choices", choices: ["Dvě", "Tři", "Čtyři"], answer: "Tři" },
  { lat: 49.0586544, lon: 14.4302739, name: "Návrat na start", emoji: "🏁",
    title: "Jste zpátky na startu", text: "Prošli jste celý okruh a vyřešili hádanku Studny přání. Výprava je dokončena.", type: "visit" }
];

const ACTIVATION_RADIUS = 15;
const TEST_MODE = new URLSearchParams(location.search).get("test") === "1" || location.hostname === "localhost" || location.hostname === "127.0.0.1";
const STORAGE_KEY = TEST_MODE ? "parkQuestRouteTestProgress-v1" : "parkQuestRouteProgress-v1";
const APP_VERSION = "23";
const MAX_FIX_AGE = 15000;
const MAX_ACTIVATION_ACCURACY = 25;
let storageAvailable = true;
function readPreference(key) {
  try { return localStorage.getItem(key); } catch (_) { storageAvailable = false; return null; }
}
function writePreference(key, value) {
  try { localStorage.setItem(key, value); storageAvailable = true; }
  catch (_) { storageAvailable = false; }
  updateStorageMessage();
}
function readProgress() {
  const value = Number(readPreference(STORAGE_KEY));
  return Number.isInteger(value) && value >= 0 && value <= checkpoints.length ? value : 0;
}
function updateStorageMessage() {
  const message = document.getElementById("storageMessage");
  if (message) message.textContent = storageAvailable ? "Postup se ukládá v tomto prohlížeči." : "Postup se nyní neukládá. Nezavírejte tuto stránku, jinak bude nutné začít znovu.";
}
function saveProgress() { writePreference(STORAGE_KEY, String(current)); }
let current = readProgress();
let watchId = null;
let taskOpen = false;
let soundOn = readPreference("parkQuestSound") !== "off";
let deviceHeading = null;
let targetBearing = null;
let headingQuality = 0;
let headingSource = "";
let compassError = "";
let arrowRotation = null;
let compassListenersAdded = false;
let lastPosition = null;
let testTarget = null;
let dismissedTask = null;
let canOpenTask = false;
let locationStarting = false;
let locationEpoch = 0;

const $ = (id) => document.getElementById(id);
const els = {
  progressText: $("progressText"), percentText: $("percentText"), progressFill: $("progressFill"), steps: $("steps"),
  stationLabel: $("stationLabel"), stationTitle: $("stationTitle"), stationHint: $("stationHint"), statusIcon: $("statusIcon"),
  distanceValue: $("distanceValue"), accuracyValue: $("accuracyValue"), locationButton: $("locationButton"), retryButton: $("retryButton"),
  locationMessage: $("locationMessage"), taskDialog: $("taskDialog"), taskForm: $("taskForm"), taskEmoji: $("taskEmoji"),
  navigationBox: $("navigationBox"), directionArrow: $("directionArrow"), directionText: $("directionText"), compassHint: $("compassHint"), mapButton: $("mapButton"),
  taskKicker: $("taskKicker"), taskTitle: $("taskTitle"), taskText: $("taskText"), answerArea: $("answerArea"),
  answerMessage: $("answerMessage"), successDialog: $("successDialog"), restartButton: $("restartButton"), soundButton: $("soundButton"),
  guideCard: $("guideCard"), guideAvatar: $("guideAvatar"), guideLine: $("guideLine"), speakButton: $("speakButton"), testPanel: $("testPanel"), testOpenTaskButton: $("testOpenTaskButton"),
  testNextButton: $("testNextButton"), testResetButton: $("testResetButton"), testVideoButton: $("testVideoButton"), testArButton: $("testArButton"),
  videoPanel: $("videoPanel"), taskVideo: $("taskVideo"), playVideoButton: $("playVideoButton"), videoHint: $("videoHint"),
  testTargetButton: $("testTargetButton"), testNavigationStatus: $("testNavigationStatus"), compassDiagnostics: $("compassDiagnostics"),
  arDialog: $("arDialog"), closeArButton: $("closeArButton"), startArButton: $("startArButton"), arMessage: $("arMessage"),
  openTaskButton: $("openTaskButton"), closeTaskButton: $("closeTaskButton"), resetGameButton: $("resetGameButton"),
  faceUserButton: $("faceUserButton"), waveButton: $("waveButton"), replaceArButton: $("replaceArButton"), arScaleSlider: $("arScaleSlider")
};

function render() {
  updateStorageMessage();
  const done = Math.min(current, checkpoints.length);
  const percent = Math.round(done / checkpoints.length * 100);
  els.progressText.textContent = `${done} z ${checkpoints.length} míst`;
  els.percentText.textContent = `${percent} %`;
  els.progressFill.style.width = `${percent}%`;
  els.steps.innerHTML = checkpoints.map((point, i) => `<span class="step ${i < done ? "done" : i === done ? "current" : ""}"><i>${i < done ? "✓" : i + 1}</i><span>${point.name === "Studna přání" ? "Studna" : point.name === "Návrat na start" ? "Cíl" : point.name}</span></span>`).join("");

  if (current >= checkpoints.length) {
    if (watchId !== null) navigator.geolocation.clearWatch(watchId);
    watchId = null;
    els.stationLabel.textContent = "Hotovo";
    els.stationTitle.textContent = "Okruh dokončen";
    els.stationHint.textContent = "Výpravu jste úspěšně dokončili.";
    els.statusIcon.textContent = "🏆";
    els.distanceValue.textContent = "✓";
    els.accuracyValue.textContent = "Celá trasa prošlá";
    els.locationButton.classList.add("hidden");
    els.retryButton.classList.add("hidden");
    els.openTaskButton.classList.add("hidden");
    els.navigationBox.classList.add("hidden");
    els.mapButton.classList.add("hidden");
    els.locationMessage.textContent = "Výprava je dokončena. Můžete začít znovu.";
    renderTestPanel();
    return;
  }
  const point = checkpoints[current];
  els.locationButton.classList.toggle("hidden", watchId !== null);
  els.stationLabel.textContent = `Stanoviště ${current + 1} ze ${checkpoints.length}`;
  els.stationTitle.textContent = point.name;
  els.stationHint.textContent = point.type === "visit" ? "Jděte po cestě k označenému místu. Na místě potvrdíte příchod, bez úkolu." : "Vydejte se ke Studni přání. Úkol se otevře, až budete na místě.";
  els.statusIcon.textContent = "🧭";
  renderTestPanel();
}

function renderTestPanel() {
  if (!TEST_MODE) return;
  els.testPanel.classList.remove("hidden");
  els.testOpenTaskButton.disabled = current >= checkpoints.length;
  els.testNextButton.disabled = current >= checkpoints.length;
}

window.parkQuestTestVideo = function parkQuestTestVideo() {
  if (!TEST_MODE) return;
  stopSpeech();
  stopVideo();
  taskOpen = false;
  if (els.taskDialog.open) els.taskDialog.close();
  if (els.successDialog.open) els.successDialog.close();
  current = checkpoints.findIndex((point) => point.video);
  saveProgress();
  dismissedTask = null;
  render();
  openTask();
};

function distanceMeters(lat1, lon1, lat2, lon2) {
  const toRad = (v) => v * Math.PI / 180;
  const R = 6371000;
  const dLat = toRad(lat2 - lat1), dLon = toRad(lon2 - lon1);
  const a = Math.sin(dLat / 2) ** 2 + Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLon / 2) ** 2;
  return 2 * R * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

function bearingDegrees(lat1, lon1, lat2, lon2) {
  const toRad = (v) => v * Math.PI / 180;
  const toDeg = (v) => v * 180 / Math.PI;
  const dLon = toRad(lon2 - lon1);
  const y = Math.sin(dLon) * Math.cos(toRad(lat2));
  const x = Math.cos(toRad(lat1)) * Math.sin(toRad(lat2)) - Math.sin(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.cos(dLon);
  return (toDeg(Math.atan2(y, x)) + 360) % 360;
}

function cardinalDirection(degrees) {
  const names = ["na sever", "na severovýchod", "na východ", "na jihovýchod", "na jih", "na jihozápad", "na západ", "na severozápad"];
  return names[Math.round(degrees / 45) % 8];
}

function normalizeDegrees(value) {
  return ((value % 360) + 360) % 360;
}

function shortestAngle(from, to) {
  return ((to - from + 540) % 360) - 180;
}

function updateCompassDiagnostics() {
  if (!els.compassDiagnostics) return;
  els.compassDiagnostics.textContent = Number.isFinite(deviceHeading)
    ? "Kompas: " + Math.round(deviceHeading) + "° (" + headingSource + ")."
    : "Kompas: " + (compassError || "čekám na údaje ze senzorů.");
}

function updateDirection() {
  if (targetBearing === null) return;
  els.directionText.textContent = cardinalDirection(targetBearing);
  if (!Number.isFinite(deviceHeading)) {
    // Nezobrazujeme zavádějící šipku, pokud telefon nedodává směr vůči severu.
    els.directionArrow.style.visibility = "hidden";
    els.compassHint.textContent = compassError || "Čekám na kompas. Povolte přístup k orientaci telefonu.";
    updateCompassDiagnostics();
    return;
  }
  const relative = normalizeDegrees(targetBearing - deviceHeading);
  if (arrowRotation === null) arrowRotation = relative;
  else arrowRotation += shortestAngle(arrowRotation, relative);
  els.directionArrow.style.visibility = "visible";
  els.directionArrow.style.transform = "rotate(" + arrowRotation + "deg)";
  els.compassHint.textContent = "Držte telefon přibližně vodorovně. Šipka míří přímo k cíli; zůstaňte na cestách.";
  updateCompassDiagnostics();
}

function handleOrientation(event) {
  let heading = null;
  let quality = 0;
  let source = "";
  // Safari na iPhonu poskytuje přímo směr vůči magnetickému severu.
  if (Number.isFinite(event.webkitCompassHeading)) {
    heading = normalizeDegrees(event.webkitCompassHeading);
    quality = 2;
    source = "iPhone";
  // Běžné alpha lze použít jen tehdy, když je orientace absolutní.
  } else if (event.absolute === true && Number.isFinite(event.alpha)) {
    heading = normalizeDegrees(360 - event.alpha);
    quality = 1;
    source = "absolutní senzor";
  }
  if (heading === null || quality < headingQuality) return;
  headingQuality = quality;
  headingSource = source;
  compassError = "";
  // Krátká cesta přes 0/360° zabrání skokům přes celé kolo.
  deviceHeading = deviceHeading === null
    ? heading
    : normalizeDegrees(deviceHeading + shortestAngle(deviceHeading, heading) * 0.3);
  updateDirection();
}

async function enableCompass() {
  if (compassListenersAdded) return;
  if (!window.isSecureContext) {
    compassError = "Kompas vyžaduje zabezpečenou stránku HTTPS.";
    updateDirection();
    updateCompassDiagnostics();
    return;
  }
  if (typeof DeviceOrientationEvent === "undefined") {
    compassError = "Tento prohlížeč nepodporuje kompas.";
    updateDirection();
    updateCompassDiagnostics();
    return;
  }
  try {
    if (typeof DeviceOrientationEvent.requestPermission === "function") {
      // Musí být vyvoláno přímo uživatelským klepnutím na tlačítko.
      const permission = await DeviceOrientationEvent.requestPermission(true);
      if (permission !== "granted") {
        compassError = "Přístup ke kompasu nebyl povolen. Zkuste jej povolit v prohlížeči.";
        updateDirection();
        updateCompassDiagnostics();
        return;
      }
    }
    window.addEventListener("deviceorientationabsolute", handleOrientation, true);
    window.addEventListener("deviceorientation", handleOrientation, true);
    compassListenersAdded = true;
    compassError = "";
    updateCompassDiagnostics();
  } catch (error) {
    compassError = "Kompas nelze spustit: " + (error.message || "oprávnění senzorů");
    updateDirection();
    updateCompassDiagnostics();
  }
}

document.addEventListener("visibilitychange", () => {
  if (!document.hidden) {
    if (watchId !== null && current < checkpoints.length) beginLocation();
    return;
  }
  // Po návratu z pozadí neukazujeme starý směr jako aktuální.
  deviceHeading = null;
  headingQuality = 0;
  arrowRotation = null;
  canOpenTask = false;
  els.openTaskButton.classList.add("hidden");
  els.navigationBox.classList.add("hidden");
  els.mapButton.classList.add("hidden");
  els.distanceValue.textContent = "—";
  els.accuracyValue.textContent = "Čekám na aktuální polohu…";
  stopSpeech();
  stopVideo();
  updateDirection();
});

async function beginLocation() {
  if (locationStarting || current >= checkpoints.length) return;
  if (!navigator.geolocation) {
    els.locationMessage.textContent = "Tento telefon bohužel nepodporuje určování polohy.";
    return;
  }
  locationStarting = true;
  const epoch = ++locationEpoch;
  canOpenTask = false;
  lastPosition = null;
  els.openTaskButton.classList.add("hidden");
  els.navigationBox.classList.add("hidden");
  els.mapButton.classList.add("hidden");
  els.locationButton.classList.add("hidden");
  els.retryButton.classList.remove("hidden");
  els.locationMessage.textContent = "Hledám vaši polohu…";
  // GPS nečeká na rozhodnutí o samostatném oprávnění kompasu.
  enableCompass();
  try {
    if (watchId !== null) navigator.geolocation.clearWatch(watchId);
    watchId = navigator.geolocation.watchPosition(
      (position) => { if (epoch === locationEpoch && !document.hidden) handlePosition(position); },
      (error) => { if (epoch === locationEpoch && !document.hidden) handleLocationError(error); },
      { enableHighAccuracy: true, maximumAge: 3000, timeout: 15000 }
    );
  } catch (_) { handleLocationError({ code: 2 }); }
  finally { locationStarting = false; }
}

function handlePosition(position) {
  if (current >= checkpoints.length) return;
  const { latitude, longitude, accuracy } = position.coords;
  if (!Number.isFinite(latitude) || !Number.isFinite(longitude) || Math.abs(latitude) > 90 || Math.abs(longitude) > 180 || !Number.isFinite(accuracy) || accuracy <= 0) {
    handleLocationError({ code: 2 }); return;
  }
  if (!Number.isFinite(position.timestamp) || Date.now() - position.timestamp > MAX_FIX_AGE || position.timestamp > Date.now() + 5000) {
    handleLocationError({ code: 3 }); return;
  }
  lastPosition = { latitude, longitude, accuracy, timestamp: position.timestamp };
  if (els.testTargetButton && TEST_MODE) els.testTargetButton.disabled = false;
  const target = testTarget || checkpoints[current];
  const distance = distanceMeters(latitude, longitude, target.lat, target.lon);
  targetBearing = bearingDegrees(latitude, longitude, target.lat, target.lon);
  els.navigationBox.classList.remove("hidden");
  els.mapButton.classList.remove("hidden");
  els.mapButton.href = `https://www.google.com/maps/dir/?api=1&destination=${target.lat},${target.lon}&travelmode=walking`;
  updateDirection();
  els.distanceValue.textContent = distance < 1000 ? `${Math.round(distance)} m` : `${(distance / 1000).toFixed(1)} km`;
  els.accuracyValue.textContent = `Přesnost GPS přibližně ±${Math.round(accuracy)} m`;
  canOpenTask = !testTarget && distance <= ACTIVATION_RADIUS && accuracy <= MAX_ACTIVATION_ACCURACY;
  els.openTaskButton.classList.toggle("hidden", !canOpenTask);
  els.locationMessage.textContent = accuracy > MAX_ACTIVATION_ACCURACY
    ? "GPS je zatím nepřesná. Počkejte na lepší signál na cestě; místo se odemkne při přesnosti do ±25 m."
    : testTarget
    ? (distance < Math.max(20, accuracy) ? "Jste blízko zkušebního cíle. Popojděte alespoň 40 metrů." : "Zkušební kompas míří zpět k označenému místu.")
    : distance <= ACTIVATION_RADIUS ? "Jste na místě!" : distance < 60 ? "Už jste blízko, rozhlížejte se." : "Pokračujte směrem ke stanovišti.";
  if (canOpenTask && !taskOpen && dismissedTask !== current && !document.hidden) openTask();
}

function handleLocationError(error) {
  canOpenTask = false;
  lastPosition = null;
  deviceHeading = null;
  headingQuality = 0;
  arrowRotation = null;
  els.openTaskButton.classList.add("hidden");
  els.navigationBox.classList.add("hidden");
  els.mapButton.classList.add("hidden");
  els.distanceValue.textContent = "—";
  els.accuracyValue.textContent = "Čekám na aktuální polohu…";
  els.retryButton.classList.remove("hidden");
  if (els.testTargetButton) els.testTargetButton.disabled = true;
  if (error.code === 1 && watchId !== null) {
    navigator.geolocation.clearWatch(watchId); watchId = null;
  }
  const messages = {
    1: "Poloha nebyla povolena. V nastavení prohlížeče ji prosím zapněte.",
    2: "Telefon nyní nedokáže určit polohu. Zkuste přejít na otevřené místo.",
    3: "Určení polohy trvá příliš dlouho. Zkuste to znovu."
  };
  els.locationMessage.textContent = messages[error.code] || "Polohu se nepodařilo zjistit.";
}

function guideIntro(point) {
  return `Ahoj, já jsem lišák Větvík. Jste u místa ${point.name}. Poslouchejte pozorně: ${point.text}`;
}

function stopSpeech() {
  if ("speechSynthesis" in window) window.speechSynthesis.cancel();
  if (els.speakButton) els.speakButton.textContent = "🔊 Přečíst úkol";
  if (els.guideAvatar) els.guideAvatar.classList.remove("speaking");
  if (els.taskVideo) els.taskVideo.pause();
}

function stopVideo() {
  if (!els.taskVideo) return;
  els.taskVideo.pause();
  els.taskVideo.currentTime = 0;
}

async function playTaskVideo() {
  if (!els.taskVideo.src) return;
  try {
    els.taskVideo.muted = !soundOn;
    await els.taskVideo.play();
    els.playVideoButton.classList.add("hidden");
    els.videoHint.textContent = "Video běží. Po skončení vyberte odpověď.";
  } catch (_) {
    els.playVideoButton.classList.remove("hidden");
    els.videoHint.textContent = "Telefon čeká na klepnutí. Spusťte video tlačítkem.";
  }
}

function speakTask() {
  if (!("speechSynthesis" in window)) {
    els.guideLine.textContent = "Tenhle telefon bohužel neumí přečíst text nahlas.";
    els.speakButton.disabled = true;
    return;
  }
  if (!soundOn) {
    els.guideLine.textContent = "Zvuk je vypnutý. Zapněte ho tlačítkem nahoře.";
    return;
  }
  const point = checkpoints[current];
  window.speechSynthesis.cancel();
  const utterance = new SpeechSynthesisUtterance(guideIntro(point));
  utterance.lang = "cs-CZ";
  utterance.rate = 0.9;
  utterance.pitch = 1.1;
  utterance.onstart = () => {
    els.speakButton.textContent = "🛑 Zastavit čtení";
    els.guideAvatar.classList.add("speaking");
  };
  utterance.onend = () => {
    els.speakButton.textContent = "🔊 Přečíst úkol";
    els.guideAvatar.classList.remove("speaking");
  };
  utterance.onerror = () => {
    els.speakButton.textContent = "🔊 Přečíst úkol";
    els.guideAvatar.classList.remove("speaking");
    els.guideLine.textContent = "Hlas se nepodařilo spustit. Zkuste klepnout ještě jednou.";
  };
  window.speechSynthesis.speak(utterance);
}

function openTask() {
  if (taskOpen || current >= checkpoints.length || els.arDialog.open || els.successDialog.open) return;
  const point = checkpoints[current];
  taskOpen = true;
  els.taskEmoji.textContent = point.emoji;
  els.taskKicker.textContent = point.type === "visit" ? "Příchod na místo" : "Úkol u Studny přání";
  els.taskForm.querySelector('button[type="submit"]').textContent = point.type === "visit" ? (current === checkpoints.length - 1 ? "Dokončit výpravu" : "Pokračovat") : "Potvrdit odpověď";
  els.taskTitle.textContent = point.title;
  els.taskText.textContent = point.text;
  els.guideLine.textContent = point.type === "visit" ? `Dorazili jste: ${point.name}.` : `Jsem lišák Větvík. Našel jsem stopu u místa ${point.name}.`;
  els.speakButton.disabled = !("speechSynthesis" in window);
  els.speakButton.textContent = "🔊 Přečíst úkol";
  if (point.video) {
    els.taskForm.classList.add("has-video");
    els.taskVideo.src = point.video;
    els.videoPanel.classList.remove("hidden");
    els.playVideoButton.classList.remove("hidden");
    els.playVideoButton.textContent = "▶ Spustit video s úkolem";
    els.videoHint.textContent = "Video je doplněk. Celé zadání je také v textu pod videem.";
    els.guideCard.classList.add("hidden");
    els.taskEmoji.classList.add("hidden");
  } else {
    els.taskForm.classList.remove("has-video");
    els.taskVideo.removeAttribute("src");
    els.videoPanel.classList.add("hidden");
    els.guideCard.classList.toggle("hidden", point.type === "visit");
    els.taskEmoji.classList.remove("hidden");
  }
  els.answerMessage.textContent = "";
  els.answerArea.innerHTML = point.type === "visit" ? "" : point.type === "choices"
    ? point.choices.map((choice, i) => `<label class="choice"><input type="radio" name="answer" value="${choice}" ${i === 0 ? "required" : ""}><span>${choice}</span></label>`).join("")
    : `<input class="text-answer" name="answer" autocomplete="off" placeholder="Napište slovo" required>`;
  els.taskDialog.showModal();
  chime(520);
  if (point.video) playTaskVideo();
}

els.taskForm.addEventListener("submit", (event) => {
  event.preventDefault();
  const value = new FormData(els.taskForm).get("answer")?.trim().toLocaleUpperCase("cs");
  const point = checkpoints[current];
  const expected = point.answer?.toLocaleUpperCase("cs");
  if (point.type !== "visit" && value !== expected) {
    els.answerMessage.textContent = "To ještě není ono. Zkuste to společně znovu.";
    chime(180);
    return;
  }
  stopSpeech();
  stopVideo();
  current += 1;
  saveProgress();
  dismissedTask = null;
  canOpenTask = false;
  els.openTaskButton.classList.add("hidden");
  taskOpen = false;
  els.taskDialog.close();
  chime(740);
  render();
  if (current < checkpoints.length) els.distanceValue.textContent = "—";
  els.navigationBox.classList.add("hidden");
  els.mapButton.classList.add("hidden");
  els.accuracyValue.textContent = current < checkpoints.length ? "Hledám další stanoviště…" : "Celá trasa prošlá";
  if (current < checkpoints.length && lastPosition) handlePosition({ coords: lastPosition, timestamp: lastPosition.timestamp });
  if (current >= checkpoints.length) {
    if (watchId !== null) navigator.geolocation.clearWatch(watchId);
    setTimeout(() => { if (current >= checkpoints.length && !els.successDialog.open) els.successDialog.showModal(); }, 350);
  }
});

function chime(frequency) {
  if (!soundOn) return;
  try {
    const context = new (window.AudioContext || window.webkitAudioContext)();
    const oscillator = context.createOscillator();
    const gain = context.createGain();
    oscillator.frequency.value = frequency;
    oscillator.type = "sine";
    gain.gain.setValueAtTime(.08, context.currentTime);
    gain.gain.exponentialRampToValueAtTime(.001, context.currentTime + .25);
    oscillator.connect(gain).connect(context.destination);
    oscillator.onended = () => context.close();
    oscillator.start(); oscillator.stop(context.currentTime + .25);
  } catch (_) { /* Zvuk je pouze doplněk. */ }
}

if (els.testTargetButton) els.testTargetButton.addEventListener("click", () => {
  if (!lastPosition || !TEST_MODE) return;
  testTarget = { lat: lastPosition.latitude, lon: lastPosition.longitude };
  els.testNavigationStatus.textContent = "Cíl uložen. Jděte bezpečně 40–60 metrů pryč a otáčejte telefonem."; 
  els.stationHint.textContent = "Test kompasu: šipka ukazuje k právě uloženému místu.";
  handlePosition({ coords: lastPosition, timestamp: lastPosition.timestamp });
});
els.locationButton.addEventListener("click", beginLocation);
els.retryButton.addEventListener("click", beginLocation);
function resetGame(ask = true) {
  if (ask && !confirm("Začít tuto výpravu znovu? Uložený postup v tomto režimu se vynuluje.")) return;
  stopSpeech(); stopVideo();
  ++locationEpoch;
  if (watchId !== null) navigator.geolocation.clearWatch(watchId);
  watchId = null;
  current = 0; taskOpen = false; dismissedTask = null; testTarget = null; lastPosition = null; canOpenTask = false;
  for (const dialog of [els.taskDialog, els.successDialog]) if (dialog.open) dialog.close();
  saveProgress();
  els.distanceValue.textContent = "—";
  els.accuracyValue.textContent = "Čekám na polohu…";
  els.navigationBox.classList.add("hidden"); els.mapButton.classList.add("hidden"); els.openTaskButton.classList.add("hidden"); els.retryButton.classList.add("hidden");
  els.locationMessage.textContent = "";
  els.testTargetButton.disabled = true;
  els.testNavigationStatus.textContent = "Zapněte GPS, označte místo a popojděte 40–60 metrů.";
  render();
}
els.restartButton.addEventListener("click", () => resetGame());
els.resetGameButton.addEventListener("click", () => resetGame());
els.soundButton.addEventListener("click", () => {
  soundOn = !soundOn; els.soundButton.textContent = soundOn ? "🔊" : "🔇";
  writePreference("parkQuestSound", soundOn ? "on" : "off");
  els.soundButton.setAttribute("aria-pressed", String(!soundOn));
  els.taskVideo.muted = !soundOn;
  if (!soundOn) stopSpeech();
});
els.speakButton.addEventListener("click", () => {
  if ("speechSynthesis" in window && window.speechSynthesis.speaking) stopSpeech();
  else speakTask();
});
els.playVideoButton.addEventListener("click", playTaskVideo);
els.taskVideo.addEventListener("ended", () => {
  els.playVideoButton.textContent = "▶ Pustit video znovu";
  els.playVideoButton.classList.remove("hidden");
  els.videoHint.textContent = "Teď můžete odpovědět na úkol.";
});
els.taskVideo.addEventListener("error", () => {
  els.videoHint.textContent = "Video se nepodařilo načíst. Úkol můžete dokončit podle textu pod videem.";
  els.playVideoButton.classList.remove("hidden");
});
els.testOpenTaskButton.addEventListener("click", () => {
  if (current < checkpoints.length && !taskOpen) openTask();
});
els.testVideoButton.addEventListener("click", window.parkQuestTestVideo);
els.testArButton.addEventListener("click", async () => {
  if (!TEST_MODE) return;
  closeTask();
  els.arDialog.showModal();
  els.startArButton.disabled = true;
  els.arMessage.textContent = "Načítám samostatný AR test…";
  try {
    await import("./ar-berta.js?v=23");
    const support = await window.BertaAR.diagnose();
    els.startArButton.disabled = !support.immersiveAr;
    els.arMessage.textContent = support.immersiveAr
      ? "Připraveno. Klepněte na „Spustit AR kameru“. Hru lze dokončit i bez AR."
      : "Tento telefon nebo prohlížeč AR nepodporuje. Zavřete tento test a pokračujte v běžné hře.";
  } catch (_) {
    els.arMessage.textContent = "AR test se nepodařilo načíst. Ověřte připojení. Běžná hra funguje bez AR.";
  }
});
els.closeArButton.addEventListener("click", () => { window.BertaAR?.end?.(); els.arDialog.close(); });
els.arDialog.addEventListener("cancel", () => window.BertaAR?.end?.());
els.startArButton.addEventListener("click", async () => {
  els.startArButton.disabled = true;
  try { await window.BertaAR?.start?.(); }
  catch (_) { els.arMessage.textContent = "AR se nepodařilo spustit. Můžete pokračovat v běžné hře."; }
  finally { els.startArButton.disabled = false; }
});
els.faceUserButton.addEventListener("click", () => window.BertaAR?.faceUser?.());
els.waveButton.addEventListener("click", () => window.BertaAR?.wave?.());
els.replaceArButton.addEventListener("click", () => window.BertaAR?.replace?.());
els.arScaleSlider.addEventListener("input", () => window.BertaAR?.setScale?.(Number(els.arScaleSlider.value)));
els.testNextButton.addEventListener("click", () => {
  if (current >= checkpoints.length) return;
  stopSpeech();
  stopVideo();
  taskOpen = false;
  if (els.taskDialog.open) els.taskDialog.close();
  current += 1;
  saveProgress();
  dismissedTask = null;
  els.openTaskButton.classList.add("hidden");
  render();
  els.navigationBox.classList.add("hidden");
  els.mapButton.classList.add("hidden");
  if (current < checkpoints.length) {
    els.distanceValue.textContent = "—";
    if (lastPosition) handlePosition({coords: lastPosition, timestamp: lastPosition.timestamp});
  }
  if (current >= checkpoints.length) setTimeout(() => { if (current >= checkpoints.length && !els.successDialog.open) els.successDialog.showModal(); }, 200);
});
els.testResetButton.addEventListener("click", () => resetGame());

// Testovací zkratka funguje pouze lokálně: klávesa L simuluje příchod na místo.
document.addEventListener("keydown", (event) => {
  if (TEST_MODE && !event.repeat && !/INPUT|TEXTAREA|SELECT/.test(event.target?.tagName || "") && event.key.toLowerCase() === "l" && current < checkpoints.length) openTask();
});

function closeTask() {
  if (!taskOpen) return;
  dismissedTask = current;
  taskOpen = false;
  stopSpeech();
  stopVideo();
  if (els.taskDialog.open) els.taskDialog.close();
}
els.taskDialog.addEventListener("cancel", closeTask);
els.closeTaskButton.addEventListener("click", closeTask);
els.openTaskButton.addEventListener("click", () => {
  if (lastPosition) handlePosition({coords: lastPosition, timestamp: lastPosition.timestamp});
  if (canOpenTask) openTask();
});

els.soundButton.textContent = soundOn ? "🔊" : "🔇";
els.soundButton.setAttribute("aria-pressed", String(!soundOn));
render();
console.info(`Tajemství parku – verze ${APP_VERSION}`);
if ("serviceWorker" in navigator && location.protocol === "https:") {
  navigator.serviceWorker.register("service-worker.js?v=23").then((registration) => registration.update()).catch(() => {
    $("connectionMessage").textContent = "Offline příprava se nezdařila. Pro tuto výpravu ponechte připojení k internetu.";
  });
}
function updateConnectionMessage() {
  $("connectionMessage").textContent = navigator.onLine === false ? "Jste bez internetu. GPS a textové úkoly mohou pokračovat; video a mapy nemusí být dostupné." : "";
}
window.addEventListener("online", updateConnectionMessage);
window.addEventListener("offline", updateConnectionMessage);
window.addEventListener("pageshow", () => { if (watchId !== null && current < checkpoints.length) beginLocation(); });
updateConnectionMessage();
// Některé telefony při ztrátě signálu přestanou hlásit i chyby.
setInterval(() => {
  if (lastPosition && Date.now() - lastPosition.timestamp > MAX_FIX_AGE && current < checkpoints.length) handleLocationError({code: 3});
}, 5000);
