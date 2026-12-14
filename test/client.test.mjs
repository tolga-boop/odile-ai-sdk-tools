import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { createOdileClient, OdileError, VERSION } from '../dist/index.js';

const json = body => new Response(JSON.stringify(body), { headers: { 'content-type': 'application/json' } });

test('sends the JSON-RPC envelope and default headers', async () => {
  let request;
  const client = createOdileClient({ fetch: async (url, init) => {
    request = { url, ...init, body: JSON.parse(init.body) };
    return json({ jsonrpc: '2.0', id: 1, result: { content: [{ type: 'text', text: '{"ok":true}' }] } });
  } });
  assert.deepEqual(await client.call('find_business_agent', { number: '+15615550123' }), { ok: true });
  assert.equal(request.url, 'https://odilelabs.com/mcp/direct');
  assert.deepEqual(request.body, { jsonrpc: '2.0', id: 1, method: 'tools/call', params: { name: 'find_business_agent', arguments: { number: '+15615550123' } } });
  assert.equal(request.method, 'POST');
  assert.deepEqual(request.headers, { 'content-type': 'application/json', accept: 'application/json, text/event-stream' });
  assert.ok(request.signal instanceof AbortSignal);
});

test('sends an API key only when provided and honors a custom URL', async () => {
  let request;
  const client = createOdileClient({ baseUrl: 'https://example.test/mcp', apiKey: 'test-key', fetch: async (url, init) => {
    request = { url, ...init }; return json({ jsonrpc: '2.0', id: 1, result: { content: [] } });
  } });
  await client.call('x', {});
  assert.equal(request.url, 'https://example.test/mcp');
  assert.equal(request.headers.Authorization, 'Bearer test-key');
});

test('prefers structured content, including falsy values', async () => {
  const client = createOdileClient({ fetch: async () => json({ jsonrpc: '2.0', id: 1, result: { structuredContent: false, content: [{ type: 'text', text: 'ignored' }] } }) });
  assert.equal(await client.call('x', {}), false);
});

test('joins text parts and returns plain text when it is not JSON', async () => {
  const client = createOdileClient({ fetch: async () => json({ jsonrpc: '2.0', id: 1, result: { content: [{ type: 'text', text: 'hello' }, { type: 'image', data: 'x' }, { type: 'text', text: 'world' }] } }) });
  assert.equal(await client.call('x', {}), 'hello\nworld');
});

test('surfaces a JSON-RPC error code and message', async () => {
  const client = createOdileClient({ fetch: async () => json({ jsonrpc: '2.0', id: 1, error: { code: -32602, message: 'Invalid arguments' } }) });
  await assert.rejects(client.call('x', {}), error => error instanceof OdileError && error.code === -32602 && error.message === 'Invalid arguments');
});

for (const status of [402, 429]) test(`surfaces HTTP ${status} and the server message`, async () => {
  const client = createOdileClient({ fetch: async () => new Response(JSON.stringify({ error: { message: 'Please try later' } }), { status, headers: { 'content-type': 'application/json' } }) });
  await assert.rejects(client.call('x', {}), error => error instanceof OdileError && error.code === status && error.message === 'Please try later');
});

test('aborts a request after the configured timeout', async () => {
  // AbortSignal.timeout uses an unreferenced timer and this stub holds no socket. Without a referenced
  // timer Node 22 ends the run here and cancels every later test in this file.
  const keepAlive = setTimeout(() => {}, 1000);
  try {
    const client = createOdileClient({ timeoutMs: 5, fetch: async (_url, { signal }) => new Promise((_, reject) => signal.addEventListener('abort', () => reject(signal.reason), { once: true })) });
    await assert.rejects(client.call('x', {}), { name: 'TimeoutError' });
  } finally { clearTimeout(keepAlive); }
});

const envelope = (value, id = 1) => ({ jsonrpc: '2.0', id, result: { structuredContent: value } });
const event = body => 'data: ' + JSON.stringify(body) + '\n\n';
const sse = (body, status = 200) => new Response(body, { status, headers: { 'content-type': 'Text/Event-Stream; charset=utf-8' } });
const offline = (response, options) => createOdileClient({
  baseUrl: 'https://offline.invalid/mcp', fetch: async () => response, ...options,
}).call('fixture', {});
const protocolError = e => e instanceof OdileError && e.code === -32603 && /check.*status/i.test(e.message);

