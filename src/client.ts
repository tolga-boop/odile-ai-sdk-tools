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

export function createOdileClient({
  baseUrl = 'https://odilelabs.com/mcp/direct',
  apiKey,
  fetch = globalThis.fetch,
  timeoutMs = 30000,
}: OdileOptions = {}) {
  return {
    async call(name: string, args: Record<string, unknown>): Promise<unknown> {
      const response = await fetch(baseUrl, {
        method: 'POST',
        headers: {
          'content-type': 'application/json',
          accept: 'application/json, text/event-stream',
          ...(apiKey !== undefined ? { Authorization: `Bearer ${apiKey}` } : {}),
        },
        body: JSON.stringify({ jsonrpc: '2.0', id: 1, method: 'tools/call', params: { name, arguments: args } }),
        signal: AbortSignal.timeout(timeoutMs),
      });
      const text = await response.text();
      let body;
      try { body = JSON.parse(text); } catch { body = undefined; }
      if (!response.ok) {
        throw new OdileError(response.status, body?.error?.message ?? body?.message ?? (typeof body?.error === 'string' ? body.error : undefined) ?? (text || response.statusText));
      }
      if (body?.error) throw new OdileError(body.error.code, body.error.message);
      const result = body?.result;
      if (result && 'structuredContent' in result) return result.structuredContent;
      const content = (result?.content ?? []).filter((part: { type: string }) => part.type === 'text').map((part: { text: string }) => part.text).join('\n');
      try { return JSON.parse(content); } catch { return content; }
    },
  };
}
