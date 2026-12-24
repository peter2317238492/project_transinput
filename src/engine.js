'use strict';

// Source script is inferred per matched spelling, never for the whole string.
const TransInput = (() => {
  const MAX_INPUT = 128;
  const fields = ['zh', 'ja', 'en', 'pinyin', 'romaji', 'kana'];
  const isLatin = c => /^[a-z]$/.test(c);
  const node = () => ({ next: new Map(), values: [] });

  function insert(root, keys, value) {
    let here = root;
    for (const key of keys) {
      if (!here.next.has(key)) here.next.set(key, node());
      here = here.next.get(key);
    }
    here.values.push(value);
  }

  function normalize(c) {
    return c.normalize('NFKC').toLowerCase()
      .replace(/[üǖǘǚǜ]/g, 'v')
      .replace(/[āáǎàēéěèīíǐìōóǒòūúǔù]/g, x => x.normalize('NFD')[0])
      .replace(/[ァ-ヶ]/g, x => String.fromCodePoint(x.codePointAt(0) - 0x60));
  }

  // Preserve the original spelling for display and unknown words.
  function splitInput(text) {
    const units = [];
    let gap = '';
    for (const raw of text.trim().normalize('NFC')) {
      if (/\s/u.test(raw)) {
        gap += raw;
      } else if (raw === ':' && !gap && units.at(-1)?.key === 'u' && units.at(-2)?.key === 'l') {
        units.at(-1).key = 'v';
        units.at(-1).raw += raw;
      } else {
        units.push({ raw, key: normalize(raw), gap });
        gap = '';
      }
    }
    return units;
  }

  function createDecoder({ entries, phrases }) {
    const words = node();
    const patterns = node();
    const ids = new Set();
    entries.forEach(([id, ...values], rank) => {
      if (ids.has(id)) throw new Error('Duplicate entry ' + id);
      ids.add(id);
      const seen = new Set();
      values.forEach((aliases, column) => {
        for (const alias of aliases.split('|')) {
          const key = normalize(alias);
          if (!key || seen.has(key)) continue;
          seen.add(key);
          const source = /^[ぁ-んァ-ヶー]+$/u.test(alias) ? 'kana' : fields[column];
          insert(words, key, { id, source, zh: values[0], ja: values[1], rank });
        }
      });
    });
    phrases.forEach(([idsText, zh, ja], rank) => {
      const keys = idsText.split(' ');
      if (keys.some(id => !ids.has(id))) throw new Error('Unknown ID in ' + idsText);
      insert(patterns, keys, { zh, ja, rank });
    });

    // First find every vocabulary match. Multiple segmentations may coexist,
    // e.g. "ni" can be 你 or the particle に in 学校niiku.
    function match(units, start) {
      const matches = [];
      let here = words;
      let input = '';
      for (let i = start; i < units.length; i++) {
        here = here.next.get(units[i].key);
        if (!here) break;
        input += (i > start ? units[i].gap : '') + units[i].raw;
        for (const word of here.values) {
          matches.push({ ...word, input, end: i + 1 });
        }
      }
      return matches;
    }

    function decode(input, target = 'zh', limit = 5) {
      if (!['zh', 'ja'].includes(target)) throw new RangeError('Unsupported target');
      if (input.length > MAX_INPUT) throw new RangeError('Input exceeds ' + MAX_INPUT);
      const units = splitInput(input);
      const n = units.length;
      if (!n) return [];
      const lattice = units.map((_, i) => match(units, i));
      const paths = Array.from({ length: n + 1 }, () => []);
      paths[n].push({ text: '', score: 0, unknown: 0, parts: [] });

      // Work backwards. A phrase edge consumes a sequence of word IDs, so it
      // can reorder the translation without enumerating spelling combinations.
      for (let i = n - 1; i >= 0; i--) {
        const best = new Map();
        function append(end, output, parts, score, unknown = 0, phrase = false) {
          for (const tail of paths[end]) {
            const next = tail.parts[0];
            if (!phrase && !unknown && next && next.source !== 'raw' && !units[end].gap &&
                isLatin(units[end - 1].key) && isLatin(units[end].key) &&
                end - i <= 2 && next.input.length <= 2) continue;
            const gap = (unknown || tail.parts[0]?.source === 'raw') ? units[end]?.gap || '' : '';
            const text = output + gap + tail.text;
            const cost = unknown + tail.unknown;
            const value = score + tail.score;
            const prev = best.get(text);
            if (prev && (prev.unknown < cost || (prev.unknown === cost && prev.score >= value))) continue;
            best.set(text, { text, unknown: cost, score: value, parts: parts.concat(tail.parts),
              exactPhrase: phrase && end === n });
          }
        }

        function extend(index, pattern, prefix) {
          for (const word of lattice[index] || []) {
            const part = { id: word.id, input: word.input, source: word.source, output: word[target] };
            if (prefix.length === 0 && word[target]) {
              append(word.end, word[target], [part], -1 - word.rank / (entries.length + 1));
            }
            const branch = pattern.next.get(word.id);
            if (!branch) continue;
            const parts = prefix.concat(part);
            for (const phrase of branch.values) {
              if (phrase[target]) {
                append(word.end, phrase[target], parts, parts.length - phrase.rank / (phrases.length + 1), 0, true);
              }
            }
            if (branch.next.size) extend(word.end, branch, parts);
          }
        }
        extend(i, patterns, []);

        // Unknown Latin runs stay intact. Do not turn "winter" into pieces
        // just because a short alias happens to match its prefix or suffix.
        const latin = isLatin(units[i].key);
        if (!latin || i === 0 || units[i].gap || !isLatin(units[i - 1].key)) {
          let end = i + 1;
          while (latin && end < n && !units[end].gap && isLatin(units[end].key)) end++;
          const raw = units.slice(i, end).map(u => u.raw).join('');
          append(end, raw, [{ input: raw, source: 'raw', output: raw }], 0, end - i);
        }

        const ranked = [...best.values()].sort((a, b) => a.unknown - b.unknown || b.score - a.score);
        paths[i] = ranked.filter(p => p.unknown === ranked[0].unknown).slice(0, 8);
      }
      const exact = paths[0].filter(p => p.exactPhrase);
      const results = exact.length ? exact : paths[0].filter(p => p.unknown < n);
      return results.slice(0, limit).map(({ text, parts, unknown }) => ({ text, parts, unknown }));
    }
    return decode;
  }

  return { createDecoder, MAX_INPUT };
})();

if (typeof module !== 'undefined') module.exports = TransInput;
