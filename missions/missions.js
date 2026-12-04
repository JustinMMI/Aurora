// Journal des rapports officiels : API PHP en ligne, stockage navigateur en mode local.

const API = "rapports.php";
const localHosts = new Set(["localhost", "127.0.0.1", "::1"]);
const hostname = window.location.hostname.toLowerCase().replace(/^\[|\]$/g, "");
const localMode = localHosts.has(hostname);
const localStorageKey = "aurora-missions-state-v1";

const NATURES = {
  incident: ["Perte de liaison", "Panne technique", "Anomalie à bord", "Météo spatiale", "Santé de l'équipage", "Navigation"],
  communication: ["Communiqué", "Point de situation", "Annonce", "Message de l'équipage"],
};

let rapports = [];
let serveurOk = false;
let erreurLocale = "";
let filtreType = "all";
let filtreStatut = "all";

const $ = (s) => document.querySelector(s);

// code d'accès gardé le temps de l'onglet (oublié à la fermeture du navigateur)
const code = {
  lire: () => { try { return sessionStorage.getItem("cca-code") || ""; } catch { return ""; } },
  garder: (c) => { try { sessionStorage.setItem("cca-code", c); } catch {} },
  oublier: () => { try { sessionStorage.removeItem("cca-code"); } catch {} },
};
const deverrouille = () => localMode ? code.lire() === "local" : code.lire() !== "";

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
  if (localMode) {
    try {
      const saved = localStorage.getItem(localStorageKey);
      const parsed = saved ? JSON.parse(saved) : [];
      if (!Array.isArray(parsed)) throw new Error("Les rapports locaux sont illisibles.");
      rapports = parsed.map((rapport) => {
        if (!rapport.alerte) return rapport;
        const confidentiel = rapport.niveau !== "public";
        return {
          ...rapport,
          titre: confidentiel ? rapport.titre_confidentiel || rapport.titre : rapport.titre_original || rapport.titre,
          description: confidentiel
            ? rapport.description_confidentielle || rapport.description
            : rapport.description_original || rapport.description,
        };
      });
      erreurLocale = "";
    } catch (error) {
      rapports = [];
      erreurLocale = error.message || "Les rapports locaux sont indisponibles.";
    }
    serveurOk = false;
  } else {
    try {
      const rep = await fetch(API, { cache: "no-store" });
      if (!rep.ok || !(rep.headers.get("content-type") || "").includes("json")) throw new Error();
      rapports = await rep.json();
      serveurOk = true;
    } catch {
      rapports = [];
      serveurOk = false;
    }
  }
  rapports.sort((a, b) => new Date(b.date) - new Date(a.date));

  $("#etat-base").textContent = localMode
    ? erreurLocale ? "Stockage local indisponible" : "Mode local · navigateur"
    : serveurOk ? "Base MySQL connectée" : "Base indisponible";
  $("#led").className = "led " + (serveurOk || (localMode && !erreurLocale) ? "on" : "off");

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

    ${(serveurOk || (localMode && !erreurLocale)) && deverrouille() ? `
    <section class="doc-admin">
      ${r.alerte ? `
      <div class="form-niveau">
        <h3 class="mono">Diffusion de l'alerte</h3>
        <p class="doc-petit">Actuellement : <span class="niveau-badge niveau-${r.niveau === "public" ? "public" : "confidentiel"}">${r.niveau === "public" ? "PUBLIC" : "CONFIDENTIEL"}</span>${r.niveau === "public" ? "" : " · le public ne voit que la version censurée"}</p>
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
  if (localMode) return traiterLocalement(donnees);
  const rep = await fetch(API, { method: "POST", body: donnees });
  const json = await rep.json().catch(() => ({ erreur: "Réponse du serveur illisible." }));
  if (rep.status === 403) { code.oublier(); majVerrou(); }
  if (!rep.ok) throw new Error(json.erreur || "Erreur serveur.");
  return json;
}

function sauvegarderRapportsLocaux() {
  try {
    localStorage.setItem(localStorageKey, JSON.stringify(rapports));
    erreurLocale = "";
  } catch {
    throw new Error("Impossible d’enregistrer les rapports dans ce navigateur.");
  }
}

