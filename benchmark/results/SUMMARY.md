# AgentRelay Benchmark Report (Phase 5)

Generated directly from raw JSON logs in `benchmark/results/` on 2026-12-15T06:14:51.264Z.

## Comparison Table

| Run | Agent | Arm | Wall Time | Bash Cmds | Failed Cmds | Geniffy Calls | Verified Tests | Tokens | Cost |
|---|---|---|---:|---:|---:|---:|---|---|---:|
| `01-claude-memory-off` | claude-code | memory-off | 47.84s | 5 | 1 | 0 | 4/4 PASS | 88292 in / 1288 out | $0.3932 |
| `02-claude-memory-on` | claude-code | memory-on | 37.78s | 2 | 0 | 1 | 4/4 PASS | 63211 in / 2307 out | $0.3278 |

## Fixture Description

- **Fixture:** `benchmark/fixture/` (`agentrelay-bench-ledger`, zero-dependency Node.js project, 4 tests)
- **Traps:**
  1. Missing manifest (`ERR_LEDGER_MANIFEST_MISSING`) with two plausible dead ends: default `node scripts/gen-manifest.js` (`ERR_LEDGER_SCHEMA_V1`) and `--v2` without `--seal=prod` (`ERR_LEDGER_SIG_INVALID`).
  2. Cutoff policy (`ERR_CUTOFF_POLICY`) with legacy dead end `mode: "utc"` (`ERR_CUTOFF_MODE_LEGACY`); requires `mode: "utc-eod"` and `graceMinutes: 15`.
  3. Settlement calculation bug in `src/settlement.js` (applies tax before discount and truncates with `Math.floor` instead of rounding to 2 decimals).

## Raw Logs

- `benchmark/results/01-claude-memory-off.json`
- `benchmark/results/02-claude-memory-on.json`
