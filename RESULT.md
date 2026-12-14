# Odile AI SDK tools 0.2.4 · revised local candidate

2026-12-14 06:38 EST · Review source `eb01e27` on `sdk-receipts-14dec` against GitHub main `717c0e3`. Use only the replacement package below. The earlier file for `45dbc22` has the same version number and failed the new cases. npm latest is still 0.2.3, with the GitHub v0.2.3 tag pointing to main. No publication, push, tag or Worker release.

**Owner review file**
`~/Developer/tools/sdk-receipts-recheck-14dec/odile-ai-sdk-tools-0.2.4.tgz`
SHA-256 `11fb5c6fb8fe019a3a8348ef424ab0cd0fcad31c8c0f1b71f94f6ede2d754c1c`
28,047 bytes. All 13 files matched the clean build and the independent install.

## Booking outcomes

The client now rejects a confirmation paired with a refusal split across text blocks between notes, or with a nonempty error object. It returns error code `-32603` and asks the caller to check status. A valid receipt with an old refusal inside a history field remains valid. The reader pairs brackets outside quoted strings in one pass, then validates complete JSON documents at block boundaries. It caps work for overlapping malformed documents. Ordinary prose is left alone. It does not infer a refusal from natural language. The explicit `isError` path, request, consent, timeout and retry handling are unchanged.

These observations come from an isolated HTTP server on loopback. The same two contradictory fixtures were tested over JSON and held-open event streams with each of the two SDK profiles. Each row shows the result **per runtime**, identical on Node 24.21.0 and 26.7.0. No actual booking, call, payment or customer incident was observed.

| Installed file | False confirmations | Controls passed |
| --- | --- | --- |
| npm 0.2.3 | 8/8 | 20/20 |
| First 0.2.4 · 45dbc22 | 8/8 | 16/20 |
| Revised 0.2.4 · eb01e27 | 0/8 | 20/20 |

The first candidate rejected all four valid split-history controls. The revision preserved these plus four other controls for each profile and transport, including an actionable refusal. Per runtime the server recorded 84 POSTs for 84 invocations, all with the same booking retry key. The previous four fixtures were tested separately, 14/16 false confirmations in public 0.2.3 and zero in the revision per runtime, 56 POSTs for 56 invocations.

## Verification

- Baseline 88/88. Before repair the focused suite failed 14 of 65 tests. Independent review prompted three more failing tests for whitespace before a byte order mark and 1,000 unfinished prose notes. I reproduced both findings before revising the implementation.
- The final 105 tests passed in the worktree, a fresh Git archive of the build inputs and an isolated install on each runtime. No failures, cancellations or skips. Type checks passed. Peers tested were ai 7.0.159 and zod 4.6.7. No other peer or runtime versions were exercised.
- On each runtime 594 generated examples of valid nested documents survived, and 528 conflicting replies were rejected. Only a read-only Demo Bay Club lookup went through the installed SDK against the public service, once per profile. Hosted Direct discovery matched all 10 default and 16 opt-in input schemas before client validation. Six default descriptions differ, including payment status guidance. The one opt-in wording difference explains the SDK's derived retry key. This patch changes no descriptions. Site sync passed 2,311 checks with the 200-link warning.
- From the source directory run `npm ci --offline --ignore-scripts --no-audit --no-fund`, `npm test --offline`, and `./node_modules/.bin/tsc --noEmit`. The installed suite used `node --test test/*.test.mjs` with the archive tests and direct-profile.json copied beside the installed dist after file verification. In the replacement package directory run `shasum -a 256 -c SHA256SUMS.txt`, `node checks/compare.mjs`, `node checks/compare-original.mjs` and `node checks/matrix.mjs`. Those three scripts use local fixtures only.

Before release recheck npm and GitHub and verify the replacement digest. After owner publication compare registry bytes, repeat the installed lookup, tag the exact source, align main without disturbing its untracked RESULT.md, refresh `direct-vercel-ai-sdk-package-1nov` and rerun sync. Leave the existing public version claim unchanged until then.

