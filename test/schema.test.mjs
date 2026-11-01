import { test } from 'node:test';
import assert from 'node:assert/strict';
import { jsonSchemaToZod } from '../dist/index.js';

test('converts string pattern, enum, length and description', () => {
  const schema = jsonSchemaToZod({ type: 'string', pattern: '^a', enum: ['abc', 'abcd'], minLength: 3, maxLength: 3, description: 'example' });
  assert.equal(schema.description, 'example');
  for (const value of ['abc']) assert.equal(schema.safeParse(value).success, true);
  for (const value of ['abcd', 'abb', 'xbc', 'ab']) assert.equal(schema.safeParse(value).success, false);
});

test('converts integer and number bounds', () => {
  const integer = jsonSchemaToZod({ type: 'integer', minimum: 1, maximum: 3 });
  for (const value of [0, 1.5, 4]) assert.equal(integer.safeParse(value).success, false);
  assert.equal(integer.safeParse(1).success, true);
  assert.equal(jsonSchemaToZod({ type: 'number', minimum: 1, maximum: 3 }).safeParse(1.5).success, true);
});

test('converts nested objects, optional properties, arrays and additional properties', () => {
  const schema = jsonSchemaToZod({ type: 'object', properties: { nested: { type: 'object', properties: { flag: { type: 'boolean' } }, required: ['flag'], additionalProperties: false }, list: { type: 'array', items: { type: 'integer' } } }, required: ['nested'], additionalProperties: { type: 'string' } });
  assert.equal(schema.safeParse({ nested: { flag: true }, extra: 'ok', list: [1] }).success, true);
  for (const value of [{}, { nested: {} }, { nested: { flag: true, extra: 1 } }, { nested: { flag: true }, extra: 1 }, { nested: { flag: true }, list: ['1'] }]) assert.equal(schema.safeParse(value).success, false);
  assert.deepEqual(jsonSchemaToZod({ type: 'object' }).parse({ arbitrary: 1 }), { arbitrary: 1 });
});
