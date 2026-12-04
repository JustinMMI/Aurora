function closeMenu(header) {
  const burger = header.querySelector(".burger");
  const menu = header.querySelector(".menu");
  menu.classList.remove("open");
  burger.setAttribute("aria-expanded", "false");
}

function bindMenu(header) {
  const burger = header.querySelector(".burger");
  const menu = header.querySelector(".menu");
  if (!burger || !menu) throw new Error("Shared header is missing its menu controls.");

  burger.addEventListener("click", () => {
    const open = menu.classList.toggle("open");
    burger.setAttribute("aria-expanded", String(open));
  });
  menu.querySelectorAll("a").forEach((link) => {
    link.addEventListener("click", () => closeMenu(header));
  });
  bindAdminAuth(header);
}

function bindAdminAuth(header) {
  const button = header.querySelector("[data-admin-auth]");
  const dialog = header.querySelector("[data-auth-dialog]");
  const form = header.querySelector("[data-auth-form]");
  const message = header.querySelector("[data-auth-message]");
  const codeInput = header.querySelector("#shared-auth-code");
  const submit = header.querySelector("[data-auth-submit]");
  const localHosts = new Set(["localhost", "127.0.0.1", "::1"]);
  const localMode = localHosts.has(window.location.hostname.toLowerCase().replace(/^\[|\]$/g, ""));
  const codeKey = "cca-code";
  const refresh = () => {
    button.textContent = sessionStorage.getItem(codeKey) ? "Cellule connectée · Quitter" : "Accès cellule";
    button.setAttribute("aria-label", sessionStorage.getItem(codeKey) ? "Déconnecter l’accès cellule" : "Se connecter aux panneaux administratifs");
  };
  const openLogin = () => {
    form.reset();message.textContent=localMode?"Mode local : utilise le code local de développement.":"";message.classList.remove("is-error");dialog.showModal();codeInput.focus();
  };
  refresh();
  button.addEventListener("click", () => {
    if (sessionStorage.getItem(codeKey)) {
      sessionStorage.removeItem(codeKey);
      sessionStorage.removeItem("nova-access");
      refresh();
      window.dispatchEvent(new CustomEvent("cca:auth-changed", { detail: { code: "" } }));
      return;
    }
    openLogin();
  });
  window.addEventListener("cca:request-auth", openLogin);
  // On sort le bouton du menu pour le placer en bas à gauche de l'écran (voir style.css)
  document.body.appendChild(button);
  form.addEventListener("submit", async (event) => {
    event.preventDefault();
    const code=codeInput.value.trim();if(!code)return;
    submit.disabled=true;message.textContent="Vérification du code…";message.classList.remove("is-error");
    try {
      if(localMode&&code==="local"){
        sessionStorage.setItem(codeKey,code);refresh();dialog.close();
        window.dispatchEvent(new CustomEvent("cca:auth-changed",{detail:{code}}));return;
      }
      const response = await fetch(`${header.dataset.authEndpoint || "../auth.php"}`, {
        method: "POST",
        headers: { "Content-Type": "application/x-www-form-urlencoded;charset=UTF-8" },
        body: new URLSearchParams({ code: code.trim() }),
        cache: "no-store",
      });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error || "Code d’accès incorrect.");
      sessionStorage.setItem(codeKey, code.trim());
      refresh();
      dialog.close();
      window.dispatchEvent(new CustomEvent("cca:auth-changed", { detail: { code: code.trim() } }));
    } catch (error) {
      message.textContent=error.message||"La vérification du code a échoué.";message.classList.add("is-error");codeInput.focus();
    } finally { submit.disabled=false; }
  });
  header.querySelectorAll("[data-auth-close],[data-auth-cancel]").forEach(control=>control.addEventListener("click",()=>dialog.close()));
  dialog.addEventListener("click",event=>{if(event.target===dialog)dialog.close();});
}

function configureHeader(header, page) {
  const routes = {
    home: { base: "", current: "" },
    gallery: { base: "../", current: "gallery" },
    reports: { base: "../", current: "reports" },
    tracking: { base: "../", current: "" },
    discovery: { base: "../", current: "discovery" },
    crisis: { base: "../", current: "crisis" },
    dashboard: { base: "../", current: "dashboard" },
    decoder: { base: "../", current: "decoder" },
  };
  const route = routes[page];
  if (!route) throw new Error(`Unknown shared header page: ${page}`);
  header.dataset.authEndpoint = `${route.base}auth.php`;

  const home = `${route.base}index.html`;
  const links = {
    home,
    mission: `${home}#mission`,
    crew: `${home}#equipage`,
    transmissions: `${home}#transmissions`,
    gallery: `${route.base}galerie/galerie.html`,
    about: `${home}#a-propos`,
    reports: `${route.base}missions/missions.html`,
    eva: `${route.base}carte-de-suivi/carte.html`,
    discovery: `${route.base}decouverte/decouverte.html`,
    crisis: `${route.base}urgence/urgence.html`,
    dashboard: `${route.base}tableau-de-bord/tableau.html`,
    decoder: `${route.base}decodeur/decodeur.html`,
  };
  Object.entries(links).forEach(([key, href]) => {
    const link = header.querySelector(`[data-header-link="${key}"]`);
    if (link) link.setAttribute("href", href);
  });

  const logo = header.querySelector("[data-header-logo]");
  if (!logo) throw new Error("Shared header is missing its logo.");
  logo.setAttribute("src", `${route.base}assets/logo.png`);

  if (route.current) {
    header.querySelector(`[data-header-link="${route.current}"]`)?.setAttribute("aria-current", "page");
  }
}

async function loadHeader(slot) {
  try {
    const page = slot.dataset.page;
    const endpoint = slot.dataset.endpoint;
    if (!page || !endpoint) throw new Error("Shared header configuration is missing.");

    const response = await fetch(endpoint, { cache: "no-store" });
    if (!response.ok) throw new Error(`Header request failed (${response.status}).`);

    const markup = await response.text();
    const fragment = document.createElement("template");
    fragment.innerHTML = markup;
    const header = fragment.content.querySelector("header.nav");
    if (!header) throw new Error("Shared header response is invalid.");

    configureHeader(header, page);
    slot.dataset.authEndpoint = header.dataset.authEndpoint;
    slot.replaceChildren(header);
    bindMenu(slot);
  } catch (error) {
    console.error("Unable to load the shared site header.", error);
    slot.textContent = "La navigation est momentanément indisponible.";
  }
}

document.querySelectorAll("[data-site-header]").forEach(loadHeader);
