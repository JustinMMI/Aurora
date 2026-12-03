// Site vitrine - cellule Les Crackathons (CCA)

// Équipage de l'Odyssey IV (infos du brief SOC-07)
const equipage = [
  { nom: "Cdt. E. Ripley", initiales: "ER", role: "Commandante", couleur: "#ffb347",
    bio: "Elle dirige l'Odyssey IV et prend les décisions importantes pendant la mission." },
  { nom: "Dr. S. Patel", initiales: "SP", role: "Scientifique", couleur: "#ff6fb5",
    bio: "Chargé·e des analyses scientifiques, Patel étudie les premières images de Kepler-452c." },
  { nom: "Lt. A. Laurent", initiales: "AL", role: "Pilote EVA", couleur: "#4fb6ff",
    bio: "Pilote des sorties extravéhiculaires, Laurent a mené le premier survol de la zone Alpha." },
  { nom: "Spc. T. Wong", initiales: "TW", role: "Ingénieure", couleur: "#ff7a8a",
    bio: "Elle s'occupe du bon fonctionnement du vaisseau : moteurs, énergie, systèmes de survie." },
  { nom: "Dr. E. Silva", initiales: "ES", role: "Médecin", couleur: "#c9a8ff",
    bio: "Veille sur la santé de l'équipage après 18 mois passés dans l'espace." },
  { nom: "Spc. N. Davis", initiales: "ND", role: "Communications", couleur: "#6ff0b4",
    bio: "Gère la liaison avec la Terre et nous envoie les transmissions du vaisseau." },
];

// Transmissions reçues (la plus récente en premier)
// -> on en rajoute une à chaque nouvel événement sur la plateforme
const transmissions = [
  { date: "03/12 - 09h45", type: "science", titre: "Premier contact visuel",
    texte: "L'équipage a terminé le premier survol à basse altitude de la zone Alpha. Les premières images montrent la vallée d'Aurelia et des formations rocheuses en couches. À bord, tout le monde est impressionné." },
  { date: "03/12 - 09h00", type: "bord", titre: "Lancement de la cellule de communication",
    texte: "La mission AURORA entre dans sa dernière ligne droite. Notre cellule rejoint le CCA pour partager avec vous les nouvelles de l'Odyssey IV." },
];

const nomsTypes = { science: "Science", bord: "Vie à bord", alerte: "Alerte" };


// --- Fond étoilé ---
const canvas = document.getElementById("stars");
const ctx = canvas.getContext("2d");
const couleursEtoiles = ["#ffffff", "#ffffff", "#ffd36b", "#ff8fc8", "#9fd8ff"];
let etoiles = [];

function creerEtoiles() {
  canvas.width = window.innerWidth;
  canvas.height = window.innerHeight;
  etoiles = [];
  const nb = Math.floor((canvas.width * canvas.height) / 6000);
  for (let i = 0; i < nb; i++) {
    etoiles.push({
      x: Math.random() * canvas.width,
      y: Math.random() * canvas.height,
      taille: Math.random() * 1.3 + 0.3,
      phase: Math.random() * 6,
      couleur: couleursEtoiles[Math.floor(Math.random() * couleursEtoiles.length)],
    });
  }
}

function dessinerEtoiles() {
  ctx.clearRect(0, 0, canvas.width, canvas.height);
  etoiles.forEach((e) => {
    e.phase += 0.02;
    ctx.globalAlpha = 0.5 + Math.sin(e.phase) * 0.4; // scintillement
    ctx.fillStyle = e.couleur;
    ctx.beginPath();
    ctx.arc(e.x, e.y, e.taille, 0, Math.PI * 2);
    ctx.fill();
  });
  requestAnimationFrame(dessinerEtoiles);
}

window.addEventListener("resize", creerEtoiles);
creerEtoiles();
dessinerEtoiles();


// --- Cartes de l'équipage ---
const blocEquipage = document.getElementById("crew");

equipage.forEach((membre) => {
  const carte = document.createElement("button");
  carte.className = "member reveal";
  carte.innerHTML = `
    <div class="member-inner">
      <div class="face front">
        <div class="avatar mono" style="background:${membre.couleur}">${membre.initiales}</div>
        <span class="role mono">${membre.role}</span>
        <h3>${membre.nom}</h3>
      </div>
      <div class="face back">
        <p>${membre.bio}</p>
      </div>
    </div>`;
  // clic = on retourne la carte
  carte.addEventListener("click", () => carte.classList.toggle("flipped"));
  blocEquipage.appendChild(carte);
});


// --- Journal des transmissions ---
const liste = document.getElementById("feed");
document.getElementById("nb-transmissions").textContent = transmissions.length;

function afficherTransmissions(filtre) {
  liste.innerHTML = "";
  const resultats = transmissions.filter((t) => filtre === "all" || t.type === filtre);

  if (resultats.length === 0) {
    liste.innerHTML = '<li class="empty">Aucune transmission de ce type pour l\'instant.</li>';
    return;
  }

  resultats.forEach((t) => {
    const li = document.createElement("li");
    li.dataset.type = t.type;
    li.innerHTML = `
      <p class="meta mono"><b>${nomsTypes[t.type]}</b> · ${t.date}</p>
      <h3>${t.titre}</h3>
      <p>${t.texte}</p>`;
    liste.appendChild(li);
  });
}

document.querySelectorAll(".chip").forEach((bouton) => {
  bouton.addEventListener("click", () => {
    document.querySelector(".chip.active").classList.remove("active");
    bouton.classList.add("active");
    afficherTransmissions(bouton.dataset.filter);
  });
});

afficherTransmissions("all");


// --- Apparition des blocs au scroll ---
const observer = new IntersectionObserver((entries) => {
  entries.forEach((entry) => {
    if (entry.isIntersecting) entry.target.classList.add("visible");
  });
}, { threshold: 0.15 });

document.querySelectorAll(".reveal").forEach((el) => observer.observe(el));


// --- Menu mobile ---
const burger = document.querySelector(".burger");
const menu = document.querySelector(".menu");

burger.addEventListener("click", () => {
  menu.classList.toggle("open");
  burger.classList.toggle("open");
});

// on ferme le menu quand on clique sur un lien
menu.querySelectorAll("a").forEach((lien) => {
  lien.addEventListener("click", () => {
    menu.classList.remove("open");
    burger.classList.remove("open");
  });
});