test('the exported version identifies the installed client', async () => {
  const manifest = JSON.parse(await readFile(new URL('../package.json', import.meta.url), 'utf8'));
  assert.equal(VERSION, manifest.version);
});

for (const name of ['call_business', 'reach_business']) {
  test(name + ' requires literal consent and a nonblank retry key before fetch', async () => {
    let requests = 0;
    const client = createOdileClient({ fetch: async () => json(envelope(true, ++requests)) });
    const valid = { on_behalf_consent: true, message_id: 'r' };
    for (const args of [
      null, [], {}, { message_id: 'r' }, { on_behalf_consent: true },
      ...[null, false, 'true', 1, [true], new Boolean(true)].map(on_behalf_consent => ({ ...valid, on_behalf_consent })),
      ...[null, 1, false, '', ' \t\n', ' \ufeff', 'x'.repeat(161), '🌐'.repeat(81)].map(message_id => ({ ...valid, message_id })),
      Object.create(valid), { ...valid, toJSON: () => ({}) },
    ]) {
      await assert.rejects(client.call(name, args), e => e instanceof OdileError && e.code === -32602);
    }
    await assert.rejects(client.call(new String(name), { ...valid, on_behalf_consent: false }),
      e => e instanceof OdileError && e.code === -32602);
    assert.equal(requests, 0);
  });

  test(name + ' sends one unchanged request per invocation', async () => {
    const sent = [];
    const client = createOdileClient({ fetch: async (_, init) => {
      const { id, params } = JSON.parse(init.body);
      sent.push(params);
      return json(envelope(true, id));
    } });
    const expected = [];
    for (const message_id of ['r', 'a'.repeat(160), '🌐'.repeat(80)]) {
      const args = { number: '+15615550100', business_name: 'Fixture', need: 'Test', caller_name: 'Pat',
        callback_number: '+15615550199', on_behalf_consent: true, message_id };
      expected.push({ name, arguments: { ...args } });
      assert.equal(await client.call(name, args), true);
    }
    assert.deepEqual(sent, expected);
  });
}

test('rejects other IDs, invalid envelopes and silent failures instead of returning a receipt', async () => {
  for (const body of [
    envelope('wrong', 2), envelope('wrong', '1'), { result: envelope(true).result },
    { ...envelope(true), jsonrpc: '1.0' }, { ...envelope(true), method: 'ping' },
    { ...envelope(true), error: { code: -1, message: 'both' } },
    { jsonrpc: '2.0', id: 1, error: { code: 'bad' } },
    { jsonrpc: '2.0', id: 1, result: {} }, { jsonrpc: '2.0', id: 1, result: { content: [{}] } },
  ]) await assert.rejects(offline(json(body)), protocolError);
  for (const body of ['', '<html>upstream error</html>', '{"result":']) {
    await assert.rejects(offline(new Response(body)), protocolError);
  }
});

test('uses independent concurrent IDs and rejects a stale response to a later call', async () => {
  const ids = [];
  const client = createOdileClient({ fetch: async (_, init) => {
    ids.push(JSON.parse(init.body).id);
    return json(envelope('first', ids[0]));
  } });
  const [first, second] = await Promise.allSettled([client.call('x', {}), client.call('y', {})]);
  assert.equal(first.value, 'first');
  assert.notEqual(ids[0], ids[1]);
  assert.ok(protocolError(second.reason));
});

test('selects a matching text result from a batch and preserves an explicit empty result', async () => {
  const result = { content: [{ type: 'text', text: '{"count":' }, { type: 'text', text: '3}' }] };
  assert.deepEqual(await offline(json([envelope(2, 2), { jsonrpc: '2.0', id: 1, result }])), { count: 3 });
  assert.equal(await offline(json({ jsonrpc: '2.0', id: 1, result: { content: [] } })), '');
});

test('reads complete split UTF-8 and multiline events before EOF, even with a stalled cancel', async () => {
  const text = ': heartbeat\r\n\r\n' + event({ jsonrpc: '2.0', method: 'ping', id: 1 }) +
    event(envelope('wrong', 2)) + 'event: message\r\ndata: {"jsonrpc":"2.0",\r\n' +
    'data: "id":1,"result":{"structuredContent":"café 🫖"}}\r\n\r\n';
  let cancelled = false;
  let controller;
  const stream = new ReadableStream({
    start(c) {
      controller = c;
      for (const byte of Buffer.from(text)) c.enqueue(Uint8Array.of(byte));
    },
    cancel() { cancelled = true; return new Promise(() => {}); },
  });
  const fallback = setTimeout(() => controller.close(), 500);
  try {
    assert.equal(await offline(sse(stream)), 'café 🫖');
    assert.ok(cancelled);
    assert.equal(stream.locked, false);
  } finally { clearTimeout(fallback); }
});

