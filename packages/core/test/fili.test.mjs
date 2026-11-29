import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { chapterSpan, lastChapter } from '../lib/fili-chapters.mjs';

const sessions = { 'La danza di Astarte': 8, 'Il volto nello specchio': 9 };
const sessionNumber = (target) => sessions[target];

describe('lastChapter', () => {
  it('takes the latest session the body links to', () => {
    const body = 'Nel capitolo [[Il volto nello specchio]] [[Kurt Weber|Kurt]]… poi [[La danza di Astarte|la danza]].';
    assert.equal(lastChapter(body, 3, sessionNumber), 9);
  });

  it('falls back to the opening session', () => {
    assert.equal(lastChapter('Solo [[Kurt Weber]].', 4, sessionNumber), 4);
    assert.equal(lastChapter('[[La danza di Astarte]]', 9, sessionNumber), 9);
  });
});

describe('chapterSpan', () => {
  const roman = (n) => ['', 'I', 'II', 'III'][n];
  it('shows a range only when the thread moved on', () => {
    assert.equal(chapterSpan('Capitolo', 1, 3, roman), 'Capitolo I–III');
    assert.equal(chapterSpan('Capitolo', 2, 2, roman), 'Capitolo II');
  });
});
