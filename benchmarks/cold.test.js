'use strict';

const assert = require('node:assert/strict');
const { execFileSync } = require('node:child_process');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { test } = require('node:test');
const { hashString, mixResult } = require('./helpers');

const lib = path.resolve(__dirname, '../source-map.js');
function sample(fixture, job, entry = lib) {
  const result = JSON.parse(
    execFileSync(
      process.execPath,
      [path.join(__dirname, 'cold.js'), entry, fixture, job],
      { encoding: 'utf8' }
    )
  );
  assert.ok(result.ns > 0);
  return result.checksum;
}

test('load the requested entry point in isolation', () => {
  assert.equal(sample('startup', 'require-generator'), 'SourceMapGenerator');
  assert.equal(
    sample('startup', 'require-main'),
    'SourceMapConsumer,SourceMapGenerator,SourceNode'
  );
});

test('build, copy and composition all preserve the same identity map', () => {
  for (const size of [30, 300]) {
    const fixture = 'first-' + size;
    const built = sample(fixture, 'build');
    assert.equal(sample(fixture, 'from-source-map'), built);
    assert.equal(sample(fixture, 'apply-source-map'), built);
  }
  assert.notEqual(sample('first-30', 'build'), sample('first-300', 'build'));
});

test('read does exactly 19 lookups per map with no warm-up or checksum pass', (t) => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'cold-read-'));
  t.after(() => fs.rmSync(dir, { recursive: true, force: true }));
  const entry = path.join(dir, 'probe.js');
  fs.writeFileSync(
    entry,
    `
    let maps = 0, lookups = 0;
    exports.SourceMapConsumer = class {
      constructor() { maps++; }
      originalPositionFor(position) { lookups++; return position; }
    };
    process.on('exit', () => {
      require('node:fs').writeFileSync(__filename + '.counts', JSON.stringify([maps, lookups]));
    });
  `
  );
  let hash = 0;
  for (let i = 0; i < 19; i++) {
    hash = mixResult(hash, { line: 1, column: Math.floor((i * 29) / 18) });
  }
  for (const [fixture, count] of [
    ['first-30', 1],
    ['batch-30', 300],
  ]) {
    let expected = 0;
    for (let i = 0; i < count; i++)
      expected = hashString(expected, String(hash));
    assert.equal(sample(fixture, 'read', entry), expected);
    assert.deepEqual(JSON.parse(fs.readFileSync(entry + '.counts', 'utf8')), [
      count,
      19 * count,
    ]);
  }
});