test('SSE matches text results, falsy structured values and RPC errors only for this ID', async () => {
  const result = { content: [{ type: 'text', text: 'received' }] };
  assert.equal(await offline(sse(event([{ jsonrpc: '2.0', id: 1, result }]))), 'received');
  assert.equal(await offline(sse('data: bad\r\r' + event(envelope(false)).trimEnd())), false);
  const error = { jsonrpc: '2.0', error: { code: -32602, message: 'Invalid arguments' } };
  await assert.rejects(offline(sse(event({ ...error, id: 2 }) + event({ ...error, id: 1 }))),
    { name: 'OdileError', code: -32602, message: 'Invalid arguments' });
  await assert.rejects(offline(sse(event(envelope('wrong', 2)))), protocolError);
});

test('a timeout cancels a held stream without dispatching a partial event', async () => {
  let cancelled = false;
  let controller;
  const stream = new ReadableStream({
    start(c) { controller = c; c.enqueue(Buffer.from(event(envelope(true)).trimEnd())); },
    cancel() { cancelled = true; },
  });
  const fallback = setTimeout(() => controller.close(), 500);
  try {
    await assert.rejects(offline(sse(stream), { timeoutMs: 20 }), e => /timed out|timeout/i.test(e.message));
    assert.ok(cancelled);
  } finally { clearTimeout(fallback); }
});

test('limits JSON and SSE to 8 MiB without losing complete earlier receipts', async () => {
  const large = 'x'.repeat(8 * 1024 * 1024);
  await assert.rejects(offline(json(envelope(large))), /8 MiB/);
  await assert.rejects(offline(sse(':' + large + '\n\n' + event(envelope(1)))), /8 MiB/);
  assert.equal(await offline(sse(event(envelope(0)) + ':' + large)), 0);
});

test('uses the HTTP status on failed requests, including empty responses and SSE errors', async () => {
  await assert.rejects(offline(new Response(null, { status: 401 })), { name: 'OdileError', code: 401, message: /401|sign in/i });
  const error = { jsonrpc: '2.0', id: 1, error: { code: -32000, message: 'Quota exceeded' } };
  await assert.rejects(offline(sse(event(error), 429)), { code: 429, message: 'Quota exceeded' });
  await assert.rejects(offline(sse(event(envelope('false success')), 503)), { code: 503 });
});

test('a 307 never replays a POST, even on the same host', async t => {
  const { createServer } = await import('node:http');
  const calls = [];
  const server = createServer((req, res) => {
    req.resume();
    calls.push([req.method, req.url]);
    if (req.url === '/start') res.writeHead(307, { location: '/second' }).end();
    else res.end(JSON.stringify(envelope(true)));
  });
  await new Promise((resolve, reject) => server.once('error', reject).listen(0, '127.0.0.1', resolve));
  t.after(() => { server.close(); server.closeAllConnections(); });
  const client = createOdileClient({ baseUrl: 'http://127.0.0.1:' + server.address().port + '/start' });
  const [result] = await Promise.allSettled([client.call('fixture', {})]);
  assert.deepEqual(calls, [['POST', '/start']]);
  assert.equal(result.reason?.code, 307);
  assert.match(result.reason.message, /redirect/i);
});

test('an HTTP rate limit can lack a call ID, but an unrelated reply cannot supply the error', async () => {
  const limited = { jsonrpc: '2.0', id: null, error: { code: -32000, message: 'Too many requests. Wait a minute.' } };
  for (const response of [new Response(JSON.stringify(limited), { status: 429 }), sse(event(limited), 429)]) {
    await assert.rejects(offline(response), { code: 429, message: limited.error.message });
  }
  await assert.rejects(offline(json(limited)), protocolError);
  await assert.rejects(offline(sse(event({ ...limited, id: 2 }), 429)), e =>
    e.code === 429 && !e.message.includes('Too many'));
});

