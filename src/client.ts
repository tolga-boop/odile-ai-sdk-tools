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

function uncertain(): never {
  throw new OdileError(-32603, 'Ambiguous MCP reply. ' + caution);
}

// The client sends positive integers. Compare the decimal digits before
// rounding can turn a different ID (e.g. 1.0000000000000001) into ours.
function exactId(token: string, id: number) {
  const expected = String(id);
  if (token === expected) return true;
  const [base, exponent = '0'] = token.toLowerCase().split('e');
  const [whole, fraction = ''] = base.split('.');
  const digits = (whole + fraction).replace(/^0+/, '');
  return digits.length - fraction.length + Number(exponent) === expected.length &&
    digits.padEnd(expected.length, '0') === expected.padEnd(digits.length, '0');
}

// JSON.parse checks syntax but discards earlier copies of a field. Walk the
// original tokens once, including escaped keys and IDs hidden by a later ID.
// For an RPC batch, only the requested reply can invalidate this call. For
// JSON inside a tool's text content, the entire value belongs to this call.
function checkFields(text: string, body: unknown, id?: number) {
  const batch = id !== undefined && Array.isArray(body);
  const root = batch ? 2 : 1;
  const stack: (Set<string> | null)[] = [];
  const tokens = /["{}[\],]|-?\d[\d.eE+-]*/g;
  let index = 0, invalid = false, readId = false, matches = false, repeatedVersion = false;
  for (let m; (m = tokens.exec(text));) {
    const token = m[0];
    if (token === ',' && batch && stack.length === 1) {
      index++;
      invalid = matches = repeatedVersion = false;
    } else if (token === '{' || token === '[') {
      stack.push(token === '{' ? new Set() : null);
    } else if (token === '}' || token === ']') {
      if (invalid && stack.length === root) {
        if (id === undefined) uncertain();
        const message = batch ? body[index] : body;
        if (matches && isObject(message) && !('method' in message) &&
            (message.jsonrpc === '2.0' || repeatedVersion)) uncertain();
      }
      stack.pop();
    } else if (token === '"') {
      // Syntax is already valid, so an unescaped closing quote exists.
      let end = tokens.lastIndex;
      while (text[end] !== '"') end += text[end] === '\\' ? 2 : 1;
      tokens.lastIndex = end + 1;
      let next = end + 1;
      while (next < text.length && /\s/.test(text[next])) next++;
      if (text[next] === ':') {
        const key: string = JSON.parse(text.slice(m.index, end + 1));
        const keys = stack.at(-1)!;
        if (keys.has(key)) {
          invalid = true;
          if (stack.length === root && key === 'jsonrpc') repeatedVersion = true;
        }
        keys.add(key);
        readId = stack.length === root && key === 'id';
        continue;
      }
    } else if (token !== ',') {
      const number = Number(token);
      if (!Number.isFinite(number)) invalid = true;
      if (readId && number === id) {
        matches = true;
        if (!exactId(token, id)) invalid = true;
      }
    }
    readId = false;
  }
  if (invalid && id === undefined) uncertain();
}

function parse(text: string, id?: number, httpError = 0): unknown {
  let body: unknown;
  try { body = JSON.parse(text); } catch { return undefined; }
  // A failed HTTP request can only return an error. Preserve its status.
  if (!httpError) checkFields(text, body, id);
  return body;
}

function isObject(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

// A server request like ping can share our numeric ID. Only consume replies.
function reply(body: unknown, id: number, httpError: number, booking: boolean) {
  let receipt: Record<string, unknown> | undefined;
  for (const message of Array.isArray(body) ? body : [body]) {
    if (!isObject(message) || message.jsonrpc !== '2.0' || 'method' in message) continue;
    // The gateway can reject a whole request (e.g. HTTP 429) before
    // parsing the ID. Such an error can never complete a successful call.
    if (message.id !== id && !(httpError && message.id === null)) continue;
    if (httpError) {
      if (!('result' in message) && isObject(message.error) && typeof message.error.message === 'string' &&
          Number.isInteger(message.error.code)) throw new OdileError(httpError, message.error.message);
      continue;
    }
    // Examine all replies in this frame before accepting any of them.
    if (receipt) uncertain();
    receipt = message;
  }
  if (!receipt) return;
  const { error, result } = receipt;
  if ('error' in receipt) {
    if ('result' in receipt || !isObject(error) || typeof error.code !== 'number' ||
        !Number.isInteger(error.code) || typeof error.message !== 'string') uncertain();
    throw new OdileError(error.code, error.message);
  }
  if (!isObject(result)) uncertain();
  return toolResult(result, booking);
}

function toolResult(result: Record<string, unknown>, booking: boolean) {
  if ('isError' in result && typeof result.isError !== 'boolean') {
    throw new OdileError(-32603, 'Invalid MCP result. ' + caution);
  }
  const failed = result.isError === true;
  const content = 'content' in result ? result.content : [];
  if (!Array.isArray(content) || (!failed && !('structuredContent' in result) && !('content' in result))) uncertain();
  const parts: string[] = [];
  for (const part of content) {
    if (!isObject(part) || typeof part.type !== 'string') {
      throw new OdileError(-32603, 'Invalid MCP content. ' + caution);
    }
    if (part.type !== 'text') continue;
    if (typeof part.text !== 'string') throw new OdileError(-32603, 'Invalid MCP text. ' + caution);
    parts.push(part.text);
  }
  const text = parts.join('\n');
  const parsed = parse(text);
  if (failed) return { value: refusal(parts, parsed, result.structuredContent) };
  const value = 'structuredContent' in result ? result.structuredContent : parsed;
  checkOutcome(value, parsed, parts, booking);
  return { value: value === undefined ? text : value };
}

// A JSON receipt may span blocks between notes. Pair boundaries once so
// unmatched brackets in prose never cause repeated scans of later blocks.
function* textDocuments(parts: string[]) {
  const starts = new Map<number, number>();
  const ends: number[] = [];
  let depth = 0;
  for (const [index, text] of parts.entries()) {
    const part = text.trim(); // Includes a possible byte order mark.
    let quoted = false; // A JSON string cannot cross the inserted newline.
    for (let i = 0; i < part.length; i++) {
      const c = part[i];
      if (quoted && c === '\\') i++;
      else if (c === '"') quoted = !quoted;
      else if (!quoted && (c === '{' || c === '[')) {
        depth++;
        if (i === 0) starts.set(depth, index);
      } else if (!quoted && depth && (c === '}' || c === ']')) {
        const start = starts.get(depth);
        if (start !== undefined && i === part.length - 1) ends[start] = index;
        starts.delete(depth);
        depth--;
      }
    }
  }

  // Only parse() decides validity and checks duplicate keys. Skip nested
  // history in valid documents. Bound overlapping attempts on malformed ones.
  let remaining = MAX_BYTES;
  for (let start = 0; start < ends.length; start++) {
    const end = ends[start];
    if (end === undefined) continue;
    const document = parts.slice(start, end + 1).join('\n').trim();
    remaining -= document.length;
    if (remaining < 0) uncertain();
    const detail = parse(document);
    if (detail !== undefined) {
      yield detail;
      start = end;
    }
  }
}

// Hosted booking text can be chunked inside a token. Start only at block
// boundaries and consume a complete document before considering its children.
// Restart after malformed prose, charging overlapping scans to one shared cap.
function* bookingDocuments(parts: string[]) {
  let budget = MAX_BYTES * 2;
  for (let start = 0; start < parts.length; start++) {
    if (!/^\s*(?:\[|\{)/.test(parts[start])) continue;
    let depth = 0, quoted = false, escaped = false;
    scan: for (let end = start; end < parts.length; end++) {
      const part = parts[end];
      budget -= part.length + 1;
      if (budget < 0) uncertain();
      for (let i = 0; i < part.length; i++) {
        const c = part[i];
        if (escaped) escaped = false;
        else if (quoted && c === '\\') escaped = true;
        else if (c === '"') quoted = !quoted;
        else if (!quoted && (c === '{' || c === '[')) depth++;
        else if (!quoted && (c === '}' || c === ']') && --depth === 0) {
          if (!part.slice(i + 1).trim()) {
            const detail = parse(parts.slice(start, end + 1).join('').trim());
            if (detail !== undefined) {
              yield detail;
              start = end;
            }
          }
          break scan;
        }
      }
    }
  }
}

function hasError(error: unknown) {
  if (typeof error === 'string') return error.trim().length > 0;
  if (Array.isArray(error)) return error.length > 0;
  if (isObject(error)) return Object.keys(error).length > 0;
  return Boolean(error);
}

// Only Odile's hosted booking tools use this task format. Classify the
// serialized request so a getter or toJSON cannot change the skill we check.
function hostedBooking(baseUrl: string, body: string) {
  let url: URL;
  try { url = new URL(baseUrl); } catch { return false; }
  if (url.origin !== 'https://odilelabs.com' || !/^\/mcp(?:\/direct)?\/?$/.test(url.pathname)) return false;
  const skill = JSON.parse(body).params.arguments?.skill;
  return skill === 'book' || skill === 'book_first_available';
}

function checkOutcome(value: unknown, parsed: unknown, parts: string[], booking: boolean) {
  const successes = isObject(value) ? ['booked', 'ok', 'success'].filter(key => value[key] === true) : [];
  if (!booking && !successes.length) return;
  let confirmed = false, denied = false;
  let bookingId: string | undefined;
  function checkBooking(fields: Record<string, unknown>) {
    if (fields.booked === true) {
      confirmed = true;
      const id = fields.booking_id;
      if (typeof id === 'string' && id) {
        if (bookingId && bookingId !== id) uncertain();
        bookingId = id;
      }
    }
    if (fields.booked === false || hasError(fields.error)) denied = true;
  }
  function check(detail: unknown) {
    if (!isObject(detail)) return;
    if (successes.length && (hasError(detail.error) || successes.some(key => detail[key] === false))) uncertain();
    if (!booking) return;
    // Only the first part of the current artifact carries the outcome.
    // Completion alone can mean a fallback message was saved.
    checkBooking(detail);
    const task = detail.task;
    if (isObject(task)) {
      const state = isObject(task.status) && task.status.state;
      if (typeof state === 'string' && state.startsWith('TASK_STATE_') && state !== 'TASK_STATE_COMPLETED') denied = true;
      const artifact = Array.isArray(task.artifacts) && task.artifacts[0];
      const data = Array.isArray(artifact?.parts) && artifact.parts[0]?.data;
      if (isObject(data)) checkBooking(data);
    }
    if (confirmed && denied) uncertain();
  }
  check(value);
  if (parsed !== value) check(parsed);
  if (parsed === undefined) {
    for (const detail of booking ? bookingDocuments(parts) : textDocuments(parts)) check(detail);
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
        if (data) yield data;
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

async function readReply(response: Response, id: number, signal: AbortSignal, booking: boolean): Promise<unknown> {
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
        for (const frame of events(done ? chunk + '\n\n' : chunk)) {
          const match = reply(parse(frame, id, status), id, status, booking);
          if (match) return match.value;
        }
      } else {
        text += chunk;
      }
      if (done) break;
      remaining -= value.byteLength;
      if (remaining < 0) throw new OdileError(status || -32603, 'MCP response exceeded 8 MiB. ' + caution);
    }
    const body = parse(text, id, status);
    const match = reply(body, id, status, booking);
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
      const body = JSON.stringify({ jsonrpc: '2.0', id, method: 'tools/call', params: { name, arguments: args } });
      const booking = name === 'send_to_business' && hostedBooking(baseUrl, body);
      const response = await fetch(baseUrl, {
        method: 'POST',
        redirect: 'manual',
        headers: {
          'content-type': 'application/json',
          accept: 'application/json, text/event-stream',
          ...(apiKey !== undefined ? { Authorization: `Bearer ${apiKey}` } : {}),
        },
        body,
        signal,
      });
      return readReply(response, id, signal, booking);
    },
  };
}
