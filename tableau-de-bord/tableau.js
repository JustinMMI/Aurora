import { defineHex, Grid, rectangle } from "https://cdn.jsdelivr.net/npm/honeycomb-grid@4.1.5/+esm";

const immobile = matchMedia("(prefers-reduced-motion: reduce)").matches;

const TYPES = {
  mission: "Mission",
  eva: "EVA",
  decouverte: "Découverte",
  communication: "Communication",
  incident: "Incident",
};

const STATUTS_EVA = {
  preparation: "EVA EN PRÉPARATION",
  en_cours: "EVA EN COURS",
  terminee: "EVA TERMINÉE",
};

const nombre = (n) => Math.round(n).toLocaleString("fr-FR");
const esc = (t) => String(t ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);

function formatDate(iso) {
  const [jour, heure] = iso.split("T");
  const [annee, mois, j] = jour.split("-");
  return `${j}/${mois}/${annee} à ${heure}`;
}

function compter(element, cible) {
  if (immobile) {
    element.textContent = nombre(cible);
    return;
  }
  const debut = performance.now();
  const etape = (temps) => {
    const avancement = Math.min(1, (temps - debut) / 1600);
    element.textContent = nombre(cible * (1 - (1 - avancement) ** 3));
    if (avancement < 1) requestAnimationFrame(etape);
  };
  requestAnimationFrame(etape);
}

function afficherChiffres(mission) {
  if (mission.miseAJour) {
    const maj = document.getElementById("maj");
    maj.textContent = formatDate(mission.miseAJour);
    maj.setAttribute("datetime", mission.miseAJour);
  }

  const grille = document.getElementById("chiffres");
  mission.chiffres.forEach((chiffre) => {
    const tuile = document.createElement("div");
    tuile.className = "tile";
    tuile.innerHTML = `<span class="mono">${esc(chiffre.nom)}</span><b></b>`;
    grille.append(tuile);
    const valeur = tuile.querySelector("b");

    if (typeof chiffre.valeur !== "number") {
      valeur.textContent = chiffre.valeur;
    } else if (chiffre.parSeconde) {
      const ouverture = performance.now();
      const avancer = () => {
        const secondes = (performance.now() - ouverture) / 1000;
        valeur.textContent = nombre(chiffre.valeur + secondes * chiffre.parSeconde);
      };
      avancer();
      setInterval(avancer, 1000);
    } else {
      compter(valeur, chiffre.valeur);
    }
  });
}

function afficherChronologie(mission) {
  const liste = document.getElementById("chronologie");
  const evenements = [...mission.chronologie].reverse();

  liste.innerHTML = evenements.map((e) => `
    <li data-type="${esc(e.type)}">
      <p class="meta mono"><b>${esc(TYPES[e.type] || e.type)}</b> · <time datetime="${esc(e.date)}">${esc(formatDate(e.date))}</time></p>
      <h4>${esc(e.titre)}</h4>
      <p>${esc(e.texte)}</p>
    </li>`).join("");

  const boutons = document.querySelectorAll("[data-filtre]");
  boutons.forEach((bouton) => {
    bouton.addEventListener("click", () => {
      boutons.forEach((b) => {
        b.classList.toggle("active", b === bouton);
        b.setAttribute("aria-pressed", b === bouton);
      });
      liste.querySelectorAll("li").forEach((li) => {
        li.hidden = bouton.dataset.filtre !== "tout" && li.dataset.type !== bouton.dataset.filtre;
      });
    });
  });
}

const Hex = defineHex({ dimensions: 43 });
const hexagones = Array.from(new Grid(Hex, rectangle({ width: 12, height: 12 })));
const coins = hexagones.flatMap((h) => h.corners);
const decalageX = (960 - (Math.max(...coins.map((p) => p.x)) - Math.min(...coins.map((p) => p.x)))) / 2 - Math.min(...coins.map((p) => p.x));
const decalageY = (800 - (Math.max(...coins.map((p) => p.y)) - Math.min(...coins.map((p) => p.y)))) / 2 - Math.min(...coins.map((p) => p.y));

const tuiles = new Map();
const cle = (q, r) => `${q},${r}`;
const centre = (hex) => ({ x: hex.x + decalageX, y: hex.y + decalageY });