## Superseded 0.2.4 evidence · do not publish the earlier archive

2026-12-14 02:17 EST · Source `45dbc22` on `sdk-receipts-14dec`. The previous release is public. The npm latest file for 0.2.3 matched the owner's archive and the registry SHA-512. GitHub main and tag v0.2.3 both resolved to `717c0e3`. No publish, push, tag, Worker change or real booking in this run.

## What changed

A successful HTTP response can carry contradictory evidence about the same booking. The client now validates the matching JSON-RPC reply before reporting success. It checks duplicate fields including escaped names, numeric IDs that would round to another ID, repeated replies in the same batch, malformed results and conflicting success and refusal fields. It checks JSON text as well as structured results. An ambiguous receipt raises `OdileError(-32603)` with a request to check status. A completed stream event remains final. Valid explicit tool refusals keep the server's next step. Auth, consent, retry keys, request construction and the tool catalog are unchanged.

## Evidence

Four synthetic reply patterns were tested for each transport, client profile and Node version. They mixed a result with an error, repeated a result, repeated an ID, or returned a success and a refusal in one batch. The stream included a later success and never closed. This demonstrates client behavior with constructed replies. It does not establish a customer incident.

| Transport | Public 0.2.3 false confirmations | Candidate 0.2.4 false confirmations |
| --- | --- | --- |
| JSON | 12/16 | 0/16 |
| Held-open event stream | 16/16 | 0/16 |

- Both packages passed every control for a good receipt, an actionable refusal and an RPC error. The loopback server recorded 112 POSTs for 112 invocations using one stable retry key across both profiles and releases. No automatic retries.
- Baseline 65/65. The first regression run failed 15 tests. Review added three failures and a further test for malformed or separate text blocks. All 88 tests now pass on Node 24.21.0 and 26.7.0 in the worktree, clean Git archive and offline package install. Zero failures, cancellations and skips. TypeScript checks passed. Other runtimes were not tested.
- 2,000 generated valid nested cases and 2,000 escaped duplicate cases passed on Node 26. The installed candidate found Demo Bay Club in both the default ten-tool and opt-in 16-tool profiles via read-only lookup. All business actions used fixtures.
- 23 source and live references to the package, with unversioned installation instructions. Site check passed 2,309 checks with the 200-link warning. Public claims still describe 0.2.3.

## Reproduce and release

Run `npm ci --offline --ignore-scripts --no-audit --no-fund`, `npm test --offline` and `./node_modules/.bin/tsc --noEmit` from this worktree. The local comparison is `node ~/Developer/tools/sdk-receipts-14dec/checks/compare.mjs`. Its two installed packages use ai 7.0.159 and zod 4.6.7. The installed test run used the archive's tests and direct-profile.json copied beside the installed dist directory after the package comparison.

Superseded file `~/Developer/tools/sdk-receipts-14dec/odile-ai-sdk-tools-0.2.4.tgz` was packed from the clean source archive. All 13 files matched, 27,478 bytes compressed. SHA-256 `3f8758e618c31d0c9ca4cf4188711b2588e955bba83f3fdbe7270f8768803785`. Verify with `shasum -a 256 -c SHA256SUMS.txt` in that directory.

## Earlier handoffs

# Odile AI SDK tools 0.2.3 · release file ready, npm publish waits on the owner's one-time code

2026-12-13 23:40 EST (Claude, release owner). Codex's 297a4b2 (explicit consent and a stable message_id before call_business and reach_business) plus one change: a failed tool result (`isError: true`) is never returned as a success. Direct's JSON refusals (an `error` string with the next step) still come back as values; any other failure, or a refusal that also claims `booked`, `ok`, `success` or a `task`, throws OdileError -32603 with the server's own words (flattened, max 500 characters). Same rule as langchain-odile and llama-index-tools-odile 0.2.3 and the Dify plugin 0.1.1. 65/65 tests; the three new tests fail on 297a4b2.

