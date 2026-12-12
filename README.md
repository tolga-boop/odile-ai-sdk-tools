# Odile Direct tools for the AI SDK

The default keeps the ten Odile Direct tools from 1 November 2026.

```sh
npm install odile-ai-sdk-tools ai zod
```

```ts
import { generateText } from 'ai';
import { odileTools } from 'odile-ai-sdk-tools';

const { find_business_agent } = odileTools();
const result = await generateText({
  model, tools: { find_business_agent }, prompt: 'Find the business at +15615550123',
});
console.log(result.text);
```

Lookups need no API key. Give your assistant only the tools it needs.

## Direct profile

Use `odileTools({ profile: 'direct', apiKey })` for the 15 tools listed by
`/mcp/direct` on 12 December 2026. For `check_reply_status`, pass the original
requester's OAuth access token with `direct:tasks` through the `apiKey` option.
The tool takes a `thread_id` and optional `after_reply_count`. It returns the
status and reply count without message text. It schedules nothing.

After `open_request`, show the customer their private link. Use `claim_request`
only with their code. Check `get_request` before acting. Only use
`cancel_request` when the customer asks to cancel a booking.
For `send_to_business`, use `request_id` only with `book`. The default retry key
covers business, skill, sorted data and any booking request ID. Reuse it for retries.
`check_availability` gets no derived key, so every read returns current open times.

To leave a phone message, use `call_business` with `purpose: 'message'`, the
message in `need` and no questions. Get the person's permission for each call.
If a refusal includes `enable_url`, show it to the owner and wait for them.

[Developer documentation](https://odilelabs.com/developers) · [Pricing](https://odilelabs.com/pricing)
