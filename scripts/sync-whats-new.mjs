#!/usr/bin/env node
/**
 * sync-whats-new.mjs
 *
 * Single source of truth = connie-vault/Changelog.md (internal, gated).
 * This script generates the PUBLIC "What's New" page (docs/whats-new.md) from it,
 * filtering out internal-only bits (gated /operations links, the "how to add an
 * entry" template, behind-the-scenes notes, vault-local images).
 *
 * Runs automatically on `npm run build` (via the "prebuild" hook) and on demand
 * via `npm run sync-whats-new`.
 *
 * CI-SAFE: if the vault changelog isn't present (e.g. GitHub Actions, where only
 * docs.connie is checked out), it NO-OPS and keeps the committed page. It must
 * NEVER fail a build — any error exits 0.
 */
import { promises as fs } from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));

// Source: env override (for CI with a vault checkout) or the local sibling repo.
const SRC =
  process.env.CONNIE_VAULT_CHANGELOG ||
  path.resolve(__dirname, '../../../vault/connie-vault/Changelog.md');
const OUT = path.resolve(__dirname, '../docs/whats-new.md');
const JSON_OUT = path.resolve(__dirname, '../static/whats-new.json');

const KIND = { '✨': 'New', '⚡': 'Improved', '🔧': 'Fix', '📚': 'Docs' };

// Plain text for JSON: drop markdown emphasis, code ticks and link syntax.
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

// Pictures and gifs. Only files hosted on our help site (either address) under /img/ are shown, and at most MAX_MEDIA per entry.
const MAX_MEDIA = 3;
const MEDIA_LINE = /^!\[([^\]]*)\]\((https:\/\/docs\.(?:connie\.one|threadconnect\.com)\/img\/[\w./-]+\.(?:png|jpe?g|gif|webp))\)\s*$/;
const mediaOf = (block) =>
  block
    .split('\n')
    .map((l) => l.trim().match(MEDIA_LINE))
    .filter(Boolean)
    .slice(0, MAX_MEDIA)
    .map(([, alt, url]) => ({ url, alt: plain(alt) }));

