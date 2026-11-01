import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createOdileClient, OdileError } from '../dist/index.js';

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
    request = { url, ...init }; return json({ result: { content: [] } });
  } });
  await client.call('x', {});
  assert.equal(request.url, 'https://example.test/mcp');
  assert.equal(request.headers.Authorization, 'Bearer test-key');
});

test('prefers structured content, including falsy values', async () => {
  const client = createOdileClient({ fetch: async () => json({ result: { structuredContent: false, content: [{ type: 'text', text: 'ignored' }] } }) });
  assert.equal(await client.call('x', {}), false);
});

test('joins text parts and returns plain text when it is not JSON', async () => {
  const client = createOdileClient({ fetch: async () => json({ result: { content: [{ type: 'text', text: 'hello' }, { type: 'image', data: 'x' }, { type: 'text', text: 'world' }] } }) });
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
  const client = createOdileClient({ timeoutMs: 5, fetch: async (_url, { signal }) => new Promise((_, reject) => signal.addEventListener('abort', () => reject(signal.reason), { once: true })) });
  await assert.rejects(client.call('x', {}));
});
