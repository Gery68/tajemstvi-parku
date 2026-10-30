import * as THREE from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { DRACOLoader } from "three/addons/loaders/DRACOLoader.js";

const MODEL_URL = "berta.glb";
const ANIMATION_REPORT = [
  { name: "0_T-Pose", duration: 0 },
  { name: "AvatarCurrentMotion", duration: 0 }
];

let renderer;
let scene;
let camera;
let reticle;
let model;
let mixer;
let session;
let localSpace;
let viewerSpace;
let hitTestSource;
let placed = false;
let placedMatrix = new THREE.Matrix4();
let anchor = null;
let currentHit = null;
let modelScale = 1;
let isLoading = false;
let starting = false;
let modelYaw = 0;
let lastDiagnostics = {
  hasXr: null,
  isHttps: null,
  immersiveAr: null,
  hitTest: null,
  requestSessionError: ""
};

const clock = new THREE.Clock();
const overlay = document.getElementById("arOverlay");
const overlayMessage = document.getElementById("arOverlayMessage");
const exitButton = document.getElementById("exitArButton");
const dialogMessage = document.getElementById("arMessage");
const waveButton = document.getElementById("waveButton");
const diagNavigatorXr = document.getElementById("diagNavigatorXr");
const diagImmersiveAr = document.getElementById("diagImmersiveAr");
const diagHitTest = document.getElementById("diagHitTest");
const diagHttps = document.getElementById("diagHttps");
const diagError = document.getElementById("diagError");

function setMessage(text) {
  if (overlayMessage) overlayMessage.textContent = text;
  if (dialogMessage) dialogMessage.textContent = text;
}

function yesNo(value) {
  return value ? "ano" : "ne";
}

function setDiag(element, value) {
  if (element) element.textContent = value;
}

function setError(error) {
  if (!diagError) return;
  diagError.textContent = `Chyba: ${error || "—"}`;
}

function readBasicDiagnostics() {
  const hasXr = "xr" in navigator;
  const isHttps = location.protocol === "https:" || location.hostname === "localhost" || location.hostname === "127.0.0.1";
  lastDiagnostics = { ...lastDiagnostics, hasXr, isHttps };
  setDiag(diagNavigatorXr, yesNo(hasXr));
  setDiag(diagHttps, yesNo(isHttps));
  if (lastDiagnostics.hitTest === null) setDiag(diagHitTest, "ověří se při spuštění");
  return { hasXr, isHttps };
}

async function refreshDiagnostics() {
  const basic = readBasicDiagnostics();
  setError("—");
  lastDiagnostics.requestSessionError = "";

  if (!basic.hasXr) {
    setDiag(diagImmersiveAr, "ne");
    lastDiagnostics.immersiveAr = false;
    return { ...basic, immersiveAr: false };
  }

  try {
    const immersiveAr = await navigator.xr.isSessionSupported("immersive-ar");
    setDiag(diagImmersiveAr, yesNo(immersiveAr));
    lastDiagnostics.immersiveAr = immersiveAr;
    return { ...basic, immersiveAr };
  } catch (error) {
    setDiag(diagImmersiveAr, "ne");
    setError(`${error.name || "Error"}: ${error.message || error}`);
    lastDiagnostics.immersiveAr = false;
    lastDiagnostics.requestSessionError = `${error.name || "Error"}: ${error.message || error}`;
    return { ...basic, immersiveAr: false };
  }
}

function createReticle() {
  const ring = new THREE.RingGeometry(0.13, 0.16, 32).rotateX(-Math.PI / 2);
  const dot = new THREE.CircleGeometry(0.025, 24).rotateX(-Math.PI / 2);
  const material = new THREE.MeshBasicMaterial({ color: 0x68a842, transparent: true, opacity: 0.9 });
  const group = new THREE.Group();
  group.add(new THREE.Mesh(ring, material));
  group.add(new THREE.Mesh(dot, material));
  group.matrixAutoUpdate = false;
  group.visible = false;
  return group;
}

