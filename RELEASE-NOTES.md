# Unreleased

* Footer: the xbt.live credit is xbt.live's icon (the Bitcoin logo) in the row of social links,
  linking to xbt.live (tooltip "Prices: xbt.live"); the bottom line shows only the version and
  commit ("v3.3.2 [commit]").
* Frontend build: `sync-assets.js` gives up on a download that sends nothing for 30 seconds and
  tries it again (four attempts), instead of waiting forever; files are written under a `.part`
  name until complete, so a cut-off download never stays behind.

# 3.3.2-blake2b.1 (Dec 08 2026)

First release of this repository as it is now: mempool v3.3.2 for the Bitcoin Knots chain
that replaced SHA256d proof-of-work with BLAKE2b at mainnet height 961640, starting from
the source below without the upstreams' git history. Earlier builds came from the branch
`mempool-blake2b` when this repository was a fork of mempool/mempool on v3.3.1. Since
then: the move to v3.3.2 (Node 26.12.1, pinned CI actions upstream), fiat prices from
xbt.live instead of an XBT/BTC rate from NonKYC or Neoxa, and the lint fix below.

Database schema 111: migration 111 (mainnet only) deletes the prices saved since the fork,
and the price updater refills them from xbt.live. Dump the database before upgrading.

Commit hashes of Retropex/mempool are linked through jasonsopko/mempool, which still carries
them: Retropex/mempool's history was rewritten when it became Horizon-btc/mempool.

Taken from others:

