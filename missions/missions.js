// Registre des rapports officiels
// Les rapports sont lus et enregistrés par rapports.php (dans data/rapports.json).
// Sans serveur PHP (ex. Live Server), la page lit directement data/rapports.json,
// mais on ne peut pas publier.

const API = "rapports.php";
const DONNEES = "data/rapports.json";

let rapports = [];
let filtre = "all";
let serveurOk = false;

const $ = (sel) => document.querySelector(sel);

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
      ctx.fillStyle = "#cfe0ff";
      ctx.beginPath(); ctx.arc(s.x, s.y, s.r, 0, Math.PI * 2); ctx.fill();
    }
    requestAnimationFrame(draw);
  };
  addEventListener("resize", resize);
  resize(); draw();
})();

// ---------- Outils ----------
// échappe le texte pour l'insérer dans du HTML sans risque
function esc(texte) {
  return String(texte ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
}

function dateCourte(iso) {
  const d = new Date(iso);
  return isNaN(d) ? "—" : d.toLocaleDateString("fr-FR", { day: "2-digit", month: "2-digit" }) + " · " +
    d.toLocaleTimeString("fr-FR", { hour: "2-digit", minute: "2-digit" });
}

function dateLongue(iso) {
  const d = new Date(iso);
  return isNaN(d) ? "—" : d.toLocaleDateString("fr-FR", { day: "numeric", month: "long", year: "numeric" }) +
    " à " + d.toLocaleTimeString("fr-FR", { hour: "2-digit", minute: "2-digit" });
}

const classeStatut = { "Validé": "st-ok", "En attente": "st-wait", "En révision": "st-rev", "Archivé": "st-arch" };
const classeCat = { "Science": "cat-sci", "Vie à bord": "cat-bord", "Communication": "cat-com", "Rapport d'incident": "cat-alerte" };

// ---------- Chargement ----------
async function charger() {
  try {
    const rep = await fetch(API, { cache: "no-store" });
    if (!rep.ok || !(rep.headers.get("content-type") || "").includes("json")) throw new Error();
    rapports = await rep.json();
    serveurOk = true;
  } catch {
    // pas de PHP : lecture seule du fichier JSON
    try {
      const rep = await fetch(DONNEES, { cache: "no-store" });
      rapports = await rep.json();
    } catch {
      rapports = [];
    }
    serveurOk = false;
  }

  $("#etat-base").textContent = serveurOk ? "en ligne" : "lecture seule";
  $("#led").className = "led " + (serveurOk ? "on" : "off");
  $("#nb-rapports").textContent = rapports.length;
  $("#derniere-maj").textContent = rapports[0] ? dateCourte(rapports[0].date) : "—";
  afficherListe();
}

// ---------- Tableau ----------
function afficherListe() {
  const q = $("#recherche").value.trim().toLowerCase();
  const liste = rapports.filter((r) => {
    if (filtre !== "all" && r.categorie !== filtre) return false;
    if (!q) return true;
    return [r.reference, r.objet, r.mission, r.resume, r.emetteur].join(" ").toLowerCase().includes(q);
  });

  $("#liste").innerHTML = liste.map((r) => `
    <tr tabindex="0" data-ref="${esc(r.reference)}">
      <td class="mono ref">${esc(r.reference)}</td>
      <td class="mono date">${dateCourte(r.date)}</td>
      <td class="objet">
        ${esc(r.objet)}
        ${r.classification !== "Public" ? `<span class="badge-classif mono">${esc(r.classification)}</span>` : ""}
      </td>
      <td class="col-cat"><span class="cat ${classeCat[r.categorie] || ""}">${esc(r.categorie)}</span></td>
      <td class="col-mis mono">${esc(r.mission) || "—"}</td>
      <td><span class="statut mono ${classeStatut[r.statut] || ""}">${esc(r.statut)}</span></td>
    </tr>`).join("");

  $("#vide").hidden = liste.length > 0;
}

// ---------- Lecture d'un rapport ----------
function ouvrirRapport(ref) {
  const r = rapports.find((x) => x.reference === ref);
  if (!r) return;

  const paragraphes = esc(r.contenu).split(/\n\s*\n/).map((p) => `<p>${p.replace(/\n/g, "<br>")}</p>`).join("");

  $("#doc").innerHTML = `
    <header class="doc-head">
      <div>
        <p class="mono doc-org">CENTRE DE CONTRÔLE AURORA · CELLULE DE COMMUNICATION</p>
        <h2>Rapport officiel</h2>
      </div>
      <button class="doc-fermer" type="button" data-fermer aria-label="Fermer">✕</button>
    </header>

    <span class="tampon tampon-${esc(r.classification).toLowerCase()}">${esc(r.classification)}</span>

    <dl class="doc-meta mono">
      <div><dt>Référence</dt><dd>${esc(r.reference)}</dd></div>
      <div><dt>Date</dt><dd>${dateLongue(r.date)}</dd></div>
      <div><dt>Catégorie</dt><dd>${esc(r.categorie)}</dd></div>
      <div><dt>Mission liée</dt><dd>${esc(r.mission) || "—"}</dd></div>
      <div><dt>Émetteur</dt><dd>${esc(r.emetteur)}</dd></div>
      <div><dt>Statut</dt><dd><span class="statut ${classeStatut[r.statut] || ""}">${esc(r.statut)}</span></dd></div>
    </dl>

    <h3 class="doc-objet"><span class="mono">OBJET :</span> ${esc(r.objet)}</h3>
    ${r.resume ? `<p class="doc-resume">${esc(r.resume)}</p>` : ""}
    ${r.image ? `<figure class="doc-image"><img src="${esc(r.image)}" alt="Illustration du rapport ${esc(r.reference)}"></figure>` : ""}
    <div class="doc-corps">${paragraphes}</div>

    ${r.lien ? `<p class="doc-pj mono">PIÈCE JOINTE : <a href="${esc(r.lien)}" target="_blank" rel="noopener">${esc(r.lien)}</a></p>` : ""}

    <footer class="doc-signature">
      <div>
        <p class="mono">Visé par</p>
        <p class="signature">${esc(r.emetteur)}</p>
      </div>
      <p class="mono doc-pied">CCA · ${esc(r.reference)} · Document ${esc(r.classification).toLowerCase()}</p>
    </footer>

    ${serveurOk ? `
    <details class="doc-admin">
      <summary class="mono">Supprimer ce rapport</summary>
      <form class="admin-form" data-ref="${esc(r.reference)}">
        <input type="password" name="mot_de_passe" placeholder="Code d'accès" required autocomplete="current-password">
        <button class="btn btn-sm btn-danger" type="submit">Supprimer définitivement</button>
        <p class="form-msg mono"></p>
      </form>
    </details>` : ""}
  `;
  $("#lecture").showModal();
}

// ---------- Envoi au serveur ----------
async function envoyer(donnees) {
  const rep = await fetch(API, { method: "POST", body: donnees });
  const json = await rep.json().catch(() => ({ erreur: "Réponse du serveur illisible." }));
  if (!rep.ok) throw new Error(json.erreur || "Erreur serveur.");
  return json;
}

// nouveau rapport
$("#form-rapport").addEventListener("submit", async (e) => {
  e.preventDefault();
  const msg = $("#form-msg");
  if (!serveurOk) {
    msg.textContent = "> Publication impossible : le site doit être ouvert depuis l'hébergement en ligne (PHP).";
    msg.className = "form-msg mono err";
    return;
  }
  const donnees = new FormData(e.target);
  donnees.append("action", "creer");
  $("#btn-publier").disabled = true;
  msg.textContent = "> Transmission en cours…";
  msg.className = "form-msg mono";
  try {
    const { rapport } = await envoyer(donnees);
    e.target.reset();
    $("#redaction").close();
    await charger();
    ouvrirRapport(rapport.reference);
  } catch (err) {
    msg.textContent = "> " + err.message;
    msg.className = "form-msg mono err";
  } finally {
    $("#btn-publier").disabled = false;
  }
});

// suppression (formulaire dans la fenêtre de lecture)
$("#doc").addEventListener("submit", async (e) => {
  if (!e.target.matches(".admin-form")) return;
  e.preventDefault();
  const msg = e.target.querySelector(".form-msg");
  const donnees = new FormData(e.target);
  donnees.append("action", "supprimer");
  donnees.append("reference", e.target.dataset.ref);
  try {
    await envoyer(donnees);
    $("#lecture").close();
    await charger();
  } catch (err) {
    msg.textContent = "> " + err.message;
    msg.className = "form-msg mono err";
  }
});

// ---------- Événements ----------
$("#liste").addEventListener("click", (e) => {
  const ligne = e.target.closest("tr[data-ref]");
  if (ligne) ouvrirRapport(ligne.dataset.ref);
});
$("#liste").addEventListener("keydown", (e) => {
  const ligne = e.target.closest("tr[data-ref]");
  if (ligne && (e.key === "Enter" || e.key === " ")) { e.preventDefault(); ouvrirRapport(ligne.dataset.ref); }
});

$("#btn-nouveau").addEventListener("click", () => {
  $("#form-msg").textContent = serveurOk ? "" : "> Mode lecture seule : la publication ne marche que sur le site en ligne.";
  $("#form-msg").className = "form-msg mono" + (serveurOk ? "" : " err");
  $("#redaction").showModal();
});

// boutons ✕ / Annuler + clic en dehors de la fenêtre
document.querySelectorAll(".doc-dialog").forEach((dialog) => {
  dialog.addEventListener("click", (e) => {
    if (e.target === dialog || e.target.closest("[data-fermer]")) dialog.close();
  });
});

$("#recherche").addEventListener("input", afficherListe);

document.querySelectorAll("#filtres .chip").forEach((chip) => {
  chip.addEventListener("click", () => {
    $("#filtres .chip.active").classList.remove("active");
    chip.classList.add("active");
    filtre = chip.dataset.filter;
    afficherListe();
  });
});

// menu mobile
const burger = $(".burger");
const menu = $(".menu");
burger.addEventListener("click", () => {
  const open = menu.classList.toggle("open");
  burger.setAttribute("aria-expanded", open);
});

charger();
