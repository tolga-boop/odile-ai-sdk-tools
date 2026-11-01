# Odile Direct tools for the AI SDK

Use Odile Direct to look up a business by phone and send a request to its agent.
The ten tools match the server's `tools/list` of 1 November 2026.

```sh
npm install @odilelabs/ai-sdk-tools ai zod
```

```ts
import { generateText } from 'ai';
import { odileTools } from '@odilelabs/ai-sdk-tools';

const result = await generateText({
  model,
  tools: odileTools(),
  prompt: 'Find the business at +15615550123',
});

console.log(result.text);
```

Lookups need no API key. Pass `odileTools({ apiKey: '...' })` when you have one.
When `message_id` is omitted, the tool derives a stable retry key from the business,
skill and sorted data. Reuse a supplied key for retries.

[Developer documentation](https://odilelabs.com/developers) · [Pricing](https://odilelabs.com/pricing)