* mempool/mempool [v3.3.2](https://github.com/mempool/mempool/releases/tag/v3.3.2)
  (commit `9b75f72`), by Mempool Space K.K. and the mempool contributors: the whole of
  mempool.
* mempool/mempool `master`, bug fixes not in v3.3.2, taken unchanged:
  * [#6823](https://github.com/mempool/mempool/pull/6823) by sethforprivacy:
    [`a80caeb`](https://github.com/mempool/mempool/commit/a80caebf4972fa98dda461e7645b3074c845c09c)
    only queue RBF cache events when Redis is enabled (they were kept in memory for good).
  * [#6910](https://github.com/mempool/mempool/pull/6910) by natsoni and mononaut:
    [`035ff55`](https://github.com/mempool/mempool/commit/035ff5524c6b590eccbb5385833869165ea6b257),
    [`d2b2001`](https://github.com/mempool/mempool/commit/d2b2001373b04503572fb5eff333e9c3bd4a1aed)
    temporary UID maps for dry-run audits (a memory leak).
  * [#6903](https://github.com/mempool/mempool/pull/6903) by rodribp:
    [`9687831`](https://github.com/mempool/mempool/commit/9687831b42127b3bee3cc6f0f5ca3c8f032f20e4)
    the disk cache left some mempool transactions out.
  * [#6929](https://github.com/mempool/mempool/pull/6929) by jramos0:
    [`2d829d0`](https://github.com/mempool/mempool/commit/2d829d010820479c791bff6592ac05890b404775)
    CPFP fee rate of parent transactions.
  * [#6902](https://github.com/mempool/mempool/pull/6902) by rodribp:
    [`1d0517f`](https://github.com/mempool/mempool/commit/1d0517f34952ca326a86c5996faf224a0333ed3c)
    `$getBlockStats` sorted a block's transactions in place.
  * [#6888](https://github.com/mempool/mempool/pull/6888) by natsoni:
    [`cdbcbe4`](https://github.com/mempool/mempool/commit/cdbcbe4792e515ca89a218723253cddeb45dc6f5)
    block summaries not reindexed after database errors.
  * [#6769](https://github.com/mempool/mempool/pull/6769) by jramos0:
    [`d124446`](https://github.com/mempool/mempool/commit/d124446a2fb00c09beb818b8630dcef9c8a3aede)
    false stale-block banner on blocks opened by height.
  * [#6810](https://github.com/mempool/mempool/pull/6810) by mononaut:
    [`7159a88`](https://github.com/mempool/mempool/commit/7159a88ee3675f4c86522ba6d503b7e07385c66d)
    mainnet standardness rules never matched, so Goggles' nonstandard flags were wrong.
* Retropex/mempool (now Horizon-btc/mempool), by Léo Haf, carried back from 3.4-dev to 3.3.x:
  * [`2b30806`](https://github.com/jasonsopko/mempool/commit/2b308062a2a1524b12c3304aa88367855a1161fa)
    the 164-byte v2 block header (nonce2, nonce3, extranonce, h1Flags, xorKey,
    xorKeyMaskClearBits); its migration is 107 here.
  * [`32a83ea`](https://github.com/jasonsopko/mempool/commit/32a83eaa4873917c47f8dcb9c0ea2bf9e8870438)
    SIGHASH_UNIFIED (0x20).
  * [`757ae92`](https://github.com/jasonsopko/mempool/commit/757ae92127d4b77248ca454067c400d707f4a803)
    the BLAKE2b fields on block pages.
  * [`62d89bb`](https://github.com/jasonsopko/mempool/commit/62d89bbd910e2ec1c0d0019b787802cf38329f3f),
    [`f3bdf8e`](https://github.com/jasonsopko/mempool/commit/f3bdf8e8822640bd03a926742421b11f0460cf47)
    DATUM pools from the pools list, matched first; its migration is 108 here.
  * [`0a3d863`](https://github.com/jasonsopko/mempool/commit/0a3d8635221674b9b22ced630117ff27e7d57143)
    the pools list and logos from his repositories (now under Horizon-btc).
  * [`c8ac40d`](https://github.com/jasonsopko/mempool/commit/c8ac40d4061b3c84e8751ac273ffdb4dd6d1cbc2),
    [`18bba79`](https://github.com/jasonsopko/mempool/commit/18bba7936a35381d8ae50b030457ec046d439705)
    hashrate in PH/s;
    [`fd24b2f`](https://github.com/jasonsopko/mempool/commit/fd24b2f95e569c35474bd97af210519879a7ac5d)
    no minimum share for pools in the ranking.
* Melvin Carvalho, via Retropex/mempool:
  [`0278d6e`](https://github.com/jasonsopko/mempool/commit/0278d6e9cf5743100d7eb7054f1ae792448a7e55)
  the replay-protection badge in the transaction features row (its rule is replaced here,
  see below).
* Blackcoffee111, via Retropex/mempool:
  [`c876e05`](https://github.com/jasonsopko/mempool/commit/c876e05d915382891caaa98e21400b4dca7fcb47)
  one SIGHASH_UNIFIED signature protects the whole transaction.
* Chris Guida, via Retropex/mempool:
  [`39fb62e`](https://github.com/jasonsopko/mempool/commit/39fb62edc7e07778cb2c95dba39d57158b2383b7)
  difficulty derived from bits for BLAKE2b blocks, and
  [`c3d8af9`](https://github.com/jasonsopko/mempool/commit/c3d8af9ad479c228fd80a781d1d77c0eb050e659)
  its migration for blocks stored in the SHA256d unit (109 here).
* jasonsopko/mempool, by Jason Sopko:
  * [`7c79285`](https://github.com/jasonsopko/mempool/commit/7c79285c7847fb4e68058576b50698eafc2583df)
    chain tips: no canonical lookup for stale blocks above the active tip, where
    `getblockhash` throws.
  * [`59359e0`](https://github.com/jasonsopko/mempool/commit/59359e083f18333e26f4fc42582289826fb07743)
    fee-estimate thresholds scaled by `BLOCK_WEIGHT_UNITS`, which at the chain's
    800,000 WU limit had pinned every tier to the minimum.
  * [`0971c22`](https://github.com/jasonsopko/mempool/commit/0971c2298a98f4471002442ea34d43add6ca6163)
    `difficulty_blake2b` read when the node omits `difficulty`.
* Horizon-btc/mempool, by Horizon:
  * BPUB spam detection (Bitcoin Knots #470/#525), taken unchanged:
    [`24a2399`](https://github.com/Horizon-btc/mempool/commit/24a2399365d4ff59cf45020a827c92e13051678f),
    [`b41d7d4`](https://github.com/Horizon-btc/mempool/commit/b41d7d4ba527a02b742c191b9b23440a740d58c1),
    [`daa0a68`](https://github.com/Horizon-btc/mempool/commit/daa0a685eaf9f7d54b2173d67f184016784a971c),
    [`c7d459d`](https://github.com/Horizon-btc/mempool/commit/c7d459d6a6933b5f9a65d8a4b3dbbf05cc99acf1).
  * [`30ff7e7`](https://github.com/Horizon-btc/mempool/commit/30ff7e78062bbec73aed2d5ee39cd69f95eb29a3)
    post-fork price history, adapted as migration 110 (see below).
  * [`ae54bfc`](https://github.com/Horizon-btc/mempool/commit/ae54bfc2926cf1f4b784392e43f81eb2b1a54151)
    fiat prices from xbt.live (USD history from its daily reference rate and hourly chart
    series, other currencies at the BTC exchange rates), adapted (see below).
* paulscode/mempool-pruned, by Paul Lamb:
  [`84d8016`](https://github.com/paulscode/mempool-pruned/commit/84d80164dcb7a02a24bcc121ed84411ddaa7fb0c)
  a block no pool matches is labelled with the miner's own coinbase tag (corrected here,
  see below).
* [xbt.live](https://xbt.live/developers/): the XBT prices themselves, from its free API
  ("Data: xbt.live", credited in the footer as its terms ask).

Written here:

* The port onto 3.3.x: migrations renumbered 107–109; 108 checks for its column before
  adding it, so it can run on a database that already has it.
* Replay-protection badge: decided by where the inputs come from. Any input minted by a
  coinbase at or after the fork: no badge, a replay is impossible. Otherwise a
  SIGHASH_UNIFIED signature in a standard template that is sure to check it: protected.
  Otherwise: struck through, as possibly replayable. Transactions confirmed before the fork
  get no badge. Computed per request, nothing stored.
* Fiat prices from the fork on, from xbt.live.
  * Live: the seven mempool currencies as xbt.live quotes them (one it does not quote is
    converted from its USD price at the BTC exchange rates), and the additional currencies
    it quotes. Used while under an hour old by xbt.live's own timestamp: a failed fetch
    keeps the previous prices that long, then price updates stop.
  * History: in USD, the daily reference rate and the last point of each closed hour of
    the chart series; other currencies at the BTC exchange rates of the same day or hour,
    or left out without them. Nothing past the fork is ever saved as a BTC price.
  * Prices are kept to the cent (the coin trades around a hundred dollars) instead of being
    rounded to whole units.
* Migrations 110 and 111 (mainnet only): 110 deletes the prices saved since the fork and
  the pre-fork rows that an earlier version scaled by the cross rate; 111 deletes the
  post-fork prices again, so the ones from NonKYC or Neoxa are refilled from xbt.live. The
  fork's time is fixed in the code, so both work on an instance whose database lacks the
  fork's blocks (Horizon's equivalents join on a block in the database and do nothing
  without it).
* Miner tags: read from any push of the coinbase after the height, never from binary bytes
  (only printable ASCII; later pushes count when wholly printable and at least three
  bytes). The phrase `8-30 NYPost Deride And Conquer` is not required by consensus.
* The pools list and logos fetched from Horizon-btc instead of the old Retropex names.
* About page, legal pages and footer social links removed: they describe mempool.space.
  The footer credits xbt.live for the fiat prices.
* Lint: the price backfill carries its annotation for upstream's unhandled-await rule
  again (`npm run lint` failed without it).
* Tests: BPUB detection, miner tags (real coinbases of blocks 984654–984668) and the
  xbt.live feed; CI runs lint, unit tests and the build of the backend on every push
  (tests with `--forceExit`: under Node 26 jest stays alive afterwards on handles of
  upstream modules, unmodified v3.3.2 included).