async function loadModel() {
  if (model || isLoading) return;
  isLoading = true;
  setMessage("Načítám model Berty…");

  const draco = new DRACOLoader();
  draco.setDecoderPath("https://unpkg.com/three@0.166.1/examples/jsm/libs/draco/");

  const loader = new GLTFLoader();
  loader.setDRACOLoader(draco);

  let gltf;
  try { gltf = await loader.loadAsync(MODEL_URL); }
  finally { isLoading = false; draco.dispose(); }
  model = gltf.scene;
  model.visible = false;
  model.matrixAutoUpdate = false;
  model.traverse((child) => {
    if (child.isMesh) {
      child.frustumCulled = false;
      child.castShadow = true;
      child.receiveShadow = true;
    }
  });
  scene.add(model);

  const runtimeAnimations = gltf.animations.map((clip) => ({ name: clip.name || "(bez názvu)", duration: clip.duration }));
  console.table(runtimeAnimations.length ? runtimeAnimations : ANIMATION_REPORT);
  console.info("GLB animační klipy v původním modelu:", ANIMATION_REPORT);

  const usableClips = gltf.animations.filter((clip) => clip.duration > 0.05);
  if (usableClips.length) {
    mixer = new THREE.AnimationMixer(model);
    const idle = usableClips.find((clip) => /idle|stand|breath|loop/i.test(clip.name)) || usableClips[0];
    mixer.clipAction(idle).reset().play();
    setMessage(`Načteno. Spouštím animaci: ${idle.name || "bez názvu"}.`);
  } else {
    waveButton.disabled = true;
    setMessage("Berta je načtená. Model ale nemá použitelnou animaci.");
  }

  isLoading = false;
}

function ensureScene() {
  if (renderer) return;

  scene = new THREE.Scene();
  camera = new THREE.PerspectiveCamera();

  scene.add(new THREE.HemisphereLight(0xffffff, 0x447744, 2.2));
  const light = new THREE.DirectionalLight(0xffffff, 1.2);
  light.position.set(1, 3, 2);
  scene.add(light);

  reticle = createReticle();
  scene.add(reticle);

  renderer = new THREE.WebGLRenderer({ alpha: true, antialias: true });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
  renderer.setSize(window.innerWidth, window.innerHeight);
  renderer.xr.enabled = true;
  overlay.appendChild(renderer.domElement);
  renderer.setAnimationLoop(render);

  window.addEventListener("resize", () => {
    if (!renderer) return;
    renderer.setSize(window.innerWidth, window.innerHeight);
  });
}

