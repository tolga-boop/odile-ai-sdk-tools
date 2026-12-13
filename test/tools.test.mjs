import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { z } from 'zod';
import { odileTools } from '../dist/index.js';

const server = JSON.parse(await readFile(new URL('./fixtures/direct-tools.json', import.meta.url), 'utf8'));
const reply = init => new Response(JSON.stringify({ jsonrpc: '2.0', id: JSON.parse(init.body).id, result: { structuredContent: { state: 'submitted' } } }), { headers: { 'content-type': 'application/json' } });

test('exposes every server tool with its exact description', () => {
  const tools = odileTools({ fetch: async (_, init) => reply(init) });
  assert.deepEqual(Object.keys(tools).sort(), Object.keys(server).sort());
  for (const name of Object.keys(server)) {
    assert.equal(tools[name].description, server[name].description);
    assert.equal(z.toJSONSchema(tools[name].inputSchema).type, 'object');
  }
});

test('each tool forwards its own name and arguments', async () => {
  const calls = [];
  const tools = odileTools({ fetch: async (_url, init) => { calls.push(JSON.parse(init.body).params); return reply(init); } });
  for (const name of Object.keys(server)) {
    const args = name === 'call_business' ? {
      number: '+15615550123', business_name: 'Fixture', caller_name: 'Pat', callback_number: '+15615550199',
      need: 'When do you open?', on_behalf_consent: true, message_id: 'id',
    } : name === 'send_to_business' ? { biz: 'harbor', skill: 'take_message', data: {}, message_id: 'id' } : { example: 'value' };
    assert.deepEqual(await tools[name].execute(args, {}), { state: 'submitted' });
    assert.deepEqual(calls.at(-1), { name, arguments: args });
  }
});

for (const [name, { inputSchema }] of Object.entries(server)) test(`${name} validates every required field`, () => {
  const schema = odileTools()[name].inputSchema;
  const example = Object.fromEntries((inputSchema.required ?? []).map(key => {
    const field = inputSchema.properties[key];
    const value = field.enum?.[0] ?? (field.pattern?.startsWith('^\\+') ? '+15615550123' : field.type === 'object' ? {} : field.type === 'integer' || field.type === 'number' ? 1 : field.type === 'boolean' ? true : 'harbor');
    return [key, value];
  }));
  assert.equal(schema.safeParse(example).success, true);
  for (const key of inputSchema.required ?? []) {
    const missing = { ...example };
    delete missing[key];
    assert.equal(schema.safeParse(missing).success, false, `${name}.${key}`);
  }
});

test('call consent must be true and questions have a five-item limit', () => {
  const schema = odileTools().call_business.inputSchema;
  const valid = { number: '+15615550123', business_name: 'harbor', caller_name: 'harbor', callback_number: '+15615550123', need: 'harbor', on_behalf_consent: true, message_id: 'harbor' };
  assert.equal(schema.safeParse({ ...valid, on_behalf_consent: false }).success, false);
  assert.equal(schema.safeParse({ ...valid, questions: Array(6).fill('question') }).success, false);
});

test('validates required E.164 phone numbers', () => {
  const schema = odileTools().find_business_agent.inputSchema;
  assert.equal(schema.safeParse({}).success, false);
  assert.equal(schema.safeParse({ number: '5615550123' }).success, false);
  assert.equal(schema.safeParse({ number: '+15615550123' }).success, true);
});

test('validates send fields, enum, patterns and length boundaries', () => {
  const schema = odileTools().send_to_business.inputSchema;
  const valid = { biz: 'harbor', skill: 'take_message', data: {} };
  assert.equal(schema.safeParse(valid).success, true);
  for (const value of [{ ...valid, biz: 'bad space' }, { ...valid, skill: 'bad' }, { ...valid, target: 'bad' }, { ...valid, approval_id: 'bad' }, { ...valid, message_id: '' }, { ...valid, message_id: 'x'.repeat(161) }, { biz: 'harbor', data: {} }]) assert.equal(schema.safeParse(value).success, false);
});

test('derives an identical retry key regardless of object key order and returns the result', async () => {
  const calls = [];
  const tools = odileTools({ fetch: async (_url, init) => { calls.push(JSON.parse(init.body)); return reply(init); } });
  const first = { biz: 'harbor', skill: 'take_message', data: { b: 2, a: 1 } };
  assert.deepEqual(await tools.send_to_business.execute(first, {}), { state: 'submitted' });
  await tools.send_to_business.execute({ ...first, data: { a: 1, b: 2 } }, {});
  assert.equal(calls[0].params.name, 'send_to_business');
  assert.equal(calls[0].params.arguments.message_id, calls[1].params.arguments.message_id);
  assert.equal(calls[0].params.arguments.message_id, 'd82c0b69188a5ad6f968d6b95fd1e6e910881b45');
});

test('preserves supplied retry keys and forwards lookup arguments', async () => {
  const calls = [];
  const tools = odileTools({ fetch: async (_url, init) => { calls.push(JSON.parse(init.body)); return reply(init); } });
  await tools.send_to_business.execute({ biz: 'harbor', skill: 'book', data: {}, message_id: 'my-id' }, {});
  assert.equal(calls[0].params.arguments.message_id, 'my-id');
  assert.deepEqual(await tools.find_business_agent.execute({ number: '+15615550123' }, {}), { state: 'submitted' });
  assert.deepEqual(calls[1].params, { name: 'find_business_agent', arguments: { number: '+15615550123' } });
});

// 12 Dec 2026: a derived key made a repeated availability read replay the first answer's open times.
test('availability reads carry no derived retry key; other sends still do; call_business offers purpose', async () => {
  for (const profile of [undefined, 'direct']) {
    const calls = [];
    const tools = odileTools({ profile, fetch: async (_url, init) => { calls.push(JSON.parse(init.body).params.arguments); return reply(init); } });
    await tools.send_to_business.execute({ biz: 'fixture', skill: 'check_availability', data: {} }, {});
    await tools.send_to_business.execute({ biz: 'fixture', skill: 'take_message', data: { caller_name: 'Pat', need: 'Call me', callback_number: '+15615550199' } }, {});
    assert.equal(calls[0].message_id, undefined, String(profile));
    assert.match(calls[1].message_id, /^[a-f0-9]{40}$/, String(profile));
    assert.match(JSON.stringify(z.toJSONSchema(tools.call_business.inputSchema).properties.purpose), /"enum":\["information","message"\]/, String(profile));
  }
});
