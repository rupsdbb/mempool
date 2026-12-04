# mempool for the Bitcoin Knots BLAKE2b chain

[mempool](https://github.com/mempool/mempool) v3.3.1, patched to run against the
Bitcoin Knots chain that replaced SHA256d proof-of-work with BLAKE2b at mainnet
height **961640**. Bitcoin Core cannot follow this chain; upstream mempool cannot
index it.

This is a backport. Nearly all of the chain-specific work is other people's —
see [Credits](#credits).

## What the chain needs

| Component | Requirement |
|---|---|
| Node | [Bitcoin Knots](https://bitcoinknots.org/) 29.4.1 or later |
| Electrum server | A BLAKE2b-aware electrs — an unpatched one crash-loops at the first v2 header |
| Database | MariaDB / MySQL |
| Build | Node v24.13.0, Cargo 1.84 (for the Rust GBT module) |

For electrs, use [jasonsopko/electrs branch `blake2b`](https://github.com/jasonsopko/electrs/tree/blake2b),
or Retropex/electrs branch `mempool` for the esplora-style server.

## What was changed

### Backend

| Area | Change |
|---|---|
| Block header | Parses the 164-byte v2 header — `nonce2`, `nonce3`, `extranonce`, `h1Flags`, `xorKey`, `xorKeyMaskClearBits`. Offsets verified against Knots `src/primitives/block.h` |
| Difficulty | Derived from `bits`, mirroring Knots' `GetBlockProof()`, so every BLAKE2b block stores expected-hash counts whatever the node version or code path. Falls back to `difficulty_blake2b` when a node omits `difficulty` (Knots #420 removed `getdifficulty`) |
| Fee thresholds | Derived from `BLOCK_WEIGHT_UNITS` instead of the hardcoded 500,000/950,000 vsize, which pinned every tier to the minimum at 800,000 WU |
| Sighash | `SIGHASH_UNIFIED` (0x20) — `0x21`–`0x23` and `0xa1`–`0xa3` |
| Chain tips | Skips the canonical lookup for stale blocks above the active tip, where `getblockhash` throws |
| Mining pools | DATUM pools matched first and flagged from the pools list, rather than hardcoding a single pool name. A block no pool matches shows the miner's own coinbase tag instead of Unknown; its statistics still count as unattributed |
| Prices | Fiat price derived as `BTC/<fiat> × XBT/BTC`, the cross rate taken from [NonKYC](https://nonkyc.io), or [Neoxa](https://neoxa.exchange) where it traded more recently, and used while its last trade is under six hours old. Candles under 0.01 XBT of volume are dust and ignored. Backfilled history uses the cross rate of the same hour or day, and prices before the fork stay BTC prices |
| Spam detection | BPUB files (data hidden as unproven keys in 1-of-n multisig witness scripts) raise the `fake_pubkey` flag, following Knots #470 and #525; from Horizon-btc/mempool |
| Replay risk | Classified server-side from whether any input was minted by a post-fork coinbase, and from SIGHASH_UNIFIED signatures in standard scripts. Exposed as transaction flags, so clients need not re-derive it |

### Frontend

BLAKE2b header fields and a chain badge on block pages; SIGHASH_UNIFIED colours
and filter; hashrate in PH/s; no minimum share threshold hiding small pools.

The transaction features row carries a replay-protection badge:

| Transaction | Badge |
|---|---|
| Any input minted by a coinbase at or after the fork | none: that input does not exist on the SHA256d chain, so a replay is impossible |
| Otherwise, with a SIGHASH_UNIFIED signature in a standard script | green, *Replay protected* |
| Otherwise | red, struck through |

A post-fork output that is not from a coinbase can still exist on the SHA256d chain:
the transaction that created it may have been replayed there under the same txid.
Its ancestry is not traced, so the red badge means *may be* replayable, and errs
towards warning. A unified signature counts only in P2PK, P2PKH, P2WPKH,
P2SH-P2WPKH, taproot key path, and multisig with exactly m signatures, where it is
certain to be checked. Transactions confirmed before the fork, and those whose inputs
were not fetched, show no badge.

### Upstream fixes

Bug fixes from upstream mempool after v3.3.1, cherry-picked unchanged:

| PR | Fix |
|---|---|
| [#6823](https://github.com/mempool/mempool/pull/6823) | RBF cache events kept in memory for good when Redis is disabled |
| [#6910](https://github.com/mempool/mempool/pull/6910) | Memory leak in dry-run block audits |
| [#6903](https://github.com/mempool/mempool/pull/6903) | Disk cache leaving some mempool transactions out when saving |
| [#6929](https://github.com/mempool/mempool/pull/6929) | Wrong CPFP fee rate for parents of CPFP children |
| [#6902](https://github.com/mempool/mempool/pull/6902) | `$getBlockStats` sorting a block's transactions in place |
| [#6888](https://github.com/mempool/mempool/pull/6888) | Block summaries not reindexed after database errors |
| [#6769](https://github.com/mempool/mempool/pull/6769) | False stale-block banner on blocks opened by height |
| [#6810](https://github.com/mempool/mempool/pull/6810) | Mainnet standardness rules never matched, so nonstandard flags were wrong |

### Database migrations

Four migrations run automatically on first start, once each:

- **107** — widens `blocks.header` from `varchar(160)` to `varchar(500)`; the v2 header is 328 hex characters
- **108** — adds `pools.datum`, so DATUM pools are data-driven; checks for the column first, so it is safe on a database that already has it
- **109** — rewrites the difficulty of BLAKE2b blocks stored in the SHA256d unit, and copies it to `difficulty_adjustments`
- **110** — mainnet only: deletes the prices saved since the fork, and pre-fork rows that were wrongly scaled by the cross rate, so the price updater refills them

Dump your database before upgrading an existing instance.

## Configuration

`backend/mempool-config.json`:

```json
"MEMPOOL": {
  "BLOCK_WEIGHT_UNITS": 800000,
  "AUTOMATIC_POOLS_UPDATE": true,
  "POOLS_JSON_URL": "https://raw.githubusercontent.com/Horizon-btc/mining-pools/master/pools-v2.json",
  "POOLS_JSON_TREE_URL": "https://api.github.com/repos/Horizon-btc/mining-pools/git/trees/master",
  "POOLS_UPDATE_DELAY": 3600
}
```

`frontend/mempool-frontend-config.json`:

```json
"BLOCK_WEIGHT_UNITS": 800000
```

Blocks are capped at 800,000 WU while RDTS is active. At the 4,000,000 default the
projected blocks show the queue at a fifth of its length, and fees are estimated
against blocks the chain cannot mine.

The pools list is Horizon-btc's (formerly Retropex's), which carries the BLAKE2b miners; upstream's does not.
It is refreshed hourly rather than weekly because the miner list still grows quickly.

Note that the pools updater skips re-importing when the upstream file's SHA is
unchanged, so after changing pool-parsing code you may need
`DELETE FROM state WHERE name='pools_json_sha';` to force a refresh.

## Build

```bash
cd backend  && npm install && npm run build
cd frontend && npm install && npm run build
```

`npm install` in `backend/` builds the Rust GBT module, which is why Cargo is
required. `npm ci` does not work — upstream ships a lockfile that npm 11 considers
out of sync with `package.json`.

Serve `frontend/dist/mempool/browser` with nginx and proxy `/api` to the backend.

## Known limitations

- **Post-fork price history has gaps.** It can only be rebuilt where an exchange and the
  fiat feeds both have candles: daily from 1 September 2026, hourly for about the last month.
- **Address pages depend on electrs.** They will fail against an unpatched server.

## Credits

The chain-specific work is overwhelmingly from these repositories, all AGPL-3.0:

- **[Horizon-btc/mempool](https://github.com/Horizon-btc/mempool)** (formerly Retropex/mempool) — Léo Haf: BLAKE2b
  header support, SIGHASH_UNIFIED, DATUM pool handling, the pools repository,
  hashrate units and pool-ranking changes; Horizon: BPUB spam detection
- **[jasonsopko/mempool](https://github.com/jasonsopko/mempool)** (branch
  `knots-blake2b`) — Jason Sopko: the chain-tips fix, fee thresholds scaled by block
  weight, and `difficulty_blake2b` support
- **[paulscode/mempool-pruned](https://github.com/paulscode/mempool-pruned)** — Paul Lamb:
  coinbase tags for blocks no pool matches, and the dust-candle guard on exchange rates
- **[Kilombino/mempool-bip110](https://github.com/Kilombino/mempool-bip110)** — the
  move from Neoxa to NonKYC for the XBT/BTC rate, implemented independently here

The upstream fixes listed above are by their authors in [mempool/mempool](https://github.com/mempool/mempool).

This repository backports their commits onto the v3.3.1 release, with local changes
to presentation and price handling. It is not affiliated with either project, nor
with [The Mempool Open Source Project](https://github.com/mempool/mempool).

## License

[GNU AGPL v3](LICENSE), inherited from upstream mempool. Copyright for the original
work remains with Mempool Space K.K. and contributors.

"The Mempool Open Source Project" and the mempool logo are trademarks of Mempool
Space K.K. The AGPL covers the code, not the marks — see upstream's trademark policy
before rebranding or redistributing.