async function start() {
  if (session || starting) {
    setMessage("AR kamera už běží.");
    return;
  }

  const basic = readBasicDiagnostics();
  setError("—");

  if (!basic.isHttps) {
    setMessage("AR potřebuje HTTPS. Otevřete aplikaci přes https:// adresu.");
    setError("Stránka neběží přes HTTPS.");
    return;
  }

  if (!basic.hasXr) {
    setMessage("Tento prohlížeč nemá navigator.xr. Zkuste Chrome na Androidu přes HTTPS.");
    setError("navigator.xr není dostupný.");
    return;
  }

  if (lastDiagnostics.immersiveAr === false) {
    setDiag(diagImmersiveAr, "ne");
    setMessage("Toto zařízení nepodporuje WebXR AR. Na iPhonu může být potřeba jiný AR postup.");
    setError(lastDiagnostics.requestSessionError || "immersive-ar není podporováno.");
    return;
  }

  starting = true;
  try { ensureScene(); }
  catch (error) { starting = false; setMessage("AR grafiku nelze spustit. Běžná hra funguje bez AR."); setError(error.message); return; }
  overlay.classList.remove("hidden");

  const baseOptions = {
    requiredFeatures: ["hit-test"],
    optionalFeatures: ["dom-overlay", "anchors"],
    domOverlay: { root: overlay }
  };

  try {
    setMessage("Spouštím AR kameru…");
    session = await navigator.xr.requestSession("immersive-ar", baseOptions);
    lastDiagnostics = { ...lastDiagnostics, immersiveAr: true, hitTest: true, requestSessionError: "" };
    setDiag(diagImmersiveAr, "ano");
    setDiag(diagHitTest, "ano");
  } catch (errorWithAnchors) {
    console.warn("requestSession s anchors selhal, zkouším bez anchors.", errorWithAnchors);
    try {
      session = await navigator.xr.requestSession("immersive-ar", {
        requiredFeatures: ["hit-test"],
        optionalFeatures: ["dom-overlay"],
        domOverlay: { root: overlay }
      });
      lastDiagnostics = { ...lastDiagnostics, immersiveAr: true, hitTest: true, requestSessionError: "" };
      setDiag(diagImmersiveAr, "ano");
      setDiag(diagHitTest, "ano");
      setError(`AR spuštěno bez anchors. Původní chyba: ${errorWithAnchors.name || "Error"}: ${errorWithAnchors.message || errorWithAnchors}`);
    } catch (error) {
      overlay.classList.add("hidden");
      const detail = `${error.name || "Error"}: ${error.message || error}`;
      lastDiagnostics = { ...lastDiagnostics, hitTest: false, requestSessionError: detail };
      setDiag(diagHitTest, "ne");
      setMessage("AR kameru se nepodařilo spustit.");
      setError(detail);
      console.error("requestSession selhal:", error);
      starting = false;
      return;
    }
  }

  session.addEventListener("end", onSessionEnd);
  renderer.xr.setReferenceSpaceType("local");

  try {
    await renderer.xr.setSession(session);
  } catch (error) {
    const detail = `${error.name || "Error"}: ${error.message || error}`;
    lastDiagnostics.requestSessionError = detail;
    setMessage("AR session se spustila, ale nepodařilo se napojit kameru na scénu.");
    setError(detail);
    console.error("renderer.xr.setSession selhal:", error);
    await session.end();
    starting = false;
    return;
  }

  try {
    localSpace = await session.requestReferenceSpace("local-floor").catch(() => session.requestReferenceSpace("local"));
    // Kamera, ukazatel plochy i model musejí používat stejný souřadnicový prostor.
    renderer.xr.setReferenceSpace(localSpace);
    viewerSpace = await session.requestReferenceSpace("viewer");
    hitTestSource = await session.requestHitTestSource({ space: viewerSpace });
    setDiag(diagHitTest, "ano");
  } catch (error) {
    lastDiagnostics.hitTest = false;
    setDiag(diagHitTest, "ne");
    setMessage("AR běží, ale hit-test pro podlahu selhal.");
    setError(`${error.name || "Error"}: ${error.message || error}`);
    console.error("Hit-test inicializace selhala:", error);
    await session.end();
    starting = false;
    return;
  }

  session.addEventListener("select", placeAtReticle);
  setMessage("Hledám podlahu… pohybujte telefonem pomalu.");
  try { await loadModel(); }
  catch (error) {
    setError(`Model Berty se nepodařilo načíst: ${error.message || error}`);
    await end();
    setMessage("Model Berty se nepodařilo načíst. Ověřte připojení a zkuste AR znovu. Běžná hra funguje dál.");
  } finally { starting = false; }
}

async function placeAtReticle(event) {
  if (!currentHit || !reticle.visible || !model) return;

  if (anchor?.delete) anchor.delete();
  anchor = null;
  placedMatrix.copy(reticle.matrix);
  modelYaw = 0;

  try {
    if (typeof currentHit.createAnchor === "function") {
      anchor = await currentHit.createAnchor();
      console.info("WebXR anchor vytvořen přes hit-test.");
    } else if (event.frame && typeof event.frame.createAnchor === "function") {
      const pose = new XRRigidTransform(
        { x: placedMatrix.elements[12], y: placedMatrix.elements[13], z: placedMatrix.elements[14] },
        { x: 0, y: 0, z: 0, w: 1 }
      );
      anchor = await event.frame.createAnchor(pose, localSpace);
      console.info("WebXR anchor vytvořen přes frame.createAnchor().");
    }
  } catch (error) {
    console.warn("WebXR anchors nejsou dostupné, používám pevnou pozici v local-floor prostoru.", error);
  }

  placed = true;
  reticle.visible = false;
  updateModelMatrix(placedMatrix);
  model.visible = true;
  setMessage(anchor ? "Berta je ukotvená pomocí AR anchoru." : "Berta je umístěná v nejstabilnější dostupné pozici.");
}

