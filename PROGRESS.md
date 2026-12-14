# Direct SDK refresh

Base f882095 (main equals origin/main). Seen npm 0.1.0 from 4ca82e1. Public /mcp/direct tools/list reports 15 tools. Published catalog has 10. Existing invocation must keep exactly its original tools.

Next: red tests for opt-in schema, consent, reply privacy and booking retries. Run npm test in this worktree with the lockfile-matched dependency link. No live business actions, publishing or credentials.

Baseline passed 28/28. Five new tests failed as expected on the published implementation. Live tool discovery matched the expected 15 names. Five additions cover handoffs and reply counts. The current message-call schema and booking request ID were missing. Next, keep the original catalog as default, build the opt-in catalog, validate before fetch, and test isolation of booking retry IDs.

Implementation: added an explicit Direct profile. The default still serves the old ten tools. Five initial regressions passed. Independent review and the Worker ledger read identified two more failures, extra private fields in handoff requests and order-sensitive retry payloads. Both were reproduced and fixed. All 35 tests passed. Updated stale lockfile metadata, 34 dependency entries unchanged apart from dev markers. npm ci succeeded with the pinned lockfile after the project-local offline cache lacked Zod. Next, verify the package, the live read-only tool contract and final handoff.

Finished locally at 572d704. Full npm test passed 37/37 after a clean install. Package consumer and all 15 live discovery comparisons passed. See RESULT.md for the registry and authorization boundary. Next release owner can use this branch after reviewing the latest live metadata. No repeat Worker request.

## Booking retries, 12 December follow-up

Fast-forwarded the existing night-shift branch to GitHub main 64fca41. The npm registry lists 0.1.0. The 38 existing tests passed, and the generator changed tracked src/direct-tools.ts to include the approved message purpose. The default profile currently forwards request_id without using it for retry identity. Next, reproduce collisions and invalid handoffs with isolated transports in both profiles. Run npm test --offline here. Keep the tool counts, ordinary keys, explicit IDs and fresh availability behavior. The owner controls release.

The first four regressions reproduced on 64fca41. Two additional consent and guidance tests also failed before the second fix. All 44 now pass locally. The owner published 0.2.0 during this run. Verified its npm tarball integrity and the GitHub v0.2.0 tag. This branch is now the 0.2.1 patch candidate. Next, verify a clean pack against the npm release and an isolated Worker fixture, then record the current release separately from the candidate.

Completed source c7f8452. Clean offline npm ci, npm test (44/44), tsc, generator and pack checks passed. Compared the public tarball with the candidate. Nine isolated Worker probes passed including three successful bookings with safe replays. Both packages read eight live skills. See RESULT.md for the upgrade caveat. Next step is the owner-controlled 0.2.1 release after a fresh registry and catalog check.

## Matching Direct replies

Resuming 6d8ea28. Registry 0.2.0 and GitHub main 64fca41 unchanged. Baseline 44/44 passed with npm test --offline. Next, reproduce wrong IDs, missing streamed receipts and redirect replay against isolated transports. Keep booking identities, consent and tool counts unchanged. No live actions or publication.

Red tests on the old client confirmed all nine new cases failed. The eight prior client cases passed. Updated test transports to echo real JSON-RPC IDs. Next, handle bounded JSON and SSE, stop on the matching response, and prevent redirect replay. Rebuild with npm test --offline before the packed checks.

First repair passed all 53 tests with npm test --offline. The shared client matches per-call IDs and handles split events before EOF with the bridge's 8 MiB bound and manual redirects. Next, review error paths, test in a clean copy and use a separate packed consumer for loopback and public read-only checks.

Source 59f5b79. Three additional regressions failed before the review fix. HTTP 429 now retains the server's rate-limit guidance even without an ID, and interrupted reads keep known HTTP status. Success still needs the exact ID. All 56 passed on Node 24 and 26. A clean Node 26 archive passed npm ci --offline, npm test --offline and tsc --noEmit. Generated output matched. The 13-file pack installed separately offline. Next, verify the installed client over loopback and the anonymous read-only discovery path.

Finished 59f5b79 locally. The installed package on each Node version returned six held-open receipts across both profiles with zero replay. Both anonymous network reads returned eight skills. Public inputs matched the ten default and 15 Direct entries. See RESULT.md. Next, the release owner can recheck the published version before publishing 0.2.1. No Worker request.

## Direct call terms for 13 December 2026

