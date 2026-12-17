import assert from 'node:assert/strict';
import test from 'node:test';
import { matches } from '../src/components/search.js';

test('field and group names match without accents or case', () => {
  assert.equal(matches(' DOI BACH ', 'Đồi Bạch Đàn', null), true);
  assert.equal(matches('thach that', 'Sắn', 'Trạm Thạch Thất'), true);
  assert.equal(matches('phía bắc', 'Đồi Bạch Đàn', null), false);
});

test('missing names and empty filters are safe for user search', () => {
  assert.equal(matches('', undefined), true);
  assert.equal(matches('uet', null, 'kien@UET.edu.vn'), true);
  assert.equal(matches('undefined', undefined), false);
});