function updateModelMatrix(matrix) {
  if (!model) return;
  const composed = matrix.clone();
  composed.multiply(new THREE.Matrix4().makeRotationY(modelYaw));
  const scale = new THREE.Matrix4().makeScale(modelScale, modelScale, modelScale);
  composed.multiply(scale);
  model.matrix.copy(composed);
}

function render(timestamp, frame) {
  const delta = clock.getDelta();
  if (mixer) mixer.update(delta);

  if (frame && hitTestSource && localSpace && !placed) {
    const hits = frame.getHitTestResults(hitTestSource);
    if (hits.length) {
      currentHit = hits[0];
      const pose = currentHit.getPose(localSpace);
      if (pose) {
        reticle.visible = true;
        reticle.matrix.fromArray(pose.transform.matrix);
        setMessage("Plocha nalezena. Klepněte na podlahu pro umístění Berty.");
      }
    } else {
      currentHit = null;
      reticle.visible = false;
      setMessage("Hledám podlahu… pohybujte telefonem pomalu.");
    }
  }

  if (frame && anchor && model && placed) {
    const pose = frame.getPose(anchor.anchorSpace, localSpace);
    if (pose) {
      placedMatrix.fromArray(pose.transform.matrix);
      updateModelMatrix(placedMatrix);
    }
  }

  renderer?.render(scene, camera);
}

function faceUser() {
  if (!model || !placed || !renderer) {
    setMessage("Nejdřív Bertu umístěte na podlahu.");
    return;
  }

  const xrCamera = renderer.xr.getCamera(camera);
  const modelPosition = new THREE.Vector3().setFromMatrixPosition(placedMatrix);
  const cameraPosition = new THREE.Vector3().setFromMatrixPosition(xrCamera.matrixWorld);
  const direction = cameraPosition.sub(modelPosition);
  const yaw = Math.atan2(direction.x, direction.z);

  const baseRotation = new THREE.Euler().setFromRotationMatrix(placedMatrix, "YXZ").y;
  modelYaw = yaw - baseRotation;
  updateModelMatrix(placedMatrix);
  setMessage("Berta je otočená směrem k vám.");
}

function setScale(value) {
  modelScale = Number.isFinite(value) ? value : 1;
  if (placed) updateModelMatrix(placedMatrix);
}

function replace() {
  placed = false;
  anchor?.delete?.();
  anchor = null;
  currentHit = null;
  if (model) model.visible = false;
  if (reticle) reticle.visible = false;
  setMessage("Umístění zrušeno. Namiřte telefon na podlahu a klepněte znovu.");
}

function wave() {
  setMessage("Tento model nemá použitelnou animaci mávání.");
  console.info("Zamávat nelze: model neobsahuje klip mávání. Zjištěné klipy:", ANIMATION_REPORT);
}

async function end() {
  if (session) await session.end();
}

function onSessionEnd() {
  overlay.classList.add("hidden");
  hitTestSource?.cancel?.();
  anchor?.delete?.();
  session = null;
  starting = false;
  hitTestSource = null;
  currentHit = null;
  placed = false;
  anchor = null;
  if (model) model.visible = false;
  setMessage("AR režim ukončen.");
}

exitButton.addEventListener("click", end);

window.BertaAR = { start, end, diagnose: refreshDiagnostics, faceUser, setScale, replace, wave };