Started from public main at e31281f. The signed-out Direct catalog has two newer descriptions for call_business. Next, prove the differences in the tests before updating the package. Keep validation and account permissions unchanged.
Run `npm test --offline`.

Baseline passed. The new regression failed on the previous call description. Next, copy only the two reviewed descriptions and verify both the source and the packaged output.

The updated tests pass. The only catalog changes are the two descriptions returned by the public Direct server. Next, verify the clean archives, installed output and release steps.

Finished locally at 861ad60 with clean archive checks. See RESULT.md for exact evidence, file digests and the remaining owner release step. No publication or PR update.

## Direct SDK receipts, 14 December

Started sdk-receipts-14dec from 717c0e3. GitHub main and the peeled v0.2.3 tag agree. The npm latest tarball matches the release file and its registry integrity. Baseline npm ci --offline and npm test --offline passed 65/65. Next, reproduce the four contradictory receipts reported on the bridge, then check adjacent frames, valid refusals and non-replay. Use node --test test/client.test.mjs after a build. Local package for owner review only.

Before changing src/client.ts, node --test test/client.test.mjs on 717c0e3 gave 30 passing, 15 failing. Reproduced mixed result and error before success, overwritten result and ID, conflicting batch, escaped fields, invalid receipts and duplicated text JSON. The two new controls passed. Next, validate a whole frame before returning a receipt and keep the first completed event final. Re-run npm test --offline.

The first patch validates matching JSON fields before trusting parsed values, checks every matching batch member, and rejects an invalid result even when another success follows. All 82 tests passed. The site check exited 0 after 2,309 checks with its 200-link warning. Next, review boundaries and compare fresh package installs on Node 24 and 26.

Review reproduced two more false confirmations, a rounded numeric ID and a structured booking contradicted by a text refusal. A single object containing both error and booked true also failed. Three new tests failed before the fix. Exact decimal IDs, matching text and valid prose still work. All 86 tests passed, and a public find_business_agent lookup found Demo Bay Club. Next, compare installed packages against a loopback server on both Node versions and check the final archive.

Completed locally at 45dbc22. A further failing test covered malformed content and refusal JSON in a separate text block. Final npm test --offline, clean archive and installed package each passed 88/88 on Node 24 and 26. The same synthetic inputs produced 28/32 false confirmations on 0.2.3 and 0/32 on 0.2.4. See RESULT.md for package verification, reproduction and release owner steps. No public release.

## 14 December · follow-up on split refusals

Resumed ee03933. GitHub main and v0.2.3 still point to 717c0e3. npm latest is 0.2.3. The original local archive passes its saved SHA-256 check. Baseline npm ci --offline --ignore-scripts --no-audit --no-fund and npm test --offline passed 88/88. Next, test refusals split between notes and nonempty error objects in JSON and SSE. Keep historical records and valid prose. Use node --test test/client.test.mjs after building, then run npm test --offline. Local candidate only.

On the initial package, node --test test/client.test.mjs passed 51 and failed 14. Both reported conflicts were confirmed in JSON and SSE. A nested history split between notes was incorrectly rejected. Next, check each complete document starting at a block boundary without interpreting its nested values as new receipts. Rebuild and run npm test --offline.

Worktree suite passed 102/102. The document reader keeps nested history in its parent, respects strings and escapes, and bounds repeated work on incomplete notes. Positive results now check nonempty error objects. Next, inspect the diff and compare the two installed candidates on loopback for both profiles and transports. Run npm test --offline with Node 24 and 26 and verify hashes after packing a clean git archive.

Independent review, confirmed offline. One padded BOM hid a split refusal and 1,000 incomplete prose notes tripped the first pass's rescan cap. Added three failing checks, 65/68 focused before the second change. Pair boundaries in one pass and limit overlapping attempts on malformed documents. Next, run both runtime suites, then check installed files and loopback behavior. Site sync succeeded on 2,311 checks with the 200-link warning.

Source eb01e27 passed 105/105 in the worktree, clean Git archive and actual package install on Node 24.21.0 and 26.7.0. TypeScript passed. All 13 package files match. The replacement archive is in ~/Developer/tools/sdk-receipts-recheck-14dec, digest 11fb5c6f…54c1c. Next, exercise both installs with node checks/compare.mjs from that folder, confirm public lookup and write RESULT.md.

Finished locally. See the first section of RESULT.md for the replacement digest, comparison and owner review. Each runtime went from 8/8 to 0/8 false confirmations on the two new fixtures, with 20/20 controls. All 84 loopback invocations used one request each. The earlier archive is superseded. No publication.
