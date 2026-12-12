import { existsSync, readFileSync, writeFileSync } from 'node:fs';

const source = existsSync('direct-tools.json') ? 'direct-tools.json' : 'test/fixtures/direct-tools.json';
const tools = JSON.parse(readFileSync(source, 'utf8'));
const profile = JSON.parse(readFileSync('direct-profile.json', 'utf8'));
// Only send declared fields. The free-form skill data object stays open.
for (const tool of Object.values(profile)) tool.inputSchema.additionalProperties = false;
profile.open_request.inputSchema.properties.objective.additionalProperties = false;
writeFileSync('src/direct-tools.ts',
  `export const DIRECT_TOOLS = ${JSON.stringify(tools, null, 2)} as const;\n` +
  `export const DIRECT_PROFILE = ${JSON.stringify(profile, null, 2)} as const;\n`);
