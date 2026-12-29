// Logique du jeu sans affichage. Les niveaux ont leur propre vérification : `npm run check:levels`.
import assert from 'node:assert/strict';
import test from 'node:test';
import { hashString, mulberry32 } from '../src/core/random.js';
import { Tweens, clamp, lerp } from '../src/core/tween.js';
import { LEVELS } from '../src/game/levels.js';
import { findPath } from '../src/game/pathfinding.js';
import { GEMS, countObjects, reflect } from '../src/game/tiles.js';

// Stockage du navigateur, avec une sauvegarde abîmée au départ.
const saved = new Map([['shine:progress', '{abîmé']]);
globalThis.localStorage = { getItem: (k) => saved.get(k) ?? null, setItem: (k, v) => { saved.set(k, v); } };
const { progress } = await import('../src/core/progress.js');

test('chaque niveau a un identifiant unique et un nom', () => {
  assert.ok(LEVELS.length > 0);
  assert.equal(new Set(LEVELS.map((l) => l.id)).size, LEVELS.length);
  for (const l of LEVELS) assert.ok(l.name && countObjects(l, GEMS) >= 0, l.id);
});

test('le décor est le même à chaque visite', () => {
  const draw = (seed) => { const r = mulberry32(seed); return [r(), r(), r()]; };
  assert.deepEqual(draw(hashString('ile')), draw(hashString('ile')));
  assert.notDeepEqual(draw(1), draw(2));
  assert.ok(draw(3).every((x) => x >= 0 && x < 1));
});

test('le chemin contourne les murs', () => {
  const rows = ['..#.', '.##.', '....'];
  const tiles = rows.map((r, z) => [...r].map((c, x) => ({ x, z, wall: c === '#' })));
  const level = { tileAt: (x, z) => tiles[z]?.[x], isWalkable: (t) => !t.wall, canStep: (_, t) => !t.wall };
  const path = findPath(level, tiles[0][0], tiles[0][3]);
  assert.equal(path.length, 7);
  assert.equal(path.at(-1), tiles[0][3]);
  assert.deepEqual(findPath(level, tiles[0][0], tiles[0][0]), []);
  assert.equal(findPath(level, tiles[0][0], tiles[0][2]), null);
});

test('les miroirs renvoient le rayon, et deux fois le ramènent', () => {
  for (const m of ['/', '\\']) for (const d of [[1, 0], [0, 1], [-1, 0], [0, -1]]) {
    const r = reflect(m, d);
    assert.notDeepEqual(r.map(Math.abs), d.map(Math.abs));
    assert.deepEqual(reflect(m, r).map((x) => x + 0), d);
  }
});

test('la progression garde les records et survit à une sauvegarde abîmée', () => {
  assert.equal(progress.hasSave, false);
  progress.complete(0, 'a', { gems: 2, steps: 30, time: 60, curios: ['x'] }, 3);
  const record = progress.complete(0, 'a', { gems: 1, steps: 20, time: 90, curios: ['y'] }, 3);
  assert.deepEqual(record, { steps: true, time: false });
  const { gems, steps, time, curios, runs } = progress.level('a');
  assert.deepEqual({ gems, steps, time, curios, runs }, { gems: 2, steps: 20, time: 60, curios: ['x', 'y'], runs: 2 });
  assert.ok(progress.isUnlocked(1) && !progress.isUnlocked(2));
  assert.equal(JSON.parse(saved.get('shine:progress')).unlocked, 2);
  progress.reset();
  assert.equal(progress.hasSave, false);
});

test('les animations commencent, avancent et finissent une seule fois', () => {
  const tweens = new Tweens();
  const seen = [];
  tweens.add({ duration: 1, delay: 0.5, onStart: () => seen.push('début'), onUpdate: (k) => seen.push(k), onComplete: () => seen.push('fin') });
  for (const dt of [0.25, 0.75, 5, 5]) tweens.update(dt);
  assert.deepEqual(seen, ['début', 0.5, 1, 'fin']);
  assert.equal(tweens.list.length, 0);
  assert.equal(clamp(5, 0, 1), 1);
  assert.equal(lerp(0, 10, 0.3), 3);
});
