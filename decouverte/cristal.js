import * as THREE from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { DRACOLoader } from "three/addons/loaders/DRACOLoader.js";
import { OrbitControls } from "three/addons/controls/OrbitControls.js";

const conteneur = document.getElementById("planet3d");
const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(35, 1, 0.1, 100);
camera.position.set(0, 1.6, 7.5);

const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
conteneur.appendChild(renderer.domElement);

scene.add(new THREE.AmbientLight(0xffffff, 0.5));

const soleil = new THREE.DirectionalLight(0xfff1e0, 2.6);
soleil.position.set(5, 3, 5);
scene.add(soleil);

const cyan = new THREE.DirectionalLight(0x4de3ff, 1.6);
cyan.position.set(-5, 1, -3);
scene.add(cyan);

const rose = new THREE.DirectionalLight(0xff4fd8, 1.2);
rose.position.set(2, -4, -2);
scene.add(rose);

const controls = new OrbitControls(camera, renderer.domElement);
controls.enableZoom = false;
controls.enablePan = false;
controls.enableDamping = true;

// Limite la caméra à un angle presque horizontal : pas de vue du dessus/dessous.
controls.minPolarAngle = Math.PI * 0.43;
controls.maxPolarAngle = Math.PI * 0.57;

const draco = new DRACOLoader();
draco.setDecoderPath("https://cdn.jsdelivr.net/npm/three@0.170.0/examples/jsm/libs/draco/gltf/");

const loader = new GLTFLoader();
loader.setDRACOLoader(draco);

let mixer = null;
let cristalGroupe = null;
let pulseAura = null;

window.addEventListener("nova:light-pulse", ({ detail }) => {
  if (!detail) return;

  const pulse = Math.max(0, Math.min(1, (detail.amplitude - 0.12) / 0.88));
  const scale = 1 + pulse * 0.62;
  const glow = 0.35 + pulse * 1.65;

  if (pulseAura) {
    pulseAura.style.transform = `scale(${scale.toFixed(3)})`;
    pulseAura.style.opacity = Math.min(1, glow).toFixed(3);
  }

  if (cristalGroupe) {
    cristalGroupe.scale.setScalar(1 + pulse * 0.08);
    cristalGroupe.traverse((obj) => {
      if (!obj.isMesh) return;
      const materials = Array.isArray(obj.material) ? obj.material : [obj.material];
      materials.forEach((material) => {
        if (material?.emissive) material.emissiveIntensity = 0.25 + pulse * 1.6;
      });
    });
  }
});

const auraElement = document.querySelector(".crystal-aura");
if (auraElement) pulseAura = auraElement;

loader.load(
  "../assets/3d/cristal.glb",
  (gltf) => {
    const cristal = gltf.scene;
    const boite = new THREE.Box3().setFromObject(cristal);
    const centre = boite.getCenter(new THREE.Vector3());

    // Déplacer le parent racine peut orbiter ses enfants autour d'un pivot décentré.
    // On recentre chaque sommet en local, puis on fait tourner un parent au vrai centre.
    const decalage = centre.clone().negate();

    cristal.traverse((obj) => {
      if (!obj.isMesh || !obj.geometry?.attributes?.position) return;

      obj.geometry = obj.geometry.clone();
      obj.geometry.translate(decalage.x, decalage.y, decalage.z);
    });

    cristal.position.set(0, 0, 0);
    cristal.updateMatrixWorld(true);

    let rayon = 0;
    const point = new THREE.Vector3();
    let meshCount = 0;

    cristal.traverse((obj) => {
      if (!obj.isMesh) return;

      meshCount++;
      const positions = obj.geometry.attributes.position;

      for (let i = 0; i < positions.count; i++) {
        point.fromBufferAttribute(positions, i).applyMatrix4(obj.matrixWorld);
        rayon = Math.max(rayon, point.length());
      }
    });

    cristal.scale.setScalar(1 / rayon);

    cristal.traverse((obj) => {
      if (!obj.isMesh) return;

      obj.visible = true;

      if (Array.isArray(obj.material)) {
        obj.material.forEach((material) => {
          material.transparent = false;
          material.opacity = 1;
        });
      } else if (obj.material) {
        obj.material.transparent = false;
        obj.material.opacity = 1;
        obj.material.side = THREE.DoubleSide;
        obj.material.color.set(0x63e9e9);
      }
    });

    console.log(`cristal.glb chargé: rayon=${rayon}, meshes=${meshCount}`);

    const demiAngle = THREE.MathUtils.degToRad(camera.fov / 2);
    camera.position.setLength((1 / Math.sin(demiAngle)) * 1.08);
    camera.lookAt(0, 0, 0);
    controls.target.set(0, 0, 0);

    cristalGroupe = new THREE.Group();
    cristalGroupe.add(cristal);
    scene.add(cristalGroupe);

    if (gltf.animations.length) {
      mixer = new THREE.AnimationMixer(cristal);
      gltf.animations.forEach((clip) => mixer.clipAction(clip).play());
    }

    conteneur.classList.add("loaded");
  },
  undefined,
  (error) => console.error("Impossible de charger cristal.glb", error),
);

function redimensionner() {
  const largeur = conteneur.clientWidth;
  const hauteur = conteneur.clientHeight || 430;

  renderer.setSize(largeur, hauteur, false);
  camera.aspect = largeur / hauteur;
  camera.updateProjectionMatrix();
}

window.addEventListener("resize", redimensionner);
redimensionner();
new ResizeObserver(redimensionner).observe(conteneur);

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
