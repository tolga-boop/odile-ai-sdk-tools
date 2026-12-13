import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { z } from 'zod';
import { odileTools } from '../dist/index.js';

const legacy = JSON.parse(await readFile(new URL('./fixtures/direct-tools.json', import.meta.url), 'utf8'));
const additions = ['open_request', 'get_request', 'claim_request', 'cancel_request', 'check_reply_status', 'reach_business'];
const call = { number: '+15615550123', business_name: 'Fixture', caller_name: 'Pat',
  callback_number: '+15615550199', need: 'Please call back', message_id: 'one', on_behalf_consent: true };
const booking = { biz: 'fixture', skill: 'book', request_id: 'job-a', data: { caller_name: 'Pat', slot: 'test' } };
const open = { biz: 'fixture', customer_name: 'Pat', callback_number: call.callback_number,
  objective: { service: 'Repair', window: 'Afternoon' } };

function fixture(result = { structuredContent: { ok: true } }, options = { profile: 'direct' }) {
  const calls = [];
  const tools = odileTools({ ...options, baseUrl: 'https://offline.invalid/mcp/direct', fetch: async (_url, init) => {
    const { id, params } = JSON.parse(init.body);
    calls.push(params);
    return new Response(JSON.stringify({ jsonrpc: '2.0', id, result }));
  } });
  return { calls, tools };
}

test('the 16-tool Direct catalog requires explicit selection', () => {
  const { tools, calls } = fixture();
  assert.deepEqual(Object.keys(odileTools()), Object.keys(legacy));
  assert.deepEqual(Object.keys(tools).sort(), [...Object.keys(legacy), ...additions].sort());
  assert.equal(odileTools().cancel_request, undefined);
  assert.deepEqual(calls, []);
});

test('the booking handoff tools validate their required fields and forward one request each', async () => {
  const { calls, tools } = fixture();
  const id = { request_id: 'job-a' };
  for (const [name, args] of Object.entries({ open_request: open, get_request: id,
    claim_request: { ...id, code: 'fixture' }, cancel_request: id })) {
    const schema = tools[name].inputSchema;
    for (const key of Object.keys(args)) {
      const missing = { ...args };
      delete missing[key];
      assert.equal(schema.safeParse(missing).success, false, name + '.' + key);
    }
    await tools[name].execute(args, {});
    assert.deepEqual(calls.at(-1), { name, arguments: args });
  }
  assert.equal(calls.length, 4);
  for (const args of [{ ...open, objective: {} }, { ...open, callback_number: 'local' },
    { ...open, objective: { ...open.objective, window: 'x'.repeat(501) } }]) {
    await assert.rejects(tools.open_request.execute(args, {}));
  }
  await assert.rejects(tools.claim_request.execute({ ...id, code: '' }, {}));
  assert.equal(calls.length, 4);
});

test('reply status accepts only the thread and an optional safe count, never a private token', async () => {
  const { calls, tools } = fixture({ structuredContent: { status: 'business_replied', business_reply_count: 2, has_new_reply: true } });
  const status = tools.check_reply_status;
  const args = { thread_id: 'fixture', after_reply_count: 0 };
  assert.equal((await status.execute(args, {})).business_reply_count, 2);
  assert.deepEqual(calls[0], { name: 'check_reply_status', arguments: args });
  assert.equal(status.inputSchema.safeParse({ thread_id: 'fixture' }).success, true);
  for (const bad of [{}, { ...args, thread_token: 'fixture' }, { ...args, text: 'private' },
    ...[-1, 1.1, Number.MAX_SAFE_INTEGER + 1].map(after_reply_count => ({ ...args, after_reply_count }))]) {
    await assert.rejects(status.execute(bad, {}));
  }
  assert.equal(calls.length, 1);
});

