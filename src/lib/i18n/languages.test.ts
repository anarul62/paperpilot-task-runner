import { test } from 'vitest';
import assert from 'node:assert/strict';
import { activeLanguages } from './translate';
test('empty setting keeps all three languages on', () => assert.deepEqual(activeLanguages(''), ['bn', 'en', 'ur']));
test('only admin-enabled languages are offered', () => assert.deepEqual(activeLanguages('en,bn'), ['bn', 'en']));
