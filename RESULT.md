# Direct SDK 0.2.0 release candidate

Source commit `572d704` on `direct-sdk-12dec` in `~/Developer/wt/direct-sdk-response-12dec`. Local build only. The published package was still 0.1.0 from 4ca82e1 when checked. The branch starts at f882095, the package repository's main and origin/main. That base differs from the npm commit only in package metadata.

## What changed

`odileTools()` keeps the original ten tools. Applications can request `odileTools({ profile: 'direct' })` and select only the tools they want to expose. This adds the four booking handoff tools and the reply status check. The optional profile also documents phone message delivery and booking request IDs. No server, account access, calling limit, billing, price or consent changes.

The 12 December public Direct catalog is in `direct-profile.json`. All 15 inputs match public discovery after the client closes the top level and the booking objective against extra fields. Skill data retains its open object schema. The generator rejects accidental forwarding of handoff details through the other inputs. Two descriptions differ intentionally. The SDK derives a retry ID when omitted, and the call submission route still requires account enablement. Never infer permission to call from a balance or a lookup.

## Evidence

- Baseline 28 passed. Five new cases failed before implementation. Two more controls failed on the first revision when private fields passed through and reordered data changed the serialized booking. Fixed both. Nine new tests in total.
- Clean `npm ci` and `npm test` on Node 26.7.0, AI SDK 7.0.159 and Zod 4.6.7. All 37 passed, zero failures, cancellations or skips. `./node_modules/.bin/tsc --noEmit`, generator syntax and Git whitespace checks passed. No other peer versions tested. Offline install first missed cached Zod. A locked install succeeded with scripts disabled. Lock metadata was stale. All 34 dependency records retained their versions and integrity.
- `npm pack --offline --ignore-scripts` produced 13 files, 19,669 bytes. Only dist, package metadata, README and license. SHA-256 `1260be96ababf7eb6009b9380c6a9d4c2d3a8bc18d32a8ed83a359b2ed6c00cf`. A temporary consumer with its own package name loaded the archive by package name, verified both catalog sizes, and compared every opt-in input schema with the live tools/list HTTP 200. Its free get_m2m_network read returned eight skills including call_business. The first harness inherited the parent package name, fixed by giving the consumer its own manifest.
- All send, booking, call, cancellation, reply and authentication tests used injected transports. No real customer action, provider call, payment, account creation, credentials, API-based model scoring, production release or push. No new outreach or scheduling.

## Review and release

- Worker 48d79f10 has the same guard as 5273ca63 in worker/routes/a2a.js at line 821. The owner still has to enable voice at /developers#voice. Lookup at line 228 can suggest availability before that. Keep the checkbox and per-call permission. The separate 597a03e0 proposal changes admission and was excluded.
- Reply status requires the original requester's active OAuth grant with direct:tasks, enforced in worker/lib/direct-reply-status.js. Test data contains no real conversation. Server ledger comparison at worker/routes/a2a.js line 727 uses serialized data, so src/tools.ts lines 15–25 sort the booking data as well as its generated retry ID.
- Release waits for an owner-authorized npm publish with two-factor verification. No Worker deploy applies. Recheck the public catalog and repeat the tests on the release head. The default catalog is the old snapshot, including older calling-hour wording. Use the opt-in profile for current guidance. A live signed-in check was outside this run.
- Blast radius found 31 mentions. Package name, URL and install command stay the same. Keep the existing ten-tool claim while 0.1.0 is published. After registry readback, update the existing claim and the developers, integrations, SDK and llms surfaces together, then run site sync. Candidate registry replacement for direct-vercel-ai-sdk-package-1nov follows.

```json
{"id":"direct-vercel-ai-sdk-package-1nov","kind":"feature","since":"npm odile-ai-sdk-tools 0.2.0 after registry verification","say":"The AI SDK package retains ten default tools and offers 15 through the Direct profile, including booking handoffs and reply counts.","pattern":"odile-ai-sdk-tools","on":["odilelabs.com/llms.txt","odilelabs.com/llms-full.txt","odilelabs.com/integrations","odilelabs.com/sdk","odilelabs.com/developers",{"ref":"src:voice-agent:worker/routes/developers.js","pattern":"npm install odile-ai-sdk-tools"}]}
```
