import test from 'node:test';
import assert from 'node:assert/strict';
import { buddy, POSE_NAMES, TRAINING, SPEED, BUDDY_CSS } from '../src/buddy.js';
import { durpy } from '../src/durpy.js';
test('Zeus and Mr. Durpy both have every move, at every power-up', () => {
  assert.deepEqual(Object.keys(SPEED).sort(), [...new Set([...POSE_NAMES, ...Object.keys(TRAINING)])].sort());
  for (const draw of [buddy, durpy]) for (const pose of Object.keys(SPEED)) {
    const looks = [[0, 0, 0], [4, 0, 0], [0, 4, 0], [0, 0, 4], [4, 4, 4]].map(([p, c, f]) => draw(pose, { tiers: { p, c, f } }));
    for (const svg of looks) { assert.ok(!/NaN|undefined|Infinity/.test(svg), pose); assert.equal(svg.match(/class="bf still"/g)?.length, 1, pose); assert.ok(BUDDY_CSS.includes(`@keyframes ${/animation:(bf\d+)/.exec(svg)[1]}{`), pose); }
    const bare = looks.map(s => s.replace(/\b(g|dw|db|b|dc)\d+/g, '')); assert.notEqual(bare[0], bare[1], pose + ' muscle'); assert.notEqual(bare[0], bare[3], pose + ' glow'); if (pose !== 'eat') assert.notEqual(bare[0], bare[2], pose + ' fire');
  }
});
