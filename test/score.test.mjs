import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { runInNewContext } from 'node:vm';
import { scoreYear } from '../src/score.mjs';

const read = path => readFileSync(new URL('../' + path, import.meta.url), 'utf8');
const { steps, voices } = JSON.parse(read('site.config.json'));
const bars = steps.map((step, i) => scoreYear(step, i, voices));

test('every year has a distinct four-beat phrase and follows the mixer', () => {
  const phrases = new Set();
  for (const [i, bar] of bars.entries()) {
    assert.equal(bar.length, 16);
    const events = bar.flat();
    assert.ok(events.every(e => Number.isFinite(e.note) && e.level > 0));
    const phrase = bar.map(notes => notes.find(e => ['pluck', 'dub'].includes(e.kind))?.note);
    phrases.add(JSON.stringify(phrase));
    for (const v of voices) {
      assert.equal(events.some(e => e.voice === v.id), Boolean(v.pattern[i]), steps[i].year + ' ' + v.id);
    }
  }
  assert.equal(phrases.size, 16);
});

test('the 2024 breakdown leads back to the opening motif and a busier AI part', () => {
  const notes = (year, kind) => bars[steps.findIndex(s => s.year === year)]
    .flat().filter(e => e.kind === kind).map(e => e.note);
  assert.equal(notes(2024, 'kick').length, 1);
  assert.ok(notes(2025, 'snare').length > 0);
  assert.deepEqual(notes(2026, 'pluck').slice(0, 3), notes(2011, 'pluck').slice(0, 3));
  assert.ok(notes(2026, 'arp').length > notes(2016, 'arp').length);
});

test('loop variations keep the original bar and its voice controls intact', () => {
  // Load the same classic script used when opening the site directly from disk.
  const app = { document: { getElementById: () => null } };
  runInNewContext(read('src/bm16.js'), app);
  for (const bar of bars) {
    const original = JSON.stringify(bar);
    const passes = [0, 1, 2, 3].map(pass => bar.map((notes, t) => app.loopNotes(notes, pass, t)));
    assert.equal(JSON.stringify(passes[0]), original);
    assert.equal(new Set(passes.map(p => JSON.stringify(p))).size, 4);
    const mixer = p => p.flat().filter(e => e.voice);
    for (const pass of passes) assert.deepEqual(mixer(pass), mixer(bar));
    assert.equal(JSON.stringify(bar), original);
  }
});
