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
}

function configureHeader(header, page) {
  const routes = {
    home: { base: "", current: "" },
    gallery: { base: "../", current: "gallery" },
    reports: { base: "../", current: "reports" },
    tracking: { base: "../", current: "" },
  };
  const route = routes[page];
  if (!route) throw new Error(`Unknown shared header page: ${page}`);

  const home = `${route.base}index.html`;
  const links = {
    home: `${home}#top`,
    mission: `${home}#mission`,
    crew: `${home}#equipage`,
    transmissions: `${home}#transmissions`,
    gallery: `${route.base}galerie/galerie.html`,
    about: `${home}#a-propos`,
    reports: `${route.base}missions/missions.html`,
    eva: `${route.base}carte-de-suivi/carte.html`,
  };
  Object.entries(links).forEach(([key, href]) => {
    const link = header.querySelector(`[data-header-link="${key}"]`);
    if (!link) throw new Error(`Shared header is missing its ${key} link.`);
    link.setAttribute("href", href);
  });

  const logo = header.querySelector("[data-header-logo]");
  if (!logo) throw new Error("Shared header is missing its logo.");
  logo.setAttribute("src", `${route.base}assets/logo.png`);

  if (route.current) {
    header.querySelector(`[data-header-link="${route.current}"]`).setAttribute("aria-current", "page");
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
    slot.replaceChildren(header);
    bindMenu(slot);
  } catch (error) {
    console.error("Unable to load the shared site header.", error);
    slot.textContent = "La navigation est momentanément indisponible.";
  }
}

document.querySelectorAll("[data-site-header]").forEach(loadHeader);
