# Upstream

This repository's source comes from upstream mempool and from forks that added Bitcoin
Knots BLAKE2b support. It does not carry their git history: `contrib/upstream.env` names
the exact upstream commits, `contrib/upstream-status.sh` lists what the upstreams have that
was not looked at yet, and this file records what was taken.

| Upstream | What | Taken |
|---|---|---|
| [mempool/mempool](https://github.com/mempool/mempool) | mempool itself, by Mempool Space K.K. and the mempool contributors | release **v3.3.2**, commit [`9b75f72`](https://github.com/mempool/mempool/commit/9b75f724f8002fdb78d6e6e5ba004cc75b06bf51): the whole source; plus 9 bug-fix commits (8 pull requests) from `master`, unchanged |
| [jasonsopko/mempool](https://github.com/jasonsopko/mempool), branch `knots-blake2b` | BLAKE2b support on Retropex/mempool 3.4-dev: Léo Haf's (Retropex) header, SIGHASH_UNIFIED, DATUM and hashrate work; Jason Sopko's chain-tips fix, fee thresholds and `difficulty_blake2b`; Chris Guida's difficulty from bits; Melvin Carvalho's and Blackcoffee111's replay badge | the BLAKE2b commits only, carried back onto 3.3.x (migrations renumbered 107–109) |
| [Horizon-btc/mempool](https://github.com/Horizon-btc/mempool) (formerly Retropex/mempool) | BPUB spam detection, the post-fork price history migration and xbt.live prices, by Horizon | 4 BPUB commits unchanged; the price migration adapted (110); xbt.live prices adapted (with migration 111), up to commit [`ae54bfc`](https://github.com/Horizon-btc/mempool/commit/ae54bfc2926cf1f4b784392e43f81eb2b1a54151) |
| [paulscode/mempool-pruned](https://github.com/paulscode/mempool-pruned) | coinbase tags for unknown miners, by Paul Lamb | the miner-tag commit, then corrected here |

Each commit, with its author and what was changed here, is credited in
[RELEASE-NOTES.md](RELEASE-NOTES.md).

## Releases

| Tag | mempool base | Database schema |
|---|---|---|
| `v3.3.2-blake2b.1` | v3.3.2 | 111 |

## Taking in upstream changes

Run `contrib/upstream-status.sh` first. Without shared history, upstream changes come in as
diffs:

- **A new mempool/mempool release:**
  `git diff $MEMPOOL_BASE_COMMIT refs/upstream/mempool/tags/v3.N.M | git apply -3`,
  resolve conflicts, update `MEMPOOL_BASE` and `MEMPOOL_BASE_COMMIT` in
  `contrib/upstream.env` and the tables above. Fixes listed in `MEMPOOL_FIXES` that the
  release contains come back as already applied: drop them from the list. A release that
  adds a database migration with a number this repository already uses (107–111) needs
  the local ones renumbered after it, each written so that running it again changes
  nothing (108 checks for its column first; 107 only widens a column; 110 and 111 delete
  prices the updater refills).
- **A bug fix from mempool/mempool master:** `git show <commit> | git apply -3`, credit it
  in RELEASE-NOTES.md and add the commit to `MEMPOOL_FIXES`. Master is 3.4 development:
  take fixes whose bug exists in the release this repository is based on.
- **A fork's newer commits:** read each one (`git show`), take what applies to this chain
  with `git apply -3`, credit it in RELEASE-NOTES.md, and move the fork's `*_SEEN_COMMIT`
  to the commit compared up to, whether anything was taken or not.

Before tagging: in `backend`, `npm ci`, `npm run lint`, `npm run test -- --forceExit` (under
Node 26 jest otherwise stays alive after the tests), `npm run build` (CI runs them on every
push), and `npm run build` in `frontend`. Then a test instance
against a Knots node on the BLAKE2b chain: blocks, pool labels, fiat prices (live and
refilled history) and the database migrations on a copy of a production database.
