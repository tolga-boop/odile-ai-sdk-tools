import { existsSync, readFileSync, writeFileSync } from 'node:fs';

const source = existsSync('direct-tools.json') ? 'direct-tools.json' : 'test/fixtures/direct-tools.json';
const tools = JSON.parse(readFileSync(source, 'utf8'));
writeFileSync('src/direct-tools.ts', `export const DIRECT_TOOLS = ${JSON.stringify(tools, null, 2)} as const;\n`);
