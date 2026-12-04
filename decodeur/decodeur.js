/* Décodeur du signal — secteur 7
   Signal simulé : un motif de 143 impulsions répété toutes les 4,7 s. */
(() => {
  "use strict";

  const PERIODE = 4.7;
  const LARGEUR = 13;
  const MOTIF = [
    "......#......",
    ".............",
    ".#.........#.",
    "......#......",
    ".....###.....",
    "....#####....",
    ".....###.....",
    "......#......",
    ".#.........#.",
    ".............",
    "......#......",
  ];
  const BITS = MOTIF.join("").split("").map((c) => (c === "#" ? 1 : 0));
  const CENTRE = new Set();
  MOTIF.forEach((ligne, y) => ligne.split("").forEach((c, x) => {
    if (c === "#" && y >= 3 && y <= 7) CENTRE.add(y * LARGEUR + x);
  }));
  const MESSAGE = "Six présences… autour de nous ?";
  const reduit = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  const $ = (s) => document.querySelector(s);
  const css = (nom) => getComputedStyle(document.documentElement).getPropertyValue(nom).trim();
  const CYAN = css("--primary") || "#86fff6";
  const ROSE = css("--accent") || "#ffc8ff";
  const fr = (n, d = 2) => n.toFixed(d).replace(".", ",");

  /* ---------- Canvas utilitaire ---------- */
  function preparer(canvas) {
    const ratio = window.devicePixelRatio || 1;
    const r = canvas.getBoundingClientRect();
    canvas.width = Math.max(1, Math.round(r.width * ratio));
    canvas.height = Math.max(1, Math.round(r.height * ratio));
    const c = canvas.getContext("2d");
    c.setTransform(ratio, 0, 0, ratio, 0, 0);
    return { c, w: r.width, h: r.height };
  }
  function quadrillage(c, w, h) {
    c.clearRect(0, 0, w, h);
    c.strokeStyle = "rgba(134,255,246,.07)";
    c.lineWidth = 1;
    for (let x = 0; x < w; x += 40) { c.beginPath(); c.moveTo(x + .5, 0); c.lineTo(x + .5, h); c.stroke(); }
    for (let y = 0; y < h; y += 40) { c.beginPath(); c.moveTo(0, y + .5); c.lineTo(w, y + .5); c.stroke(); }
  }

  /* Bruit pseudo-aléatoire reproductible */
  let graine = 548;
  const alea = () => { graine = (graine * 16807) % 2147483647; return graine / 2147483647; };
  const gauss = () => { let s = 0; for (let i = 0; i < 6; i++) s += alea(); return s - 3; };

  /* Forme d'une salve : enveloppe de 143 impulsions compressées dans ~1,2 s */
  function salve(phase) {
    const debut = 0.35, duree = 1.25;
    if (phase < debut || phase > debut + duree) return 0;
    const t = (phase - debut) / duree;
    const i = Math.min(BITS.length - 1, Math.floor(t * BITS.length));
    const local = t * BITS.length - i;
    const largeur = BITS[i] ? 0.75 : 0.3;
    return local < largeur ? (BITS[i] ? 1 : 0.7) : 0;
  }
  function enveloppe(phase) {
    // Profil lissé utilisé pour la superposition (étape 2)
    const pic = (centre, l, a) => a * Math.exp(-((phase - centre) ** 2) / (2 * l * l));
    return pic(0.6, 0.12, 1) + pic(1.0, 0.08, 0.7) + pic(1.35, 0.15, 0.85) + pic(2.6, 0.25, 0.25);
  }

  /* ---------- Étape 1 : flux en direct + rythmes ---------- */
  const flux = $("#flux");
  let fluxCtx = preparer(flux);
  const debutFlux = performance.now();
  let fluxActif = true;
  function dessinerFlux(now) {
    if (!fluxActif) return;
    const { c, w, h } = fluxCtx;
    quadrillage(c, w, h);
    const fenetre = 14; // secondes visibles
    const t0 = (now - debutFlux) / 1000;
    c.beginPath();
    for (let x = 0; x <= w; x += 1.5) {
      const t = t0 - fenetre + (x / w) * fenetre;
      const phase = ((t % PERIODE) + PERIODE) % PERIODE;
      const bruit = (Math.sin(t * 91.7) * Math.sin(t * 13.3 + 1) + Math.sin(t * 57.1) * 0.6) * 0.16;
      const v = salve(phase) * 0.8 + bruit;
      const y = h / 2 - v * h * 0.38;
      x ? c.lineTo(x, y) : c.moveTo(x, y);
    }
    c.strokeStyle = CYAN; c.lineWidth = 1.6; c.shadowColor = CYAN; c.shadowBlur = 8; c.stroke(); c.shadowBlur = 0;
    // Graduation des répétitions
    c.fillStyle = "rgba(255,200,255,.75)"; c.font = "10px JetBrains Mono, monospace";
    for (let k = Math.floor((t0 - fenetre) / PERIODE); k <= t0 / PERIODE; k++) {
      const x = ((k * PERIODE + 0.35 - (t0 - fenetre)) / fenetre) * w;
      if (x > 0 && x < w - 40) { c.fillRect(x, h - 14, 1, 8); c.fillText("+4,7 s", x + 4, h - 7); }
    }
    requestAnimationFrame(dessinerFlux);
  }
  requestAnimationFrame(dessinerFlux);

  function animerPiste(el, duree) {
    if (reduit) return;
    el.animate([{ left: "-8%" }, { left: "100%" }], { duration: duree * 1000, iterations: Infinity, easing: "linear" });
  }
  animerPiste($("#pulse-lent"), 47);
  animerPiste($("#pulse-rapide"), PERIODE);

  /* ---------- Étape 2 : superposition ---------- */
  const FREQ = 40, REPET = 40;
  const signal = new Float32Array(Math.round(REPET * PERIODE * FREQ));
  for (let i = 0; i < signal.length; i++) {
    const t = i / FREQ;
    signal[i] = enveloppe(t % PERIODE) + gauss() * 0.7;
  }
  const BINS = 120;
  function replier(p) {
    const somme = new Float32Array(BINS), nb = new Uint16Array(BINS);
    for (let i = 0; i < signal.length; i++) {
      const b = Math.floor((((i / FREQ) % p) / p) * BINS);
      somme[b] += signal[i]; nb[b]++;
    }
    let min = Infinity, max = -Infinity;
    const prof = Array.from(somme, (s, b) => { const v = nb[b] ? s / nb[b] : 0; min = Math.min(min, v); max = Math.max(max, v); return v; });
    const lisse = prof.map((v, b) => (prof[(b + BINS - 1) % BINS] + 2 * v + prof[(b + 1) % BINS]) / 4);
    min = Math.min(...lisse); max = Math.max(...lisse);
    return { prof: lisse, amplitude: max - min };
  }
  const reference = replier(PERIODE).amplitude;
  const plancher = replier(6.3).amplitude;

  const profil = $("#profil");
  let profilCtx = null;
  const curseur = $("#periode");
  let verrouille = false;

  function majProfil() {
    if (!profilCtx) profilCtx = preparer(profil);
    let p = parseFloat(curseur.value);
    if (Math.abs(p - PERIODE) < 0.025) { p = PERIODE; curseur.value = PERIODE; }
    const { prof, amplitude } = replier(p);
    const nettete = Math.max(0, Math.min(1, (amplitude - plancher) / (reference - plancher)));
    const { c, w, h } = profilCtx;
    quadrillage(c, w, h);
    c.beginPath();
    prof.forEach((v, b) => {
      const x = (b / (BINS - 1)) * w;
      const y = h * 0.82 - (v / 1.1) * h * 0.65;
      b ? c.lineTo(x, y) : c.moveTo(x, y);
    });
    const couleur = nettete > 0.92 ? ROSE : CYAN;
    c.strokeStyle = couleur; c.lineWidth = 2; c.shadowColor = couleur; c.shadowBlur = 10 * nettete; c.stroke(); c.shadowBlur = 0;

    $("#periode-valeur").textContent = `${fr(p)} s`;
    $("#nettete").style.width = `${Math.round(nettete * 100)}%`;
    $("#nettete-label").textContent = `NETTETÉ ${Math.round(nettete * 100)} %`;

    const retour = $("#retour-2");
    const ecart = Math.abs(p - PERIODE);
    if (ecart < 0.001) {
      retour.textContent = "Synchronisation obtenue : 4,70 s. Le motif ressort nettement du bruit.";
      retour.classList.add("is-ok");
      $("#valider-2").disabled = false;
    } else {
      retour.classList.remove("is-ok");
      $("#valider-2").disabled = true;
      retour.textContent = nettete > 0.5 ? "Très proche… affinez doucement." : nettete > 0.2 ? "Quelque chose se dessine." : "Le profil reste brouillé : les répétitions ne se superposent pas.";
    }
  }
  curseur.addEventListener("input", () => { if (!verrouille) majProfil(); });

  /* ---------- Étape 3 : transcription ---------- */
  const impulsions = $("#impulsions");
  let impCtx = null, index = 0, minuterie = null, pas = 45;

  function dessinerImpulsions() {
    if (!impCtx) impCtx = preparer(impulsions);
    const { c, w, h } = impCtx;
    quadrillage(c, w, h);
    const visibles = 40, l = w / visibles;
    const debut = Math.max(0, index - visibles);
    for (let k = debut; k < index; k++) {
      const x = (k - debut) * l + l * 0.2;
      const long = BITS[k] === 1;
      c.fillStyle = long ? ROSE : CYAN;
      c.shadowColor = c.fillStyle; c.shadowBlur = k === index - 1 ? 14 : 4;
      c.fillRect(x, h * 0.3, long ? l * 0.62 : l * 0.2, h * 0.4);
    }
    c.shadowBlur = 0;
  }
  function majBits() {
    const txt = BITS.slice(0, index).join("");
    $("#bits").innerHTML = txt.slice(0, -1) + (txt ? `<b>${txt.slice(-1)}</b>` : "");
    $("#compteur").textContent = `${index} / ${BITS.length} IMPULSIONS`;
  }
  function finTranscription() {
    clearInterval(minuterie); minuterie = null;
    index = BITS.length; dessinerImpulsions(); majBits();
    $("#accelerer").hidden = true;
    $("#transcrire").hidden = true;
    $("#faits-3").hidden = false;
    $("#valider-3").hidden = false;
  }
  function tic() {
    index++;
    dessinerImpulsions(); majBits();
    if (index >= BITS.length) finTranscription();
  }
  $("#transcrire").addEventListener("click", () => {
    if (minuterie) return;
    if (reduit) return finTranscription();
    $("#transcrire").disabled = true;
    $("#accelerer").hidden = false;
    minuterie = setInterval(tic, pas);
  });
  $("#accelerer").addEventListener("click", () => {
    clearInterval(minuterie); pas = 6; minuterie = setInterval(tic, pas);
    $("#accelerer").hidden = true;
  });

  /* ---------- Étape 4 : grille ---------- */
  function remplirGrille(el, cols, opts = {}) {
    el.style.setProperty("--cols", cols);
    el.innerHTML = "";
    const lignes = Math.ceil(BITS.length / cols);
    for (let k = 0; k < cols * lignes; k++) {
      const i = document.createElement("i");
      i.style.setProperty("--d", k);
      if (k < BITS.length && BITS[k]) {
        i.className = "on" + (opts.centre && CENTRE.has(k) ? " centre" : "");
      }
      if (k >= BITS.length) i.style.opacity = ".2";
      el.appendChild(i);
    }
  }
  const grille = $("#grille");
  document.querySelectorAll("[data-largeur]").forEach((bouton) => {
    bouton.addEventListener("click", () => {
      const cols = Number(bouton.dataset.largeur);
      document.querySelectorAll("[data-largeur]").forEach((b) => { b.classList.toggle("active", b === bouton); b.setAttribute("aria-pressed", String(b === bouton)); });
      remplirGrille(grille, cols);
      const lignes = Math.ceil(BITS.length / cols);
      $("#grille-titre").textContent = `LARGEUR ${cols} × ${lignes}`;
      const retour = $("#retour-4");
      const ok = cols === LARGEUR;
      grille.classList.toggle("is-lisible", ok);
      retour.classList.toggle("is-ok", ok);
      if (ok) {
        $("#grille-etat").textContent = "STRUCTURE DÉTECTÉE";
        retour.textContent = "13 × 11 : une forme symétrique apparaît. Ce n'est plus du hasard apparent.";
        $("#valider-4").hidden = false;
      } else {
        bouton.classList.add("is-faux");
        $("#grille-etat").textContent = "AUCUNE STRUCTURE";
        retour.textContent = BITS.length % cols
          ? `143 ne se divise pas par ${cols} : la dernière ligne reste incomplète.`
          : `143 se divise bien par ${cols}, mais aucune forme cohérente n'apparaît.`;
        $("#valider-4").hidden = true;
      }
    });
  });

  /* ---------- Étape 5 : révélation ---------- */
  let machine = null;
  function reveler() {
    remplirGrille($("#grille-finale"), LARGEUR, { centre: true });
    const cible = $("#message-final");
    cible.textContent = ""; cible.classList.remove("is-fini");
    clearInterval(machine);
    if (reduit) { cible.textContent = MESSAGE; cible.classList.add("is-fini"); return; }
    let n = 0;
    setTimeout(() => {
      machine = setInterval(() => {
        cible.textContent = MESSAGE.slice(0, ++n);
        if (n >= MESSAGE.length) { clearInterval(machine); setTimeout(() => cible.classList.add("is-fini"), 1600); }
      }, 85);
    }, 900);
  }

  /* ---------- Navigation entre étapes ---------- */
  function ouvrir(n) {
    document.querySelectorAll("[data-etape]").forEach((s) => {
      const k = Number(s.dataset.etape);
      if (k < n) { s.classList.add("is-done"); }
      if (k === n) { s.hidden = false; s.classList.remove("is-done"); }
    });
    document.querySelectorAll("[data-rail]").forEach((li) => {
      const k = Number(li.dataset.rail);
      li.classList.toggle("is-done", k < n);
      li.classList.toggle("is-current", k === n);
    });
    if (n === 2) { profilCtx = null; requestAnimationFrame(majProfil); }
    if (n === 3) { impCtx = null; requestAnimationFrame(dessinerImpulsions); }
    if (n === 5) reveler();
    const cible = document.getElementById(`etape-${n}`);
    requestAnimationFrame(() => cible.scrollIntoView({ behavior: reduit ? "auto" : "smooth", block: "start" }));
  }
  document.querySelectorAll("[data-suivant]").forEach((b) => {
    b.addEventListener("click", () => {
      const n = Number(b.dataset.suivant);
      if (n === 3) {
        verrouille = true;
        curseur.value = PERIODE; majProfil(); curseur.disabled = true;
      }
      ouvrir(n);
    });
  });

  $("#recommencer").addEventListener("click", () => {
    clearInterval(minuterie); clearInterval(machine);
    minuterie = null; index = 0; pas = 45; verrouille = false;
    curseur.disabled = false; curseur.value = 6.3;
    $("#transcrire").disabled = false; $("#transcrire").hidden = false;
    $("#accelerer").hidden = true;
    ["#faits-3", "#valider-3", "#valider-4"].forEach((s) => { $(s).hidden = true; });
    $("#valider-2").disabled = true;
    $("#bits").textContent = ""; $("#compteur").textContent = `0 / ${BITS.length} IMPULSIONS`;
    grille.innerHTML = ""; grille.classList.remove("is-lisible");
    $("#grille-titre").textContent = "LARGEUR —"; $("#grille-etat").textContent = "EN ATTENTE";
    $("#retour-4").textContent = "Choisissez une largeur."; $("#retour-4").classList.remove("is-ok");
    document.querySelectorAll("[data-largeur]").forEach((b) => b.classList.remove("active", "is-faux"));
    document.querySelectorAll("[data-etape]").forEach((s) => {
      const k = Number(s.dataset.etape);
      s.classList.remove("is-done");
      s.hidden = k !== 1;
    });
    ouvrir(1);
  });

  /* ---------- Redimensionnement ---------- */
  let attente;
  window.addEventListener("resize", () => {
    clearTimeout(attente);
    attente = setTimeout(() => {
      fluxCtx = preparer(flux);
      if (!$("#etape-2").hidden) { profilCtx = null; majProfil(); }
      if (!$("#etape-3").hidden) { impCtx = null; dessinerImpulsions(); }
    }, 150);
  });
  document.addEventListener("visibilitychange", () => {
    if (document.hidden) { fluxActif = false; }
    else if (!fluxActif) { fluxActif = true; requestAnimationFrame(dessinerFlux); }
  });
})();
