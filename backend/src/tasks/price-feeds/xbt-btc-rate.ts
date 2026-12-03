import { query } from '../../utils/axios-query';

/**
 * This chain's coin trades as XBT (formerly BTCB2), quoted against BTC.
 *
 * The regular price feeds (Kraken, Coinbase, ...) only know about BTC, so the
 * coin's fiat price is derived as:
 *
 *   XBT/<fiat> = BTC/<fiat> * XBT/BTC
 *
 * This class supplies the XBT/BTC leg. It deliberately does not implement
 * PriceFeed: it returns a ratio, not a fiat price, and is applied on top of
 * whatever the fiat feeds report.
 */

export interface RateCandle {
  time: number; // start of the candle, in seconds
  close: number;
  volume: number; // in XBT
}

interface RateSource {
  name: string;
  /** Candles in ascending time order, at most 1000 of them */
  $fetchCandles(type: 'hour' | 'day'): Promise<RateCandle[]>;
}

/** NonKYC lists the coin as XBT, with candle times in milliseconds */
const nonKyc: RateSource = {
  name: 'NonKYC',
  async $fetchCandles(type) {
    const response = await query(`https://api.nonkyc.io/api/v2/market/candles?symbol=XBT/BTC&resolution=${type === 'hour' ? '60' : '1440'}&countBack=1000&firstDataRequest=1`);
    const bars = response?.['bars'];
    if (!Array.isArray(bars)) {
      return [];
    }
    return bars.map(bar => ({ time: Math.round(bar['time'] / 1000), close: parseFloat(bar['close']), volume: parseFloat(bar['volume']) }));
  },
};

/** Neoxa lists the coin as BTCB2. It is winding down: no trades since 30 November 2026 */
const neoxa: RateSource = {
  name: 'Neoxa',
  async $fetchCandles(type) {
    const response = await query(`https://neoxa.exchange/api/exchange/candles/BTCB2_BTC?interval=${type === 'hour' ? '1h' : '1d'}&limit=1000`);
    const candles = response?.['success'] ? response['candles'] : null;
    if (!Array.isArray(candles)) {
      return [];
    }
    return candles.map(candle => ({ time: candle['time'], close: parseFloat(candle['close']), volume: parseFloat(candle['volume']) }));
  },
};

// A candle trading less than this is dust: a token trade at whatever price the
// book offered, like the first hours of BTCB2 on Neoxa at bitcoin-like prices
const MIN_CANDLE_VOLUME = 0.01;

function isUsable(candle: RateCandle): boolean {
  return Number.isFinite(candle.time) && Number.isFinite(candle.close) && candle.close > 0 && candle.volume >= MIN_CANDLE_VOLUME;
}

class XbtBtcRate {
  public pair: string = 'XBT/BTC';
  // In order of preference
  private sources: RateSource[] = [nonKyc, neoxa];

  /**
   * The latest XBT/BTC rate and the start of the hour it traded in, from the
   * first source with a non-dust trade in its latest candles. Freshness is up to
   * the caller: an exchange that stopped trading keeps answering with its last rate.
   *
   * @asyncUnsafe
   */
  public async $fetchRatio(): Promise<{ ratio: number, time: number, source: string } | null> {
    let best: { ratio: number, time: number, source: string } | null = null;
    for (const source of this.sources) {
      const candles = (await source.$fetchCandles('hour').catch(() => [])).filter(isUsable);
      const last = candles[candles.length - 1];
      // A later source only wins with a more recent trade
      if (last && (!best || last.time > best.time)) {
        best = { ratio: last.close, time: last.time, source: source.name };
      }
    }
    return best;
  }

  /**
   * Historical XBT/BTC closing rates, keyed by the candle's start time in seconds,
   * which lines up with the hourly and daily candles of the fiat feeds. Candles
   * still open or under the dust volume are left out; a preferred source's candle
   * replaces another's at the same time.
   *
   * @asyncUnsafe
   */
  public async $fetchRatioHistory(type: 'hour' | 'day'): Promise<{ [time: number]: number }> {
    const interval = type === 'hour' ? 3600 : 86400;
    const now = Math.round(new Date().getTime() / 1000);
    const history: { [time: number]: number } = {};
    const failures: string[] = [];
    for (const source of [...this.sources].reverse()) {
      try {
        for (const candle of await source.$fetchCandles(type)) {
          if (isUsable(candle) && candle.time + interval <= now) {
            history[candle.time] = candle.close;
          }
        }
      } catch (e) {
        failures.push(`${source.name}: ${e instanceof Error ? e.message : e}`);
      }
    }
    if (failures.length === this.sources.length) {
      throw new Error(failures.join('; '));
    }
    return history;
  }
}

export default XbtBtcRate;