test('Direct message calls preserve purpose and consent, and return a setup refusal without retry', async () => {
  const refusal = { error: 'voice fallback is not switched on for this account', enable_url: 'https://odilelabs.com/developers#voice' };
  const { calls, tools } = fixture({ isError: true, content: [{ type: 'text', text: JSON.stringify(refusal) }] });
  const tool = tools.call_business;
  assert.deepEqual(z.toJSONSchema(tool.inputSchema).properties.purpose.allOf[0].enum, ['information', 'message']);
  const args = { ...call, purpose: 'message' };
  assert.deepEqual(await tool.execute(args, {}), refusal);
  assert.deepEqual(calls[0], { name: 'call_business', arguments: args });
  for (const invalid of [{ purpose: 'other' }, { questions: [] }, { on_behalf_consent: false },
    { on_behalf_consent: undefined }, { max_seconds: 601 }, { message_id: '' }]) {
    await assert.rejects(tool.execute({ ...args, ...invalid }, {}));
  }
  assert.equal(calls.length, 1);
  assert.match(tool.description, /calls are on by default/);
  assert.match(tool.description, /developers#voice/);
});

test('Direct request bookings isolate retries and retain caller-provided keys and ordinary retry hashes', async () => {
  const { calls, tools } = fixture();
  const send = args => tools.send_to_business.execute(args, {});
  await send(booking);
  await send({ ...booking, data: { slot: 'test', caller_name: 'Pat' } });
  await send({ ...booking, request_id: 'job-b' });
  await send({ ...booking, message_id: 'explicit' });
  await send({ biz: 'harbor', skill: 'take_message', data: { b: 2, a: 1 } });
  const keys = calls.map(c => c.arguments.message_id);
  assert.match(keys[0], /^[a-f0-9]{40}$/);
  assert.equal(keys[0], keys[1]);
  assert.notEqual(keys[0], keys[2]);
  assert.equal(keys[3], 'explicit');
  assert.equal(keys[4], 'd82c0b69188a5ad6f968d6b95fd1e6e910881b45');
  assert.equal(calls[0].arguments.request_id, 'job-a');
  await assert.rejects(send({ ...booking, skill: 'take_message' }));
  await assert.rejects(send({ ...booking, request_id: '' }));
  assert.equal(calls.length, 5);
});

test('spreading private handoff details into a different tool fails before transport', async () => {
  const { calls, tools } = fixture();
  const id = { request_id: 'job-a' };
  for (const [name, args] of [
    ['get_request', { ...id, customer_link: 'fixture' }],
    ['cancel_request', { ...id, code: 'fixture' }],
    ['open_request', { ...open, objective: { ...open.objective, thread_token: 'fixture' } }],
    ['claim_request', { ...id, code: 'fixture', thread_token: 'fixture' }],
    ['call_business', { ...call, thread_token: 'fixture' }],
    ['send_to_business', { ...booking, customer_link: 'fixture' }],
  ]) {
    await assert.rejects(tools[name].execute(args, {}));
    assert.equal(tools[name].inputSchema.safeParse(args).success, false);
  }
  assert.deepEqual(calls, []);
});

test('a booking retry has identical serialized data, including nested skill fields', async () => {
  const { calls, tools } = fixture();
  const first = { ...booking, data: { slot: 'test', caller_name: 'Pat', details: [{ z: 1, a: 2 }] } };
  const second = { ...booking, data: { caller_name: 'Pat', details: [{ a: 2, z: 1 }], slot: 'test' } };
  const before = JSON.stringify(first);
  await tools.send_to_business.execute(first, {});
  await tools.send_to_business.execute(second, {});
  assert.equal(JSON.stringify(first), before);
  assert.equal(JSON.stringify(calls[0]), JSON.stringify(calls[1]));
  assert.deepEqual(calls[0].arguments.data, first.data);
});

test('all Direct tool schemas are usable and limit top-level inputs to the catalog', async () => {
  const { tools } = fixture();
  const catalog = JSON.parse(await readFile(new URL('../direct-profile.json', import.meta.url), 'utf8'));
  for (const [name, entry] of Object.entries(catalog)) {
    const schema = z.toJSONSchema(tools[name].inputSchema);
    assert.equal(tools[name].description, entry.description, name);
    assert.deepEqual(Object.keys(schema.properties), Object.keys(entry.inputSchema.properties), name);
    assert.deepEqual((schema.required ?? []).sort(), (entry.inputSchema.required ?? []).sort(), name);
    assert.equal(schema.additionalProperties, false, name);
  }
});

test('an unauthorized reply check does not fall back to reading a private conversation', async () => {
  const calls = [];
  const tools = odileTools({ profile: 'direct', fetch: async (_url, init) => {
    calls.push(JSON.parse(init.body).params.name);
    return new Response(JSON.stringify({ error: { message: 'Sign in to Direct' } }), { status: 401 });
  } });
  await assert.rejects(tools.check_reply_status.execute({ thread_id: 'fixture' }, {}), { code: 401 });
  assert.deepEqual(calls, ['check_reply_status']);
});

test('the same booking has one identity across profiles, separate from other requests and ordinary bookings', async () => {
  const keys = [];
  for (const profile of [undefined, 'direct']) {
    const { tools, calls } = fixture(undefined, { profile });
    const send = tools.send_to_business;
    const parsed = send.inputSchema.parse(booking);
    await send.execute(parsed, {});
    await send.execute({ ...booking, data: { slot: 'test', caller_name: 'Pat' } }, {});
    await send.execute({ ...booking, request_id: 'job-b' }, {});
    await send.execute({ biz: booking.biz, skill: booking.skill, data: booking.data }, {});
    await send.execute({ ...booking, message_id: 'caller-supplied' }, {});
    const ids = calls.map(c => c.arguments.message_id);
    assert.equal(ids[0], ids[1]);
    assert.notEqual(ids[0], ids[2]);
    assert.notEqual(ids[0], ids[3]);
    assert.equal(ids[4], 'caller-supplied');
    assert.deepEqual(calls[0], calls[1]);
    assert.equal(calls[0].arguments.request_id, booking.request_id);
    keys.push(ids);
  }
  assert.deepEqual(keys[0], keys[1]);
});

test('both schemas declare the bounded booking request ID and reject malformed IDs', () => {
  for (const profile of [undefined, 'direct']) {
    const schema = fixture(undefined, { profile }).tools.send_to_business.inputSchema;
    const props = z.toJSONSchema(schema).properties;
    assert.equal(props.request_id?.maxLength, 160);
    assert.match(props.message_id.description, /request_id/);
    for (const request_id of ['', null, 42, 'x'.repeat(161)]) {
      assert.equal(schema.safeParse({ ...booking, request_id }).success, false);
    }
  }
});

test('manual execution cannot send invalid or private handoffs, even with an explicit message ID', async () => {
  for (const profile of [undefined, 'direct']) {
    const { tools, calls } = fixture(undefined, { profile });
    for (const change of [{ skill: 'take_message' }, { skill: 'check_availability' }, { request_id: '' },
      { request_id: null }, { request_id: 42 }, { request_id: 'x'.repeat(161) }, { customer_link: 'private' }]) {
      await assert.rejects(tools.send_to_business.execute({ ...booking, message_id: 'explicit', ...change }, {}));
    }
    assert.deepEqual(calls, []);
  }
});

test('neither profile transports questions or missing consent for a message call', async () => {
  for (const profile of [undefined, 'direct']) {
    const { tools, calls } = fixture(undefined, { profile });
    const args = { ...call, purpose: 'message' };
    for (const invalid of [{ questions: [] }, { questions: ['When?'] }, { on_behalf_consent: false },
      { on_behalf_consent: undefined }]) {
      await assert.rejects(tools.call_business.execute({ ...args, ...invalid }, {}));
    }
    await tools.call_business.execute(args, {});
    assert.deepEqual(calls, [{ name: 'call_business', arguments: args }]);
  }
});

test('every manual call requires consent, including the default information purpose', async () => {
  for (const profile of [undefined, 'direct']) {
    const { tools, calls } = fixture(undefined, { profile });
    for (const purpose of [undefined, 'information']) {
      const args = { ...call, purpose, questions: ['When do you open?'] };
      for (const on_behalf_consent of [false, undefined, 'true']) {
        await assert.rejects(tools.call_business.execute({ ...args, on_behalf_consent }, {}));
      }
      await tools.call_business.execute(args, {});
    }
    assert.equal(calls.length, 2);
    assert.ok(calls.every(c => c.arguments.on_behalf_consent === true));
  }
});

// 13 December 2026: the server's submission check now follows its own default-on rule (voice-agent 1efcbd1b), so both
// catalogs carry the live wording again instead of "account enablement".
test('both profiles explain free and prepaid calls and still require permission', () => {
  for (const profile of [undefined, 'direct']) {
    const { description, inputSchema } = fixture(undefined, { profile }).tools.call_business;
    assert.match(description, /signed-in account’s first 3 answered calls are free, up to 180 seconds each/);
    assert.match(description, /after them, or for a longer call, it needs prepaid credits/);
    const duration = z.toJSONSchema(inputSchema).properties.max_seconds;
    assert.match(duration.description, /A free call ends within 180 seconds/);
    assert.match(description, /prepaid credits \(calls are on by default; a person can switch them off at https:\/\/odilelabs\.com\/developers#voice\)/);
    assert.doesNotMatch(description, /account enablement/);
    assert.match(description, /permission for this call/);
  }
});

test('reach_business needs its six fields, takes business_name, and forwards one request', async () => {
  const { calls, tools } = fixture();
  const args = { number: '+15615550123', need: 'Please call me about a leaking tap.', caller_name: 'Ana Diaz', callback_number: '+15615550199', on_behalf_consent: true, message_id: 'reach-8f2' };
  const schema = tools.reach_business.inputSchema;
  for (const key of Object.keys(args)) { const missing = { ...args }; delete missing[key]; assert.equal(schema.safeParse(missing).success, false, key); }
  assert.equal(schema.safeParse({ ...args, on_behalf_consent: false }).success, false);
  assert.equal(schema.safeParse({ ...args, skill: 'book' }).success, false, 'undeclared fields are refused');
  assert.equal(schema.safeParse({ ...args, business_name: 'Harbor Plumbing' }).success, true);
  assert.equal(odileTools().reach_business, undefined, 'only the Direct profile carries it');
  await tools.reach_business.execute({ ...args, business_name: 'Harbor Plumbing' }, {});
  assert.deepEqual(calls.at(-1), { name: 'reach_business', arguments: { ...args, business_name: 'Harbor Plumbing' } });
});