test('a stalled error stream keeps the HTTP status if no matching error arrives', async () => {
  for (const id of [null, 2]) {
    const body = new ReadableStream({ start(c) {
      c.enqueue(Buffer.from(event({ jsonrpc: '2.0', id, error: { code: -32000, message: 'Quota exhausted' } })));
    } });
    const keepAlive = setTimeout(() => {}, 1000);
    try {
      await assert.rejects(offline(sse(body, 429), { timeoutMs: 20 }), e =>
        e instanceof OdileError && e.code === 429 && (id === null) === (e.message === 'Quota exhausted'));
    } finally { clearTimeout(keepAlive); }
  }
});

test('a broken response never flushes a partial event or loses the HTTP error code', async () => {
  for (const status of [200, 503]) {
    const stream = new ReadableStream({
      start(c) { c.enqueue(Buffer.from(event(envelope(true)).trimEnd())); },
      pull(c) { c.error(new Error('internal fixture details')); },
    });
    await assert.rejects(offline(sse(stream, status)), e =>
      e instanceof OdileError && e.code === (status === 200 ? -32603 : status) &&
      !e.message.includes('internal fixture') && /check.*status/i.test(e.message));
  }
});

// 13 Dec 2026: a failed tool result is never a success (same rule as the Python packages 0.2.3).
const failed = (...texts) => json({ jsonrpc: '2.0', id: 1, result: { isError: true, content: texts.map(text => ({ type: 'text', text })) } });

test('a failed tool call keeps the server text and is never returned as a value', async () => {
  const text = 'MCP error -32602: Input validation error: expected string, received undefined at number';
  const client = createOdileClient({ fetch: async () => failed(text) });
  await assert.rejects(client.call('find_business_agent', {}), e => e instanceof OdileError && e.code === -32603 &&
    e.message.includes('received undefined at number') && e.message.includes('Check the action status before retrying.'));
});

test('a refusal that also claims a booking, success or task is refused', async () => {
  for (const claim of ['"booked": true', '"ok": true', '"success": true', '"task": {"state": "completed"}']) {
    const client = createOdileClient({ fetch: async () => failed(`{"error": "slot_taken", ${claim}}`) });
    await assert.rejects(client.call('send_to_business', {}), e => e instanceof OdileError && e.message.includes('slot_taken'), claim);
  }
  const structured = createOdileClient({ fetch: async () => json({ jsonrpc: '2.0', id: 1, result: { isError: true, structuredContent: { booked: true } } }) });
  await assert.rejects(structured.call('send_to_business', {}), e => e instanceof OdileError && e.code === -32603);
});

test('a Direct refusal is still returned as a value, and long or empty text is handled', async () => {
  const refusal = createOdileClient({ fetch: async () => failed('{"error": "payment_required", "buy_url": "https://odilelabs.com/developers"}') });
  assert.equal((await refusal.call('send_to_business', {})).error, 'payment_required');
  const long = createOdileClient({ fetch: async () => failed('x'.repeat(2000)) });
  await assert.rejects(long.call('x', {}), e => e.message.length < 600);
  const empty = createOdileClient({ fetch: async () => failed() });
  await assert.rejects(empty.call('x', {}), e => e.message.startsWith('MCP tool failed.') || e.message.includes('MCP tool failed.'));
  const odd = createOdileClient({ fetch: async () => json({ jsonrpc: '2.0', id: 1, result: { isError: 'yes', content: [] } }) });
  await assert.rejects(odd.call('x', {}), e => e.message.includes('Invalid MCP result'));
});

const booked = JSON.stringify(envelope({ booked: true }));
const declined = JSON.stringify({ jsonrpc: '2.0', id: 1, error: { code: -32000, message: 'private detail' } });
const rawEvent = text => 'data: ' + text + '\n\n';

