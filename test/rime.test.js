'use strict';

const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const test = require('node:test');
const { buildTable, generateFiles } = require('../scripts/export-rime.js');

test('Rime expands letter aliases and ranks phrases before words', () => {
  const entries = [
    ['a', '甲', 'あ', 'a|A|a-b', 'jia|jiǎ', '', 'あ'],
    ['b', '乙', 'い', 'b', 'yi', '', 'い'],
    ['ab', '丙', '', 'ab', '', '', ''],
    ['other', '丁', '', 'ab', '', '', ''],
    ['dup', '甲乙', '', 'ab', '', '', ''],
  ];
  const phrases = [['a b', '甲乙', '']];
  const zh = buildTable(entries, phrases, 'zh');
  assert.deepEqual([...zh.get('ab').keys()], ['甲乙', '丙', '丁']);
  const [first, second, third] = zh.get('ab').values();
  assert.ok(first > second && second > third);
  for (const code of ['ayi', 'jiab', 'jiayi']) {
    assert.equal(zh.get(code).get('甲乙'), first);
  }
  for (const code of zh.keys()) assert.match(code, /^[a-z]+$/);
  assert.equal(buildTable(entries, phrases, 'ja').has('ab'), false);
});

test('Rime fails explicitly on broken references and excessive expansion', () => {
  const entries = [['a', '甲', '', 'a|b|c|d', '', '', '']];
  assert.throws(() => buildTable(entries, [['a bad', '甲', '']], 'zh'), /Unknown entry/);
  assert.throws(() => buildTable(entries, [['a a a a a a a', '甲', '']], 'zh'), /combinations/);
  const long = [['x', '甲', '', 'a'.repeat(65), '', '', '']];
  assert.throws(() => buildTable(long, [], 'zh'), /longer/);
});

test('Rime dictionaries expose the intended first candidates and stable weights', () => {
  const { entries, phrases } = require('../src/lexicon.js');
  const checks = {
    zh: { medianlvbo: '中值滤波', medianfilter: '中值滤波', gaussianlvbo: '高斯滤波' },
    ja: { diannaowotsukau: 'パソコンを使う', gakkouniiku: '学校に行く' },
  };
  for (const [target, examples] of Object.entries(checks)) {
    const table = buildTable(entries, phrases, target);
    for (const [code, expected] of Object.entries(examples)) {
      assert.equal(table.get(code)?.keys().next().value, expected, code);
    }
    for (const [code, candidates] of table) {
      assert.match(code, /^[a-z]{1,64}$/);
      let previous = Infinity;
      for (const weight of candidates.values()) {
        assert.ok(weight > 0 && weight < previous, code);
        previous = weight;
      }
    }
  }
});

test('Rime files match the current lexicon and generator', () => {
  const files = generateFiles(require('../src/lexicon.js'));
  assert.equal(Object.keys(files).length, 4);
  for (const [name, expected] of Object.entries(files)) {
    const file = path.join(__dirname, '..', 'rime', name);
    const actual = fs.readFileSync(file, 'utf8').replace(/\r\n/g, '\n');
    assert.ok(actual === expected, `Regenerate ${name} with node scripts/export-rime.js`);
  }
});
