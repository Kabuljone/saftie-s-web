#!/usr/bin/env node
// Regenerates the bundled MLBB hero snapshot used by the backend (seed / fallback) and the frontend
// (fallback when the API is down). The live site refreshes heroes weekly from the same source.
//
//   node scripts/mlbb-snapshot.mjs            # fetch from the Rone Arena API (Moonton data)
//   node scripts/mlbb-snapshot.mjs raw.json   # build from an already fetched raw file
//
// Game data © Moonton, served by Rone Arena API (https://arena.rone.dev, by ridwaanhall).
import { readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const API = process.env.MLBB_DATA_API ?? 'https://arena.rone.dev/api';
const ROLES = ['tank', 'fighter', 'assassin', 'mage', 'marksman', 'support'];
const LANES = ['exp', 'mid', 'roam', 'jungle', 'gold'];

async function get(path) {
  for (let attempt = 1; ; attempt++) {
    try {
      const res = await fetch(API + path, { headers: { 'User-Agent': 'saftaz.mn-hero-import' }, signal: AbortSignal.timeout(30_000) });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const body = await res.json();
      if (body.code !== 0) throw new Error(`API code ${body.code}`);
      return body.data;
    } catch (err) {
      if (attempt >= 3) throw new Error(`${path}: ${err.message}`);
      await new Promise((r) => setTimeout(r, 2000 * attempt));
    }
  }
}

/** wsrv.nl proxy URL → original Moonton CDN URL (https only, Moonton hosts only). */
export function iconUrl(head) {
  if (typeof head !== 'string' || !head) return null;
  let url = head;
  try {
    const u = new URL(head);
    if (u.hostname === 'wsrv.nl' && u.searchParams.get('url')) url = u.searchParams.get('url');
    const final = new URL(url.startsWith('//') ? 'https:' + url : url);
    if (final.protocol !== 'https:' || !/(^|\.)youngjoygame\.com$/.test(final.hostname)) return null;
    return final.toString();
  } catch {
    return null;
  }
}

async function fetchRaw() {
  const list = await get('/heroes?size=200&index=1&order=asc');
  const heroes = new Map();
  for (const { data } of list.records) {
    const rel = data.relation ?? {};
    heroes.set(data.hero_id, {
      id: data.hero_id,
      name: data.hero.data.name,
      iconUrl: iconUrl(data.hero.data.head),
      strong: rel.strong?.target_hero_id ?? [],
      weak: rel.weak?.target_hero_id ?? [],
      assist: rel.assist?.target_hero_id ?? [],
      roles: [],
      lanes: [],
    });
  }
  for (const [kind, values] of [['role', ROLES], ['lane', LANES]]) {
    for (const v of values) {
      const res = await get(`/academy/heroes?${kind}=${v}&size=200`);
      for (const { data } of res.records) heroes.get(data.hero_id)?.[`${kind}s`].push(v);
    }
  }
  return [...heroes.values()];
}

const raw = process.argv[2] ? JSON.parse(readFileSync(process.argv[2], 'utf8')) : await fetchRaw();
if (raw.length < 100) throw new Error(`Only ${raw.length} heroes — refusing to write a partial snapshot.`);
const ids = new Set(raw.map((h) => h.id));
const clean = (list) => [...new Set(list)].filter((id) => id > 0 && ids.has(id));

const snapshot = {
  source: 'Moonton via Rone Arena API (https://arena.rone.dev)',
  fetchedAt: new Date().toISOString(),
  heroes: raw
    .sort((a, b) => a.id - b.id)
    .map((h) => ({
      id: h.id,
      name: h.name,
      iconUrl: h.iconUrl ?? null,
      roles: h.roles.filter((r) => ROLES.includes(r)),
      lanes: h.lanes.filter((l) => LANES.includes(l)),
      strong: clean(h.strong),
      weak: clean(h.weak),
      assist: clean(h.assist),
    })),
};

const text = JSON.stringify(snapshot, null, 1) + '\n';
for (const out of ['saftaz-backend/src/games/mlbb/mlbb-heroes.snapshot.json', 'saftaz-frontend/lib/mlbb-heroes.snapshot.json']) {
  writeFileSync(join(ROOT, out), text);
  console.log(`wrote ${out} (${snapshot.heroes.length} heroes)`);
}