for (const [label, raw] of [
  ['result and error', booked.slice(0, -1) + ',"error":{"code":-32000,"message":"private detail"}}'],
  ['duplicate result', booked.replace('"result":', '"result":null,"result":')],
  ['duplicate ID', booked.replace('"id":1', '"id":2,"id":1')],
  ['success and refusal', '[' + booked + ',' + declined + ']'],
  ['refusal and success', '[' + declined + ',' + booked + ']'],
  ['repeated success', '[' + booked + ',' + booked + ']'],
  ['escaped ID hiding this call', booked.replace('"id":1', '"id":1,"\\u0069d":"1"')],
  ['duplicate protocol version', booked.slice(0, -1) + ',"jsonrpc":"1.0"}'],
  ['escaped nested key', booked.replace('"booked":', '"bo\\u006fked":false,"booked":')],
  ['duplicate error flag', booked.replace('"structuredContent":', '"isError":true,"isError":false,"structuredContent":')],
  ['non-finite amount', booked.replace('"booked":', '"price":1e500,"booked":')],
  ['empty result', '{"jsonrpc":"2.0","id":1,"result":{}}'],
  ['invalid error', '{"jsonrpc":"2.0","id":1,"error":"private detail"}'],
  ['null result', '{"jsonrpc":"2.0","id":1,"result":null}'],
]) {
  test('never confirms a booking after ' + label, async () => {
    for (const response of [new Response(raw), sse(rawEvent(raw) + rawEvent(booked))]) {
      let posts = 0;
      const client = createOdileClient({ fetch: async (_, init) => {
        posts++;
        assert.equal(init.method, 'POST');
        assert.equal(JSON.parse(init.body).params.arguments.message_id, 'same-booking');
        return response;
      } });
      await assert.rejects(client.call('send_to_business', { skill: 'book', message_id: 'same-booking' }),
        e => protocolError(e) && !/booked|private detail/.test(e.message));
      assert.equal(posts, 1);
    }
  });
}

test('a malformed neighbor, ping or other ID cannot consume the matching receipt', async () => {
  const value = { booked: true, note: 'café "id":1, "id":2 \\ ] }', items: [{ id: 1 }, { id: 2 }] };
  const receipt = JSON.stringify(envelope(value));
  for (const other of [
    '{"jsonrpc":"2.0","method":"ping","id":1,"params":{"x":1,"x":2}}',
    '{"jsonrpc":"2.0","id":"1","result":{"id":1,"id":2}}',
    '{"jsonrpc":"2.0","id":2,"id":3,"result":{"id":1}}',
    '{"jsonrpc":"1.0","id":1,"result":{"x":1,"x":2}}',
  ]) {
    assert.deepEqual(await offline(new Response('[null,4,' + other + ',' + receipt + ']')), value);
    assert.deepEqual(await offline(sse(rawEvent(other) + rawEvent(receipt) + rawEvent(declined))), value);
  }
});

test('JSON in text content cannot overwrite a refusal with a booking', async () => {
  for (const parts of [['{"booked":false,"booked":true}'], ['{"booked":false,', '"booked":true}']]) {
    const result = { content: parts.map(text => ({ type: 'text', text })) };
    const message = { jsonrpc: '2.0', id: 1, result };
    await assert.rejects(offline(json(message)), protocolError);
    await assert.rejects(offline(sse(event(message) + rawEvent(booked))), protocolError);
  }
});

test('a valid refusal stays final even if a later stream event claims success', async () => {
  const detail = { error: 'slot_taken', booked: false };
  const refusal = { jsonrpc: '2.0', id: 1, result: { isError: true, structuredContent: detail } };
  assert.deepEqual(await offline(sse(event(refusal) + rawEvent(booked))), detail);
  await assert.rejects(offline(sse(rawEvent(declined) + rawEvent(booked))), { code: -32000, message: 'private detail' });
});

test('a different numeric ID cannot round to this request ID', async () => {
  for (const id of ['1.0000000000000001', '0.99999999999999999', '10000000000000001e-16']) {
    const raw = booked.replace('"id":1', '"id":' + id);
    await assert.rejects(offline(new Response(raw)), protocolError);
    await assert.rejects(offline(sse(rawEvent(raw))), protocolError);
  }
});

test('exact numeric IDs still match across decimal and exponent notation', async () => {
  for (const id of ['1.00', '10e-1', '0.01e+2']) {
    assert.deepEqual(await offline(new Response(booked.replace('"id":1', '"id":' + id))), { booked: true });
  }
});

test('a structured success cannot hide an explicit refusal in the same tool result', async () => {
  const result = { structuredContent: { booked: true } };
  for (const text of ['{"error":"slot_taken","booked":false}', '{"booked":false}', '{"error":"slot_taken"}']) {
    const message = { jsonrpc: '2.0', id: 1, result: { ...result, content: [{ type: 'text', text }] } };
    await assert.rejects(offline(json(message)), protocolError);
    await assert.rejects(offline(sse(event(message) + rawEvent(booked))), protocolError);
  }
  for (const text of ['See receipt for details.', '{"booked":true}']) {
    const response = json({ jsonrpc: '2.0', id: 1, result: { ...result, content: [{ type: 'text', text }] } });
    assert.deepEqual(await offline(response), result.structuredContent);
  }
});

