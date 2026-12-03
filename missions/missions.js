// Journal des rapports officiels : rapports d'incident + communications
// Les données passent par rapports.php (fichier data/rapports.json).
// Sans PHP (ex. Live Server), la page lit data/rapports.json en lecture seule.

const API = "rapports.php";
const DONNEES = "data/rapports.json";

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
// En local (Live Server, php -S…) on travaille sans code d'accès.
const LOCAL = ["localhost", "127.0.0.1", "[::1]", ""].includes(location.hostname);
const deverrouille = () => LOCAL || code.lire() !== "";

// Sans PHP en local, les rapports sont enregistrés dans le navigateur (localStorage)
const CLE_LOCALE = "cca-rapports-local";
const modeNavigateur = () => LOCAL && !serveurOk;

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
    serveurOk = false;
    let locaux = null;
    if (LOCAL) { try { locaux = JSON.parse(localStorage.getItem(CLE_LOCALE)); } catch {} }
    if (Array.isArray(locaux)) rapports = locaux;
    else { try { rapports = await (await fetch(DONNEES, { cache: "no-store" })).json(); } catch { rapports = []; } }
  }
  rapports.sort((a, b) => new Date(b.date) - new Date(a.date));

  $("#etat-base").textContent =
    serveurOk ? (LOCAL ? "Base connectée · mode local (sans code)" : "Base connectée")
    : LOCAL ? "Mode local : rapports enregistrés dans ce navigateur uniquement"
    : "Lecture seule (pas de serveur PHP)";
  $("#led").className = "led " + (serveurOk || LOCAL ? "on" : "off");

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
        <h2>${esc(r.titre)}</h2>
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
    </dl>

    <section class="doc-section">
      <h3 class="mono">${incident ? "Description de l'incident" : "Contenu"}</h3>
      <div class="doc-corps">${paragraphes(r.description)}</div>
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

    ${(serveurOk || LOCAL) && deverrouille() ? `
    <section class="doc-admin">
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
        ${r.alerte ? `<button class="btn btn-sm" type="submit"> Déclencher l'alerte </button>` : ""}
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
  if (modeNavigateur()) return traiterLocalement(donnees);
  donnees.append("code", code.lire());
  const rep = await fetch(API, { method: "POST", body: donnees });
  const json = await rep.json().catch(() => ({ erreur: "Réponse du serveur illisible." }));
  if (rep.status === 403) { code.oublier(); majVerrou(); }
  if (!rep.ok) throw new Error(json.erreur || "Erreur serveur.");
  return json;
}
// même logique que rapports.php, mais dans le navigateur (tests en local)
function traiterLocalement(donnees) {
  const v = (cle) => String(donnees.get(cle) ?? "").trim();
  const maintenant = new Date().toISOString();
  const action = v("action");
  let reponse = { ok: true };

  if (action === "creer") {
    const type = v("type") === "communication" ? "communication" : "incident";
    const prefixe = type === "incident" ? "INC" : "COM";
    const dernier = Math.max(0, ...rapports.filter((x) => x.reference.startsWith(prefixe)).map((x) => parseInt(x.reference.slice(4), 10) || 0));
    const statut = type === "incident" ? (v("statut") === "Résolu" ? "Résolu" : "En cours") : "Publié";
    if (!v("titre") || !v("nature") || !v("description")) throw new Error("Titre, nature et description sont obligatoires.");
    if (statut === "Résolu" && !v("resolution")) throw new Error("La résolution est obligatoire pour un incident résolu.");
    const nouveau = {
      reference: `${prefixe}-${String(dernier + 1).padStart(4, "0")}`,
      type,
      date: v("date") || maintenant,
      titre: v("titre"),
      nature: v("nature"),
      gravite: type === "incident" ? (["faible", "moyenne", "haute"].includes(v("gravite")) ? v("gravite") : "moyenne") : null,
      statut,
      description: v("description"),
      resolution: statut === "Résolu" ? v("resolution") : "",
      date_resolution: statut === "Résolu" ? maintenant : null,
      emetteur: v("emetteur") || "Cellule Les Crackathons",
      historique: [{ date: maintenant, statut, note: "Ouverture du rapport" }],
    };
    rapports.unshift(nouveau);
    reponse.rapport = nouveau;
  } else if (action === "maj") {
    const r = rapports.find((x) => x.reference === v("reference"));
    if (!r) throw new Error("Rapport introuvable.");
    const statut = v("statut") === "Résolu" ? "Résolu" : "En cours";
    if (statut === "Résolu") {
      if (!v("resolution")) throw new Error("La résolution est obligatoire.");
      r.resolution = v("resolution");
      if (r.statut !== "Résolu") r.date_resolution = maintenant;
    }
    r.statut = statut;
    r.historique = [...(r.historique || []), { date: maintenant, statut, note: v("note") || (statut === "Résolu" ? "Incident résolu" : "Mise à jour") }];
    reponse.rapport = r;
  } else if (action === "supprimer") {
    rapports = rapports.filter((x) => x.reference !== v("reference"));
  }

  try { localStorage.setItem(CLE_LOCALE, JSON.stringify(rapports)); } catch {}
  return reponse;
}

function message(el, texte, erreur = false) {
  el.textContent = texte ? "> " + texte : "";
  el.className = "form-msg mono" + (erreur ? " err" : "");
}

// ---------- Code d'accès ----------
function majVerrou() {
  $("#btn-verrou").hidden = LOCAL || !deverrouille();
}

$("#btn-nouveau").addEventListener("click", () => {
  if (LOCAL) return ouvrirFormulaire();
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
  $("#natures").innerHTML = NATURES[incident ? "incident" : "communication"].map((n) => `<option value="${esc(n)}">`).join("");
  const resolu = incident && form.statut.value === "Résolu";
  form.querySelector(".champ-resolution").hidden = !resolu;
  form.resolution.required = resolu;
}
/* const incident = type === "incident" || type === "alerte";
$("#natures").innerHTML = NATURES[incident ? "incident" : "communication"]
  .map((n) => `<option value="${esc(n)}">`).join(""); */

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

// ---------- Menu mobile ----------
const burger = $(".burger");
const menu = $(".menu");
burger.addEventListener("click", () => {
  const open = menu.classList.toggle("open");
  burger.setAttribute("aria-expanded", open);
});

majVerrou();
charger();
