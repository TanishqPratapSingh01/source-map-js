/* -*- Mode: js; js-indent-level: 2; -*- */
/*
 * Copyright 2012 Mozilla Foundation and contributors
 * Licensed under the New BSD license. See LICENSE or:
 * http://opensource.org/licenses/BSD-3-Clause
 */

var test = require('node:test');
var assert = require('node:assert/strict');
var sourceMap = require('../source-map');

test('that the api is properly exposed in the top level', () => {
  assert.equal(typeof sourceMap.SourceMapGenerator, 'function');
  assert.equal(typeof sourceMap.SourceMapConsumer, 'function');
  assert.equal(typeof sourceMap.SourceNode, 'function');
});

test('the main entry and lib paths share the same constructors', () => {
  assert.equal(
    sourceMap.SourceMapGenerator,
    require('../lib/source-map-generator.js').SourceMapGenerator
  );
  assert.equal(
    sourceMap.SourceMapConsumer,
    require('../lib/source-map-consumer.js').SourceMapConsumer
  );
  assert.equal(
    sourceMap.SourceNode,
    require('../lib/source-node.js').SourceNode
  );
});

test('native ESM named exports match the CommonJS API', async () => {
  const entry = await import('../source-map.js');
  assert.equal(entry.SourceMapGenerator, sourceMap.SourceMapGenerator);
  assert.equal(entry.SourceMapConsumer, sourceMap.SourceMapConsumer);
  assert.equal(entry.SourceNode, sourceMap.SourceNode);
});
