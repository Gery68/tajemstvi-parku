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
const STORAGE_KEY = "parkQuestRouteProgress-v1";
const TEST_MODE = new URLSearchParams(location.search).get("test") === "1" || location.hostname === "localhost" || location.hostname === "127.0.0.1";
const APP_VERSION = "22";
let current = Math.min(Number(localStorage.getItem(STORAGE_KEY)) || 0, checkpoints.length);
let watchId = null;
let taskOpen = false;
let soundOn = true;
let deviceHeading = null;
let targetBearing = null;
let headingQuality = 0;
let headingSource = "";
let compassError = "";
let arrowRotation = null;
let compassListenersAdded = false;
let lastPosition = null;
let testTarget = null;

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
  faceUserButton: $("faceUserButton"), waveButton: $("waveButton"), replaceArButton: $("replaceArButton"), arScaleSlider: $("arScaleSlider")
};

function render() {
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
  stopSpeech();
  stopVideo();
  taskOpen = false;
  if (els.taskDialog.open) els.taskDialog.close();
  if (els.successDialog.open) els.successDialog.close();
  current = checkpoints.findIndex((point) => point.video);
  localStorage.setItem(STORAGE_KEY, String(current));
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
  if (!document.hidden) return;
  // Po návratu z pozadí neukazujeme starý směr jako aktuální.
  deviceHeading = null;
  headingQuality = 0;
  arrowRotation = null;
  updateDirection();
});

async function beginLocation() {
  if (!navigator.geolocation) {
    els.locationMessage.textContent = "Tento telefon bohužel nepodporuje určování polohy.";
    return;
  }
  els.locationButton.classList.add("hidden");
  els.retryButton.classList.remove("hidden");
  els.locationMessage.textContent = "Hledám vaši polohu…";
  await enableCompass();
  if (watchId !== null) navigator.geolocation.clearWatch(watchId);
  watchId = navigator.geolocation.watchPosition(handlePosition, handleLocationError, {
    enableHighAccuracy: true, maximumAge: 3000, timeout: 15000
  });
}

function handlePosition(position) {
  if (current >= checkpoints.length) return;
  const { latitude, longitude, accuracy } = position.coords;
  lastPosition = { latitude, longitude, accuracy };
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
  els.locationMessage.textContent = testTarget
    ? (distance < Math.max(20, accuracy) ? "Jste blízko zkušebního cíle. Popojděte alespoň 40 metrů." : "Zkušební kompas míří zpět k označenému místu.")
    : distance <= ACTIVATION_RADIUS ? "Jste na místě!" : distance < 60 ? "Už jste blízko, rozhlížejte se." : "Pokračujte směrem ke stanovišti.";
  if (!testTarget && distance <= ACTIVATION_RADIUS && !taskOpen) openTask();
}

function handleLocationError(error) {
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
    els.videoHint.textContent = "Nejdřív si pusťte video. Lišák Větvík vám řekne úkol.";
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
  stopSpeech();
  stopVideo();
  const value = new FormData(els.taskForm).get("answer")?.trim().toLocaleUpperCase("cs");
  const point = checkpoints[current];
  const expected = point.answer?.toLocaleUpperCase("cs");
  if (point.type !== "visit" && value !== expected) {
    els.answerMessage.textContent = "To ještě není ono. Zkuste to společně znovu.";
    chime(180);
    return;
  }
  current += 1;
  localStorage.setItem(STORAGE_KEY, String(current));
  taskOpen = false;
  els.taskDialog.close();
  chime(740);
  render();
  if (current < checkpoints.length) els.distanceValue.textContent = "—";
  els.navigationBox.classList.add("hidden");
  els.mapButton.classList.add("hidden");
  els.accuracyValue.textContent = current < checkpoints.length ? "Hledám další stanoviště…" : "Celá trasa prošlá";
  if (current < checkpoints.length && lastPosition) handlePosition({ coords: lastPosition });
  if (current >= checkpoints.length) {
    if (watchId !== null) navigator.geolocation.clearWatch(watchId);
    setTimeout(() => els.successDialog.showModal(), 350);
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
    oscillator.start(); oscillator.stop(context.currentTime + .25);
  } catch (_) { /* Zvuk je pouze doplněk. */ }
}

if (els.testTargetButton) els.testTargetButton.addEventListener("click", () => {
  if (!lastPosition || !TEST_MODE) return;
  testTarget = { lat: lastPosition.latitude, lon: lastPosition.longitude };
  els.testNavigationStatus.textContent = "Cíl uložen. Jděte bezpečně 40–60 metrů pryč a otáčejte telefonem."; 
  els.stationHint.textContent = "Test kompasu: šipka ukazuje k právě uloženému místu.";
  handlePosition({ coords: lastPosition });
});
els.locationButton.addEventListener("click", beginLocation);
els.retryButton.addEventListener("click", beginLocation);
els.restartButton.addEventListener("click", () => {
  stopSpeech(); current = 0; localStorage.removeItem(STORAGE_KEY); els.successDialog.close(); render(); beginLocation();
});
els.soundButton.addEventListener("click", () => {
  soundOn = !soundOn; els.soundButton.textContent = soundOn ? "🔊" : "🔇";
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
els.testOpenTaskButton.addEventListener("click", () => {
  if (current < checkpoints.length && !taskOpen) openTask();
});
els.testVideoButton.addEventListener("click", window.parkQuestTestVideo);
els.testArButton.addEventListener("click", async () => {
  els.arDialog.showModal();
  els.arMessage.textContent = "Připraveno. Klepněte na „Spustit AR kameru“. ";
  window.BertaAR?.diagnose?.();
});
els.closeArButton.addEventListener("click", () => els.arDialog.close());
els.startArButton.addEventListener("click", () => window.BertaAR?.start?.());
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
  localStorage.setItem(STORAGE_KEY, String(current));
  render();
  if (current >= checkpoints.length) setTimeout(() => els.successDialog.showModal(), 200);
});
els.testResetButton.addEventListener("click", () => {
  stopSpeech();
  stopVideo();
  taskOpen = false;
  if (els.taskDialog.open) els.taskDialog.close();
  if (els.successDialog.open) els.successDialog.close();
  current = 0;
  localStorage.removeItem(STORAGE_KEY);
  testTarget = null;
  els.distanceValue.textContent = "—";
  els.accuracyValue.textContent = "Čekám na polohu…";
  els.navigationBox.classList.add("hidden");
  els.mapButton.classList.add("hidden");
  render();
});

// Testovací zkratka funguje pouze lokálně: klávesa L simuluje příchod na místo.
document.addEventListener("keydown", (event) => {
  if (TEST_MODE && event.key.toLowerCase() === "l" && current < checkpoints.length) openTask();
});

els.taskDialog.addEventListener("cancel", () => {
  taskOpen = false;
  stopSpeech();
  stopVideo();
});

render();
console.info(`Tajemství parku – verze ${APP_VERSION}`);
if ("serviceWorker" in navigator && location.protocol === "https:") {
  navigator.serviceWorker.register("service-worker.js?v=22").then((registration) => registration.update());
}
