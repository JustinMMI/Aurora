import { defineHex, Grid, rectangle } from 'honeycomb-grid';

const svg = document.querySelector('#eva-map');
if (svg) {
  const layer = document.querySelector('#hex-layer');
  const routeLayer = document.querySelector('#route-layer');
  const markerLayer = document.querySelector('#marker-layer');
  const ns = 'http://www.w3.org/2000/svg';
  const Hex = defineHex({ dimensions: 34 });
  const grid = new Grid(Hex, rectangle({ width: 12, height: 8 }));
  const tiles = new Map();
  const mapWidth = 960;
  const mapHeight = 506;
  const hexes = Array.from(grid);
  const corners = hexes.flatMap(hex => hex.corners);
  const minX = Math.min(...corners.map(point => point.x));
  const maxX = Math.max(...corners.map(point => point.x));
  const minY = Math.min(...corners.map(point => point.y));
  const maxY = Math.max(...corners.map(point => point.y));
  const offsetX = (mapWidth - (maxX - minX)) / 2 - minX;
  const offsetY = (mapHeight - (maxY - minY)) / 2 - minY;
  let state = { status: 'preparation', route: [], events: [], position: null };
  let draftRoute = [];
  let mode = 'route';
  let unlocked = false;
  let accessCode = '';

  const key = (q, r) => `${q},${r}`;
  function node(name, attrs = {}) {
    const el = document.createElementNS(ns, name);
    for (const [k, v] of Object.entries(attrs)) el.setAttribute(k, String(v));
    return el;
  }
  for (const hex of hexes) {
    const points = hex.corners.map(p => `${p.x + offsetX},${p.y + offsetY}`).join(' ');
    const polygon = node('polygon', { points, class: 'hex-tile', tabindex: '0', role: 'button', 'data-q': hex.q, 'data-r': hex.r, 'aria-label': `Tuile ${hex.q}/${hex.r}` });
    layer.append(polygon);
    tiles.set(key(hex.q, hex.r), { hex, polygon });
  }
  function adjacent(a, b) { return Math.max(Math.abs(a.q-b.q), Math.abs(a.r-b.r), Math.abs((a.q+a.r)-(b.q+b.r))) === 1; }
  function paint() {
    for (const { hex, polygon } of tiles.values()) {
      polygon.classList.toggle('is-route', state.route.some(t => t.q === hex.q && t.r === hex.r));
      polygon.classList.toggle('is-draft', draftRoute.some(t => t.q === hex.q && t.r === hex.r));
      polygon.classList.toggle('is-current', state.position && state.position.q === hex.q && state.position.r === hex.r);
      polygon.classList.toggle('is-visited', state.events.some(t => t.q === hex.q && t.r === hex.r));
      polygon.classList.toggle('is-selectable', unlocked);
    }
    routeLayer.replaceChildren();
    const pts = (state.status === 'preparation' ? draftRoute : state.route).map(t => {
      const tile = tiles.get(key(t.q,t.r));
      return tile ? { x: tile.hex.x + offsetX, y: tile.hex.y + offsetY } : null;
    }).filter(Boolean);
    if (pts.length > 1) routeLayer.append(node('polyline', { points: pts.map(p => `${p.x},${p.y}`).join(' '), class: 'route-line' }));
    markerLayer.replaceChildren();
    if (state.position) {
      const hex = tiles.get(key(state.position.q,state.position.r))?.hex;
      if (hex) markerLayer.append(node('circle', { cx: hex.x + offsetX, cy: hex.y + offsetY, r: 12, class: 'current-pulse' }));
    }
  }
  function setMode(next) {
    mode = next;
    document.querySelector('#route-mode').classList.toggle('active', mode === 'route');
    document.querySelector('#position-mode').classList.toggle('active', mode === 'position');
    document.querySelector('#admin-help').textContent = mode === 'route' ? 'Préparation : cliquez sur des tuiles adjacentes pour tracer l’itinéraire.' : 'Cliquez sur la tuile où se trouvent actuellement Laurent et Wong.';
  }
  function render() {
    const labels = { preparation: 'EVA EN PRÉPARATION', en_cours: 'EVA EN COURS', terminee: 'EVA TERMINÉE' };
    document.querySelector('#eva-status span').textContent = labels[state.status] || labels.preparation;
    document.querySelector('#eva-status').className = `eva-status ${state.status}`;
    document.querySelector('#launch-eva').hidden = state.status !== 'preparation';
    document.querySelector('#finish-eva').hidden = state.status !== 'en_cours';
    document.querySelector('#route-mode').hidden = state.status !== 'preparation';
    document.querySelector('#save-route').hidden = state.status !== 'preparation';
    document.querySelector('#position-mode').hidden = state.status !== 'en_cours';
    const list = document.querySelector('#eva-feed-list');
    list.replaceChildren();
    for (const e of state.events) {
      if (!e.message) continue;
      const li = document.createElement('li');
      const time = new Date(e.created_at);
      li.innerHTML = `<time>${time.toLocaleString('fr-FR')}</time><span class="feed-coord">Tuile ${e.q}/${e.r}</span><p></p>`;
      li.querySelector('p').textContent = e.message;
      list.append(li);
    }
    document.querySelector('#feed-empty').hidden = list.children.length > 0;
    paint();
  }
  async function load() {
    try { const r = await fetch('carte.php', { cache: 'no-store' }); if (!r.ok) throw new Error(); state = await r.json(); render(); }
    catch { document.querySelector('#eva-status span').textContent = 'BASE INDISPONIBLE'; }
  }
  async function post(action, fields = {}) {
    const body = new URLSearchParams({ action, code: accessCode, ...fields });
    const r = await fetch('carte.php', { method: 'POST', body });
    const data = await r.json(); if (!r.ok) throw new Error(data.erreur || 'Erreur serveur'); return data;
  }
  async function tileAction(q,r) {
    document.querySelector('#map-coords').textContent = `COORD. ${q}/${r}`;
    if (!unlocked) return;
    try {
      if (mode === 'route' && state.status === 'preparation') {
        const t = {q,r}; const i = draftRoute.findIndex(x => x.q===q && x.r===r);
        if (i >= 0) draftRoute = draftRoute.slice(0,i);
        else if (!draftRoute.length || adjacent(draftRoute.at(-1),t)) draftRoute.push(t);
        else throw new Error('Choisissez une tuile voisine de la dernière étape.');
        paint();
      } else if (mode === 'position' && state.status === 'en_cours') {
        await post('position', { q, r, message: document.querySelector('#update-text').value.trim() });
        document.querySelector('#update-text').value = ''; await load();
      }
    } catch (e) { document.querySelector('#admin-message').textContent = e.message; }
  }
  layer.addEventListener('click', e => { const p=e.target.closest('.hex-tile'); if(p) tileAction(+p.dataset.q,+p.dataset.r); });
  layer.addEventListener('keydown', e => { const p=e.target.closest('.hex-tile'); if(p && (e.key==='Enter'||e.key===' ')){e.preventDefault();tileAction(+p.dataset.q,+p.dataset.r);} });
  const accessDialog = document.querySelector('#access-dialog');
  const accessForm = document.querySelector('#access-form');
  const accessInput = document.querySelector('#access-code');
  const accessMessage = document.querySelector('#access-message');
  const adminTools = document.querySelector('#admin-tools');
  const unlockButton = document.querySelector('#unlock-btn');
  unlockButton.addEventListener('click', () => {
    if (unlocked) {
      adminTools.hidden = !adminTools.hidden;
      unlockButton.setAttribute('aria-expanded', String(!adminTools.hidden));
      return;
    }
    accessForm.reset();
    accessMessage.textContent = '';
    accessMessage.classList.remove('error');
    accessDialog.showModal();
    accessInput.focus();
  });
  accessForm.addEventListener('submit', async event => {
    event.preventDefault();
    const submitButton = document.querySelector('#submit-access');
    accessCode = accessInput.value.trim();
    accessMessage.textContent = 'Vérification du code…';
    accessMessage.classList.remove('error');
    submitButton.disabled = true;
    try {
      await post('verifier');
      unlocked = true;
      accessDialog.close();
      adminTools.hidden = false;
      unlockButton.textContent = 'Contrôles EVA';
      unlockButton.setAttribute('aria-expanded', 'true');
      await load();
    } catch (error) {
      accessCode = '';
      accessMessage.textContent = error.message;
      accessMessage.classList.add('error');
      accessInput.focus();
    } finally {
      submitButton.disabled = false;
    }
  });
  document.querySelectorAll('[data-close-access]').forEach(button => button.addEventListener('click', () => accessDialog.close()));
  accessDialog.addEventListener('click', event => { if (event.target === accessDialog) accessDialog.close(); });
  document.querySelector('#hide-admin-tools').addEventListener('click', () => {
    adminTools.hidden = true;
    unlockButton.setAttribute('aria-expanded', 'false');
  });
  document.querySelector('#route-mode').addEventListener('click',()=>setMode('route'));
  document.querySelector('#position-mode').addEventListener('click',()=>setMode('position'));
  document.querySelector('#save-route').addEventListener('click',async()=>{try{await post('route',{route:JSON.stringify(draftRoute)});await load();document.querySelector('#admin-message').textContent='Parcours enregistré.';}catch(e){document.querySelector('#admin-message').textContent=e.message;}});
  document.querySelector('#launch-eva').addEventListener('click',async()=>{try{await post('launch');await load();}catch(e){document.querySelector('#admin-message').textContent=e.message;}});
  document.querySelector('#finish-eva').addEventListener('click',async()=>{try{await post('finish');await load();}catch(e){document.querySelector('#admin-message').textContent=e.message;}});
  load(); setInterval(load, 15000);
}