// The help site has two addresses. The FEED keeps docs.connie.one until every ThreadConnect+ in use trusts the new one;
// the PAGE uses docs.threadconnect.com. An entry in the vault may be written with either.
const OLD_SITE = /https:\/\/docs\.connie\.one(?=[/)\s"]|$)/g;
const NEW_SITE = /https:\/\/docs\.threadconnect\.com(?=[/)\s"]|$)/g;

// On the page, pictures that follow each other become one row of small framed thumbnails. A click opens the full size.
function thumbnails(body) {
  const out = [];
  let row = [];
  let blanks = 0;
  const close = () => {
    if (row.length) {
      const cells = row.slice(0, MAX_MEDIA).map(({ url, alt }) => {
        const a = JSON.stringify(alt);
        const u = JSON.stringify(url);
        return `<a href=${u} target="_blank" rel="noopener noreferrer"><img src=${u} alt={${a}} title="Click to see it full size" loading="lazy" /></a>`;
      });
      out.push(`<div className="wn-media">${cells.join('')}</div>`);
      for (let i = 0; i < blanks; i++) out.push('');
    }
    row = [];
    blanks = 0;
  };
  for (const line of body.split('\n')) {
    const m = line.trim().match(MEDIA_LINE);
    if (m) {
      row.push({ alt: plain(m[1]), url: m[2] });
      blanks = 0;
    } else if (row.length && !line.trim()) blanks += 1;
    else {
      close();
      out.push(line);
    }
  }
  close();
  return out.join('\n');
}

// JSON Feed 1.1 built from the SAME filtered body that feeds the page.
function buildFeed(body) {
  const seen = new Map();
  const items = [];
  for (const block of body.split(/^(?=## )/m)) {
    const m = block.match(/^## (\d{4}-\d{2}-\d{2}) · (\S+) (.+)$/m);
    if (!m) continue;
    const [, date, tag, rawTitle] = m;
    const title = rawTitle.trim();
    let id = `threadconnect:${date}:${slug(title)}`;
    const n = (seen.get(id) || 0) + 1;
    seen.set(id, n);
    if (n > 1) id += `-${n}`;
    const wc = block.match(/^\*\*What changed:\*\*\s*([^\n]*(?:\n(?!\s*\n)[^\n]*)*)/m);
    const link = block.match(/^🔗.*?\]\((https:\/\/[^)\s]+)\)/m);
    const item = { id, title, date_published: `${date}T00:00:00Z`, tags: [tag], content_text: wc ? plain(wc[1]) : '' };
    if (link) item.url = link[1];
    item._changelog = { project: 'threadconnect' };
    if (KIND[tag]) item._changelog.kind = KIND[tag];
    const media = mediaOf(block);
    if (media.length) {
      item.image = media[0].url;
      item._changelog.media = media;
    }
    items.push(item);
  }
  return {
    version: 'https://jsonfeed.org/version/1.1',
    title: "What's New in ThreadConnect",
    home_page_url: 'https://docs.connie.one/whats-new',
    feed_url: 'https://docs.connie.one/whats-new.json',
    items,
  };
}

const HEADER = `---
title: "What's New"
sidebar_label: "What's New"
sidebar_position: 1
description: "The latest ThreadConnect features and improvements — what changed, and where to learn more."
hide_table_of_contents: true
---

{/* ⚠️ AUTO-GENERATED — do not edit by hand.
    Source of truth: connie-vault/Changelog.md (internal).
    Regenerate locally: npm run sync-whats-new  (also runs on npm run build). */}

# 🎉 What's New in ThreadConnect

The latest ThreadConnect features and improvements — newest first. Each item links to the full guide in these docs.

---
`;

async function main() {
  let raw;
  try {
    raw = await fs.readFile(SRC, 'utf8');
  } catch {
    console.warn(`[sync-whats-new] vault changelog not found at ${SRC} — keeping committed whats-new.md (no-op).`);
    return;
  }

  const startIdx = raw.search(/^## \d{4}-\d{2}-\d{2}/m);
  if (startIdx === -1) {
    console.warn('[sync-whats-new] no dated entries found — no-op.');
    return;
  }
  const endIdx = raw.search(/^## How to add an entry/m);
  let body = raw.slice(startIdx, endIdx === -1 ? undefined : endIdx);

  // Strip internal-only "Behind the scenes … — Documentation" blocks.
  body = body.replace(/### 🔒 Behind the scenes[\s\S]*?\*— Documentation\*\s*/g, '');

  // Line-level strips.
  body = body
    .split('\n')
    .filter((line) => {
      const t = line.trim();
      // Keep images that point to a public, fully-qualified asset (e.g. a gif/screenshot
      // hosted at https://docs.connie.one/img/...), so they render on the public page.
      // Strip vault-local images (./changelog-assets/...) — those are internal-only.
      if (t.startsWith('![')) return /\]\(https?:\/\//.test(t);
      if (t.includes('](/operations')) return false; // gated vault links
      if (/^\*—\s/.test(t)) return false; // leftover author signatures
      return true;
    })
    .join('\n');

  const feed = buildFeed(body.replace(NEW_SITE, 'https://docs.connie.one'));
  body = body.replace(OLD_SITE, 'https://docs.threadconnect.com');

  // Bulletproof MDX: escape stray "<" so a future entry can't break the build.
  body = thumbnails(body.replace(/</g, '&lt;'));

  // Tidy: collapse blank runs, drop leading + trailing orphan separators.
  body = body
    .replace(/\n{3,}/g, '\n\n')
    .replace(/^\s*---\s*\n/, '')
    .replace(/\n\s*-{3,}\s*$/, '')
    .trim();

  const footer = `

---

*Looking for help with a feature? See [Get Support](/get-support/overview).*
`;

  const out = `${HEADER}\n${body}\n${footer}`;
  await fs.writeFile(OUT, out, 'utf8');
  console.log(`[sync-whats-new] wrote ${path.relative(process.cwd(), OUT)} (${out.length} bytes) from vault changelog.`);

  await fs.mkdir(path.dirname(JSON_OUT), { recursive: true });
  await fs.writeFile(JSON_OUT, JSON.stringify(feed, null, 2) + '\n', 'utf8');
  console.log(`[sync-whats-new] wrote ${path.relative(process.cwd(), JSON_OUT)} (${feed.items.length} items).`);
}

main().catch((e) => {
  console.warn('[sync-whats-new] non-fatal error, keeping committed page:', e.message);
  process.exit(0);
});