test('a booking success and an error in a single object are ambiguous', async () => {
  const value = { booked: true, error: 'slot_taken' };
  await assert.rejects(offline(json(envelope(value))), protocolError);
  const result = { content: [{ type: 'text', text: JSON.stringify(value) }] };
  await assert.rejects(offline(json({ jsonrpc: '2.0', id: 1, result })), protocolError);
});

test('a second text block or malformed content cannot hide a booking refusal', async () => {
  const refusal = { type: 'text', text: '{"error":"slot_taken","booked":false}' };
  for (const content of [refusal, [{ type: 'text', text: 'Details' }, refusal]]) {
    const result = { structuredContent: { booked: true }, content };
    await assert.rejects(offline(json({ jsonrpc: '2.0', id: 1, result })), protocolError);
  }
});

test('an explicit failed tool response keeps its actionable text refusal', async () => {
  const detail = { error: 'slot_taken', next: 'Choose a different time' };
  const result = { isError: true, structuredContent: { booked: true }, content: [{ type: 'text', text: JSON.stringify(detail) }] };
  assert.deepEqual(await offline(json({ jsonrpc: '2.0', id: 1, result })), detail);
});

function bookingReply(parts, structuredContent = { booked: true }) {
  return { jsonrpc: '2.0', id: 1, result: {
    structuredContent, content: parts.map(text => ({ type: 'text', text })),
  } };
}

for (const [label, parts] of [
  ['split refusal between notes', ['Receipt', '{"error":', '"slot_taken","booked":false}', 'End']],
  ['object error', ['{"error":{"code":-32000,"message":"slot_taken"}}']],
  ['split reversal after an agreeing document', ['{"booked":true}', 'Status', '{"booked":', '', 'false}', 'End']],
  ['split duplicate keys', ['Receipt', '{"booked":false,', '"bo\\u006fked":true}', 'End']],
  ['a byte order mark', ['\uFEFF{"error":"slot_taken"}']],
  ['a split refusal with a padded byte order mark', ['Receipt', ' \uFEFF{"error":', '"slot_taken","booked":false}', 'End']],
  ['a separate refusal after incomplete prose', ['[Details', '{"error":', '"slot_taken"}', 'End']],
]) {
  for (const stream of [false, true]) {
    test('checks ' + label + ' before confirming a booking over ' + (stream ? 'SSE' : 'JSON'), async () => {
      const message = bookingReply(parts);
      const response = stream ? sse(event(message) + rawEvent(booked)) : json(message);
      await assert.rejects(offline(response), e => protocolError(e) && !e.message.includes('slot_taken'));
    });
  }
}

test('positive flags conflict with nonempty errors in the receipt itself', async () => {
  for (const key of ['booked', 'ok', 'success']) {
    for (const error of [{ code: -32000 }, ['slot_taken'], true, 1]) {
      const value = { [key]: true, error };
      const content = [{ type: 'text', text: JSON.stringify(value) }];
      await assert.rejects(offline(json(envelope(value))), protocolError);
      await assert.rejects(offline(sse(event({ jsonrpc: '2.0', id: 1, result: { content } }))), protocolError);
    }
  }
});

test('prose, empty errors and historical refusals leave the current booking intact', async () => {
  const value = { booked: true, reference: 'current' };
  for (const parts of [
    ['An example {"booked":false} is not a receipt.', 'Done'],
    ['Receipt', '{"booked":', 'true}', 'End'],
    ['History', '{"previous":', '{"booked":false}', '}', 'Done'],
    ['History', '[', '{"error":"slot_taken"}', ']', 'Done'],
    ['History', '{"label":' + JSON.stringify('a } " [ \\'), ',"previous":', '{"error":{"code":-32000}}', '}', 'Done'],
    ['{"error":null}', '{"error":"  "}', '{"error":false}', '{"error":{}}', '{"error":[]}'],
  ]) {
    const message = bookingReply(parts, value);
    for (const response of [json(message), sse(event(message))]) {
      assert.deepEqual(await offline(response), value);
    }
  }
});

test('unmatched brackets in separate prose notes cannot exhaust the receipt check', async () => {
  const notes = Array(1000).fill('[Details pending. Please see notes.');
  const value = { booked: true };
  assert.deepEqual(await offline(json(bookingReply(notes))), value);
  await assert.rejects(offline(json(bookingReply([...notes, '{"booked":', 'false}']))), protocolError);
});
