#!/usr/bin/env node
/**
 * sync-roadmap.mjs  (S44)
 *
 * Single source of truth = connie-vault/Roadmap.md (internal, gated).
 * This script writes the PUBLIC roadmap feed (static/roadmap.json, JSON Feed 1.1)
 * that the ThreadConnect Showroom reads.
 *
 * ALLOWLIST, not a filter: an item is published only when it sits under a
 * "## Now", "## Next" or "## Later" heading AND carries the exact line
 * "**Visibility:** public". From a published item only four things leave the
 * vault: its "### " title, its single "**What it is:**" line, whether it has
 * "**Asked for by staff:** yes", and up to three "**Picture:** ![words](address)"
 * lines whose file is on docs.connie.one under /img/. Every other line stays internal.
 *
 * Runs on `npm run build` (prebuild hook) and on demand via `npm run sync-roadmap`.
 *
 * CI-SAFE: a missing, unreadable or malformed source is a NO-OP that keeps the
 * committed feed. A well-formed source with no public item writes an empty feed
 * (that is how an item is taken back). It must NEVER fail a build: any error exits 0.
 *
 * Test overrides: CONNIE_VAULT_ROADMAP=<source .md>  ROADMAP_JSON_OUT=<output .json>
 */
import { promises as fs } from 'fs';
import path from 'path';
import { fileURLToPath, pathToFileURL } from 'url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));

const STAGES = { now: 'now', next: 'next', later: 'later' };
const MAX_MEDIA = 3;
const PICTURE_LINE =
  /^\*\*Picture:\*\*\s*!\[([^\]]*)\]\((https:\/\/docs\.(?:connie\.one|threadconnect\.com)\/img\/[\w./-]+\.(?:png|jpe?g|gif|webp))\)\s*$/;
const PUBLIC_LINE = '**Visibility:** public';

// Plain text: drop markdown emphasis, code ticks and link syntax.
const plain = (t) =>
  t
    .replace(/\[([^\]]*)\]\([^)]*\)/g, '$1')
    .replace(/[*`]/g, '')
    .replace(/\s+/g, ' ')
    .trim();

const slug = (t) =>
  t
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');

/**
 * Returns a JSON Feed object, or null when the source is not a roadmap file
 * (null means "leave the committed feed alone").
 */
export function buildRoadmapFeed(raw) {
  if (typeof raw !== 'string' || raw.includes('\u0000')) return null;

  const lines = raw.split(/\r?\n/);
  let sawStageHeading = false;
  let stage = null; // current "## " section, when it is one of the three
  let item = null;
  let updated = null;
  let beforeFirstSection = true;
  const drafts = [];

  const close = () => {
    if (item) drafts.push(item);
    item = null;
  };

  for (const line of lines) {
    const h2 = line.match(/^## (.+?)\s*$/);
    if (h2) {
      close();
      beforeFirstSection = false;
      stage = STAGES[h2[1].trim().toLowerCase()] || null;
      if (stage) sawStageHeading = true;
      continue;
    }
    const h3 = line.match(/^### (.+?)\s*$/);
    if (h3) {
      close();
      item = { stage, title: plain(h3[1]), text: '', asked: false, isPublic: false, media: [] };
      continue;
    }
    if (beforeFirstSection) {
      const u = line.match(/^\*\*Updated:\*\*\s*(\d{4}-\d{2}-\d{2})\s*$/);
      if (u) updated = u[1];
      continue;
    }
    if (!item) continue;
    if (line.trimEnd() === PUBLIC_LINE) {
      item.isPublic = true;
      continue;
    }
    const what = line.match(/^\*\*What it is:\*\*\s*(.+?)\s*$/);
    if (what && !item.text) {
      item.text = plain(what[1]);
      continue;
    }
    const pic = line.match(PICTURE_LINE);
    if (pic) {
      if (item.media.length < MAX_MEDIA) item.media.push({ url: pic[2].replace('https://docs.threadconnect.com/', 'https://docs.connie.one/'), alt: plain(pic[1]) });
      continue;
    }
    if (/^\*\*Asked for by staff:\*\*\s*yes\s*$/.test(line)) item.asked = true;
  }
  close();

  if (!sawStageHeading) return null;

  const seen = new Map();
  const items = [];
  for (const d of drafts) {
    if (!d.isPublic || !d.stage || !d.title) continue;
    let id = `threadconnect:roadmap:${slug(d.title)}`;
    const n = (seen.get(id) || 0) + 1;
    seen.set(id, n);
    if (n > 1) id += `-${n}`;
    items.push({
      id,
      title: d.title,
      content_text: d.text,
      ...(d.media.length ? { image: d.media[0].url } : {}),
      _roadmap: { stage: d.stage, asked_by_staff: d.asked, ...(d.media.length ? { media: d.media } : {}) },
    });
  }

  const feed = {
    version: 'https://jsonfeed.org/version/1.1',
    title: 'ThreadConnect Roadmap',
    home_page_url: 'https://connie.plus/showroom',
    feed_url: 'https://docs.connie.one/roadmap.json',
  };
  if (updated) feed._roadmap = { updated };
  feed.items = items;
  return feed;
}

async function main() {
  const SRC =
    process.env.CONNIE_VAULT_ROADMAP ||
    path.resolve(__dirname, '../../../vault/connie-vault/Roadmap.md');
  const OUT = process.env.ROADMAP_JSON_OUT || path.resolve(__dirname, '../static/roadmap.json');

  let raw;
  try {
    raw = await fs.readFile(SRC, 'utf8');
  } catch {
    console.warn(`[sync-roadmap] vault roadmap not found at ${SRC} — keeping committed roadmap.json (no-op).`);
    return;
  }

  const feed = buildRoadmapFeed(raw);
  if (!feed) {
    console.warn('[sync-roadmap] source has no Now / Next / Later heading (or is not text) — no-op.');
    return;
  }

  await fs.mkdir(path.dirname(OUT), { recursive: true });
  await fs.writeFile(OUT, JSON.stringify(feed, null, 2) + '\n', 'utf8');
  console.log(`[sync-roadmap] wrote ${path.relative(process.cwd(), OUT)} (${feed.items.length} public items).`);
}

const runDirectly = process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href;
if (runDirectly) {
  main().catch((e) => {
    console.warn('[sync-roadmap] non-fatal error, keeping committed feed:', e.message);
    process.exit(0);
  });
}
