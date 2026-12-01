import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { describe, it } from 'node:test';
import { MAX_IMAGE_BYTES, findImageProblems } from '../lib/image-budget.mjs';

function imagesDir(files) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'cronache-images-'));
  for (const [name, bytes] of Object.entries(files)) {
    fs.mkdirSync(path.dirname(path.join(dir, name)), { recursive: true });
    fs.writeFileSync(path.join(dir, name), Buffer.alloc(bytes));
  }
  return dir;
}

describe('findImageProblems', () => {
  it('accepts small WebP, PNG and SVG files', () => {
    const dir = imagesDir({ 'a.webp': 1000, 'sessioni/b.png': 1000, 'c.svg': 100 });
    assert.deepEqual(findImageProblems(dir), []);
  });

  it('refuses JPG and GIF files, in subfolders too', () => {
    const dir = imagesDir({ 'indizi/a.jpg': 10, 'b.GIF': 10 });
    assert.deepEqual(findImageProblems(dir).sort(), ['b.GIF: convert to WebP', path.join('indizi', 'a.jpg') + ': convert to WebP']);
  });

  it('refuses files over the budget', () => {
    const dir = imagesDir({ 'big.webp': MAX_IMAGE_BYTES + 1024 });
    assert.deepEqual(findImageProblems(dir), [`big.webp: ${MAX_IMAGE_BYTES / 1024 + 1} KB, over ${MAX_IMAGE_BYTES / 1024} KB`]);
  });

  it('ignores a missing folder', () => {
    assert.deepEqual(findImageProblems(path.join(os.tmpdir(), 'cronache-nope')), []);
  });
});
