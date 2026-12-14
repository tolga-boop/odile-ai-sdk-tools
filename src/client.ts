export type OdileOptions = {
  baseUrl?: string;
  apiKey?: string;
  fetch?: typeof globalThis.fetch;
  timeoutMs?: number;
};

export class OdileError extends Error {
  constructor(public code: number, message: string) {
    super(message);
    this.name = 'OdileError';
  }
}

const MAX_BYTES = 8 * 1024 * 1024;
const caution = 'Check the action status before retrying.';

function parse(text: string): unknown {
  try { return JSON.parse(text); } catch { return undefined; }
}

function isObject(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

// A server request like ping can share our numeric ID. Only consume replies.
function reply(body: unknown, id: number, httpError: number) {
  for (const message of Array.isArray(body) ? body : [body]) {
    if (!isObject(message) || message.jsonrpc !== '2.0' || 'method' in message) continue;
    // The gateway can reject a whole request (e.g. HTTP 429) before
    // parsing the ID. Such an error can never complete a successful call.
    if (message.id !== id && !(httpError && message.id === null)) continue;
    const { error, result } = message;
    if ('error' in message) {
      if (!('result' in message) && isObject(error) && typeof error.code === 'number' &&
          Number.isInteger(error.code) && typeof error.message === 'string') {
        throw new OdileError(httpError || error.code, error.message);
      }
      continue;
    }
    if (httpError || !isObject(result)) continue;
    if ('isError' in result && typeof result.isError !== 'boolean') {
      throw new OdileError(-32603, 'Invalid MCP result. ' + caution);
    }
    const failed = result.isError === true;
    if (!failed && 'structuredContent' in result) return { value: result.structuredContent };
    if (!failed && !Array.isArray(result.content)) continue;
    const parts: string[] = [];
    for (const part of Array.isArray(result.content) ? result.content : []) {
      if (!isObject(part) || typeof part.type !== 'string') {
        throw new OdileError(-32603, 'Invalid MCP content. ' + caution);
      }
      if (part.type !== 'text') continue;
      if (typeof part.text !== 'string') throw new OdileError(-32603, 'Invalid MCP text. ' + caution);
      parts.push(part.text);
    }
    const text = parts.join('\n');
    const value = parse(text);
    if (failed) return { value: refusal(parts, value, result.structuredContent) };
    return { value: value === undefined ? text : value };
  }
}

// 13 Dec 2026, as langchain-odile and llama-index-tools-odile 0.2.3: a failed tool result is never a success. Direct's
// JSON refusals (an error string with the next step: claim link, voice fallback, payment) come back as values; anything
// else, or a refusal that also claims a booking, success or task, throws with the server's own words (max 500 characters).
function refusal(parts: string[], parsed: unknown, structured: unknown): unknown {
  const detail = parts.length ? parsed : structured;
  if (isObject(detail) && typeof detail.error === 'string' && detail.error.trim() && !('task' in detail) &&
      ['booked', 'ok', 'success'].every(key => detail[key] === undefined || detail[key] === false)) {
    return detail;
  }
  let said = parts.length ? parts.join(' ') : (isObject(structured) && typeof structured.error === 'string' ? structured.error : '');
  said = said.replace(/^\uFEFF/, '').split(/\s+/).filter(Boolean).join(' ');
  if (said.length > 500) said = said.slice(0, 497) + '...';
  throw new OdileError(-32603, said ? `MCP tool failed: ${said} ${caution}` : 'MCP tool failed. ' + caution);
}

// A CR ends the line immediately. Ignore the optional LF even if split
// across reads. Keep incomplete lines separate from dispatched events.
function eventParser() {
  let line = '', data = '', cr = false;
  return function* events(chunk: string) {
    if (!chunk) return;
    if (cr && chunk.startsWith('\n')) chunk = chunk.slice(1);
    cr = chunk.endsWith('\r');
    let start = 0;
    for (const match of chunk.matchAll(/\r\n?|\n/g)) {
      line += chunk.slice(start, match.index);
      start = match.index + match[0].length;
      if (!line) {
        if (data) yield parse(data);
        data = '';
      } else if (line === 'data' || line.startsWith('data:')) {
        data += line.slice(5).replace(/^ /, '') + '\n';
      }
      line = '';
    }
    line += chunk.slice(start);
  };
}

function httpFailure(response: Response, body: unknown, text: string) {
  const status = response.status;
  // HTTP gateways may return a simple error instead of an RPC envelope.
  if (isObject(body) && !('jsonrpc' in body) && !('id' in body)) {
    const message = isObject(body.error) ? body.error.message : body.error;
    for (const detail of [message, body.message]) {
      if (typeof detail === 'string' && detail.trim()) return new OdileError(status, detail);
    }
  }
  if (body === undefined && text.trim() && /^text\/plain\b/i.test(response.headers.get('content-type') ?? '')) {
    return new OdileError(status, text.trim().slice(0, 512));
  }
  return new OdileError(status, 'HTTP ' + status + (status === 401 ? '. Sign in to Direct.' : '. ' + caution));
}

async function readReply(response: Response, id: number, signal: AbortSignal): Promise<unknown> {
  const status = response.ok ? 0 : response.status;
  const reader = response.body?.getReader();
  const cancel = () => { void reader?.cancel().catch(() => {}); };
  signal.addEventListener('abort', cancel, { once: true });
  try {
    if (status >= 300 && status < 400) {
      throw new OdileError(status, 'Refused HTTP redirect. ' + caution);
    }
    const stream = /^text\/event-stream(?:\s*;|$)/i.test(response.headers.get('content-type') ?? '');
    const events = eventParser();
    const decoder = new TextDecoder();
    let remaining = MAX_BYTES, text = '';
    signal.throwIfAborted();
    while (reader) {
      const { done, value } = await reader.read();
      signal.throwIfAborted();
      // A receipt inside the limit counts even if a later event in the
      // same chunk exceeds it. Flush an unterminated data line only at EOF.
      const chunk = done ? decoder.decode() : decoder.decode(value.subarray(0, remaining), { stream: true });
      if (stream) {
        for (const body of events(done ? chunk + '\n\n' : chunk)) {
          const match = reply(body, id, status);
          if (match) return match.value;
        }
      } else {
        text += chunk;
      }
      if (done) break;
      remaining -= value.byteLength;
      if (remaining < 0) throw new OdileError(status || -32603, 'MCP response exceeded 8 MiB. ' + caution);
    }
    const body = parse(text);
    const match = reply(body, id, status);
    if (match) return match.value;
    if (status) throw httpFailure(response, body, text);
    throw new OdileError(-32603, 'No matching JSON-RPC reply. ' + caution);
  } catch (error) {
    if (error instanceof OdileError) throw error;
    if (status) throw httpFailure(response, undefined, '');
    if (signal.aborted) throw signal.reason;
    throw new OdileError(-32603, 'MCP response interrupted. ' + caution);
  } finally {
    signal.removeEventListener('abort', cancel);
    // A peer that keeps the stream open must not delay a complete receipt.
    cancel();
    reader?.releaseLock();
  }
}

export function createOdileClient({
  baseUrl = 'https://odilelabs.com/mcp/direct',
  apiKey,
  fetch = globalThis.fetch,
  timeoutMs = 30000,
}: OdileOptions = {}) {
  let nextId = 1;
  return {
    async call(name: string, args: Record<string, unknown>): Promise<unknown> {
      if (typeof name !== 'string') throw new OdileError(-32602, 'Provide a tool name string.');
      if (name === 'call_business' || name === 'reach_business') {
        // Keep the checked values on the wire even when called without a tool schema.
        if (!isObject(args)) throw new OdileError(-32602, 'Provide contact arguments.');
        args = { ...args };
        if (args.on_behalf_consent !== true || typeof args.toJSON === 'function') {
          throw new OdileError(-32602, 'Explicit consent is required to contact a business.');
        }
        const key = args.message_id;
        if (typeof key !== 'string' || !key.trim() || key.length > 160) {
          throw new OdileError(-32602, 'Provide a stable message_id of 1 to 160 characters.');
        }
      }
      const id = nextId++;
      const signal = AbortSignal.timeout(timeoutMs);
      const response = await fetch(baseUrl, {
        method: 'POST',
        redirect: 'manual',
        headers: {
          'content-type': 'application/json',
          accept: 'application/json, text/event-stream',
          ...(apiKey !== undefined ? { Authorization: `Bearer ${apiKey}` } : {}),
        },
        body: JSON.stringify({ jsonrpc: '2.0', id, method: 'tools/call', params: { name, arguments: args } }),
        signal,
      });
      return readReply(response, id, signal);
    },
  };
}