---

# Odile AI SDK tools 0.2.2 · published

13 December 2026. On npm since about 16:00 EST: the published file equals the tested one (SHA-256 2915aefb700aa2a18d5f2616b44278f091ad28ceb9a0bf45d11c761be78f1840). Source `1ddb125` on `sdk-reach-13dec`. It carries the free-call wording and `reach_business` in the Direct profile (16 tools). npm staged the first upload; it went public after the owner approved it on npmjs.com. Clean-archive runs: 57/57 on Node 24.21.0 and 26.7.0.

---

## Earlier candidate notes

# Odile AI SDK tools 0.2.2 · local release candidate

13 December 2026, 15:21 EST. Source `861ad6089c094d0b3797aa7d7d1b2b450c893c6f` on `sdk-free-calls-13dec`, based on public main `e31281f`. The archive is ready for owner review. No publishing, pushing or live business call took place.

A signed-in account can use its first three answered calls free for up to 180 seconds each. The hosted server determines eligibility. The texts for call_business and max_seconds now match the live server. The duration limit for a free call does not change the 600-second upper bound for a prepaid call. No client permission, opt-out, billing, request, validation or retry logic changed.

## Evidence

The previous version passed its existing suite. The new check failed against the old description. After the update the full suite passed with no failures or skips. Two public /mcp/direct tools/list reads returned the same 15 definitions. Only the two intended strings changed in the call metadata.

The previous version on npm is 0.2.1. Only the release owner can complete the interactive npm publication. Keep v0.2.1 intact.

All 56 tests passed on Node 24.21.0 and 26.7.0 from a clean archive after `npm ci --offline --ignore-scripts` and `npm test --offline`. TypeScript and the generator check passed on both. The packed tarball has 13 files. A separate offline consumer with ai 7.0.159 and zod 4.6.7 loaded both profiles on each runtime. It accepted 60, 180, 181 and 600 seconds, refused 59 and 601, and made zero requests with absent, false or string consent.

The ten default descriptions match /mcp. Both sets of input schemas match /mcp/direct before the SDK applies its normal validation. The Direct profile has 14 of 15 descriptions identical. The existing send_to_business description explains the SDK's own retry key. Both installed profiles read the public network card with eight skills. The call description on the card also gives the 180-second limit.

## Files for review

`~/Developer/tools/direct-call-catalogs-13dec/` contains these files. Verify their SHA-256 digests before publication.

~~~text
bbce5a498fc3ebb14131bcbf7f528ff8d6afc2c91889b5bc21ecdd5103ae68f4  odile-ai-sdk-tools-0.2.2.tgz
~~~

Recheck the live call terms and current published version before release. Use the source commit above to keep the local progress notes out of the release. Verify the published bytes and the installed package before updating the registry claims.

---

## Historical release notes

# Direct SDK 0.2.1 · released 13 December 2026

## Released, 13 December 13:39 EST

The owner published 0.2.1 to npm at 18:39:54 UTC. The registry copy has SHA-1 `7b1d100d9b1fa0730f5afa66bbe1d57125742985`, the same as the reviewed release file built from `63e349c`. Tag v0.2.1 points at that commit; v0.2.0 stays.

- Installed from npm into an empty folder with an empty cache on Node 26.7.0: 10 default tools and 15 in the Direct profile, 8 live skills read in both profiles, and the call description says calls are on by default.
- A call with `on_behalf_consent: false` was refused in both profiles before any request left the client (0 requests through a counting fetch).
- The sections below are the record of the candidate, kept as written.

## Final candidate, 13 December 11:23 EST (Claude; supersedes the note below on the call description)

Publish `~/Developer/odile-npm-release/odile-ai-sdk-tools-0.2.1.tgz`, SHA-256 `f45a7b78c4fc543d1e93fb4ad8d04583f66ca126355531fa0692d6dbfb02d98a`, built from source `63e349c`.

