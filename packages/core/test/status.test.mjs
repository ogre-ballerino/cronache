import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { isUncertain, isUnknown, STATI_PNG } from '../lib/status.mjs';

describe('status', () => {
  it('accepts both forms of an unknown fate', () => {
    for (const stato of ['sconosciuto', 'sconosciuta']) {
      assert.ok(STATI_PNG.includes(stato));
      assert.ok(isUnknown(stato));
      assert.ok(isUncertain(stato));
    }
    assert.ok(!isUnknown('viva'));
    assert.ok(!isUnknown(undefined));
  });
});