function noeud(nom, attributs = {}) {
  const element = document.createElementNS("http://www.w3.org/2000/svg", nom);
  Object.entries(attributs).forEach(([a, v]) => element.setAttribute(a, v));
  return element;
}

function dessinerGrille() {
  const couche = document.getElementById("tuiles");
  hexagones.forEach((hex) => {
    const points = hex.corners.map((p) => `${p.x + decalageX},${p.y + decalageY}`).join(" ");
    const polygone = noeud("polygon", { points, class: "hex-tile" });
    couche.append(polygone);
    tuiles.set(cle(hex.q, hex.r), { hex, polygone });
  });
}

function afficherPoints(mission) {
  const couche = document.getElementById("points");
  const liste = document.getElementById("liste-points");

  mission.pointsInteret.forEach((point, index) => {
    const r = point.y - 1;
    const tuile = tuiles.get(cle(point.x - 1 - Math.floor(r / 2), r));
    if (!tuile) return;
    const c = centre(tuile.hex);
    const numero = index + 1;

    const repere = noeud("g", { class: "poi" });
    repere.append(noeud("circle", { cx: c.x, cy: c.y, r: 17 }));
    const texte = noeud("text", { x: c.x, y: c.y });
    texte.textContent = numero;
    repere.append(texte);
    couche.append(repere);

    const element = document.createElement("li");
    element.innerHTML = `<button type="button"><span class="poi-numero mono">${numero}</span><span><strong>${esc(point.nom)}</strong><small>${esc(point.texte)} · X ${point.x} / Y ${point.y}</small></span></button>`;
    const bouton = element.querySelector("button");
    bouton.addEventListener("click", () => {
      couche.querySelectorAll(".poi").forEach((g) => g.classList.toggle("actif", g === repere));
      liste.querySelectorAll("button").forEach((b) => b.classList.toggle("actif", b === bouton));
    });
    liste.append(element);
  });
}

async function lireEVA() {
  if (["localhost", "127.0.0.1"].includes(location.hostname)) {
    return JSON.parse(localStorage.getItem("aurora-eva-state-v1") || "{}");
  }
  const reponse = await fetch("../carte-de-suivi/carte.php", { cache: "no-store" });
  if (!reponse.ok) throw new Error(reponse.status);
  return reponse.json();
}

function afficherEVA(eva) {
  const parcours = eva.route || [];
  const evenements = eva.events || [];
  const position = eva.position;

  tuiles.forEach(({ polygone }, identifiant) => {
    const [q, r] = identifiant.split(",").map(Number);
    polygone.classList.toggle("is-route", parcours.some((t) => t.q === q && t.r === r));
    polygone.classList.toggle("is-visited", evenements.some((e) => e.q === q && e.r === r));
    polygone.classList.toggle("is-current", Boolean(position && position.q === q && position.r === r));
  });

  const points = parcours
    .map((t) => tuiles.get(cle(t.q, t.r)))
    .filter(Boolean)
    .map(({ hex }) => `${centre(hex).x},${centre(hex).y}`);
  if (points.length > 1) {
    document.getElementById("parcours").append(noeud("polyline", { points: points.join(" "), class: "route-line" }));
  }

  const rover = position && tuiles.get(cle(position.q, position.r));
  if (rover) {
    const c = centre(rover.hex);
    document.getElementById("rover").append(noeud("circle", { cx: c.x, cy: c.y, r: 12, class: "current-pulse" }));
  }

  const statut = document.getElementById("eva-statut");
  statut.className = `eva-status ${eva.status || "preparation"}`;
  statut.querySelector("span").textContent = STATUTS_EVA[eva.status] || STATUTS_EVA.preparation;
}

dessinerGrille();

fetch("tableau.php", { cache: "no-store" })
  .then((reponse) => {
    if (!reponse.ok) throw new Error(reponse.status);
    return reponse.json();
  })
  .then((mission) => {
    afficherChiffres(mission);
    afficherChronologie(mission);
    afficherPoints(mission);
  })
  .catch((erreur) => {
    console.error("Données du tableau de bord indisponibles.", erreur);
    document.getElementById("chiffres").textContent = "Les données de la mission sont momentanément indisponibles.";
  });

lireEVA()
  .then(afficherEVA)
  .catch(() => {
    const statut = document.getElementById("eva-statut");
    statut.className = "eva-status indisponible";
    statut.querySelector("span").textContent = "EVA INDISPONIBLE";
  });