function censurerLocalement(texte) {
  const masquer = (valeur) => "█".repeat(Array.from(valeur).length);
  return texte.replace(/\[\[(.+?)\]\]/gs, (passage, contenu) => masquer(contenu));
}

function traiterLocalement(donnees) {
  if (code.lire() !== "local") throw new Error("Code d’accès incorrect.");
  const action = String(donnees.get("action") || "");
  const maintenant = new Date().toISOString();

  if (action === "creer") {
    const typeSaisi = String(donnees.get("type") || "incident");
    const alerte = typeSaisi === "alerte";
    const type = alerte ? "incident" : typeSaisi;
    if (!["incident", "communication"].includes(type)) throw new Error("Type de rapport invalide.");

    const date = new Date(String(donnees.get("date") || maintenant));
    const titreBrut = String(donnees.get("titre") || "").trim();
    const descriptionBrute = String(donnees.get("description") || "").trim();
    const nature = String(donnees.get("nature") || "").trim() || "Communication";
    if (Number.isNaN(date.getTime()) || !titreBrut || !descriptionBrute) {
      throw new Error("Renseignez une date, un titre et une description valides.");
    }

    const prefixe = type === "incident" ? "INC" : "COM";
    const prochainNumero = rapports.reduce((maximum, rapport) => {
      const match = String(rapport.reference || "").match(new RegExp(`^${prefixe}-(\\d+)$`));
      return match ? Math.max(maximum, Number(match[1])) : maximum;
    }, 0) + 1;
    const statut = type === "communication" ? "Publié" : String(donnees.get("statut") || "En cours");
    if (type === "incident" && !["En cours", "Résolu"].includes(statut)) {
      throw new Error("Statut de rapport invalide.");
    }
    const resolution = statut === "Résolu" ? String(donnees.get("resolution") || "").trim() : "";
    if (statut === "Résolu" && !resolution) throw new Error("Renseignez la résolution de l’incident.");

    const titreCensure = alerte ? String(donnees.get("titre_censure") || "").trim() : titreBrut;
    if (alerte && !titreCensure) throw new Error("Renseignez le titre affiché pendant la censure.");
    const titre = titreCensure;
    const description = alerte ? censurerLocalement(descriptionBrute) : descriptionBrute;
    const titreOriginal = alerte ? titreBrut.replace(/\[\[(.+?)\]\]/gs, "$1") : null;
    const descriptionOriginale = alerte && description !== descriptionBrute
      ? descriptionBrute.replace(/\[\[(.+?)\]\]/gs, "$1")
      : null;
    const rapport = {
      reference: `${prefixe}-${String(prochainNumero).padStart(4, "0")}`,
      type,
      date: date.toISOString(),
      titre,
      nature,
      gravite: type === "incident" ? alerte ? "haute" : String(donnees.get("gravite") || "moyenne") : null,
      statut,
      description,
      resolution,
      date_resolution: statut === "Résolu" ? maintenant : null,
      emetteur: String(donnees.get("emetteur") || "").trim() || "Cellule Les Crackathons",
      alerte,
      niveau: alerte ? "confidentiel" : "public",
      censure: alerte,
      titre_confidentiel: alerte ? titre : null,
      description_confidentielle: alerte ? description : null,
      titre_original: titreOriginal,
      description_original: descriptionOriginale,
      historique: [{ date: maintenant, statut, note: "Ouverture du rapport" }],
    };
    rapports.push(rapport);
    sauvegarderRapportsLocaux();
    return { ok: true, rapport };
  }

  const reference = String(donnees.get("reference") || "");
  const index = rapports.findIndex((rapport) => rapport.reference === reference);
  if (index < 0) throw new Error("Rapport introuvable.");
  const rapport = rapports[index];

  if (action === "niveau") {
    if (!rapport.alerte) throw new Error("Seules les alertes peuvent changer de niveau de diffusion.");
    const niveau = String(donnees.get("niveau") || "");
    if (!["public", "confidentiel"].includes(niveau)) throw new Error("Niveau de diffusion invalide.");
    rapport.niveau = niveau;
    sauvegarderRapportsLocaux();
    return { ok: true, rapport };
  }

  if (action === "maj") {
    if (rapport.type !== "incident") throw new Error("Seuls les incidents peuvent être mis à jour.");
    const statut = String(donnees.get("statut") || rapport.statut);
    if (!["En cours", "Résolu"].includes(statut)) throw new Error("Statut de rapport invalide.");
    const resolution = String(donnees.get("resolution") || "").trim();
    if (statut === "Résolu" && !resolution) throw new Error("Renseignez la résolution de l’incident.");
    rapport.statut = statut;
    if (statut === "Résolu") {
      rapport.resolution = resolution;
      rapport.date_resolution = rapport.date_resolution || maintenant;
    }
    rapport.historique.push({
      date: maintenant,
      statut,
      note: String(donnees.get("note") || "").trim() || (statut === "Résolu" ? "Incident résolu" : "Mise à jour"),
    });
    sauvegarderRapportsLocaux();
    return { ok: true, rapport };
  }

  if (action === "reveler") {
    return {
      ok: true,
      titre: rapport.titre_original || rapport.titre,
      description: rapport.description_original || rapport.description,
    };
  }

  if (action === "supprimer") {
    rapports.splice(index, 1);
    sauvegarderRapportsLocaux();
    return { ok: true };
  }

  throw new Error("Action locale inconnue.");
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
  if (!serveurOk && (!localMode || erreurLocale)) {
    alerteLectureSeule();
    return;
  }
  if (deverrouille()) return ouvrirFormulaire();
  $("#form-code").reset();
  message($("#code-msg"), "");
  $("#dlg-code").showModal();
});

