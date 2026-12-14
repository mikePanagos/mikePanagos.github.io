/**
 * Fetch Kappa-required data from tarkov.dev JSON API and write data.js.
 * Includes item descriptions + spawn locations (reverse-mapped from maps
 * lootLoose) and task objective details (requirements, keys, maps).
 * Usage: node scripts/fetch-data.mjs
 */
import https from 'node:https';
import fs   from 'node:fs';
import path from 'node:path';

const API_BASE = 'https://json.tarkov.dev';
const GAME_MODES = ['regular', 'pve', 'pvp-season'];
const OUT = path.resolve(import.meta.dirname, '..', 'data.js');

function fetchJSON(url) {
  return new Promise((resolve, reject) => {
    https.get(url, { headers: { Accept: 'application/json' } }, (res) => {
      if (res.statusCode < 200 || res.statusCode >= 300) {
        reject(new Error(`HTTP ${res.statusCode} ${res.statusMessage}`));
        return;
      }
      const chunks = [];
      res.on('data', c => chunks.push(c));
      res.on('end', () => {
        try { resolve(JSON.parse(Buffer.concat(chunks).toString())); }
        catch (e) { reject(new Error(`Parse error: ${e.message}`)); }
      });
      res.on('error', reject);
    }).on('error', reject);
  });
}

/**
 * Build the baked data for one game mode.
 * tR/iR/mR = raw tasks/items/maps dicts; tEn/iEn/mEn/trEn = en translations.
 */
function buildModeData(tR, iR, mR, tEn, iEn, mEn, trEn) {
  const mapName  = id => mEn[`${id} Name`] || id;
  const itemName = id => iEn[`${id} Name`] || tEn[`${id} Name`] || tEn[`${id} name`] || id;

  /* reverse-map loose-loot spawns: itemId -> { mapName: spotCount } */
  const spawnIdx = {};
  for (const m of Object.values(mR)) {
    const mn = mapName(m.id);
    for (const sp of (m.lootLoose || []))
      for (const iid of (sp.items || [])) {
        const e = (spawnIdx[iid] ??= {});
        e[mn] = (e[mn] || 0) + 1;
      }
  }

  const kT = Object.values(tR).filter(t => t.kappaRequired);

  const need = new Set();
  for (const t of kT)
    for (const o of (t.objectives || []))
      if (o.type === 'giveItem' || o.type === 'findItem')
        for (const id of (o.items || [])) need.add(id);

  const tasks = kT.map(t => ({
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

  const items = [...need]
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

  return { tasks, items };
}

async function main() {
  const allModes = {};

  for (const gm of GAME_MODES) {
    process.stdout.write(`Fetching ${gm} … `);

    const [tR, iR, mR, tEn, iEn, mEn, trEn] = await Promise.all([
      fetchJSON(`${API_BASE}/${gm}/tasks`).then(r => r.data.tasks),
      fetchJSON(`${API_BASE}/${gm}/items`).then(r => r.data.items),
      fetchJSON(`${API_BASE}/${gm}/maps`).then(r => r.data.maps),
      fetchJSON(`${API_BASE}/${gm}/tasks_en`).then(r => r.data),
      fetchJSON(`${API_BASE}/${gm}/items_en`).then(r => r.data),
      fetchJSON(`${API_BASE}/${gm}/maps_en`).then(r => r.data),
      fetchJSON(`${API_BASE}/${gm}/traders_en`).then(r => r.data),
    ]);

    const mode = buildModeData(tR, iR, mR, tEn, iEn, mEn, trEn);
    allModes[gm] = mode;
    console.log(`${mode.tasks.length} tasks, ${mode.items.length} items`);
  }

  const stamp = `// Generated ${new Date().toISOString().slice(0, 10)} by scripts/fetch-data.mjs`;
  const data  = JSON.stringify(allModes, null, 2);
  const code  = `${stamp}\nconst KAPPA_DATA = ${data};\n`;

  fs.writeFileSync(OUT, code, 'utf8');
  console.log(`\nWrote ${OUT} (${fs.statSync(OUT).size} bytes)`);
}

main().catch(err => { console.error(err); process.exit(1); });
