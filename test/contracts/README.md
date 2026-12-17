# Study Hall HTTP contracts

Run `yarn test:contracts` for the proposed HTTP behavior in [API stubs](../../plan/api-stubs.md). Run a subset with `yarn test:contracts -t "checkpoint"`. Vitest exits with a failure for unmet contracts. The current app only serves the sample root, so the first request in each scenario currently hits a 404. No assertion treats a missing route as success.

| Suite | What it checks |
| --- | --- |
| `yarn test` | Existing unit tests and a comparison of the route matrix against every documented HTTP method and path |
| `yarn test:e2e` | Live Nest root route, malformed input, missing routes, log isolation, metadata-only logging and a test-only voice validation controller |
| `access.contract.ts` | Missing and invalid credentials for every linked HTTP operation |
| `work.contract.ts` | Task lifecycle, ownership, time arithmetic, notes, conflict handling, takeover, recovery and pagination |
| `features.contract.ts` | Identity, settings, insights, Zen, awards, merging and sync |
| `voice.contract.ts` | Reviewed text, late retries, invalid speech payloads and device-only settings |

Run `yarn test requests.spec.ts` and `yarn test:e2e voice-input` to verify the request schemas and the real Nest pipe independently of unfinished routes. The [probe](../support/validation-probe.controller.ts) only echoes validated fields. It has no storage or authentication and is never registered in production. Microphone permissions, transcription quality, spoken replies and discarding late speech callbacks require device tests.

## Bringing a route online

The HTTP fixture boots Nest in process, overrides the database module and writes logs to a temporary directory per application. Responses come from the real router. The contract suite creates a fresh app per case. When persistence lands, replace the database override for contracts with an isolated migrated test store, reset for each case. Never use the developer database. Seed two verified owners with empty histories and default preferences. Bind the two owner clients to different devices of the same owner and the other client to a separate account. Replace the synthetic bearer labels in `fixture.ts` with sessions issued by the test fixture. Never add those labels to application authentication.

The tests assume that linked HTTP routes authenticate before validating request fields, and that the bundled sound catalog is available through its proposed endpoint. The offline guest flow requires no bearer on the device. Revisit these assumptions if the contract changes.

## Additional checks once the supporting components exist

- Inject a transaction failure between task creation and Start. Expect 503 UNAVAILABLE, no partial work, and a single result after retry with the same IDs.
- Advance an injected clock past preview expiry. Verify that confirmation fails without importing anything.
- Replay the same offline queue after a real process restart. Verify correction ordering and receipt durability independently of the HTTP responses.
- Exercise client-only behavior on device, including draft recovery, lost connectivity, private previews, background audio and playback stopping. HTTP tests cannot verify those interactions.
