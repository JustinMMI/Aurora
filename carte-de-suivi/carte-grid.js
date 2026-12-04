import { defineHex, Grid, rectangle } from 'honeycomb-grid';

const mainMap = document.querySelector('#eva-map');
const adminMap = document.querySelector('#admin-map');

if (mainMap && adminMap) {
  const namespace = 'http://www.w3.org/2000/svg';
  const hexType = defineHex({ dimensions: 43 });
  const hexes = Array.from(new Grid(hexType, rectangle({ width: 12, height: 12 })));
  const tiles = new Map();
  const mainTiles = new Map();
  const adminTiles = new Map();
  const mapWidth = 960;
  const mapHeight = 800;
  const corners = hexes.flatMap((hex) => hex.corners);
  const minX = Math.min(...corners.map((point) => point.x));
  const maxX = Math.max(...corners.map((point) => point.x));
  const minY = Math.min(...corners.map((point) => point.y));
  const maxY = Math.max(...corners.map((point) => point.y));
  const offsetX = (mapWidth - (maxX - minX)) / 2 - minX;
  const offsetY = (mapHeight - (maxY - minY)) / 2 - minY;
  const localHosts = new Set(['localhost', '127.0.0.1', '::1']);
  const hostname = window.location.hostname.toLowerCase().replace(/^\[|\]$/g, '');
  const localMode = localHosts.has(hostname);
  const localStorageKey = 'aurora-eva-state-v1';

  const mainHexLayer = document.querySelector('#hex-layer');
  const adminHexLayer = document.querySelector('#admin-hex-layer');
  const mainRouteLayer = document.querySelector('#route-layer');
  const adminRouteLayer = document.querySelector('#admin-route-layer');
  const mainMarkerLayer = document.querySelector('#marker-layer');
  const adminMarkerLayer = document.querySelector('#admin-marker-layer');
  const status = document.querySelector('#eva-status');
  const mapCoordsValue = document.querySelector('#map-coords-value');
  const editorCoords = document.querySelector('#editor-coords');
  const adminDialog = document.querySelector('#admin-dialog');
  const accessDialog = document.querySelector('#access-dialog');
  const accessForm = document.querySelector('#access-form');
  const accessInput = document.querySelector('#access-code');
  const accessMessage = document.querySelector('#access-message');
  const routeEditor = document.querySelector('#route-editor');
  const positionEditor = document.querySelector('#position-editor');
  const routeMessage = document.querySelector('#route-message');
  const positionMessage = document.querySelector('#position-message');
  const saveRouteButton = document.querySelector('#save-route');
  const savePositionOnlyButton = document.querySelector('#save-position-only');
  const showPositionFormButton = document.querySelector('#show-position-form');
  const resetMissionButton = document.querySelector('#reset-mission');
  const resetConfirmation = document.querySelector('#reset-confirmation');
  const cancelResetButton = document.querySelector('#cancel-reset');
  const confirmResetButton = document.querySelector('#confirm-reset');
  const resetMessage = document.querySelector('#reset-message');
  const positionForm = document.querySelector('#position-form');
  const positionDate = document.querySelector('#position-date');
  const positionTime = document.querySelector('#position-time');
  const positionTitle = document.querySelector('#position-title');
  const positionIssuer = document.querySelector('#position-issuer');
  const positionText = document.querySelector('#position-text');
  const feedList = document.querySelector('#eva-feed-list');
  const feedEmpty = document.querySelector('#feed-empty');

  let state = defaultState();
  let draftRoute = [];
  let selectedPosition = null;
  let unlocked = false;
  let accessCode = '';

  function defaultState() {
    return {
      status: 'preparation',
      started_at: null,
      finished_at: null,
      position: null,
      route: [],
      events: [],
    };
  }

  function key(q, r) {
    return `${q},${r}`;
  }

  function displayCoordinates(q, r) {
    return { x: q + Math.floor(r / 2) + 1, y: r + 1 };
  }

  function svgNode(name, attributes = {}) {
    const element = document.createElementNS(namespace, name);
    for (const [attribute, value] of Object.entries(attributes)) {
      element.setAttribute(attribute, String(value));
    }
    return element;
  }

  function makePolygon(hex) {
    const points = hex.corners
      .map((point) => `${point.x + offsetX},${point.y + offsetY}`)
      .join(' ');
    const coordinates = displayCoordinates(hex.q, hex.r);
    return svgNode('polygon', {
      points,
      class: 'hex-tile',
      tabindex: '0',
      role: 'button',
      'data-q': hex.q,
      'data-r': hex.r,
      'aria-label': `Tuile X : ${coordinates.x}, Y : ${coordinates.y}`,
    });
  }

  for (const hex of hexes) {
    const identifier = key(hex.q, hex.r);
    const mainPolygon = makePolygon(hex);
    const adminPolygon = makePolygon(hex);
    mainHexLayer.append(mainPolygon);
    adminHexLayer.append(adminPolygon);
    tiles.set(identifier, hex);
    mainTiles.set(identifier, mainPolygon);
    adminTiles.set(identifier, adminPolygon);
  }

  function adjacent(first, second) {
    return Math.max(
      Math.abs(first.q - second.q),
      Math.abs(first.r - second.r),
      Math.abs((first.q + first.r) - (second.q + second.r)),
    ) === 1;
  }

  function drawRoute(layer, route) {
    layer.replaceChildren();
    const points = route
      .map((tile) => tiles.get(key(tile.q, tile.r)))
      .filter(Boolean)
      .map((hex) => `${hex.x + offsetX},${hex.y + offsetY}`);
    if (points.length > 1) {
      layer.append(svgNode('polyline', { points: points.join(' '), class: 'route-line' }));
    }
  }

  function drawPosition(layer, position) {
    layer.replaceChildren();
    if (!position) return;
    const hex = tiles.get(key(position.q, position.r));
    if (hex) {
      layer.append(svgNode('circle', {
        cx: hex.x + offsetX,
        cy: hex.y + offsetY,
        r: 12,
        class: 'current-pulse',
      }));
    }
  }

  function formatDateTime(value) {
    const date = new Date(value);
    if (Number.isNaN(date.getTime())) return 'Date inconnue';
    return date.toLocaleString('fr-FR', {
      day: '2-digit',
      month: '2-digit',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    });
  }

  function renderFeed() {
    feedList.replaceChildren();
    for (const entry of state.events || []) {
      const item = document.createElement('li');
      const header = document.createElement('div');
      const time = document.createElement('time');
      const coordinates = document.createElement('span');
      const title = document.createElement('h3');
      const issuer = document.createElement('p');
      const message = document.createElement('p');

      header.className = 'eva-feed-meta';
      time.dateTime = entry.created_at || '';
      time.textContent = formatDateTime(entry.created_at);
      coordinates.className = 'feed-coord';
      const gridCoordinates = displayCoordinates(entry.q, entry.r);
      coordinates.textContent = `Position X : ${gridCoordinates.x}, Y : ${gridCoordinates.y}`;
      title.className = 'eva-feed-title';
      title.textContent = entry.title || 'Mise à jour de position';
      issuer.className = 'eva-feed-issuer';
      issuer.textContent = entry.issuer || 'Cellule Les Crackathons';
      message.className = 'eva-feed-message';
      message.textContent = entry.message || '';

      header.append(time, coordinates);
      item.append(header, title, issuer, message);
      feedList.append(item);
    }
    feedEmpty.hidden = feedList.children.length > 0;
  }

  function renderMap() {
    const savedRoute = state.route || [];
    for (const [identifier, polygon] of mainTiles) {
      const [q, r] = identifier.split(',').map(Number);
      polygon.classList.toggle('is-route', savedRoute.some((tile) => tile.q === q && tile.r === r));
      polygon.classList.toggle('is-current', Boolean(state.position && state.position.q === q && state.position.r === r));
      polygon.classList.toggle('is-visited', (state.events || []).some((event) => event.q === q && event.r === r));
    }
    for (const [identifier, polygon] of adminTiles) {
      const [q, r] = identifier.split(',').map(Number);
      polygon.classList.toggle('is-route', savedRoute.some((tile) => tile.q === q && tile.r === r));
      polygon.classList.toggle('is-draft', draftRoute.some((tile) => tile.q === q && tile.r === r));
      polygon.classList.toggle('is-current', Boolean(state.position && state.position.q === q && state.position.r === r));
      polygon.classList.toggle('is-selected', Boolean(selectedPosition && selectedPosition.q === q && selectedPosition.r === r));
      polygon.classList.toggle('is-selectable', unlocked);
    }

    drawRoute(mainRouteLayer, savedRoute);
    drawRoute(adminRouteLayer, savedRoute.length ? savedRoute : draftRoute);
    drawPosition(mainMarkerLayer, state.position);
    drawPosition(adminMarkerLayer, state.position);
  }

  function render() {
    const labels = {
      preparation: 'EVA EN PRÉPARATION',
      en_cours: 'EVA EN COURS',
      terminee: 'EVA TERMINÉE',
    };
    const label = labels[state.status] || labels.preparation;
    status.querySelector('span').textContent = label;
    status.className = `eva-status ${state.status}${localMode ? ' local' : ''}`;

    const hasRoute = state.route.length > 0;
    routeEditor.hidden = hasRoute;
    positionEditor.hidden = !hasRoute;
    saveRouteButton.disabled = draftRoute.length === 0;
    const canChangePosition = hasRoute && state.status !== 'terminee';
    const samePosition = selectedPosition && state.position
      && selectedPosition.q === state.position.q
      && selectedPosition.r === state.position.r;
    savePositionOnlyButton.disabled = !canChangePosition || !selectedPosition || samePosition;
    showPositionFormButton.disabled = !canChangePosition || !selectedPosition || samePosition;
    if (selectedPosition) {
      const coordinates = displayCoordinates(selectedPosition.q, selectedPosition.r);
      document.querySelector('#selected-position').textContent =
        `Nouvelle position sélectionnée : X ${coordinates.x}, Y ${coordinates.y}`;
    } else {
      if (state.position) {
        const coordinates = displayCoordinates(state.position.q, state.position.r);
        document.querySelector('#selected-position').textContent =
          `Position actuelle : X ${coordinates.x}, Y ${coordinates.y}`;
      } else {
        document.querySelector('#selected-position').textContent = 'Aucune nouvelle position sélectionnée.';
      }
    }
    renderFeed();
    renderMap();
  }

  function readLocalState() {
    const saved = window.localStorage.getItem(localStorageKey);
    if (!saved) return defaultState();
    const parsed = JSON.parse(saved);
    if (!parsed || !Array.isArray(parsed.route) || !Array.isArray(parsed.events)) {
      throw new Error('Les données EVA locales sont invalides.');
    }
    return { ...defaultState(), ...parsed };
  }

  function saveLocalState() {
    window.localStorage.setItem(localStorageKey, JSON.stringify(state));
  }

  async function load() {
    if (localMode) {
      try {
        state = readLocalState();
        render();
      } catch (error) {
        status.querySelector('span').textContent = error.message || 'DONNÉES LOCALES INDISPONIBLES';
      }
      return;
    }

    try {
      const response = await fetch('carte.php', { cache: 'no-store' });
      const data = await response.json();
      if (!response.ok) throw new Error(data.erreur || 'Base indisponible.');
      state = data;
      render();
    } catch (error) {
      status.querySelector('span').textContent = error.message || 'BASE INDISPONIBLE';
      status.className = 'eva-status indisponible';
    }
  }

  function validateLocalRoute(value) {
    let route;
    try {
      route = JSON.parse(value);
    } catch {
      throw new Error('Le tracé est illisible.');
    }
    if (!Array.isArray(route) || route.length === 0 || route.length > 144) {
      throw new Error('Le parcours doit contenir entre 1 et 144 tuiles.');
    }
    for (let index = 0; index < route.length; index += 1) {
      const tile = route[index];
      if (!Number.isInteger(tile.q) || !Number.isInteger(tile.r) || !tiles.has(key(tile.q, tile.r))) {
        throw new Error('Le tracé contient une tuile invalide.');
      }
      if (index > 0 && !adjacent(route[index - 1], tile)) {
        throw new Error('Chaque étape doit être voisine de la précédente.');
      }
    }
    return route;
  }

  function postLocal(action, fields) {
    if (!unlocked || accessCode !== 'local') throw new Error('Accès cellule requis.');
    if (action === 'verifier') return { ok: true };

    if (action === 'reset') {
      state = defaultState();
      saveLocalState();
      return { ok: true };
    }

    if (action === 'route') {
      if (state.route.length || state.status !== 'preparation') {
        throw new Error('Le parcours a déjà été validé et ne peut plus être modifié.');
      }
      state.route = validateLocalRoute(fields.route);
      state.position = { ...state.route[0] };
      state.status = 'en_cours';
      state.started_at = new Date().toISOString();
      saveLocalState();
      return { ok: true };
    }

    if (action === 'position') {
      if (!state.route.length || state.status === 'terminee') {
        throw new Error('Aucun parcours actif ne permet de modifier la position.');
      }
      const q = Number(fields.q);
      const r = Number(fields.r);
      const title = String(fields.title || '').trim();
      const issuer = String(fields.issuer || '').trim();
      const message = String(fields.message || '').trim();
      const createdAt = String(fields.created_at || '').trim();
      if (!tiles.has(key(q, r)) || !Number.isInteger(q) || !Number.isInteger(r)) {
        throw new Error('La position sélectionnée est invalide.');
      }
      const hasUpdate = Boolean(title || issuer || message || createdAt);
      let date = null;
      if (hasUpdate) {
        date = new Date(createdAt);
        if (Number.isNaN(date.getTime()) || !title || !issuer || !message) {
          throw new Error('Renseignez la date, le titre, l’émetteur et le texte, ou validez sans rapport.');
        }
      }
      state.position = { q, r };
      if (hasUpdate) {
        state.events.unshift({ q, r, title, issuer, message, created_at: date.toISOString() });
        state.events = state.events.slice(0, 100);
      }
      saveLocalState();
      return { ok: true };
    }

    throw new Error('Action locale inconnue.');
  }

  async function post(action, fields = {}) {
    if (localMode) return postLocal(action, fields);
    const body = new URLSearchParams({ action, code: accessCode, ...fields });
    const response = await fetch('carte.php', { method: 'POST', body });
    const data = await response.json().catch(() => ({ erreur: 'Réponse du serveur illisible.' }));
    if (!response.ok) throw new Error(data.erreur || 'Erreur serveur.');
    return data;
  }

  function updateCoordinates(q, r) {
    const coordinates = displayCoordinates(q, r);
    mapCoordsValue.textContent = `X : ${coordinates.x} · Y : ${coordinates.y}`;
    editorCoords.textContent = `Tuile X : ${coordinates.x} · Y : ${coordinates.y}`;
  }

  function chooseTile(q, r) {
    updateCoordinates(q, r);
    if (!unlocked) return;

    if (state.route.length === 0) {
      const tile = { q, r };
      const existingIndex = draftRoute.findIndex((step) => step.q === q && step.r === r);
      if (existingIndex >= 0) {
        draftRoute = draftRoute.slice(0, existingIndex);
      } else if (draftRoute.length === 0 || adjacent(draftRoute[draftRoute.length - 1], tile)) {
        if (draftRoute.length >= 144) {
          routeMessage.textContent = 'Le parcours ne peut pas dépasser 144 tuiles.';
          routeMessage.classList.add('err');
          return;
        }
        draftRoute.push(tile);
      } else {
        routeMessage.textContent = 'Choisissez une tuile voisine de la dernière étape.';
        routeMessage.classList.add('err');
        return;
      }
      routeMessage.textContent = '';
      routeMessage.classList.remove('err');
    } else {
      selectedPosition = { q, r };
      positionForm.hidden = true;
      savePositionOnlyButton.hidden = false;
      showPositionFormButton.hidden = false;
      positionMessage.textContent = '';
    }
    render();
  }

  function openAdminDialog() {
    selectedPosition = null;
    positionForm.hidden = true;
    savePositionOnlyButton.hidden = false;
    showPositionFormButton.hidden = false;
    routeMessage.textContent = '';
    positionMessage.textContent = '';
    load().then(() => {
      render();
      adminDialog.showModal();
      status.setAttribute('aria-expanded', 'true');
    });
  }

  function localDateTimeValue() {
    const date = new Date();
    const localDate = new Date(date.getTime() - date.getTimezoneOffset() * 60000);
    return localDate.toISOString().slice(0, 16);
  }

  function showAccessError(message) {
    accessMessage.textContent = message;
    accessMessage.classList.add('err');
    accessInput.focus();
  }

  mainHexLayer.addEventListener('pointerover', (event) => {
    const polygon = event.target.closest('.hex-tile');
    if (polygon) updateCoordinates(Number(polygon.dataset.q), Number(polygon.dataset.r));
  });
  adminHexLayer.addEventListener('pointerover', (event) => {
    const polygon = event.target.closest('.hex-tile');
    if (polygon) updateCoordinates(Number(polygon.dataset.q), Number(polygon.dataset.r));
  });
  adminHexLayer.addEventListener('click', (event) => {
    const polygon = event.target.closest('.hex-tile');
    if (polygon) chooseTile(Number(polygon.dataset.q), Number(polygon.dataset.r));
  });
  adminHexLayer.addEventListener('keydown', (event) => {
    const polygon = event.target.closest('.hex-tile');
    if (polygon && (event.key === 'Enter' || event.key === ' ')) {
      event.preventDefault();
      chooseTile(Number(polygon.dataset.q), Number(polygon.dataset.r));
    }
  });

  status.addEventListener('click', () => {
    if (unlocked) {
      openAdminDialog();
      return;
    }
    accessForm.reset();
    accessMessage.textContent = '';
    accessMessage.classList.remove('err');
    accessDialog.showModal();
    accessInput.focus();
  });

  accessForm.addEventListener('submit', async (event) => {
    event.preventDefault();
    const submittedCode = accessInput.value.trim();
    const submitButton = document.querySelector('#submit-access');
    submitButton.disabled = true;
    accessMessage.textContent = 'Vérification du code…';
    accessMessage.classList.remove('err');

    try {
      if (localMode) {
        if (submittedCode !== 'local') throw new Error('Code d’accès incorrect.');
        accessCode = 'local';
        unlocked = true;
      } else {
        accessCode = submittedCode;
        await post('verifier');
        unlocked = true;
      }
      accessDialog.close();
      openAdminDialog();
    } catch (error) {
      accessCode = '';
      showAccessError(error.message);
    } finally {
      submitButton.disabled = false;
    }
  });

  document.querySelectorAll('[data-close-access]').forEach((button) => {
    button.addEventListener('click', () => accessDialog.close());
  });
  accessDialog.addEventListener('click', (event) => {
    if (event.target === accessDialog) accessDialog.close();
  });
  adminDialog.addEventListener('close', () => {
    status.setAttribute('aria-expanded', 'false');
  });
  document.querySelector('#close-admin-dialog').addEventListener('click', () => adminDialog.close());
  adminDialog.addEventListener('click', (event) => {
    if (event.target === adminDialog) adminDialog.close();
  });

  resetMissionButton.addEventListener('click', () => {
    resetMessage.textContent = '';
    resetMessage.classList.remove('err', 'ok');
    resetConfirmation.hidden = false;
    confirmResetButton.focus();
  });
  cancelResetButton.addEventListener('click', () => {
    resetConfirmation.hidden = true;
    resetMissionButton.focus();
  });
  confirmResetButton.addEventListener('click', async () => {
    confirmResetButton.disabled = true;
    cancelResetButton.disabled = true;
    resetMessage.textContent = 'Réinitialisation de la mission…';
    resetMessage.classList.remove('err', 'ok');
    try {
      await post('reset');
      draftRoute = [];
      selectedPosition = null;
      positionForm.reset();
      positionForm.hidden = true;
      routeMessage.textContent = '';
      positionMessage.textContent = '';
      resetConfirmation.hidden = true;
      await load();
      resetMessage.textContent = 'Mission réinitialisée.';
      resetMessage.classList.add('ok');
    } catch (error) {
      resetMessage.textContent = error.message || 'Impossible de réinitialiser la mission.';
      resetMessage.classList.add('err');
    } finally {
      confirmResetButton.disabled = false;
      cancelResetButton.disabled = false;
    }
  });

  saveRouteButton.addEventListener('click', async () => {
    saveRouteButton.disabled = true;
    routeMessage.textContent = 'Enregistrement du parcours…';
    routeMessage.classList.remove('err');
    try {
      await post('route', { route: JSON.stringify(draftRoute) });
      draftRoute = [];
      selectedPosition = null;
      await load();
    } catch (error) {
      routeMessage.textContent = error.message;
      routeMessage.classList.add('err');
    } finally {
      saveRouteButton.disabled = draftRoute.length === 0;
    }
  });

  async function saveSelectedPosition(fields, successMessage) {
    if (!selectedPosition) return;
    const position = { ...selectedPosition };
    const submitButton = document.querySelector('#save-position');
    [savePositionOnlyButton, showPositionFormButton, submitButton].forEach((button) => {
      button.disabled = true;
    });
    positionMessage.textContent = 'Enregistrement de la position…';
    positionMessage.classList.remove('err');

    try {
      await post('position', { q: position.q, r: position.r, ...fields });
      await load();
      selectedPosition = null;
      positionForm.reset();
      positionForm.hidden = true;
      savePositionOnlyButton.hidden = false;
      showPositionFormButton.hidden = false;
      positionMessage.textContent = successMessage;
    } catch (error) {
      positionMessage.textContent = error.message;
      positionMessage.classList.add('err');
    } finally {
      submitButton.disabled = false;
      render();
    }
  }

  savePositionOnlyButton.addEventListener('click', () => {
    saveSelectedPosition({}, 'Position validée sans rapport.');
  });

  showPositionFormButton.addEventListener('click', () => {
    if (!selectedPosition) return;
    positionForm.reset();
    positionDate.value = localDateTimeValue().slice(0, 10);
    positionTime.value = localDateTimeValue().slice(11, 16);
    positionIssuer.value = 'Cellule Les Crackathons';
    positionMessage.textContent = '';
    positionMessage.classList.remove('err');
    positionForm.hidden = false;
    savePositionOnlyButton.hidden = true;
    showPositionFormButton.hidden = true;
    positionTitle.focus();
  });

  document.querySelector('#cancel-position').addEventListener('click', () => {
    positionForm.reset();
    positionForm.hidden = true;
    savePositionOnlyButton.hidden = false;
    showPositionFormButton.hidden = false;
    positionMessage.textContent = '';
  });

  positionForm.addEventListener('submit', async (event) => {
    event.preventDefault();
    if (!selectedPosition) {
      positionMessage.textContent = 'Sélectionnez une nouvelle tuile sur la grille.';
      positionMessage.classList.add('err');
      return;
    }

    const date = new Date(`${positionDate.value}T${positionTime.value}`);
    if (Number.isNaN(date.getTime())) {
      positionMessage.textContent = 'La date ou l’heure est invalide.';
      positionMessage.classList.add('err');
      return;
    }

    await saveSelectedPosition({
      title: positionTitle.value.trim(),
      issuer: positionIssuer.value.trim(),
      message: positionText.value.trim(),
      created_at: date.toISOString(),
    }, 'Position publiée dans le journal.');
  });

  load();
  window.setInterval(load, 15000);
}
