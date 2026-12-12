# Direct SDK refresh

Base f882095 (main equals origin/main). Seen npm 0.1.0 from 4ca82e1. Public /mcp/direct tools/list reports 15 tools. Published catalog has 10. Existing invocation must keep exactly its original tools.

Next: red tests for opt-in schema, consent, reply privacy and booking retries. Run npm test in this worktree with the lockfile-matched dependency link. No live business actions, publishing or credentials.

Baseline passed 28/28. Five new tests failed as expected on the published implementation. Live tool discovery matched the expected 15 names. Five additions cover handoffs and reply counts. The current message-call schema and booking request ID were missing. Next, keep the original catalog as default, build the opt-in catalog, validate before fetch, and test isolation of booking retry IDs.

Implementation: added an explicit Direct profile. The default still serves the old ten tools. Five initial regressions passed. Independent review and the Worker ledger read identified two more failures, extra private fields in handoff requests and order-sensitive retry payloads. Both were reproduced and fixed. All 35 tests passed. Updated stale lockfile metadata, 34 dependency entries unchanged apart from dev markers. npm ci succeeded with the pinned lockfile after the project-local offline cache lacked Zod. Next, verify the package, the live read-only tool contract and final handoff.

Finished locally at 572d704. Full npm test passed 37/37 after a clean install. Package consumer and all 15 live discovery comparisons passed. See RESULT.md for the registry and authorization boundary. Next release owner can use this branch after reviewing the latest live metadata. No repeat Worker request.
