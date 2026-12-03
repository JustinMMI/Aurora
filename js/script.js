
const CREW = [
  { name: "Cdt. E. Ripley",  initials: "AB", role: "Commandante",      image: "ripley.png", bio: "À la tête de l'Odyssey IV, elle garantit la sécurité de l'équipage et la réussite de la mission AURORA.", skills: ["Commandement", "Navigation", "Gestion de crise"], ratings: [{ label: "Force physique", level: 7 }, { label: "Habileté", level: 8 }, { label: "Adaptabilité", level: 9 }, { label: "Mathématiques", level: 7 }] },
  { name: "Dr. S. Patel",    initials: "SP", role: "Scientifique",     image: "patel.png", bio: "Responsable des analyses scientifiques à bord, Patel décrypte chaque image de Kepler-452c avec passion.", skills: ["Géologie planétaire", "Analyse d'images", "Recherche scientifique"], ratings: [{ label: "Force physique", level: 4 }, { label: "Habileté", level: 7 }, { label: "Adaptabilité", level: 8 }, { label: "Mathématiques", level: 10 }] },
  { name: "Lt. A. Laurent",  initials: "AL", role: "Pilote EVA",       image: "laurent.png", bio: "Pilote des sorties extravéhiculaires et des survols à basse altitude, notamment au-dessus de la zone Alpha.", skills: ["Pilotage EVA", "Navigation", "Pilotage de précision"], ratings: [{ label: "Force physique", level: 8 }, { label: "Habileté", level: 10 }, { label: "Adaptabilité", level: 9 }, { label: "Mathématiques", level: 8 }] },
  { name: "Spc. T. Wong",    initials: "TW", role: "Ingénieure",       image: "wong.png", bio: "Elle veille sur la propulsion, l'énergie et le support vie du vaisseau.", skills: ["Propulsion", "Systèmes énergétiques", "Support vie"], ratings: [{ label: "Force physique", level: 6 }, { label: "Habileté", level: 8 }, { label: "Adaptabilité", level: 9 }, { label: "Mathématiques", level: 9 }] },
  { name: "Dr. E. Silva",    initials: "ES", role: "Médecin",          image: "silva.png", bio: "Suit l'état physique et psychologique de l'équipage après 18 mois de voyage.", skills: ["Médecine spatiale", "Santé psychologique", "Urgences médicales"], ratings: [{ label: "Force physique", level: 6 }, { label: "Habileté", level: 8 }, { label: "Adaptabilité", level: 8 }, { label: "Mathématiques", level: 7 }] },
  { name: "Spc. N. Davis",   initials: "ND", role: "Communications",   image: "davis.png", bio: "Assure la liaison avec le Centre de Contrôle Aurora et l'envoi des transmissions.", skills: ["Radiocommunication", "Protocoles de transmission", "Gestion des liaisons"], ratings: [{ label: "Force physique", level: 5 }, { label: "Habileté", level: 8 }, { label: "Adaptabilité", level: 9 }, { label: "Mathématiques", level: 8 }] },
];


const MISSION_DAYS = 548;
const SPEED_KMS = 61200;
const DISTANCE_START_LIGHT_YEARS = 1400;
const KM_PER_LIGHT_YEAR = 9.461e12;

(() => {
  const c = document.getElementById("stars");
  const ctx = c.getContext("2d");
  let stars = [];
  const resize = () => {
    c.width = innerWidth * devicePixelRatio;
    c.height = innerHeight * devicePixelRatio;
    const n = Math.floor((innerWidth * innerHeight) / 3500);
    stars = Array.from({ length: n }, () => ({
      x: Math.random() * c.width, y: Math.random() * c.height,
      r: Math.random() * 1.3 * devicePixelRatio, s: Math.random() * 0.25 + 0.05,
      t: Math.random() * Math.PI * 2,
    }));
  };
  const reduced = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const draw = () => {
    ctx.clearRect(0, 0, c.width, c.height);
    for (const s of stars) {
      s.t += 0.02; s.y += reduced ? 0 : s.s;
      if (s.y > c.height) s.y = 0;
      ctx.globalAlpha = 0.5 + Math.sin(s.t) * 0.4;
      ctx.fillStyle = "#cfe0ff";
      ctx.beginPath(); ctx.arc(s.x, s.y, s.r, 0, Math.PI * 2); ctx.fill();
    }
    requestAnimationFrame(draw);
  };
  addEventListener("resize", resize);
  resize(); draw();
})();

const fmt = (n) => Math.round(n).toLocaleString("fr-FR");
const start = performance.now();

function tick() {
  const d = new Date();
  document.getElementById("utc").textContent = d.toISOString().slice(11, 19);
  const elapsed = (performance.now() - start) / 1000;
  const lightYears = Math.max(0, DISTANCE_START_LIGHT_YEARS - elapsed * SPEED_KMS / KM_PER_LIGHT_YEAR);
  document.getElementById("speed").textContent = fmt(SPEED_KMS) + " km/s";
  document.getElementById("année-lumière").textContent =
    lightYears.toLocaleString("fr-FR", { maximumFractionDigits: 6 }) + " a.l.";
  document.getElementById("km").textContent = fmt(9.46e12 * 0.42 + elapsed * SPEED_KMS);
  document.getElementById("delay").textContent = "5 min";
}
setInterval(tick, 1000); tick();

function countUp(el, target, ms = 1600) {
  const t0 = performance.now();
  const step = (t) => {
    const p = Math.min(1, (t - t0) / ms);
    el.textContent = fmt(target * (1 - Math.pow(1 - p, 3)));
    if (p < 1) requestAnimationFrame(step);
  };
  requestAnimationFrame(step);
}
countUp(document.getElementById("days"), MISSION_DAYS);

