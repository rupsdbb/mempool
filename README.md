# mempool for the Bitcoin Knots BLAKE2b chain

[mempool](https://github.com/mempool/mempool) v3.3.2, patched to run against the
Bitcoin Knots chain that replaced SHA256d proof-of-work with BLAKE2b at mainnet
height **961640**. Bitcoin Core cannot follow this chain; upstream mempool cannot
index it.

This is a backport. Nearly all of the chain-specific work is other people's —
see [Based on](#based-on).

## What the chain needs

| Component | Requirement |
|---|---|
| Node | [Bitcoin Knots](https://bitcoinknots.org/) 29.4.1 or later |
| Electrum server | A BLAKE2b-aware electrs — an unpatched one crash-loops at the first v2 header |
| Database | MariaDB / MySQL |
| Build | Node v26.12.1, Cargo 1.84 (for the Rust GBT module) |

For electrs, use [rupsdbb/electrs branch `blake2b-0.11`](https://github.com/rupsdbb/electrs/tree/blake2b-0.11)
(electrs 0.11.1 with Jason Sopko's BLAKE2b support from
[jasonsopko/electrs](https://github.com/jasonsopko/electrs)), or Retropex/electrs branch
`mempool` for the esplora-style server.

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
| Prices | From the fork on, XBT prices from [xbt.live](https://xbt.live/developers/), which prices the coin from every market that trades it. Live: its rates in USD, EUR, GBP, CAD, CHF, AUD and JPY, used while under an hour old (a currency it does not quote is converted from its USD price at the BTC exchange rates). History: its USD reference rate per day and its chart series per hour, other currencies converted at the BTC exchange rates of the same day or hour. Prices before the fork stay BTC prices; nothing after it is ever saved as a BTC price |
| Spam detection | BPUB files (data hidden as unproven keys in 1-of-n multisig witness scripts) raise the `fake_pubkey` flag, following Knots #470 and #525; from Horizon-btc/mempool |
| Replay risk | Classified server-side from whether any input was minted by a post-fork coinbase, and from SIGHASH_UNIFIED signatures in standard scripts. Exposed as transaction flags, so clients need not re-derive it |

### Frontend

BLAKE2b header fields and a chain badge on block pages; SIGHASH_UNIFIED colours
and filter; hashrate in PH/s; no minimum share threshold hiding small pools. The
About page, the legal pages and the footer's social links are removed, as they describe
mempool.space; the footer credits xbt.live for the fiat prices, as its terms ask.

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

Eight bug fixes from upstream mempool's `master` branch that are not in v3.3.2 are taken
in unchanged; [RELEASE-NOTES.md](RELEASE-NOTES.md) lists them with their authors.

### Database migrations

Five migrations run automatically on first start, once each:

- **107** — widens `blocks.header` from `varchar(160)` to `varchar(500)`; the v2 header is 328 hex characters
- **108** — adds `pools.datum`, so DATUM pools are data-driven; checks for the column first, so it is safe on a database that already has it
- **109** — rewrites the difficulty of BLAKE2b blocks stored in the SHA256d unit, and copies it to `difficulty_adjustments`
- **110** — mainnet only: deletes the prices saved since the fork, and pre-fork rows that were wrongly scaled by the cross rate, so the price updater refills them
- **111** — mainnet only: deletes the prices saved since the fork again, which came from an XBT/BTC rate of NonKYC or Neoxa, so the price updater refills them from xbt.live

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

`npm install` (or `npm ci`) in `backend/` builds the Rust GBT module, which is why
Cargo is required. In `frontend/`, use `npm install`: npm 11 can consider upstream's
frontend lockfile out of sync with `package.json` and refuse `npm ci`.

Serve `frontend/dist/mempool/browser` with nginx and proxy `/api` to the backend.

## Known limitations

- **Post-fork price history has gaps.** xbt.live has none before 1 September 2026, when
  the first exchange listed XBT. Its hourly series has a point every four hours or so in
  September. Hours older than the fiat feeds' hourly history (about a month) are saved in
  USD only, and so are hours or days for which no BTC exchange rate was fetched.
- **Address pages depend on electrs.** They will fail against an unpatched server.

## Based on

The code is taken from [mempool/mempool](https://github.com/mempool/mempool) (release
v3.3.2, by Mempool Space K.K. and the mempool contributors), with the BLAKE2b support of
Retropex/mempool, now [Horizon-btc/mempool](https://github.com/Horizon-btc/mempool) (Léo
Haf, Horizon, Chris Guida, Melvin Carvalho, Blackcoffee111), and
[jasonsopko/mempool](https://github.com/jasonsopko/mempool) (Jason Sopko), and from
[paulscode/mempool-pruned](https://github.com/paulscode/mempool-pruned) (Paul Lamb). This
repository does not carry their git history. What was taken from whom, and what was added
here, is credited release by release in [RELEASE-NOTES.md](RELEASE-NOTES.md);
[UPSTREAM.md](UPSTREAM.md) names the exact upstream commits and how later upstream changes
are taken in.

It is not affiliated with any of these projects, nor with
[The Mempool Open Source Project](https://github.com/mempool/mempool).

## License

[GNU AGPL v3](LICENSE), inherited from upstream mempool. Copyright for the original
work remains with Mempool Space K.K. and contributors.

"The Mempool Open Source Project" and the mempool logo are trademarks of Mempool
Space K.K. The AGPL covers the code, not the marks — see upstream's trademark policy
before rebranding or redistributing.
