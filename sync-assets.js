#!/usr/bin/env node
/**
 * Synchronise les assets web (racine) vers portfolio-apk et portfolio_flutter
 * Usage: node sync-assets.js
 */

const fs = require('fs');
const path = require('path');

const ROOT = __dirname;
const TARGETS = [
  { src: '', dest: 'portfolio-apk/app/src/main/assets/www' },
  { src: '', dest: 'portfolio_flutter/assets/www' }
];

const FILES = [
  'index.html',
  'css/style.css',
  'js/script.js',
  'js/config.js',
  'js/loader.js'
];

const DIRS = ['css', 'js', 'images'];

function copyFile(src, dest) {
  const destDir = path.dirname(dest);
  if (!fs.existsSync(destDir)) {
    fs.mkdirSync(destDir, { recursive: true });
  }
  fs.copyFileSync(src, dest);
  console.log('  ✓', path.relative(ROOT, dest));
}

function copyDir(srcDir, destDir) {
  if (!fs.existsSync(srcDir)) return;
  if (!fs.existsSync(destDir)) {
    fs.mkdirSync(destDir, { recursive: true });
  }
  const entries = fs.readdirSync(srcDir, { withFileTypes: true });
  for (const entry of entries) {
    const srcPath = path.join(srcDir, entry.name);
    const destPath = path.join(destDir, entry.name);
    if (entry.isDirectory()) {
      copyDir(srcPath, destPath);
    } else {
      fs.copyFileSync(srcPath, destPath);
      console.log('  ✓', path.relative(ROOT, destPath));
    }
  }
}

console.log('Synchronisation des assets...\n');

for (const target of TARGETS) {
  const destBase = path.join(ROOT, target.dest);
  console.log('→', target.dest);

  for (const file of FILES) {
    const src = path.join(ROOT, file);
    const dest = path.join(destBase, file);
    if (fs.existsSync(src)) {
      copyFile(src, dest);
    }
  }

  for (const dir of DIRS) {
    const srcDir = path.join(ROOT, dir);
    const destDir = path.join(destBase, dir);
    if (fs.existsSync(srcDir)) {
      copyDir(srcDir, destDir);
    }
  }
  console.log('');
}

console.log('Synchronisation terminée.');
