'use strict';

(() => {
  const $ = id => document.getElementById(id);
  const input = $('input');
  const result = $('result');
  const decode = TransInput.createDecoder(lexicon);
  const labels = { zh: '中文', ja: '日文', en: '英语', pinyin: '拼音', romaji: '罗马字', kana: '假名', raw: '保留' };
  const examples = [
    ['medianlvbo', 'zh'], ['gaussian滤波', 'zh'], ['signalchuli', 'zh'],
    ['电脑をtsukau', 'ja'], ['今天はii天気', 'ja'],
  ];
  let target = 'zh';
  let sentence = false;
  let composing = false;
  let choices = [];
  let selected = 0;
  let version = 0;
  let timer;
  const translators = new Map();
  const pending = new Map();

  function element(tag, text, className) {
    const el = document.createElement(tag);
    el.textContent = text;
    if (className) el.className = className;
    return el;
  }

  function updateOutput() {
    $('copy').disabled = $('reset').disabled = result.value.length === 0;
  }

  function commit(text) {
    if (!text) return;
    result.setRangeText(text, result.selectionStart, result.selectionEnd, 'end');
    result.scrollTop = result.scrollHeight;
    updateOutput();
    input.value = '';
    input.focus();
    refresh();
  }

  function showChoices() {
    const candidates = $('candidates');
    candidates.replaceChildren();
    choices.forEach(({ text }, i) => {
      const item = element('button', text, 'choice' + (i === selected ? ' active' : ''));
      if (!sentence) item.prepend(element('small', String(i + 1)));
      item.onclick = () => commit(text);
      item.lang = target;
      candidates.append(item);
    });
    if (!choices.length) {
      candidates.textContent = input.value.trim() ? '词库未命中，可保留原文。' : '输入后在这里选择候选词';
    }
    if (input.value && input.value !== choices[selected]?.text) {
      const raw = element('button', input.value, 'raw');
      raw.prepend(element('small', '原文'));
      raw.onclick = () => commit(input.value);
      candidates.append(raw);
    }

    if (sentence) return;
    const parts = $('parts');
    parts.replaceChildren();
    for (const part of choices[selected]?.parts || []) {
      const label = element('span', '', 'part');
      label.dataset.src = part.source;
      label.append(element('b', part.input), element('small', labels[part.source]));
      if (part.output && part.output !== part.input) label.append('→ ' + part.output);
      parts.append(label);
    }
    if (!parts.childElementCount) parts.textContent = '可连写，也可用 Shift + 空格分词';
  }

  // The browser model is optional. It is never created on page load or from
  // mixed input. The first request for each language pair needs a button click.
  async function enableTranslation(retrying = false) {
    const language = target;
    if (pending.has(language)) return;
    const download = { controller: new AbortController(), progress: 0 };
    pending.set(language, download);
    try {
      const request = window.Translator.create({
        sourceLanguage: 'en', targetLanguage: language, signal: download.controller.signal,
        monitor(monitor) {
          monitor.addEventListener('downloadprogress', event => {
            download.progress = Math.round(event.loaded * 100);
            if (target === language && pending.get(language) === download && $('progress')) {
              $('progress').textContent = download.progress + '%';
            }
          });
        },
      });
      refresh();
      const translator = await request;
      if (download.controller.signal.aborted) return;
      translators.set(language, translator);
    } catch {
      if (!download.controller.signal.aborted && language === target && sentence) {
        $('parts').textContent = '未能启用，请检查浏览器的模型支持和下载权限。';
        $('candidates').replaceChildren(enableButton());
      }
      return;
    } finally {
      if (pending.get(language) === download) pending.delete(language);
    }
    if (sentence && target === language) refresh(retrying);
  }

  function enableButton() {
    const button = element('button', '启用本地英文翻译', 'primary');
    button.onclick = () => enableTranslation();
    return button;
  }

  function translateSentence(revision, retrying) {
    const status = $('candidates');
    const text = input.value.trim();
    $('parts').textContent = '英语 → ' + (target === 'zh' ? '中文' : '日本語') + ' · 使用浏览器本地翻译';
    if (!window.Translator?.create) {
      status.textContent = '当前浏览器未提供本地翻译。可用支持 Translator API 的桌面版 Chrome，或切回混合输入。';
      return;
    }
    if (pending.has(target)) {
      const download = pending.get(target);
      const progress = element('span', download.progress + '%');
      progress.id = 'progress';
      const cancel = element('button', '取消', 'text-button');
      cancel.onclick = () => {
        pending.delete(target);
        download.controller.abort();
        refresh();
      };
      status.replaceChildren('正在准备本地模型', progress, cancel);
      return;
    }
    const translator = translators.get(target);
    if (!translator) {
      status.replaceChildren(enableButton(), '首次启用可能需要联网下载模型。');
      return;
    }
    if (!text) {
      status.textContent = '请输入英文句子';
      return;
    }
    status.textContent = '正在翻译…';
    timer = setTimeout(async () => {
      try {
        const translated = await translator.translate(text);
        if (version !== revision) return;
        choices = [{ text: translated }];
        showChoices();
      } catch {
        if (version !== revision) return;
        // Installing a second language pack can invalidate an existing
        // session. Reopen it at most once, only if the pack is already local.
        translators.delete(target);
        translator.destroy?.();
        if (!retrying && window.Translator.availability) {
          const pair = { sourceLanguage: 'en', targetLanguage: target };
          const state = await window.Translator.availability(pair).catch(() => 'unavailable');
          if (version !== revision) return;
          if (state === 'available') return enableTranslation(true);
        }
        status.replaceChildren('本地翻译失败。可重新启用，或按 Shift + Enter 保留原文。', enableButton());
      }
    }, 250);
  }

  function refresh(retrying = false) {
    clearTimeout(timer);
    version++;
    choices = [];
    selected = 0;
    $('clear').hidden = !input.value;
    if (sentence) {
      translateSentence(version, retrying);
    } else {
      choices = decode(input.value, target);
      showChoices();
    }
  }

  function setup() {
    $('mixed').setAttribute('aria-pressed', String(!sentence));
    $('sentence').setAttribute('aria-pressed', String(sentence));
    for (const button of document.querySelectorAll('[data-target]')) {
      button.setAttribute('aria-pressed', String(button.dataset.target === target));
    }
    input.placeholder = sentence ? '输入英文句子…' : '在这里混合输入…';
    const shortcuts = sentence
      ? [['Enter', '输入译文'], ['Shift + Enter', '保留原文'], ['Esc', '清空']]
      : [['空格', '确认'], ['1–5', '选词'], ['Enter', '保留原文'], ['Esc', '清空']];
    $('shortcuts').replaceChildren();
    for (const [key, detail] of shortcuts) {
      const item = element('span', detail);
      item.prepend(element('kbd', key));
      $('shortcuts').append(item);
    }
    $('examples').replaceChildren();
    const options = sentence
      ? [['How are you today?', 'zh'], ['I would like a cup of coffee.', 'ja']] : examples;
    for (const [text, lang] of options) {
      const example = element('button', text);
      example.title = '输出为' + (lang === 'zh' ? '中文' : '日语');
      example.onclick = () => {
        target = lang;
        input.value = text;
        setup();
        input.select();
      };
      $('examples').append(example);
    }
    input.focus({ preventScroll: true });
    refresh();
  }

  input.addEventListener('compositionstart', () => { composing = true; });
  input.addEventListener('compositionend', () => { composing = false; refresh(); });
  input.addEventListener('input', () => { if (!composing) refresh(); });
  input.addEventListener('keydown', event => {
    if (event.isComposing || composing || event.keyCode === 229 || event.ctrlKey || event.altKey || event.metaKey) return;
    const key = event.key;
    if (key === 'Escape') {
      input.value = '';
      refresh();
    } else if (key === 'Enter') {
      if (!sentence || event.shiftKey) commit(input.value);
      else commit(choices[0]?.text);
    } else if (!sentence && choices.length && !event.shiftKey) {
      if (key === ' ') commit(choices[selected].text);
      else if (/^[1-5]$/.test(key) && choices[Number(key) - 1]) commit(choices[Number(key) - 1].text);
      else if (key === 'ArrowDown' || key === 'ArrowUp') {
        selected = (selected + (key === 'ArrowDown' ? 1 : -1) + choices.length) % choices.length;
        showChoices();
      } else return;
    } else return;
    event.preventDefault();
  });

  for (const button of document.querySelectorAll('[data-target]')) {
    button.onclick = () => { target = button.dataset.target; setup(); };
  }
  $('mixed').onclick = () => { sentence = false; setup(); };
  $('sentence').onclick = () => { sentence = true; setup(); };
  $('help').onclick = () => $('instructions').showModal();
  $('clear').onclick = () => { input.value = ''; input.focus(); refresh(); };
  $('reset').onclick = () => { result.value = ''; updateOutput(); input.focus(); };
  result.addEventListener('input', updateOutput);
  $('copy').onclick = async () => {
    const label = $('copy').querySelector('span');
    try {
      await navigator.clipboard.writeText(result.value);
      label.textContent = '已复制';
    } catch {
      result.focus();
      result.select();
      label.textContent = '已选中，请手动复制';
    }
    setTimeout(() => { label.textContent = '复制'; }, 1800);
  };
  $('coverage').textContent = '内置 ' + lexicon.entries.length + ' 个词条 · ' + lexicon.phrases.length + ' 个短语';
  setup();
  input.select();
})();
