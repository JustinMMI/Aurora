// Veille / dernière alerte
// 1. Un bandeau fin en haut de chaque page qui charge ce script (statut du signal + lien).
// 2. Une section détaillée si la page contient <section data-veille> (accueil).
//
// Réglages sur la balise <script> :
//   data-api   : chemin vers rapports.php depuis la page
//   data-lien  : où mène le bandeau (section veille ou page des rapports)
//   data-rapports : lien « Voir les rapports » de la section détaillée
// Le texte vient de l'API : tant qu'une alerte est « confidentielle », seule la version censurée est envoyée.
// La passer en « public » (fiche du rapport, avec le code) met tout le site à jour.
(() => {
  const script = document.currentScript;
  const API = script?.dataset.api || "missions/rapports.php";
  const LIEN = script?.dataset.lien || "index.html#veille";
  const RAPPORTS = script?.dataset.rapports || "missions/missions.html";
  const ACTUALISATION = 60 * 1000; // on revérifie toutes les minutes

  const section = document.querySelector("[data-veille]");
  const esc = (t) => String(t ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
  const quand = (iso) => {
    const d = new Date(iso);
    return isNaN(d) ? "—" : d.toLocaleString("fr-FR", { day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit", timeZone: "UTC" }) + " UTC";
  };
  const court = (t, n) => (t.length > n ? t.slice(0, n - 1).trimEnd() + "…" : t);
  const onde = Array.from({ length: 28 }, (_, i) => `<span style="--i:${i}"></span>`).join("");

  // ---------- Bandeau (toutes les pages) ----------
  const bandeau = document.createElement("a");
  bandeau.className = "veille-bandeau";
  bandeau.href = LIEN;
  bandeau.setAttribute("aria-live", "polite");
  const ancre = document.querySelector("[data-site-header]");
  if (ancre) ancre.before(bandeau); else document.body.prepend(bandeau);

  // État commun aux deux affichages
  function etat(alerte) {
    if (!alerte) return { etat: "calme", niveau: "public", statut: "AUCUN SIGNAL ANORMAL · VEILLE ACTIVE" };
    const enCours = alerte.statut !== "Résolu";
    return {
      etat: enCours ? "alerte" : "stable",
      niveau: alerte.niveau === "public" ? "public" : "confidentiel",
      statut: enCours ? "SIGNAL ANORMAL DÉTECTÉ · ANALYSE EN COURS" : "SIGNAL STABILISÉ · SITUATION MAÎTRISÉE",
    };
  }

  function rendreBandeau(alerte) {
    const e = etat(alerte);
    // Une alerte rendue publique n'a plus sa place dans le ruban : on le retire
    bandeau.hidden = !!alerte && e.niveau === "public";
    bandeau.dataset.etat = e.etat;
    bandeau.dataset.niveau = e.niveau;
    bandeau.innerHTML = `
      <span class="veille-pulse" aria-hidden="true"></span>
      <span class="mono vb-label">DERNIÈRE ALERTE</span>
      <span class="mono vb-statut">${e.statut}</span>
      ${alerte ? `<span class="vb-titre">${esc(alerte.titre)}</span>
      <span class="veille-badge mono">${e.niveau === "public" ? "PUBLIC" : "CONFIDENTIEL"}</span>` : ""}
      <span class="mono vb-voir" aria-hidden="true">→</span>`;
  }

  // ---------- Section détaillée (accueil) ----------
  function rendreSection(alerte) {
    if (!section) return;
    const e = etat(alerte);
    section.dataset.etat = e.etat;
    section.dataset.niveau = e.niveau;

    if (!alerte) {
      section.innerHTML = `
        <div class="veille-head">
          <span class="veille-pulse" aria-hidden="true"></span>
          <p class="mono veille-label">VEILLE CCA // DERNIÈRE ALERTE</p>
        </div>
        <div class="veille-body">
          <div class="veille-info">
            <p class="mono veille-statut">${e.statut}</p>
            <p class="veille-texte">Les antennes du CCA surveillent en continu les transmissions de l'Odyssey IV.</p>
          </div>
          <div class="veille-onde" aria-hidden="true">${onde}</div>
        </div>`;
      return;
    }

    const confidentiel = e.niveau === "confidentiel";
    const enCours = e.etat === "alerte";
    const majs = (alerte.historique || []).slice().reverse().slice(0, 4);
    const texte = confidentiel
      ? "Informations classifiées. Le CCA communiquera dès la levée de la confidentialité."
      : court(alerte.description || "", 280);

    section.innerHTML = `
      <div class="veille-head">
        <span class="veille-pulse" aria-hidden="true"></span>
        <p class="mono veille-label">VEILLE CCA // DERNIÈRE ALERTE</p>
        <span class="veille-badge mono">${confidentiel ? "CONFIDENTIEL" : "PUBLIC"}</span>
      </div>
      <div class="veille-body">
        <div class="veille-info">
          <p class="mono veille-statut">${e.statut}</p>
          <h2 class="veille-titre">${esc(alerte.titre)}</h2>
          <p class="veille-texte">${esc(texte)}</p>
          <p class="mono veille-meta">${esc(alerte.reference)} · DÉTECTÉ LE ${quand(alerte.date)}</p>
          <div class="veille-onde" aria-hidden="true">${onde}</div>
        </div>
        <div class="veille-majs">
          <h3 class="mono">Mises à jour</h3>
          <ol>
            ${majs.map((h) => `<li><span class="mono">${quand(h.date)}</span>${esc(h.note)}</li>`).join("")}
            ${enCours ? `<li class="a-venir"><span class="mono">À VENIR</span>Prochaine mise à jour en attente de confirmation…</li>` : ""}
          </ol>
          <a class="btn btn-sm btn-ghost" href="${esc(RAPPORTS)}">Voir les rapports</a>
          ${boutons(alerte, confidentiel)}
        </div>
      </div>`;
  }

  // ---------- Boutons public / confidentiel (seulement si le code a été saisi sur la page Rapports) ----------
  const codeAcces = () => { try { return sessionStorage.getItem("cca-code") || ""; } catch { return ""; } };
  function boutons(alerte, confidentiel) {
    if (!codeAcces()) return "";
    return `
      <div class="veille-admin">
        <button class="btn btn-sm ${confidentiel ? "" : "btn-ghost"}" type="button" data-veille-niveau="public" data-ref="${esc(alerte.reference)}" ${confidentiel ? "" : "disabled"}>Passer en public</button>
        <button class="btn btn-sm ${confidentiel ? "btn-ghost" : ""}" type="button" data-veille-niveau="confidentiel" data-ref="${esc(alerte.reference)}" ${confidentiel ? "disabled" : ""}>Passer en confidentiel</button>
        <p class="form-msg mono"></p>
      </div>`;
  }
  section?.addEventListener("click", async (e) => {
    const b = e.target.closest("[data-veille-niveau]");
    if (!b) return;
    const msg = section.querySelector(".veille-admin .form-msg");
    const donnees = new FormData();
    donnees.append("action", "niveau");
    donnees.append("reference", b.dataset.ref);
    donnees.append("niveau", b.dataset.veilleNiveau);
    donnees.append("code", codeAcces());
    section.querySelectorAll("[data-veille-niveau]").forEach((x) => (x.disabled = true));
    try {
      const rep = await fetch(API, { method: "POST", body: donnees });
      const json = await rep.json().catch(() => ({}));
      if (rep.status === 403) { try { sessionStorage.removeItem("cca-code"); } catch {} }
      if (!rep.ok) throw new Error(json.erreur || "Erreur serveur.");
      // Passée en public : on envoie vers la fiche du rapport
      if (b.dataset.veilleNiveau === "public") {
        location.href = RAPPORTS + "#" + encodeURIComponent(b.dataset.ref);
        return;
      }
      await actualiser();
    } catch (err) {
      if (msg) { msg.textContent = "> " + err.message; msg.className = "form-msg mono err"; }
      section.querySelectorAll("[data-veille-niveau]").forEach((x) => (x.disabled = false));
    }
  });

  let dejaRendu = false;
  async function actualiser() {
    try {
      const rep = await fetch(API, { cache: "no-store" });
      if (!rep.ok) throw new Error(rep.status);
      const rapports = await rep.json();
      const alertes = (Array.isArray(rapports) ? rapports : []).filter((r) => r.alerte);
      alertes.sort((a, b) => new Date(b.date) - new Date(a.date));
      rendreBandeau(alertes[0]);
      rendreSection(alertes[0]);
      dejaRendu = true;
    } catch {
      if (!dejaRendu) { rendreBandeau(null); rendreSection(null); }
    }
  }

  actualiser();
  setInterval(actualiser, ACTUALISATION);
  // La page des rapports prévient quand le niveau d'une alerte change
  addEventListener("veille:actualiser", actualiser);
})();
