// Journal des rapports officiels : rapports d'incident + communications
// Les rapports et leur historique sont servis par l'API PHP connectée à MySQL.

const API = "rapports.php";

const NATURES = {
  incident: ["Perte de liaison", "Panne technique", "Anomalie à bord", "Météo spatiale", "Santé de l'équipage", "Navigation"],
  communication: ["Communiqué", "Point de situation", "Annonce", "Message de l'équipage"],
};

let rapports = [];
let serveurOk = false;
let filtreType = "all";
let filtreStatut = "all";

const $ = (s) => document.querySelector(s);

// code d'accès gardé le temps de l'onglet (oublié à la fermeture du navigateur)
const code = {
  lire: () => { try { return sessionStorage.getItem("cca-code") || ""; } catch { return ""; } },
  garder: (c) => { try { sessionStorage.setItem("cca-code", c); } catch {} },
  oublier: () => { try { sessionStorage.removeItem("cca-code"); } catch {} },
};
const deverrouille = () => code.lire() !== "";

// ---------- Outils ----------
function esc(t) {
  return String(t ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
}
function paragraphes(t) {
  return esc(t).split(/\n\s*\n/).map((p) => `<p>${p.replace(/\n/g, "<br>")}</p>`).join("");
}
function dateHeure(iso, long = false) {
  const d = new Date(iso);
  if (isNaN(d)) return "—";
  const jour = long
    ? d.toLocaleDateString("fr-FR", { day: "numeric", month: "long", year: "numeric" })
    : d.toLocaleDateString("fr-FR", { day: "2-digit", month: "2-digit" });
  return jour + (long ? " à " : " · ") + d.toLocaleTimeString("fr-FR", { hour: "2-digit", minute: "2-digit" });
}
// valeur par défaut d'un champ datetime-local (heure locale)
function maintenantLocal() {
  const d = new Date();
  d.setMinutes(d.getMinutes() - d.getTimezoneOffset());
  return d.toISOString().slice(0, 16);
}
const classeStatut = (s) => ({ "En cours": "st-encours", "Résolu": "st-resolu", "Publié": "st-publie" }[s] || "");
const libelleType = (t) => (t === "incident" ? "Rapport d'incident" : "Communication");

// ---------- Chargement ----------
async function charger() {
  try {
    const rep = await fetch(API, { cache: "no-store" });
    if (!rep.ok || !(rep.headers.get("content-type") || "").includes("json")) throw new Error();
    rapports = await rep.json();
    serveurOk = true;
  } catch {
    rapports = [];
    serveurOk = false;
  }
  rapports.sort((a, b) => new Date(b.date) - new Date(a.date));

  $("#etat-base").textContent = serveurOk ? "Base MySQL connectée" : "Base indisponible";
  $("#led").className = "led " + (serveurOk ? "on" : "off");

  const incidents = rapports.filter((r) => r.type === "incident");
  $("#nb-encours").textContent = incidents.filter((r) => r.statut === "En cours").length;
  $("#nb-resolus").textContent = incidents.filter((r) => r.statut === "Résolu").length;
  $("#nb-com").textContent = rapports.filter((r) => r.type === "communication").length;
  $("#derniere").textContent = rapports[0] ? dateHeure(rapports[0].date) : "—";
  document.querySelector(".tb-alerte").classList.toggle("actif", $("#nb-encours").textContent !== "0");

  afficherListe();
}

// ---------- Journal ----------
function afficherListe() {
  const q = $("#recherche").value.trim().toLowerCase();
  const liste = rapports.filter((r) =>
    (filtreType === "all" || r.type === filtreType) &&
    (filtreStatut === "all" || r.statut === filtreStatut) &&
    (!q || [r.reference, r.titre, r.nature, r.description].join(" ").toLowerCase().includes(q))
  );

  $("#liste").innerHTML = liste.map((r) => `
    <li class="entree entree-${r.type} ${r.gravite ? "grav-" + r.gravite : ""}">
      <button type="button" class="entree-btn" data-ref="${esc(r.reference)}">
        <span class="entree-date mono">${dateHeure(r.date)}</span>
        <span class="entree-corps">
          <span class="entree-haut mono">
            <b>${esc(r.reference)}</b> · ${libelleType(r.type)} · ${esc(r.nature)}
          </span>
          <span class="entree-titre">${esc(r.titre)}</span>
        </span>
        <span class="entree-badges">
          ${r.gravite ? `<span class="gravite g-${r.gravite} mono">${esc(r.gravite)}</span>` : ""}
          <span class="statut mono ${classeStatut(r.statut)}">${esc(r.statut)}</span>
        </span>
      </button>
    </li>`).join("");

  $("#vide").hidden = liste.length > 0;
}

// ---------- Fiche d'un rapport ----------
function ouvrirRapport(ref) {
  const r = rapports.find((x) => x.reference === ref);
  if (!r) return;
  const incident = r.type === "incident";
  const historique = (r.historique || []).slice().reverse();

  $("#doc").innerHTML = `
    <header class="doc-head">
      <div>
        <p class="mono doc-org">CENTRE DE CONTRÔLE AURORA · ${incident ? "RAPPORT D'INCIDENT" : "COMMUNICATION OFFICIELLE"}</p>
        <h2 data-champ="titre">${esc(r.titre)}</h2>
      </div>
      <button class="doc-fermer" type="button" data-fermer aria-label="Fermer">✕</button>
    </header>

    <span class="tampon ${classeStatut(r.statut)}">${esc(r.statut)}</span>

    <dl class="doc-meta mono">
      <div><dt>Référence</dt><dd>${esc(r.reference)}</dd></div>
      <div><dt>Date / heure</dt><dd>${dateHeure(r.date, true)}</dd></div>
      <div><dt>Nature</dt><dd>${esc(r.nature)}</dd></div>
      ${incident ? `<div><dt>Gravité</dt><dd><span class="gravite g-${esc(r.gravite)}">${esc(r.gravite)}</span></dd></div>` : `<div><dt>Type</dt><dd>Communication</dd></div>`}
      <div><dt>Statut</dt><dd><span class="statut ${classeStatut(r.statut)}">${esc(r.statut)}</span></dd></div>
      <div><dt>Émetteur</dt><dd>${esc(r.emetteur)}</dd></div>
      ${r.alerte ? `<div><dt>Diffusion</dt><dd>${r.niveau === "public" ? "Public" : "Confidentiel"}</dd></div>` : ""}
    </dl>

    <section class="doc-section">
      <h3 class="mono">${incident ? "Description de l'incident" : "Contenu"}</h3>
      <div class="doc-corps" data-champ="description">${paragraphes(r.description)}</div>
    </section>

    ${incident ? `
    <section class="doc-section doc-resolution ${r.statut === "Résolu" ? "res-ok" : "res-attente"}">
      <h3 class="mono">Résolution</h3>
      ${r.statut === "Résolu"
        ? `<div class="doc-corps">${paragraphes(r.resolution)}</div><p class="mono doc-petit">Résolu le ${dateHeure(r.date_resolution, true)}</p>`
        : `<p class="doc-attente">Incident en cours de traitement. La résolution sera ajoutée ici.</p>`}
    </section>

    <section class="doc-section">
      <h3 class="mono">Suivi du statut</h3>
      <ol class="suivi">
        ${historique.map((h) => `
          <li><span class="mono">${dateHeure(h.date)}</span> <span class="statut ${classeStatut(h.statut)}">${esc(h.statut)}</span> ${esc(h.note)}</li>`).join("")}
      </ol>
    </section>` : ""}

    <footer class="doc-signature">
      <div><p class="mono">Visé par</p><p class="signature">${esc(r.emetteur)}</p></div>
      <p class="mono doc-pied">CCA · ${esc(r.reference)}</p>
    </footer>

    ${serveurOk && deverrouille() ? `
    <section class="doc-admin">
      ${r.alerte ? `
      <div class="form-niveau">
        <h3 class="mono">Diffusion de l'alerte</h3>
        <p class="doc-petit">Actuellement : <b>${r.niveau === "public" ? "PUBLIC" : "CONFIDENTIEL"}</b>${r.niveau === "public" ? "" : " · le public ne voit que la version censurée"}</p>
        <button class="btn btn-sm btn-niveau" type="button" data-ref="${esc(r.reference)}" data-niveau="${r.niveau === "public" ? "confidentiel" : "public"}">
          ${r.niveau === "public" ? "Repasser en confidentiel" : "Rendre public"}
        </button>
        <p class="form-msg mono"></p>
      </div>` : ""}
      ${incident ? `
      <form class="form-maj" data-ref="${esc(r.reference)}">
        <h3 class="mono">Faire évoluer le statut</h3>
        <div class="champs">
          <label class="champ">Nouveau statut
            <select name="statut">
              <option ${r.statut === "En cours" ? "selected" : ""}>En cours</option>
              <option ${r.statut === "Résolu" ? "selected" : ""}>Résolu</option>
            </select>
          </label>
          <label class="champ">Note de suivi
            <input name="note" maxlength="500" placeholder="Ex. Signal partiellement rétabli">
          </label>
          <label class="champ large champ-resolution" ${r.statut === "Résolu" ? "" : "hidden"}>Résolution *
            <textarea name="resolution" rows="3" maxlength="3000">${esc(r.resolution)}</textarea>
          </label>
        </div>
        <button class="btn btn-sm" type="submit">Mettre à jour</button>
        <p class="form-msg mono"></p>
      </form>` : ""}
      <details>
        <summary class="mono">Supprimer ce rapport</summary>
        <form class="form-suppr" data-ref="${esc(r.reference)}">
          <button class="btn btn-sm btn-danger" type="submit">Supprimer définitivement</button>
          <p class="form-msg mono"></p>
        </form>
      </details>
    </section>` : ""}
  `;
  $("#dlg-lecture").showModal();
}

// ---------- Appels au serveur ----------
async function envoyer(donnees) {
  donnees.append("code", code.lire());
  const rep = await fetch(API, { method: "POST", body: donnees });
  const json = await rep.json().catch(() => ({ erreur: "Réponse du serveur illisible." }));
  if (rep.status === 403) { code.oublier(); majVerrou(); }
  if (!rep.ok) throw new Error(json.erreur || "Erreur serveur.");
  return json;
}
function message(el, texte, erreur = false) {
  el.textContent = texte ? "> " + texte : "";
  el.className = "form-msg mono" + (erreur ? " err" : "");
}

// ---------- Code d'accès ----------
function majVerrou() {
  $("#btn-verrou").hidden = !deverrouille();
}

$("#btn-nouveau").addEventListener("click", () => {
  if (!serveurOk) {
    alerteLectureSeule();
    return;
  }
  if (deverrouille()) return ouvrirFormulaire();
  $("#form-code").reset();
  message($("#code-msg"), "");
  $("#dlg-code").showModal();
});

function alerteLectureSeule() {
  message($("#code-msg"), "La rédaction ne marche que sur le site en ligne (serveur PHP).", true);
  $("#form-code").reset();
  $("#dlg-code").showModal();
}

$("#form-code").addEventListener("submit", async (e) => {
  e.preventDefault();
  const saisi = e.target.code.value.trim();
  message($("#code-msg"), "Vérification…");
  const donnees = new FormData();
  donnees.append("action", "verifier");
  donnees.append("code", saisi);
  try {
    const rep = await fetch(API, { method: "POST", body: donnees });
    if (!rep.ok) throw new Error((await rep.json().catch(() => ({}))).erreur || "Code d’accès incorrect.");
    code.garder(saisi);
    majVerrou();
    $("#dlg-code").close();
    ouvrirFormulaire();
  } catch (err) {
    message($("#code-msg"), err.message, true);
  }
});

$("#btn-verrou").addEventListener("click", () => { code.oublier(); majVerrou(); });

// ---------- Formulaire nouveau rapport ----------
const form = $("#form-rapport");

function majFormulaire() {
  const type = form.type.value;
  const incident = type === "incident" || type === "alerte";
  form.querySelectorAll(".seulement-incident").forEach((el) => (el.hidden = !incident));

  form.querySelectorAll(".seulement-alerte").forEach((el) => (el.hidden = type !== "alerte"));
  
  $("#natures").innerHTML = NATURES[incident ? "incident" : "communication"].map((n) => `<option value="${esc(n)}">`).join("");
  const resolu = incident && form.statut.value === "Résolu";
  form.querySelector(".champ-resolution").hidden = !resolu;
  form.resolution.required = resolu;
}

function ouvrirFormulaire() {
  form.reset();
  form.date.value = maintenantLocal();
  majFormulaire();
  message($("#form-msg"), "");
  $("#dlg-nouveau").showModal();
}

form.addEventListener("change", (e) => {
  if (e.target.name === "type" || e.target.name === "statut") majFormulaire();
  if (e.target.name === "type") { form.gravite.value = form.type.value === "alerte" ? "haute" : "moyenne";}
});

form.addEventListener("submit", async (e) => {
  e.preventDefault();
  const donnees = new FormData(form);
  donnees.append("action", "creer");
  // on envoie la date avec le fuseau horaire du visiteur, pour qu'elle ne soit pas décalée par le serveur
  const d = new Date(form.date.value);
  if (!isNaN(d)) donnees.set("date", d.toISOString());
  $("#btn-publier").disabled = true;
  message($("#form-msg"), "Enregistrement…");
  try {
    const { rapport } = await envoyer(donnees);
    $("#dlg-nouveau").close();
    await charger();
    ouvrirRapport(rapport.reference);
  } catch (err) {
    message($("#form-msg"), err.message, true);
  } finally {
    $("#btn-publier").disabled = false;
  }
});

// ---------- Mise à jour du statut / suppression (dans la fiche) ----------
$("#doc").addEventListener("change", (e) => {
  if (e.target.name === "statut" && e.target.closest(".form-maj")) {
    const f = e.target.closest(".form-maj");
    const resolu = e.target.value === "Résolu";
    f.querySelector(".champ-resolution").hidden = !resolu;
    f.resolution.required = resolu;
  }
});

$("#doc").addEventListener("submit", async (e) => {
  e.preventDefault();
  const f = e.target;
  const msg = f.querySelector(".form-msg");
  const donnees = new FormData(f);
  donnees.append("reference", f.dataset.ref);
  donnees.append("action", f.matches(".form-maj") ? "maj" : "supprimer");
  try {
    await envoyer(donnees);
    $("#dlg-lecture").close();
    await charger();
    if (f.matches(".form-maj")) ouvrirRapport(f.dataset.ref);
  } catch (err) {
    message(msg, err.message, true);
  }
});

// Confidentiel <-> public : enregistré en base (code obligatoire), puis on recharge la fiche
$("#doc").addEventListener("click", async (e) => {
  const b = e.target.closest(".btn-niveau");
  if (!b) return;
  const msg = b.parentElement.querySelector(".form-msg");
  const donnees = new FormData();
  donnees.append("action", "niveau");
  donnees.append("reference", b.dataset.ref);
  donnees.append("niveau", b.dataset.niveau);
  b.disabled = true;
  try {
    await envoyer(donnees);
    await charger();
    ouvrirRapport(b.dataset.ref);
  } catch (err) {
    message(msg, err.message, true);
    b.disabled = false;
  }
});

// ---------- Filtres ----------
$("#liste").addEventListener("click", (e) => {
  const b = e.target.closest(".entree-btn");
  if (b) ouvrirRapport(b.dataset.ref);
});

document.querySelectorAll(".onglet").forEach((o) => o.addEventListener("click", () => {
  document.querySelectorAll(".onglet").forEach((x) => { x.classList.remove("active"); x.setAttribute("aria-selected", "false"); });
  o.classList.add("active");
  o.setAttribute("aria-selected", "true");
  filtreType = o.dataset.type;
  // les filtres de statut n'ont de sens que pour les incidents
  $("#filtre-statut").hidden = filtreType === "communication";
  if (filtreType === "communication") filtreStatut = "all";
  afficherListe();
}));

document.querySelectorAll("#filtre-statut .chip").forEach((c) => c.addEventListener("click", () => {
  $("#filtre-statut .chip.active").classList.remove("active");
  c.classList.add("active");
  filtreStatut = c.dataset.statut;
  afficherListe();
}));

$("#recherche").addEventListener("input", afficherListe);

// fermer les fenêtres : ✕, Annuler, clic à côté
document.querySelectorAll(".doc-dialog").forEach((d) => d.addEventListener("click", (e) => {
  if (e.target === d || e.target.closest("[data-fermer]")) d.close();
}));

// ---------- Fond étoilé ----------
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
      ctx.fillStyle = "#d9caef";
      ctx.beginPath(); ctx.arc(s.x, s.y, s.r, 0, Math.PI * 2); ctx.fill();
    }
    requestAnimationFrame(draw);
  };
  addEventListener("resize", resize);
  resize(); draw();
})();

majVerrou();
charger();
