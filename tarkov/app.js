/* Kappa Tracker — single script, no build step */
(function () {
'use strict';

/* ── State ───────────────────────────── */
let gameMode  = 'regular';
let tasks     = [];   // {id, name, minPlayerLevel}
let items     = [];   // {id, name, iconLink}
let collected = new Set();
let completed = new Set();

/* ── DOM refs ──────────────────────────── */
const $ = (sel) => document.querySelector(sel);
const $$ = (sel) => document.querySelectorAll(sel);

const EL = {
  grid:        $('#collectibles-grid'),
  taskList:    $('#tasks-list'),
  modeSelect:  $('#gameMode'),
  refreshBtn:  $('#refreshBtn'),
  exportBtn:   $('#exportBtn'),
  loading:     $('#loading'),
  error:       $('#error'),
  errorMsg:    $('.error-msg'),
  retryBtn:    $('#retryBtn'),
  offline:     $('#offline-notice'),
  collPage:    $('#collectibles-page'),
  taskPage:    $('#tasks-page'),
  navBtns:     $$('.nav-btn'),
  modal:       $('#detail-modal'),
  modalBody:   $('#detail-modal .modal-body'),
  modalClose:  $('#detail-modal .modal-close'),
  modalBack:   $('#detail-modal .modal-backdrop'),
};

/* ── localStorage helpers ──────────────── */
const LS_SEL = () => `kappa.selections.${gameMode}.v1`;

function saveSel() {
  try { localStorage.setItem(LS_SEL(), JSON.stringify({ collected: [...collected], completed: [...completed] })); } catch (_) {}
}
function loadSel() {
  try {
    const r = localStorage.getItem(LS_SEL());
    if (!r) { collected = new Set(); completed = new Set(); return; }
    const p = JSON.parse(r);
    collected = new Set(p.collected || []);
    completed = new Set(p.completed || []);
  } catch (_) { collected = new Set(); completed = new Set(); }
}
function modeSave() { try { localStorage.setItem('kappa.gameMode.v1', gameMode); } catch (_) {} }
function modeLoad() { try { return localStorage.getItem('kappa.gameMode.v1') || 'regular'; } catch (_) { return 'regular'; } }

/* ── Escaping ──────────────────────────── */
function esc(s) { return (s||'').replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;'); }

/* ── API fetch (for Refresh) ───────────── */
async function apiFetch(url) {
  const r = await fetch(url, { cache: 'no-cache', headers: { Accept: 'application/json' } });
  if (!r.ok) throw new Error(`HTTP ${r.status}`);
  return r.json();
}

/* ── Build enriched mode data (mirrors scripts/fetch-data.mjs) ── */
function buildModeData(tR, iR, mR, tEn, iEn, mEn, trEn) {
  const mapName  = id => mEn[`${id} Name`] || id;
  const itemName = id => iEn[`${id} Name`] || tEn[`${id} Name`] || tEn[`${id} name`] || id;

  /* reverse-map loose-loot spawns: itemId -> { mapName: spotCount } */
  const spawnIdx = {};
  for (const m of Object.values(mR)) {
    const mn = mapName(m.id);
    for (const sp of (m.lootLoose || []))
      for (const iid of (sp.items || [])) {
        const e = spawnIdx[iid] || (spawnIdx[iid] = {});
        e[mn] = (e[mn] || 0) + 1;
      }
  }

  const kT = Object.values(tR).filter(t => t.kappaRequired);

  const need = new Set();
  for (const t of kT)
    for (const o of (t.objectives || []))
      if (o.type === 'giveItem' || o.type === 'findItem')
        for (const id of (o.items || [])) need.add(id);

  const newTasks = kT.map(t => ({
    id: t.id,
    name: tEn[`${t.id} name`] || t.id,
    minPlayerLevel: t.minPlayerLevel,
    trader: trEn[`${t.trader} Nickname`] || '',
    wikiLink: t.wikiLink || '',
    map: t.map ? mapName(t.map) : '',
    objectives: (t.objectives || []).map(o => ({
      description: tEn[o.id] || '',
      type: o.type,
      count: o.count || 0,
      optional: !!o.optional,
      foundInRaid: !!o.foundInRaid,
      items: [
        ...(o.items || []),
        ...(o.item ? [o.item] : []),
        ...(o.questItem ? [o.questItem] : []),
      ].map(itemName),
      maps: (o.maps || []).map(mapName),
    })),
    neededKeys: (t.neededKeys || []).map(nk => ({
      map: mapName(nk.map),
      keys: (nk.keys || []).map(itemName),
    })),
  }));

  const newItems = [...need]
    .map(id => iR[id])
    .filter(Boolean)
    .map(i => ({
      id: i.id,
      name: itemName(i.id),
      iconLink: i.iconLink,
      description: iEn[`${i.id} Description`] || '',
      wikiLink: i.wikiLink || '',
      spawns: Object.entries(spawnIdx[i.id] || {})
        .map(([map, count]) => ({ map, count }))
        .sort((a, b) => b.count - a.count),
    }));

  return { tasks: newTasks, items: newItems };
}

async function refreshFromAPI() {
  const base = `${'https://json.tarkov.dev'}/${gameMode}`;
  const [tR, iR, mR, tEn, iEn, mEn, trEn] = await Promise.all([
    apiFetch(`${base}/tasks`).then(r => r.data.tasks),
    apiFetch(`${base}/items`).then(r => r.data.items),
    apiFetch(`${base}/maps`).then(r => r.data.maps),
    apiFetch(`${base}/tasks_en`).then(r => r.data),
    apiFetch(`${base}/items_en`).then(r => r.data),
    apiFetch(`${base}/maps_en`).then(r => r.data),
    apiFetch(`${base}/traders_en`).then(r => r.data),
  ]);

  const { tasks: newTasks, items: newItems } = buildModeData(tR, iR, mR, tEn, iEn, mEn, trEn);

  /* keep selections that still exist */
  const vi = new Set(newItems.map(i => i.id));
  const vt = new Set(newTasks.map(t => t.id));
  collected = new Set([...collected].filter(id => vi.has(id)));
  completed = new Set([...completed].filter(id => vt.has(id)));

  tasks = newTasks;
  items = newItems;
  saveSel();
}

/* ── Load data (from KAPPA_DATA or API) ─── */
function loadData(gm) {
  const d = typeof KAPPA_DATA !== 'undefined' && KAPPA_DATA[gm];
  if (d) { tasks = d.tasks; items = d.items; return true; }
  return false;
}

/* ── UI ─────────────────────────────────── */
function showLoading(on) {
  EL.loading.classList.toggle('hidden', !on);
  EL.error.classList.add('hidden');
  EL.collPage.classList.toggle('hidden', on);
  EL.taskPage.classList.toggle('hidden', on);
}

function showError(msg) {
  EL.loading.classList.add('hidden');
  EL.errorMsg.textContent = msg;
  EL.error.classList.remove('hidden');
  EL.collPage.classList.add('hidden');
  EL.taskPage.classList.add('hidden');
}

function render() {
  EL.grid.innerHTML = items.length === 0
    ? '<p class="muted">No Kappa collectibles for this mode.</p>'
    : items.map(i => {
        const c = collected.has(i.id);
        return `<div class="item-tile${c?' collected':''}" data-id="${i.id}" tabindex="0" role="button" aria-label="${esc(i.name)}">
          <img src="${esc(i.iconLink)}" alt="${esc(i.name)}" loading="lazy" draggable="false">
        </div>`;
      }).join('');

  EL.taskList.innerHTML = tasks.length === 0
    ? '<p class="muted">No Kappa tasks for this mode.</p>'
    : tasks.map(t => {
        const d = completed.has(t.id);
        const lv = t.minPlayerLevel > 0 ? ` — min lv ${t.minPlayerLevel}` : '';
        return `<div class="task-item${d?' completed':''}" data-id="${t.id}" tabindex="0" role="button" aria-label="${esc(t.name)}">
          ${esc(t.name)}${lv}
        </div>`;
      }).join('');

  /* attach listeners */
  EL.grid.querySelectorAll('.item-tile').forEach(el => {
    el.addEventListener('click', onTileClick);
    attachLongPress(el, () => showItemDetails(el.dataset.id));
  });
  EL.taskList.querySelectorAll('.task-item').forEach(el => {
    el.addEventListener('click', onTaskClick);
    attachLongPress(el, () => showTaskDetails(el.dataset.id));
  });
}

/* ── Long-press detection ──────────────── */
const LP_MS = 500;      /* hold duration  */
const LP_MOVE = 10;     /* px tolerance   */
let lpFired = false;    /* suppress the click that follows a long-press */

function attachLongPress(el, fn) {
  let timer = null, sx = 0, sy = 0;

  const cancel = () => { if (timer) { clearTimeout(timer); timer = null; } };

  el.addEventListener('pointerdown', (e) => {
    if (e.button !== undefined && e.button !== 0) return;
    sx = e.clientX; sy = e.clientY;
    lpFired = false;
    cancel();
    timer = setTimeout(() => { timer = null; lpFired = true; fn(); }, LP_MS);
  });
  el.addEventListener('pointermove', (e) => {
    if (timer && (Math.abs(e.clientX - sx) > LP_MOVE || Math.abs(e.clientY - sy) > LP_MOVE)) cancel();
  });
  el.addEventListener('pointerup', cancel);
  el.addEventListener('pointercancel', cancel);
  el.addEventListener('pointerleave', cancel);
  /* right-click / native mobile long-press also opens details */
  el.addEventListener('contextmenu', (e) => { e.preventDefault(); cancel(); lpFired = true; fn(); });
  /* stop native image/element drag from cancelling a mouse hold */
  el.addEventListener('dragstart', (e) => e.preventDefault());
}

/* ── Details modal ────────────────────── */
function openModal(html) {
  EL.modalBody.innerHTML = html;
  EL.modal.classList.remove('hidden');
  document.body.classList.add('modal-open');
}

function closeModal() {
  EL.modal.classList.add('hidden');
  EL.modalBody.innerHTML = '';
  document.body.classList.remove('modal-open');
}

function showItemDetails(id) {
  const i = items.find(x => x.id === id);
  if (!i) return;

  const desc = i.description
    ? `<p class="detail-desc">${esc(i.description)}</p>`
    : '<p class="detail-desc muted">No description available.</p>';

  let spawns;
  if (i.spawns && i.spawns.length) {
    spawns = `<ul class="detail-list">${i.spawns.map(s =>
      `<li><span class="spawn-map">${esc(s.map)}</span><span class="spawn-count">${s.count} spawn spot${s.count === 1 ? '' : 's'}</span></li>`
    ).join('')}</ul>`;
  } else {
    spawns = '<p class="muted">No known loose-loot spawns — check vendors, crafts, or containers.</p>';
  }

  const wiki = i.wikiLink ? `<a class="detail-wiki" href="${esc(i.wikiLink)}" target="_blank" rel="noopener">Wiki ↗</a>` : '';

  openModal(`
    <div class="detail-header">
      <img src="${esc(i.iconLink)}" alt="" class="detail-icon" draggable="false">
      <div><h3>${esc(i.name)}</h3>${wiki}</div>
    </div>
    ${desc}
    <h4>Spawn locations</h4>
    ${spawns}
  `);
}

const OBJ_LABEL = {
  giveItem: 'Hand over', findItem: 'Find', findQuestItem: 'Find', giveQuestItem: 'Hand over',
  plantItem: 'Plant', buildWeapon: 'Build', shoot: 'Eliminate', visit: 'Visit', mark: 'Mark',
  extract: 'Extract', skill: 'Skill', experience: 'Experience', traderLevel: 'Trader level',
};

function showTaskDetails(id) {
  const t = tasks.find(x => x.id === id);
  if (!t) return;

  const meta = [
    t.trader ? `Trader: ${esc(t.trader)}` : '',
    t.minPlayerLevel > 0 ? `Min level: ${t.minPlayerLevel}` : '',
    t.map ? `Map: ${esc(t.map)}` : '',
  ].filter(Boolean).join(' · ');

  let objectives = '<p class="muted">No objective details available — press ↻ Refresh to fetch them.</p>';
  if (t.objectives && t.objectives.length) {
    objectives = `<ul class="detail-list objectives">${t.objectives.map(o => {
      const badges = [
        o.count > 1 ? `<span class="badge">×${o.count}</span>` : '',
        o.foundInRaid ? '<span class="badge fir">Found in raid</span>' : '',
        o.optional ? '<span class="badge opt">Optional</span>' : '',
      ].join('');
      const itemsLine = (o.items && o.items.length)
        ? `<div class="obj-items">${OBJ_LABEL[o.type] || o.type}: ${o.items.map(esc).join(', ')}</div>` : '';
      const mapsLine = (o.maps && o.maps.length)
        ? `<div class="obj-maps">Maps: ${o.maps.map(esc).join(', ')}</div>` : '';
      return `<li><div class="obj-desc">${esc(o.description) || esc(o.type)}${badges}</div>${itemsLine}${mapsLine}</li>`;
    }).join('')}</ul>`;
  }

  let keys = '';
  if (t.neededKeys && t.neededKeys.length) {
    keys = `<h4>Keys needed</h4><ul class="detail-list">${t.neededKeys.map(nk =>
      `<li><span class="spawn-map">${esc(nk.map)}</span><span>${nk.keys.map(esc).join(', ')}</span></li>`
    ).join('')}</ul>`;
  }

  const wiki = t.wikiLink ? `<a class="detail-wiki" href="${esc(t.wikiLink)}" target="_blank" rel="noopener">Wiki ↗</a>` : '';

  openModal(`
    <div class="detail-header">
      <div><h3>${esc(t.name)}</h3>${meta ? `<p class="detail-meta">${meta}</p>` : ''}${wiki}</div>
    </div>
    <h4>Objectives</h4>
    ${objectives}
    ${keys}
  `);
}

/* ── Toggle handlers ────────────────────── */
function onTileClick(e) {
  if (lpFired) { lpFired = false; return; }
  const el = e.currentTarget;
  const id = el.dataset.id;
  if (!id) return;
  if (collected.has(id)) { collected.delete(id); el.classList.remove('collected'); }
  else                   { collected.add(id);    el.classList.add('collected'); }
  saveSel();
}

function onTaskClick(e) {
  if (lpFired) { lpFired = false; return; }
  const el = e.currentTarget;
  const id = el.dataset.id;
  if (!id) return;
  if (completed.has(id)) { completed.delete(id); el.classList.remove('completed'); }
  else                   { completed.add(id);    el.classList.add('completed'); }
  saveSel();
}

/* ── Navigation ─────────────────────────── */
function switchPage(page) {
  EL.collPage.classList.toggle('hidden', page !== 'collectibles');
  EL.taskPage.classList.toggle('hidden', page !== 'tasks');
  EL.navBtns.forEach(b => b.classList.toggle('active', b.dataset.page === page));
}

/* ── Export ─────────────────────────────── */
function doExport() {
  const p = {
    exportedAt: new Date().toISOString(),
    gameMode,
    collectedItemIds: [...collected].sort(),
    completedTaskIds: [...completed].sort(),
  };
  const blob = new Blob([JSON.stringify(p, null, 2)], { type: 'application/json' });
  const url  = URL.createObjectURL(blob);
  const a    = document.createElement('a');
  a.href   = url;
  a.download = `kappa-tracker-${gameMode}-${new Date().toISOString().slice(0,10)}.json`;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 5000);
}

/* ── Init ───────────────────────────────── */
function init() {
  /* load from baked data */
  const saved = modeLoad();
  EL.modeSelect.value = saved;
  gameMode = saved;
  if (!loadData(gameMode)) {
    showError('No data available for this game mode. Run `npm run fetch-data` first.');
    return;
  }
  loadSel();
  render();
  showLoading(false);

  /* events */
  EL.modeSelect.addEventListener('change', (e) => {
    gameMode = e.target.value;
    if (!loadData(gameMode)) return;
    loadSel();
    render();
    modeSave();
  });

  EL.refreshBtn.addEventListener('click', async () => {
    if (navigator.onLine === false) { showError('Cannot refresh while offline.'); return; }
    showLoading(true);
    try {
      await refreshFromAPI();
      render();
      showLoading(false);
    } catch (e) {
      showLoading(false);
      showError(`Refresh failed: ${e.message}`);
    }
  });

  EL.exportBtn.addEventListener('click', doExport);
  EL.retryBtn.addEventListener('click', () => { EL.error.classList.add('hidden'); render(); });
  EL.navBtns.forEach(b => b.addEventListener('click', () => switchPage(b.dataset.page)));

  /* modal close */
  EL.modalClose.addEventListener('click', closeModal);
  EL.modalBack.addEventListener('click', closeModal);
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && !EL.modal.classList.contains('hidden')) closeModal();
  });
}

document.addEventListener('DOMContentLoaded', init);
})();