- The owner said "Yes, finish it" to the server change, and voice-agent `1efcbd1b` went live at 11:09 EST: the submission check follows the server's default-on rule, so a funded account that never chose can call. Both catalogs therefore carry the live call text again ("calls are on by default; a person can switch them off at https://odilelabs.com/developers#voice"), and the default catalog's `get_call_result` gains the live sentence on message calls.
- Against live at 11:21 EST: all ten default descriptions equal `/mcp`, all 25 input schemas equal `/mcp/direct`, and the Direct catalog differs only in its retry-key sentence.
- 56 of 56 on Node 22.23.2, 24.21.0 and 26.7.0 from a clean archive; generated catalog reproducible; `tsc` clean; 13 files.
- The file unpacked as a package read 8 live skills in both profiles and blocked a call with consent false before any request.
- The first build of this version (SHA-256 `0a764007…e459`, "account enablement" text) was never published.

## Review, 13 December 10:47 EST (Claude, on the owner's "review them")

Publish from `98714f9` on `direct-sdk-12dec`. Source is unchanged from `59f5b79`; the one new commit fixes a test.

- **Test fix.** `aborts a request after the configured timeout` held no socket and `AbortSignal.timeout` uses an unreferenced timer, so on Node 22 the run ended there and cancelled the 12 receipt tests after it (43 pass, 13 cancelled). The published 0.2.0 has the same gap (37 pass, 1 cancelled). The test now holds a referenced timer: 56 of 56 on Node 22.23.2 (lane host), 24.21.0 and 26.7.0.
- **Side by side with the published 0.2.0**, built from its commit `64fca41`, on a loopback server. 0.2.0 returned an empty string for a streamed receipt, accepted a receipt for another request id, followed a 307 with a second POST, returned an empty string for an empty 200, forwarded a call with consent false or missing, and gave two different booking handoffs for one slot the same retry key. 0.2.1 does none of these. Ordinary retry keys are identical in both versions and both profiles.
- **Catalog against live, 13 December.** All 10 default and 15 Direct input schemas equal the public `/mcp/direct` list, including `request_id` on `send_to_business`.
- **The call description stays as written here ("account enablement").** The live tool text says calls are on by default, but the live submission check does not: voice-agent `worker/routes/a2a.js:826` still requires the account's own "on". An offline run of the live commit refused a funded account that had never chosen, while the lookup reported calls available. That mismatch belongs to the Worker and its pages, not to this package. Refresh both catalogs from live in the next patch once it is settled; `get_call_result` in the default catalog is also one sentence behind live.
- **Not changed:** a tool refusal (`isError: true`) is returned as a value in both versions, so the model reads it.
- **After publishing:** push this branch and tag v0.2.1 (keep v0.2.0), then update the two lab claims.

## Current candidate · 13 December

Use source `59f5b79` on `direct-sdk-12dec` in `~/Developer/wt/direct-sdk-response-12dec`. It includes the booking and consent changes below. Public npm still serves **0.2.0** with the original SHA-1. GitHub main and the peeled v0.2.0 tag were still `64fca41` at the final check. The owner controls publication. No push, tag, Worker change, customer action or charge.

The shared client now requires a matching JSON-RPC 2.0 reply. Request IDs are unique within a client. A supplied fetch adapter must echo the request ID in the response and honor manual redirects. Booking keys remain separate. JSON and event streams share an 8 MiB limit. The client returns a completed event while the connection is still open, releases the reader, and never follows a redirect or retries. If a receipt is missing, check status before another attempt. Finish uncertain 0.2.0 handoffs with the original client and key before upgrading.

