import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
test('no two parts of the app set a layout on the same class name', () => { // this once squashed the This week chart
  const names = [...readFileSync(new URL('../src/style.css', import.meta.url), 'utf8').matchAll(/(?:^|[}\n])\s*(\.[a-z][\w-]*)(?=\{[^}]*display:)/g)].map(m => m[1]);
  assert.ok(names.length > 5); assert.deepEqual(names.filter((n, i) => names.indexOf(n) !== i), []);
});
