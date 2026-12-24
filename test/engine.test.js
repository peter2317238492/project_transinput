'use strict';

const assert = require('node:assert/strict');
const test = require('node:test');
const { createDecoder, MAX_INPUT } = require('../src/engine.js');
const lexicon = require('../src/lexicon.js');
const { buildTable } = require('../scripts/export-rime.js');
const decode = createDecoder(lexicon);
const first = (input, target) => decode(input, target)[0]?.text;

test('medianlvbo uses two independent words, including without phrase hints', () => {
  const [result] = decode('medianlvbo');
  assert.equal(result.text, '中值滤波');
  assert.deepEqual(result.parts.map(p => [p.input, p.source, p.output]), [
    ['median', 'en', '中值'], ['lvbo', 'pinyin', '滤波'],
  ]);
  const wordsOnly = createDecoder({ entries: lexicon.entries, phrases: [] });
  assert.equal(wordsOnly('medianlvbo')[0].text, '中值滤波');
  assert.equal(first('imagegaussianlvbo'), '图像高斯滤波');
  assert.equal(first('radar图像filter'), '雷达图像滤波');
});

test('normalizes pinyin, full-width Latin, mixed case and kana', () => {
  for (const variant of ['ＭＥＤＩＡＮｌｖｂｏ', 'MedianLübo', 'medianlǜbō', 'medianlu:bo',
    'medianlubo', ' median lv bo ', 'zhongzhiFilter', '中值filter', 'median滤波']) {
    assert.equal(first(variant), '中值滤波', variant);
  }
  assert.equal(first('パソコンをツカウ'), '使用电脑');
  assert.equal(first('thank you:'), '谢谢你:');
});

test('binds three scripts in one phrase and resolves ambiguous particles', () => {
  const [result] = decode('电脑をtsukau', 'ja');
  assert.equal(result.text, 'パソコンを使う');
  assert.deepEqual(result.parts.map(p => p.source), ['zh', 'kana', 'romaji']);
  for (const [input, expected] of [
    ['学校niiku', '学校に行く'], ['明天はやすみ', '明日は休み'],
    ['今天はii天気', '今日はいい天気'], ['woaini', '愛してる'],
    ['study日语', '日本語を勉強する'], ['喝coffee', 'コーヒーを飲む'],
  ]) assert.equal(first(input, 'ja'), expected, input);
  assert.equal(first('电脑をtsukau'), '使用电脑');
  assert.equal(first('学校にiku'), '去学校');
});

test('English phrases are translated and can change word order', () => {
  for (const [input, expected] of [
    ['good morning', '早上好'], ['I love you', '我爱你'], ['hello world', '你好，世界'],
    ['standard deviation', '标准差'], ['computer vision', '计算机视觉'],
    ['machine learning', '机器学习'], ['fastfourierbianhuan', '快速傅里叶变换'],
  ]) assert.equal(first(input), expected, input);
});

test('prefers registered expressions and ranks distinct alternate meanings', () => {
  assert.deepEqual(decode('filter').map(x => x.text), ['滤波', '滤波器', '过滤']);
  assert.deepEqual(decode('medianfilter').map(x => x.text), ['中值滤波', '中值滤波器']);
  assert.equal(decode('filter', 'zh', 1).length, 1);
  assert.equal(decode('good morning').length, 1);
});

test('unknown runs and punctuation are preserved, without swallowing unmatched input', () => {
  for (const raw of ['', '   ', 'ZedXYZ', 'winter', 'here', 'helloZzz', '🙂']) {
    assert.deepEqual(decode(raw), [], raw);
  }
  assert.equal(first('XR9 medianlvbo!'), 'XR9 中值滤波!');
  assert.equal(first('🐈电脑をtsukau。', 'ja'), '🐈パソコンを使う。');
  assert.equal(first('hello UnknownXYZ'), '你好 UnknownXYZ');
  assert.throws(() => decode('hello', 'fr'), RangeError);
  assert.throws(() => decode('a'.repeat(MAX_INPUT + 1)), RangeError);
});

test('all exported Rime codes share their first candidate with the browser', () => {
  for (const target of ['zh', 'ja']) {
    const table = buildTable(lexicon.entries, lexicon.phrases, target);
    for (const [code, candidates] of table) {
      assert.equal(first(code, target), candidates.keys().next().value, target + ' ' + code);
    }
  }
});
