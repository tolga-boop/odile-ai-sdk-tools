import { createHash } from 'node:crypto';
import { tool } from 'ai';
import { createOdileClient, type OdileOptions } from './client.js';
import { DIRECT_TOOLS } from './direct-tools.js';
import { jsonSchemaToZod } from './schema.js';

function sorted(value: unknown): unknown {
  if (Array.isArray(value)) return value.map(sorted);
  if (value && typeof value === 'object') return Object.fromEntries(Object.entries(value).sort(([a], [b]) => a < b ? -1 : a > b ? 1 : 0).map(([key, item]) => [key, sorted(item)]));
  return value;
}

export function odileTools(options: OdileOptions = {}) {
  const client = createOdileClient(options);
  return Object.fromEntries(Object.entries(DIRECT_TOOLS).map(([name, entry]) => {
    const schema = name === 'send_to_business' ? {
      ...DIRECT_TOOLS.send_to_business.inputSchema,
      properties: {
        ...DIRECT_TOOLS.send_to_business.inputSchema.properties,
        message_id: { ...DIRECT_TOOLS.send_to_business.inputSchema.properties.message_id, description: `${DIRECT_TOOLS.send_to_business.inputSchema.properties.message_id.description} If omitted, a SHA-256 retry key is derived from biz, skill, and sorted data.` },
      },
    } : entry.inputSchema;
    const inputSchema = jsonSchemaToZod(schema);
    return [name, tool({
      description: entry.description,
      inputSchema,
      execute: async args => {
        const fields = { ...args as Record<string, unknown> };
        if (name === 'send_to_business') {
          fields.message_id ??= createHash('sha256').update(String(fields.biz) + String(fields.skill) + JSON.stringify(sorted(fields.data))).digest('hex').slice(0, 40);
        }
        return client.call(name, fields);
      },
    })];
  }));
}
