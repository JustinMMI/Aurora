
const IMAGES = [
  {
    apercu: "webp/planet_2.webp",
    fichier: "planet_2.png",
    titre: "Approche du système annelé",
    texte: "L'Odyssey IV survole la face nocturne du satellite alors que la planète et ses anneaux s'illuminent.",
    lieu: "Vecteur d'approche",
    date: "03/12/2079 · 08h47",
    astronaute: "Cdt. E. Ripley",
  },
  {
    apercu: "webp/planet_1.webp",
    fichier: "planet_1.png",
    titre: "Cap sur Kepler-452c",
    texte: "Propulseurs allumés, le vaisseau entame sa manœuvre d'insertion orbitale sous la lumière des deux soleils.",
    lieu: "Orbite extérieure",
    date: "03/12/2079 · 08h55",
    astronaute: "Spc. T. Wong",
  },
  {
    apercu: "webp/planet_3.webp",
    fichier: "planet_3.png",
    titre: "Rase-mottes au-dessus des anneaux",
    texte: "Passage à proximité immédiate des anneaux dorés avant la mise en orbite haute.",
    lieu: "Plan des anneaux",
    date: "03/12/2079 · 09h04",
    astronaute: "Lt. A. Laurent",
  },
];

const DOSSIER = "../assets/images/planet/";

const $ = (s) => document.querySelector(s);




function esc(t) {
  return String(t ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
}

const PLACEHOLDER = `
  <div class="gal-attente">
    <span class="gal-attente-scan" aria-hidden="true"></span>
    <span class="mono">TRANSMISSION EN COURS…</span>
  </div>`;

const grille = $("#galerie");

grille.innerHTML = IMAGES.map((img, i) => `
  <figure class="gal-item${i === 0 ? " gal-large" : ""}">
    <button type="button" class="gal-ouvrir" data-index="${i}" aria-label="Agrandir : ${esc(img.titre)}">
      <img src="${DOSSIER}${esc(img.apercu)}" alt="${esc(img.titre)} — ${esc(img.lieu)}"
           loading="${i < 2 ? "eager" : "lazy"}" decoding="async" width="800" height="500">
    </button>
    <figcaption>
      <h2>${esc(img.titre)}</h2>
      <p class="mono">${esc(img.lieu)} · ${esc(img.date)} · ${esc(img.astronaute)}</p>
    </figcaption>
  </figure>`).join("");

grille.querySelectorAll("img").forEach((el) => {
  el.addEventListener("error", () => el.replaceWith(document.createRange().createContextualFragment(PLACEHOLDER)), { once: true });
  el.addEventListener("load", () => el.classList.add("charge"), { once: true });
  if (el.complete && el.naturalWidth) el.classList.add("charge");
});

const lightbox = $("#lightbox");
let actuelle = 0;

function afficher(i) {
  actuelle = (i + IMAGES.length) % IMAGES.length;
  const img = IMAGES[actuelle];

  const cadre = $("#lb-image");
  cadre.innerHTML = `<img src="${DOSSIER}${esc(img.fichier)}" alt="${esc(img.titre)} — ${esc(img.lieu)}">`;
  const el = cadre.querySelector("img");
  el.addEventListener("error", () => (cadre.innerHTML = PLACEHOLDER), { once: true });

  $("#lb-compteur").textContent = `IMAGE ${String(actuelle + 1).padStart(2, "0")} / ${String(IMAGES.length).padStart(2, "0")}`;
  $("#lb-titre").textContent = img.titre;
  $("#lb-texte").textContent = img.texte;
  $("#lb-infos").innerHTML = `
    <div><dt>Lieu</dt><dd>${esc(img.lieu)}</dd></div>
    <div><dt>Date</dt><dd>${esc(img.date)}</dd></div>
    <div><dt>Astronaute</dt><dd>${esc(img.astronaute)}</dd></div>`;

  [actuelle - 1, actuelle + 1].forEach((j) => {
    const voisine = IMAGES[(j + IMAGES.length) % IMAGES.length];
    new Image().src = DOSSIER + voisine.fichier;
  });
}

grille.addEventListener("click", (e) => {
  const bouton = e.target.closest(".gal-ouvrir");
  if (!bouton) return;
  afficher(Number(bouton.dataset.index));
  lightbox.showModal();
});

lightbox.addEventListener("click", (e) => {
  const action = e.target.closest("[data-action]")?.dataset.action;
  if (action === "fermer" || e.target === lightbox) lightbox.close();
  if (action === "prec") afficher(actuelle - 1);
  if (action === "suiv") afficher(actuelle + 1);
});

document.addEventListener("keydown", (e) => {
  if (!lightbox.open) return;
  if (e.key === "ArrowLeft") afficher(actuelle - 1);
  if (e.key === "ArrowRight") afficher(actuelle + 1);
});

let departX = null;
lightbox.addEventListener("touchstart", (e) => (departX = e.touches[0].clientX), { passive: true });
lightbox.addEventListener("touchend", (e) => {
  if (departX === null) return;
  const ecart = e.changedTouches[0].clientX - departX;
  if (Math.abs(ecart) > 50) afficher(actuelle + (ecart < 0 ? 1 : -1));
  departX = null;
});

(() => {
  const c = $("#stars");
  const ctx = c.getContext("2d");
  let stars = [];
  const resize = () => {
    c.width = innerWidth * devicePixelRatio;
    c.height = innerHeight * devicePixelRatio;
    const n = Math.floor((innerWidth * innerHeight) / 3500);
    stars = Array.from({ length: n }, () => ({
      x: Math.random() * c.width, y: Math.random() * c.height,
      r: Math.random() * 1.3 * devicePixelRatio, t: Math.random() * Math.PI * 2,
    }));
  };
  const draw = () => {
    ctx.clearRect(0, 0, c.width, c.height);
    for (const s of stars) {
      s.t += 0.02;
      ctx.globalAlpha = 0.5 + Math.sin(s.t) * 0.4;
      ctx.fillStyle = "#cfe0ff";
      ctx.beginPath(); ctx.arc(s.x, s.y, s.r, 0, Math.PI * 2); ctx.fill();
    }
    requestAnimationFrame(draw);
  };
  addEventListener("resize", resize);
  resize(); draw();
})();
