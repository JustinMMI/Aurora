// Planète 3D de la section héro (Three.js)
import * as THREE from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { DRACOLoader } from "three/addons/loaders/DRACOLoader.js";
import { OrbitControls } from "three/addons/controls/OrbitControls.js";

const conteneur = document.getElementById("planet3d");

// --- Scène, caméra, rendu ---
const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(35, 1, 0.1, 100);
camera.position.set(0, 1.6, 7.5);

const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
conteneur.appendChild(renderer.domElement);

// --- Lumières ---
scene.add(new THREE.AmbientLight(0xffffff, 0.5));

const soleil = new THREE.DirectionalLight(0xfff1e0, 2.6); // lumière principale, un peu chaude
soleil.position.set(5, 3, 5);
scene.add(soleil);

const contreJourCyan = new THREE.DirectionalLight(0x4de3ff, 1.6); // liseré cyan sur le bord
contreJourCyan.position.set(-5, 1, -3);
scene.add(contreJourCyan);

const contreJourRose = new THREE.DirectionalLight(0xff4fd8, 1.2); // liseré rose en dessous
contreJourRose.position.set(2, -4, -2);
scene.add(contreJourRose);

// --- Contrôles : on peut faire tourner la planète à la souris / au doigt ---
const controls = new OrbitControls(camera, renderer.domElement);
controls.enableZoom = false;
controls.enablePan = false;
controls.enableDamping = true;
controls.autoRotate = false; // pas de rotation automatique de la caméra
controls.minPolarAngle = Math.PI * 0.25; // on évite de passer complètement dessus / dessous
controls.maxPolarAngle = Math.PI * 0.75;

// --- Chargement du modèle ---
const draco = new DRACOLoader();
draco.setDecoderPath("https://cdn.jsdelivr.net/npm/three@0.170.0/examples/jsm/libs/draco/gltf/");

const loader = new GLTFLoader();
loader.setDRACOLoader(draco);

let planete = null;
let mixer = null;

loader.load("../assets/3d/planete.glb", (gltf) => {
  planete = gltf.scene;

  // on centre le modèle
  const boite = new THREE.Box3().setFromObject(planete);
  const centre = boite.getCenter(new THREE.Vector3());
  planete.position.sub(centre);

  // rayon réel du modèle = point le plus éloigné du centre (bout des anneaux).
  // Ce rayon ne change pas quand ça tourne, donc la planète reste toujours dans le canvas.
  planete.updateMatrixWorld(true);
  let rayon = 0;
  const point = new THREE.Vector3();
  planete.traverse((obj) => {
    if (!obj.isMesh) return;
    const positions = obj.geometry.attributes.position;
    for (let i = 0; i < positions.count; i++) {
      point.fromBufferAttribute(positions, i).applyMatrix4(obj.matrixWorld);
      rayon = Math.max(rayon, point.length());
    }
  });
  planete.scale.setScalar(1 / rayon); // le modèle tient maintenant dans une sphère de rayon 1

  // on recule la caméra juste assez pour que cette sphère rentre dans le cadre (+ une petite marge)
  const demiAngle = THREE.MathUtils.degToRad(camera.fov / 2);
  const distance = (1 / Math.sin(demiAngle)) * 1.08;
  camera.position.setLength(distance);

  // légère inclinaison, plus joli qu'à plat
  const groupe = new THREE.Group();
  groupe.add(planete);
  groupe.rotation.z = -0.25;
  scene.add(groupe);

  // animations faites dans Blender (rotation planète + anneaux)
  if (gltf.animations.length) {
    mixer = new THREE.AnimationMixer(planete);
    gltf.animations.forEach((clip) => mixer.clipAction(clip).play());
  }

  conteneur.classList.add("loaded");
});

// --- Taille du canvas ---
function redimensionner() {
  const largeur = conteneur.clientWidth;
  renderer.setSize(largeur, largeur, false);
  camera.aspect = 1;
  camera.updateProjectionMatrix();
}
window.addEventListener("resize", redimensionner);
redimensionner();

// --- Boucle d'animation ---
// on ne calcule rien quand la planète n'est pas à l'écran (économie de batterie)
let visible = true;
new IntersectionObserver(([entry]) => (visible = entry.isIntersecting)).observe(conteneur);

const horloge = new THREE.Clock();
const reduireAnimations = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

function animer() {
  requestAnimationFrame(animer);
  const delta = horloge.getDelta();
  if (!visible) return;

  if (mixer && !reduireAnimations) mixer.update(delta);
  controls.update();
  renderer.render(scene, camera);
}
animer();
