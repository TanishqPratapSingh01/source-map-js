'use strict';

// Each invocation measures one job in a fresh process. In particular, a
// checksum pass before starting the clock would warm up the code under test.
const path = require('path');
const { hashString, mixResult } = require('./helpers');
const now = process.hrtime.bigint;

const CASES = [
  { name: 'require-main', description: 'Load source-map.js', load: true },
  {
    name: 'require-generator',
    description: 'Load lib/source-map-generator.js',
    load: true,
  },
  { name: 'build', description: 'Build and serialize a map' },
  { name: 'read', description: 'Read a map and look up 19 positions' },
  {
    name: 'from-source-map',
    description: 'Copy a map via fromSourceMap and serialize',
  },
  {
    name: 'apply-source-map',
    description: 'Build, compose and serialize a map',
  },
];

const FIXTURES = {
  'first-30': { size: 30, count: 1 },
  'first-300': { size: 300, count: 1 },
  'batch-30': { size: 30, count: 300 },
  'batch-300': { size: 300, count: 300 },
};

function measure(lib, fixture, job) {
  if (job === 'require-main' || job === 'require-generator') {
    const entry =
      job === 'require-main'
        ? lib
        : path.join(path.dirname(lib), 'lib/source-map-generator.js');
    const start = now();
    const loaded = require(entry);
    const ns = Number(now() - start);
    return { ns, checksum: Object.keys(loaded).sort().join(',') };
  }

  const { size, count } = FIXTURES[fixture];
  const { SourceMapGenerator, SourceMapConsumer } = require(lib);
  // One line. AAAA starts at column zero, CAAC advances both columns by one.
  const map = {
    version: 3,
    names: [],
    sources: ['input.css'],
    mappings: 'AAAA' + ',CAAC'.repeat(size - 1),
  };
  const args = Array.from({ length: size }, (_, column) => ({
    generated: { line: 1, column },
    original: { line: 1, column },
    source: job === 'apply-source-map' ? 'middle.css' : 'input.css',
  }));
  const queries = Array.from({ length: 19 }, (_, i) => ({
    line: 1,
    column: Math.floor((i * (size - 1)) / 18),
  }));

  function run() {
    if (job === 'read') {
      const consumer = new SourceMapConsumer(map);
      let hash = 0;
      for (const query of queries)
        hash = mixResult(hash, consumer.originalPositionFor(query));
      return hash;
    }
    if (job === 'from-source-map') {
      return SourceMapGenerator.fromSourceMap(
        new SourceMapConsumer(map)
      ).toString();
    }
    const generator = new SourceMapGenerator();
    for (const arg of args) generator.addMapping(arg);
    if (job === 'apply-source-map')
      generator.applySourceMap(new SourceMapConsumer(map), 'middle.css');
    return generator.toString();
  }

  const results = new Array(count);
  const start = now();
  for (let i = 0; i < count; i++) results[i] = run();
  const ns = Number(now() - start);
  const checksum = results.reduce(
    (hash, result) => hashString(hash, String(result)),
    0
  );
  return { ns, checksum };
}

exports.CASES = CASES;
exports.FIXTURES = FIXTURES;
if (require.main === module) {
  const [lib, fixture, job] = process.argv.slice(2);
  process.stdout.write(JSON.stringify(measure(lib, fixture, job)) + '\n');
}
