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
