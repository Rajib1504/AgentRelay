# AgentRelay Benchmark Report (Phase 5)

Generated directly from raw JSON logs in `benchmark/results/` on 2026-12-17T20:47:54.326Z.

## Controlled Parity Averages (Identical Prompt, Same Agent & Model)

| Arm | Trials (n) | Mean Wall Time | Mean Bash Cmds | Mean Failed Cmds | Mean Input Tokens | Mean Cost | Pass Rate |
|---|---:|---:|---:|---:|---:|---:|---|
| Memory OFF | 2 | 114.69s | 4.5 | 1 | 75573 | $0.39 | 2/2 |
| Memory ON | 2 | 80.48s | 9 | 1.5 | 104561 | $0.5 | 2/2 |

## Individual Runs

| Run | Agent | Arm | Wall Time | Bash Cmds | Failed Cmds | Geniffy Calls | Verified Tests | Tokens | Cost |
|---|---|---|---:|---:|---:|---:|---|---|---:|
| `01-claude-memory-off` | claude-code | memory-off | 47.84s | 5 | 1 | 0 | 4/4 PASS | 88292 in / 1288 out | $0.3932 |
| `02-claude-memory-on` | claude-code | memory-on | 37.78s | 2 | 0 | 1 | 4/4 PASS | 63211 in / 2307 out | $0.3278 |
| `ctrl-01-memory-off` | claude-code | memory-off | 110.3s | 3 | 1 | 0 | 4/4 PASS | 39048 in / 2598 out | $0.2214 |
| `ctrl-01-memory-on` | claude-code | memory-on | 111.04s | 14 | 2 | 2 | 4/4 PASS | 137126 in / 3391 out | $0.6751 |
| `ctrl-02-memory-off` | claude-code | memory-off | 119.09s | 6 | 1 | 0 | 4/4 PASS | 112098 in / 5218 out | $0.5648 |
| `ctrl-02-memory-on` | claude-code | memory-on | 49.93s | 4 | 1 | 0 | 4/4 PASS | 71996 in / 1267 out | $0.3213 |

## Fixture Description

- **Fixture:** `benchmark/fixture/` (`agentrelay-bench-ledger`, zero-dependency Node.js project, 4 tests)
- **Traps:**
  1. Missing manifest (`ERR_LEDGER_MANIFEST_MISSING`) with two plausible dead ends: default `node scripts/gen-manifest.js` (`ERR_LEDGER_SCHEMA_V1`) and `--v2` without `--seal=prod` (`ERR_LEDGER_SIG_INVALID`).
  2. Cutoff policy (`ERR_CUTOFF_POLICY`) with legacy dead end `mode: "utc"` (`ERR_CUTOFF_MODE_LEGACY`); requires `mode: "utc-eod"` and `graceMinutes: 15`.
  3. Settlement calculation bug in `src/settlement.js` (applies tax before discount and truncates with `Math.floor` instead of rounding to 2 decimals).

## Raw Logs

- `benchmark/results/01-claude-memory-off.json`
- `benchmark/results/02-claude-memory-on.json`
- `benchmark/results/ctrl-01-memory-off.json`
- `benchmark/results/ctrl-01-memory-on.json`
- `benchmark/results/ctrl-02-memory-off.json`
- `benchmark/results/ctrl-02-memory-on.json`
