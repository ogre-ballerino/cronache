import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { isGroup } from '../lib/places.mjs';

describe('isGroup', () => {
  it('tells orders and societies from places, whatever the case', () => {
    assert.ok(isGroup('Loggia'));
    assert.ok(isGroup('società'));
    assert.ok(!isGroup('Società scientifica'));
    assert.ok(!isGroup('Città'));
    assert.ok(!isGroup(undefined));
  });
});