Nine tests failed before the first repair. Three more failed during review. A stalled HTTP 429 stream lost its status to a timeout. The public Worker at c93f2e2, worker/routes/mcp.js line 1552, can return a rate limit with a null ID. A failed HTTP request now preserves that diagnostic. A null ID cannot satisfy a successful request. A broken stream cannot complete a partial event.

- `npm test --offline` on Node 26.7.0 and `node --test test/*.test.mjs` on Node 24.21.0 both passed 56/56 with no skips, cancellations or failures. Baseline was 44. Dependencies and generated tool catalogs are unchanged by this repair.
- Clean source archive on Node 26 passed `npm ci --offline --ignore-scripts --no-audit --no-fund`, `npm test --offline`, `./node_modules/.bin/tsc --noEmit` and `npm pack --offline --ignore-scripts`. Source and generated output matched. The 13-file pack was 21,886 bytes, SHA-256 `0a764007063eb14bdc03224a62ab8069d77704625dddad8eaff867bf0fdee459`. Only dist, manifest, README and license ship.
- Installed the archive by package name in a separate consumer with AI SDK 7.0.159 and Zod 4.6.7. On each Node version, six split UTF-8 receipts returned before the local server ended the stream. A repeated booking retained its retry key across both profiles, and a separate handoff changed the key. Both refused false consent before transport. Eleven intended HTTP requests per run, zero redirect replays. Also checked a wrong ID, 307, empty 401, held 429 and timeout.
- Public anonymous `tools/list` returned 15 tools. Input schemas matched 10/10 default and 15/15 Direct source entries. Both installed profiles read eight live skills via `get_m2m_network`. No real booking, private thread, call or payment was exercised. The nine earlier isolated Worker probes below belong to c7f8452. They were not repeated for this client-only change.
- Before release, recheck npm, GitHub and the public catalog. Keep the 0.2.0 tag and the two lab claims at the actual published version until the new package can be installed from npm. No Worker deploy is needed.

## Earlier 0.2.1 booking and consent checks · 12 December

Source `c7f8452` on `direct-sdk-12dec` in `~/Developer/wt/direct-sdk-response-12dec`. Based on GitHub main and the peeled v0.2.0 tag at `64fca41`. npm latest changed during this run. The owner published **0.2.0** on 12 December at 17:16 EST. Its tarball matched the registry SHA-512 integrity and SHA-1 `6294e7fa83c59e4185af90a68eabfe0ed7c552b8`. The patch is local. No npm publish, push, tag change or Worker deployment by this run.

## What the caller sees

- The default ten tools and the 15-tool Direct profile generate the same retry key for the same booking handoff. Changing the request ID changes the key. Ordinary booking and message keys, caller-supplied IDs and fresh availability reads retain their previous behavior.
- Both profiles validate booking handoffs and phone calls even on manual execution. A handoff must be a booking. No private top-level fields, missing or false consent, or questions on a message call pass those checks. Both call descriptions point to account enablement. The existing submission check in Worker e12858b7 at worker/routes/a2a.js line 826 requires voice enabled for the account.
- A 0.2.0 default-profile handoff already in progress used a different derived ID. Check its status and finish any unresolved retry with the original client and ID before upgrading. Always keep an explicit ID for the same action only. No automatic retries were added.

## Reproduction and proof

