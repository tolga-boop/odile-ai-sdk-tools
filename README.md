# Odile Direct tools for the AI SDK

**Watch one model for 30 days.** If your agent uses an AI model on every task, a rate change can affect the entire batch. [Compare model costs free](https://splitfetch.com/models) or [set up a SplitFetch budget watch](https://splitfetch.com/workspace?pkg=npm-odile-ai-sdk-tools#watchdog). A one-time $5 buys 100 credits for one watch. Review daily estimates in your workspace. Public rates only. No access to your bill, automatic blocking or renewal. The link identifies this package at checkout. Installing it sends no referral and starts no purchase.


The default keeps the ten Odile Direct tools from 1 November 2026.

```sh
npm install odile-ai-sdk-tools ai zod
```

```ts
import { generateText } from 'ai';
import { odileTools } from 'odile-ai-sdk-tools';

const { find_business_agent } = odileTools();
const result = await generateText({
  model, tools: { find_business_agent }, prompt: 'Look up the demo business at +15615295370',
});
console.log(result.text);
```

Lookups need no API key. Give your assistant only the tools it needs.

## Check a booking link before offering an appointment

Already researching business websites? Read the optional comparison workflow from the installed toolkit. No wallet, model call or signup is needed to see the terms.

```js
import { odileTools } from 'odile-ai-sdk-tools'
const { get_m2m_network } = odileTools()
const network = await get_m2m_network.execute({}, {toolCallId: 'website-guide', messages: [], context: {}})
console.log(network.tools.website_comparison.workflow_url)
```

[Try a free offline comparison](https://github.com/tolga-boop/odile-m2m-examples/blob/main/daily-audit.md) or reuse the page your job already fetched with ClawFetch. The separate, owner-approved host step costs 0.25 USDC per new audit. Set a site, cap and end date. Give the agent the read-only result so retries never need a wallet. A changed link calls for a fresh availability check.

## Direct profile

Use `odileTools({ profile: 'direct', apiKey })` for the 16 tools listed by
`/mcp/direct` on 13 December 2026.
`reach_business` leaves one message in a single call: as a Direct task when the number is on Odile Direct, or by phoning a US or Canadian business line when it is not. Get the person's permission first and reuse `message_id` on a retry. For `check_reply_status`, pass the original
requester's OAuth access token with `direct:tasks` through the `apiKey` option.
The tool takes a `thread_id` and optional `after_reply_count`. It returns the
status and reply count without message text. It schedules nothing.

After `open_request`, show the customer their private link. Use `claim_request`
only with their code. Check `get_request` before acting. Only use
`cancel_request` when the customer asks to cancel a booking.

## Bookings and calls in both profiles

Pass a booking handoff’s `request_id` only to `send_to_business` with `skill: 'book'`.
Each handoff gets a separate retry key, even when the business and slot are identical.
If you supply a `message_id`, keep it unchanged for that request and use a different
one for each new request.

If you submitted a handoff with the default tools in 0.2.0, check its status
before upgrading. That version omitted the handoff ID from the default retry key.
Resolve pending attempts with the original client and key before switching versions.

Leave `message_id` out of `check_availability` for fresh times. An explicit ID replays the earlier answer.

To leave a phone message, use `call_business` with `purpose: 'message'`, the
message in `need` and no questions. Get the person's permission for each call.
If a refusal includes `enable_url`, show it to the owner and wait for them.

## Receipts and retries

The client accepts JSON and streamed replies. It returns the matching receipt
as soon as the server finishes that event. Each call has its own JSON-RPC ID.
This ID is separate from your booking or message retry key.

If a reply repeats a field, a batch contains two replies for the same call,
or a booking confirmation conflicts with a refusal, the client throws an
`OdileError` with code `-32603`. Treat the outcome as unknown. Check the
booking before telling the customer it went through or trying again.

For `book` and `book_first_available` on Odile's hosted endpoints, the client
checks the current task in both structured and JSON text replies. It also
flags confirmations that disagree on the booking ID. A completed task can
mean Direct saved a message instead. Check `booked` in
`task.artifacts[0].parts[0].data` and any `appointment_state` before
confirming a time. A pending deposit can already have a booking ID.

The client refuses redirects and never resends a request automatically.
If the connection drops, a request times out, or the response exceeds 8 MiB
before a matching reply arrives, check the action status before trying again.
The business may already have received the request.

[Developer documentation](https://odilelabs.com/developers) · [Pricing](https://odilelabs.com/pricing)
