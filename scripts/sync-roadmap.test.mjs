// S44 — builder's unit tests for the roadmap feed. Run: npm run test:roadmap
// (QA writes and runs its own fixtures; these are the builder's self-checks.)
import test from 'node:test';
import assert from 'node:assert';
import { buildRoadmapFeed } from './sync-roadmap.mjs';

const SRC = `# ThreadConnect Roadmap

**Updated:** 2026-12-15

## Now

### Shown item
**What it is:** A thing staff will see, with a [link](https://example.test) and *emphasis*.
**Asked for by staff:** yes
**Visibility:** public
**Internal:** LEAK-internal-line costs $5,000, ask Jane Doe

Loose paragraph LEAK-loose.

### LEAK-no-line item
**What it is:** LEAK-no-line text

### LEAK-misspelled item
**What it is:** LEAK-misspelled text
**Visibility:** pubic

### LEAK-capital item
**What it is:** LEAK-capital text
**Visibility:** Public

## Parking

### LEAK-wrong-section item
**What it is:** LEAK-wrong-section text
**Visibility:** public

## Later

### Second shown item
**Visibility:** public

## Internal

LEAK-internal-section text
### LEAK-internal-heading item
**Visibility:** public
`;

test('only exact-public items under Now / Next / Later are published', () => {
  const feed = buildRoadmapFeed(SRC);
  assert.deepStrictEqual(feed.items.map((i) => i.title), ['Shown item', 'Second shown item']);
  assert.ok(!JSON.stringify(feed).includes('LEAK'));
  assert.ok(!JSON.stringify(feed).includes('$'));
});

test('item shape, stage and asked-by-staff flag', () => {
  const [a, b] = buildRoadmapFeed(SRC).items;
  assert.strictEqual(a.id, 'threadconnect:roadmap:shown-item');
  assert.strictEqual(a.content_text, 'A thing staff will see, with a link and emphasis.');
  assert.deepStrictEqual(a._roadmap, { stage: 'now', asked_by_staff: true });
  assert.deepStrictEqual(b._roadmap, { stage: 'later', asked_by_staff: false });
  assert.strictEqual(b.content_text, '');
});

test('feed header and updated date', () => {
  const feed = buildRoadmapFeed(SRC);
  assert.strictEqual(feed.version, 'https://jsonfeed.org/version/1.1');
  assert.deepStrictEqual(feed._roadmap, { updated: '2026-12-15' });
});

test('well-formed source with no public item gives an empty feed', () => {
  const feed = buildRoadmapFeed('## Now\n\n### Hidden\n**What it is:** x\n');
  assert.deepStrictEqual(feed.items, []);
});

test('a source that is not a roadmap is a no-op (null)', () => {
  assert.strictEqual(buildRoadmapFeed('# Just a page\n\n### Thing\n**Visibility:** public\n'), null);
  assert.strictEqual(buildRoadmapFeed('## Now\u0000binary'), null);
  assert.strictEqual(buildRoadmapFeed(''), null);
});

test('same source gives the same bytes', () => {
  assert.strictEqual(JSON.stringify(buildRoadmapFeed(SRC)), JSON.stringify(buildRoadmapFeed(SRC)));
});

test('pictures: only from a public item, only files on docs.connie.one/img, three at most', () => {
  const pic = (u) => `**Picture:** ![Words](${u})\n`;
  const ok = 'https://docs.connie.one/img/roadmap/a.gif';
  const feed = buildRoadmapFeed(
    `## Now\n\n### One\n**What it is:** x\n**Visibility:** public\n${pic('https://evil.test/img/a.gif')}${pic('./a.png')}${pic(ok).repeat(4)}\n### LEAK\n${pic(ok)}\n### Two\n**Visibility:** public\n`,
  );
  assert.deepEqual(feed.items.map((i) => i.title), ['One', 'Two']);
  assert.equal(feed.items[0].image, ok);
  assert.deepEqual(feed.items[0]._roadmap.media, Array(3).fill({ url: ok, alt: 'Words' }));
  assert.ok(!('image' in feed.items[1]) && !('media' in feed.items[1]._roadmap));
});
