# Study Hall HTTP contracts

Run `yarn test:contracts` for 101 [HTTP contracts](../../plan/api-stubs.md) and the [database integration tests](../integration/persistence.integration.ts). Filter with `yarn test:contracts -t "checkpoint"`. Install PostgreSQL server tools locally and run as an ordinary user. Set `PG_BIN` to the directory containing `initdb` and `pg_ctl` if they are outside PATH. Windows defaults to PostgreSQL 18 in Program Files.

| Suite | What it checks |
| --- | --- |
| `yarn test` | Existing unit tests and a comparison of the route matrix against every documented HTTP method and path |
| `yarn test:e2e` | Live Nest root route, malformed input, missing routes, log isolation, metadata-only logging and a test-only voice validation controller |
| `access.contract.ts` | Missing and invalid credentials for every linked HTTP operation |
| `work.contract.ts` | Task lifecycle, ownership, time arithmetic, notes, conflict handling, takeover, recovery and pagination |
| `features.contract.ts` | Identity, settings, insights, Zen, awards, merging and sync |
| `voice.contract.ts` | Reviewed text, late retries, invalid speech payloads and device-only settings |

Run `yarn test requests.spec.ts` and `yarn test:e2e voice-input` to verify the request schemas and the real Nest pipe independently of persistence. The [probe](../support/validation-probe.controller.ts) only echoes validated fields. It has no storage or authentication and is never registered in production. Microphone permissions, transcription quality, spoken replies and discarding late speech callbacks require device tests.

## Isolation

Vitest initializes a fresh, password-protected PostgreSQL cluster on a loopback port and applies the actual migrations. Each case creates a new Nest app, two accounts and three randomly issued sessions. The fixture overrides telemetry, the log directory and the data source. It never connects to the developer database. Global teardown stops PostgreSQL and removes the temporary directory.

The rollback test deliberately triggers PostgreSQL error 23514 and verifies the public 503 response and safe retry. Device-only behavior such as microphone permissions, draft recovery and playback still needs device testing.
