import * as THREE from "https://unpkg.com/three@0.166.1/build/three.module.js";
import { GLTFLoader } from "https://unpkg.com/three@0.166.1/examples/jsm/loaders/GLTFLoader.js";
import { DRACOLoader } from "https://unpkg.com/three@0.166.1/examples/jsm/loaders/DRACOLoader.js";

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

const clock = new THREE.Clock();
const overlay = document.getElementById("arOverlay");
const overlayMessage = document.getElementById("arOverlayMessage");
const exitButton = document.getElementById("exitArButton");
const dialogMessage = document.getElementById("arMessage");
const waveButton = document.getElementById("waveButton");

function setMessage(text) {
  if (overlayMessage) overlayMessage.textContent = text;
  if (dialogMessage) dialogMessage.textContent = text;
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

  const gltf = await loader.loadAsync(MODEL_URL);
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
  if (!navigator.xr) {
    setMessage("Tento prohlížeč nepodporuje WebXR AR. Zkuste Chrome na Androidu přes HTTPS.");
    return;
  }

  const supported = await navigator.xr.isSessionSupported("immersive-ar");
  if (!supported) {
    setMessage("Toto zařízení nepodporuje WebXR AR. Na iPhonu může být potřeba jiný AR postup.");
    return;
  }

  ensureScene();
  await loadModel();

  overlay.classList.remove("hidden");
  setMessage("Hledám podlahu… pohybujte telefonem pomalu.");

  session = await navigator.xr.requestSession("immersive-ar", {
    requiredFeatures: ["hit-test"],
    optionalFeatures: ["local-floor", "anchors", "dom-overlay"],
    domOverlay: { root: overlay }
  });

  session.addEventListener("end", onSessionEnd);
  renderer.xr.setReferenceSpaceType("local-floor");
  await renderer.xr.setSession(session);

  localSpace = await session.requestReferenceSpace("local-floor").catch(() => session.requestReferenceSpace("local"));
  viewerSpace = await session.requestReferenceSpace("viewer");
  hitTestSource = await session.requestHitTestSource({ space: viewerSpace });

  session.addEventListener("select", placeAtReticle);
}

async function placeAtReticle(event) {
  if (!currentHit || !reticle.visible || !model) return;

  if (anchor?.delete) anchor.delete();
  anchor = null;
  placedMatrix.copy(reticle.matrix);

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

  const position = new THREE.Vector3();
  const quaternion = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), yaw);
  const scale = new THREE.Vector3();
  placedMatrix.decompose(position, new THREE.Quaternion(), scale);
  placedMatrix.compose(position, quaternion, new THREE.Vector3(1, 1, 1));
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
  session = null;
  hitTestSource = null;
  currentHit = null;
  placed = false;
  anchor = null;
  if (model) model.visible = false;
  setMessage("AR režim ukončen.");
}

exitButton.addEventListener("click", end);

window.BertaAR = { start, faceUser, setScale, replace, wave };