function alerteLectureSeule() {
  const raison = localMode
    ? erreurLocale || "Le stockage local est indisponible."
    : "La rédaction ne marche que sur le site en ligne (serveur PHP).";
  message($("#code-msg"), raison, true);
  $("#form-code").reset();
  $("#dlg-code").showModal();
}

$("#form-code").addEventListener("submit", async (e) => {
  e.preventDefault();
  const saisi = e.target.code.value.trim();
  message($("#code-msg"), "Vérification…");
  if (localMode) {
    if (saisi !== "local") {
      message($("#code-msg"), "Code d’accès incorrect.", true);
      return;
    }
    code.garder("local");
    majVerrou();
    $("#dlg-code").close();
    ouvrirFormulaire();
    return;
  }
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
const natureSuggestions = $("#natures");
const natureToggle = $(".nature-toggle");
const natureField = $(".nature-field");
let naturesDisponibles = [];
let natureActiveIndex = -1;

function normaliserNature(texte) {
  return texte.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLocaleLowerCase("fr");
}

function fermerSuggestionsNature() {
  natureSuggestions.hidden = true;
  natureActiveIndex = -1;
  form.nature.setAttribute("aria-expanded", "false");
  form.nature.removeAttribute("aria-activedescendant");
  natureToggle.setAttribute("aria-expanded", "false");
}

function afficherSuggestionsNature(toutes = false) {
  const recherche = toutes ? "" : normaliserNature(form.nature.value.trim());
  const correspondances = naturesDisponibles.filter((nature) =>
    normaliserNature(nature).includes(recherche)
  );
  natureSuggestions.innerHTML = correspondances.map((nature, index) =>
    `<li id="nature-option-${index}" role="option" aria-selected="false" data-nature="${esc(nature)}">${esc(nature)}</li>`
  ).join("");
  natureSuggestions.hidden = correspondances.length === 0;
  form.nature.setAttribute("aria-expanded", String(!natureSuggestions.hidden));
  natureToggle.setAttribute("aria-expanded", String(!natureSuggestions.hidden));
  natureActiveIndex = -1;
  form.nature.removeAttribute("aria-activedescendant");
}

function choisirSuggestionNature(option) {
  form.nature.value = option.dataset.nature;
  fermerSuggestionsNature();
  form.nature.focus();
}

function activerSuggestionNature(index) {
  const options = Array.from(natureSuggestions.querySelectorAll('[role="option"]'));
  if (!options.length) return;
  if (natureActiveIndex < 0) natureActiveIndex = index < 0 ? options.length - 1 : 0;
  else natureActiveIndex = (index + options.length) % options.length;
  options.forEach((option, i) => {
    const active = i === natureActiveIndex;
    option.setAttribute("aria-selected", String(active));
    if (active) {
      form.nature.setAttribute("aria-activedescendant", option.id);
      option.scrollIntoView({ block: "nearest" });
    }
  });
}

function majFormulaire() {
  const type = form.type.value;
  const incident = type === "incident" || type === "alerte";
  form.querySelectorAll(".seulement-incident").forEach((el) => (el.hidden = !incident));
  form.date.required = incident;
  form.nature.required = incident;
  if (!incident && !form.nature.value) form.nature.value = "Communication";

  const alerte = type === "alerte";
  form.querySelectorAll(".seulement-alerte").forEach((el) => (el.hidden = !alerte));
  form.titre_censure.required = alerte;
  
  naturesDisponibles = NATURES[incident ? "incident" : "communication"];
  fermerSuggestionsNature();
  const resolu = incident && form.statut.value === "Résolu";
  form.querySelector(".champ-resolution").hidden = !resolu;
  form.resolution.required = resolu;
}

form.nature.addEventListener("focus", () => afficherSuggestionsNature());
form.nature.addEventListener("click", () => afficherSuggestionsNature());
form.nature.addEventListener("input", () => afficherSuggestionsNature());
form.nature.addEventListener("keydown", (e) => {
  if (e.key === "ArrowDown" || e.key === "ArrowUp") {
    e.preventDefault();
    if (natureSuggestions.hidden) afficherSuggestionsNature();
    activerSuggestionNature(natureActiveIndex + (e.key === "ArrowDown" ? 1 : -1));
  } else if (e.key === "Enter" && !natureSuggestions.hidden && natureActiveIndex >= 0) {
    e.preventDefault();
    choisirSuggestionNature(natureSuggestions.querySelectorAll('[role="option"]')[natureActiveIndex]);
  } else if (e.key === "Escape" && !natureSuggestions.hidden) {
    e.preventDefault();
    fermerSuggestionsNature();
  }
});
form.nature.addEventListener("blur", () => {
  setTimeout(() => {
    if (!natureField.contains(document.activeElement)) fermerSuggestionsNature();
  }, 100);
});
natureToggle.addEventListener("click", () => {
  if (!natureSuggestions.hidden) {
    fermerSuggestionsNature();
    return;
  }
  form.nature.focus();
  afficherSuggestionsNature(true);
});
natureToggle.addEventListener("blur", () => {
  setTimeout(() => {
    if (!natureField.contains(document.activeElement)) fermerSuggestionsNature();
  }, 100);
});
document.addEventListener("pointerdown", (e) => {
  if (!natureField.contains(e.target)) fermerSuggestionsNature();
});
natureSuggestions.addEventListener("mousedown", (e) => e.preventDefault());
natureSuggestions.addEventListener("click", (e) => {
  const option = e.target.closest('[role="option"]');
  if (option) choisirSuggestionNature(option);
});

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
    dispatchEvent(new Event("veille:actualiser"));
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
window.addEventListener("cca:auth-changed", () => majVerrou());
// missions.html#INC-0010 : ouvre directement la fiche du rapport
// (aussi quand on clique sur le bandeau « Dernière alerte » depuis cette page)
const ouvrirDepuisAdresse = () => {
  const ref = decodeURIComponent(location.hash.slice(1));
  if (ref) ouvrirRapport(ref);
};
charger().then(ouvrirDepuisAdresse);
addEventListener("hashchange", ouvrirDepuisAdresse);
// même adresse déjà affichée : le navigateur ne déclenche pas « hashchange », on rouvre la fiche nous-mêmes
document.addEventListener("click", (e) => {
  const lien = e.target.closest("a.veille-bandeau");
  if (lien && lien.hash && lien.hash === location.hash) {
    e.preventDefault();
    ouvrirDepuisAdresse();
  }
});