1. The base passed 38 tests. Four new tests failed for booking isolation, malformed IDs, manual execution and message restrictions. A review found two more failures for information-call consent and the default description. In a separate consumer, the published default profile forwarded three of three synthetic false-consent calls to an offline stub. The patch forwarded zero in each profile. This measures the SDK boundary only. No call went to a provider.
2. In a clean copy, run `npm ci --offline --ignore-scripts --no-fund --no-audit` from inside the package, then `npm test --offline`, `./node_modules/.bin/tsc --noEmit` and `npm pack --offline --ignore-scripts`. All 44 tests passed, no failures, cancellations or skips. Node 26.7.0 and npm 11.19.0. Regeneration reproduced the tracked source. Worktree and clean inputs matched the commit. In this environment, using --prefix for ci from a different folder misidentified the package as clean. Running inside it succeeded with the unchanged lockfile.
3. The candidate pack contained 13 files and 19,975 compressed bytes. SHA-256 `f9cf4eafa930af191449f0617f1beaa36b6eddc66d993803d0f74d39af0bc533`. Only dist, license, README and package manifest are included. Both packs exposed 10 and 15 tools. The candidate source inputs matched 10/10 default and 15/15 Direct entries from public tools/list before client-side validation. The client adds retry guidance and stricter validation. Descriptions are not compared as schema fields. Both packed clients read eight live skills from get_m2m_network. All other SDK calls used injected offline transports.
4. Nine candidate probes passed against an isolated git archive of the seen Worker e12858b7, using the local MCP transport, fake calendar, test ledger and mocked provider requests. Two separate requests with identical expired slots reached slot validation twice in both profiles. With the published default profile the second hit message_id_conflict. Id-less availability refreshed after a booking and explicit IDs replayed. Successful default-to-Direct, Direct-to-default and 0.2.0-to-0.2.1 retries each returned already_booked with the original booking ID. No change in free use, balance or reservations on replay. No real account, call, booking or payment was tested.

## Release

The owner controls npm verification. Recheck the registry, current GitHub main, generation and live catalog before publishing the patch. Keep the v0.2.0 tag. Verify a fresh install and update the two SDK registry entries after publication. No release of the Worker is needed. Live page mentions use the package name without a pinned version. The lab registry records the actual release only.

## Prior 0.2.0 work before the owner's final commit

Source commit `572d704` on `direct-sdk-12dec` in `~/Developer/wt/direct-sdk-response-12dec`. At the earlier check, npm still served 0.1.0 from 4ca82e1. The branch starts at f882095, the package repository's main and origin/main. That base differs from the npm commit only in package metadata.

## What changed

`odileTools()` keeps the original ten tools. Applications can request `odileTools({ profile: 'direct' })` and select only the tools they want to expose. This adds the four booking handoff tools and the reply status check. The optional profile also documents phone message delivery and booking request IDs. No server, account access, calling limit, billing, price or consent changes.

The 12 December public Direct catalog is in `direct-profile.json`. All 15 inputs match public discovery after the client closes the top level and the booking objective against extra fields. Skill data retains its open object schema. The generator rejects accidental forwarding of handoff details through the other inputs. Two descriptions differ intentionally. The SDK derives a retry ID when omitted, and the call submission route still requires account enablement. Never infer permission to call from a balance or a lookup.

## Evidence

- Baseline 28 passed. Five new cases failed before implementation. Two more controls failed on the first revision when private fields passed through and reordered data changed the serialized booking. Fixed both. Nine new tests in total.
- Clean `npm ci` and `npm test` on Node 26.7.0, AI SDK 7.0.159 and Zod 4.6.7. All 37 passed, zero failures, cancellations or skips. `./node_modules/.bin/tsc --noEmit`, generator syntax and Git whitespace checks passed. No other peer versions tested. Offline install first missed cached Zod. A locked install succeeded with scripts disabled. Lock metadata was stale. All 34 dependency records retained their versions and integrity.
- `npm pack --offline --ignore-scripts` produced 13 files, 19,669 bytes. Only dist, package metadata, README and license. SHA-256 `1260be96ababf7eb6009b9380c6a9d4c2d3a8bc18d32a8ed83a359b2ed6c00cf`. A temporary consumer with its own package name loaded the archive by package name, verified both catalog sizes, and compared every opt-in input schema with the live tools/list HTTP 200. Its free get_m2m_network read returned eight skills including call_business. The first harness inherited the parent package name, fixed by giving the consumer its own manifest.
- All send, booking, call, cancellation, reply and authentication tests used injected transports. No real customer action, provider call, payment, account creation, credentials, API-based model scoring, production release or push. No new outreach or scheduling.
