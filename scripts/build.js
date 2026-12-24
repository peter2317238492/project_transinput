'use strict';

// Inline local assets so the demo can be shared as one offline HTML file.
const fs = require('node:fs');
const path = require('node:path');
const root = path.join(__dirname, '..');
const read = name => fs.readFileSync(path.join(root, name), 'utf8');
const html = read('index.html')
  .replace(/<link rel="stylesheet" href="(src\/[^"]+)">/g, (_, file) => '<style>\n' + read(file) + '</style>')
  .replace(/<script src="(src\/[^"]+)"><\/script>/g, (_, file) => '<script>\n' + read(file) + '</script>');
fs.mkdirSync(path.join(root, 'dist'), { recursive: true });
fs.writeFileSync(path.join(root, 'dist', 'TransInput.html'), html);
console.log('Built dist/TransInput.html');
