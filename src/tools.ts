import { createHash } from 'node:crypto';
import { tool } from 'ai';
import { createOdileClient, type OdileOptions } from './client.js';
import { DIRECT_PROFILE, DIRECT_TOOLS } from './direct-tools.js';
import { jsonSchemaToZod } from './schema.js';

export type OdileToolsOptions = OdileOptions & { profile?: 'direct' };

function sorted(value: unknown): unknown {
  if (Array.isArray(value)) return value.map(sorted);
  if (value && typeof value === 'object') return Object.fromEntries(Object.entries(value).sort(([a], [b]) => a < b ? -1 : a > b ? 1 : 0).map(([key, item]) => [key, sorted(item)]));
  return value;
}

function prepareSend(fields: Record<string, unknown>, direct: boolean) {
  const handoff = direct && fields.request_id !== undefined;
  if (handoff && fields.skill !== 'book') throw new Error('Use request_id only with book.');
  // The ledger fingerprints serialized data. Keep the body stable as well as the key for a handoff.
  if (handoff) fields.data = sorted(fields.data);
  if (fields.message_id != null) return;
  // An availability read must not replay an earlier answer's open times: the server gives an id-less read a fresh id.
  if (fields.skill === 'check_availability') return;
  const input = handoff
    ? JSON.stringify([fields.request_id, fields.biz, fields.skill, fields.data])
    : String(fields.biz) + String(fields.skill) + JSON.stringify(sorted(fields.data));
  fields.message_id = createHash('sha256').update(input).digest('hex').slice(0, 40);
}

export function odileTools({ profile, ...options }: OdileToolsOptions = {}) {
  const direct = profile === 'direct';
  const client = createOdileClient(options);
  const catalog = direct ? DIRECT_PROFILE : DIRECT_TOOLS;
  const send = catalog.send_to_business.inputSchema;
  return Object.fromEntries(Object.entries(catalog).map(([name, entry]) => {
    const schema = name === 'send_to_business' ? {
      ...send,
      properties: {
        ...send.properties,
        message_id: { ...send.properties.message_id, description: send.properties.message_id.description + (direct
          ? ' If omitted, a SHA-256 retry key is derived from biz, skill, sorted data and any request_id; check_availability gets none, so every read returns current open times.'
          : ' If omitted, a SHA-256 retry key is derived from biz, skill, and sorted data; check_availability gets none, so every read returns current open times.') },
      },
    } : entry.inputSchema;
    const inputSchema = jsonSchemaToZod(schema);
    return [name, tool({
      description: entry.description,
      inputSchema,
      execute: async args => {
        // Direct callers can invoke execute themselves, outside the AI SDK's validation.
        const fields = { ...(direct ? inputSchema.parse(args) : args) as Record<string, unknown> };
        if (direct && name === 'call_business' && fields.purpose === 'message' && fields.questions !== undefined) {
          throw new Error('A message call cannot include questions.');
        }
        if (name === 'send_to_business') prepareSend(fields, direct);
        return client.call(name, fields);
      },
    })];
  }));
}