const crewEl = document.getElementById("crew");
CREW.forEach((m) => {
  const b = document.createElement("button");
  b.className = "member reveal";
  b.setAttribute("aria-pressed", "false");
  b.setAttribute("aria-label", `${m.name} — ${m.role}. Afficher le dossier.`);
  b.innerHTML = `
    <div class="member-inner">
      <div class="face front">
        <img src="assets/images/ID%20Cards/${m.image}" alt="">
      </div>
      <div class="face back">
        <p class="mono">DOSSIER // ${m.initials}</p>
        <p>${m.bio}</p>
        <ul class="member-skills" aria-label="Compétences principales">
          ${m.skills.map((skill) => `<li>${skill}</li>`).join("")}
        </ul>
        <ul class="member-ratings" aria-label="Niveaux des compétences">
          ${m.ratings.map(({ label, level }) => `
            <li>
              <span>${label}</span>
              <span class="member-rating-bar" role="meter" aria-label="${label}" aria-valuemin="1" aria-valuemax="10" aria-valuenow="${level}">
                ${Array.from({ length: 10 }, (_, index) => `<span class="member-rating-segment${index < level ? " filled" : ""}"></span>`).join("")}
              </span>
              <span class="member-rating-value">${level}/10</span>
            </li>`).join("")}
        </ul>
      </div>
    </div>`;
  b.addEventListener("click", () => {
    const on = b.classList.toggle("flipped");
    b.setAttribute("aria-pressed", on);
  });
  crewEl.appendChild(b);
});

const CATEGORIES_TRANSMISSIONS = [
  { name: "Communication", label: "COMMUNICATION", feed: document.getElementById("feed-communication"), reportType: "communication", type: "communication" },
  { name: "Rapport d'incident", label: "INCIDENT", feed: document.getElementById("feed-incidents"), reportType: "incident", type: "alerte" },
];

function escapeHtml(value) {
  return String(value ?? "").replace(/[&<>"']/g, (character) => ({
    "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;",
  })[character]);
}

function formatTransmissionDate(value) {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "Date inconnue";
  return `${date.toLocaleDateString("fr-FR", { day: "2-digit", month: "2-digit", year: "numeric" })} · ${date.toLocaleTimeString("fr-FR", { hour: "2-digit", minute: "2-digit" })}`;
}

function renderTransmissionFeed(category, reports) {
  const items = reports
    .filter((report) => report.type === category.reportType)
    .sort((a, b) => Date.parse(b.date) - Date.parse(a.date))
    .slice(0, 3);

  if (!items.length) {
    category.feed.innerHTML = '<li class="empty mono">> Aucun rapport dans cette catégorie pour le moment.</li>';
    return;
  }

  category.feed.innerHTML = items.map((report, index) => {
    const summary = String(report.description || "Résumé non disponible.").replace(/\s+/g, " ").trim();
    const preview = summary.length > 220 ? `${summary.slice(0, 217).trimEnd()}…` : summary;
    return `
      <li data-type="${category.type}" style="animation-delay: ${index * 80}ms">
        <p class="meta mono"><b>${category.label}</b> · ${formatTransmissionDate(report.date)} · ${escapeHtml(report.reference || "")}</p>
        <h4>${escapeHtml(report.titre || "Rapport sans titre")}</h4>
        <p>${escapeHtml(preview)}</p>
      </li>`;
  }).join("");
}

async function loadTransmissionFeeds() {
  let reports;
  let loadError;
  for (const url of ["missions/rapports.php", "missions/data/rapports.json"]) {
    try {
      const response = await fetch(url, { cache: "no-store" });
      if (!response.ok) throw new Error(`Chargement impossible (${response.status}) : ${url}`);
      const data = await response.json();
      if (!Array.isArray(data)) throw new Error(`Format de rapports invalide : ${url}`);
      reports = data;
      break;
    } catch (error) {
      loadError = error;
    }
  }

  if (!reports) {
    console.error("Impossible de charger les rapports du journal des transmissions.", loadError);
    CATEGORIES_TRANSMISSIONS.forEach(({ feed }) => {
      feed.innerHTML = '<li class="empty mono">> Rapports momentanément indisponibles.</li>';
    });
    return;
  }

  CATEGORIES_TRANSMISSIONS.forEach((category) => renderTransmissionFeed(category, reports));
}
loadTransmissionFeeds();

const io = new IntersectionObserver((entries) => {
  entries.forEach((e) => {
    if (e.isIntersecting) { e.target.classList.add("visible"); io.unobserve(e.target); }
  });
}, { threshold: 0.15 });
document.querySelectorAll(".reveal").forEach((el) => io.observe(el));

const burger = document.querySelector(".burger");
const menu = document.querySelector(".menu");
burger.addEventListener("click", () => {
  const open = menu.classList.toggle("open");
  burger.setAttribute("aria-expanded", open);
});
menu.querySelectorAll("a").forEach((a) =>
  a.addEventListener("click", () => {
    menu.classList.remove("open");
    burger.setAttribute("aria-expanded", "false");
  })
);

document.getElementById("signup")?.addEventListener("submit", (e) => {
  e.preventDefault();
  const input = document.getElementById("email");
  const msg = document.getElementById("form-msg");
  if (!input.checkValidity() || !input.value) {
    msg.textContent = "> ERREUR : adresse e-mail invalide.";
    msg.className = "form-msg mono err";
    return;
  }
  msg.textContent = "> CANAL OUVERT : vous recevrez les prochaines transmissions.";
  msg.className = "form-msg mono ok";
  input.value = "";
});
