import { query } from '../../utils/axios-query';

/**
 * XBT fiat prices from xbt.live (data: xbt.live, https://xbt.live/developers/).
 *
 * The regular price feeds (Kraken, Coinbase, ...) only know about BTC. xbt.live prices this
 * chain's coin from every market that trades it (NeoxEX, NonKYC; XBT/BTC converted with
 * Coinbase BTC/USD), so it replaces them from the fork on:
 *
 * - live: /api/v1/prices, mempool-style rates in many currencies with the time they were
 *   computed (refreshed every 10 seconds, cached at the edge up to 15 minutes);
 * - history, USD only: hourly from the price chart's series, daily from the reference rate
 *   (median of the markets' volume-weighted daily prices, finalized once a day, never revised).
 *
 * Its fair-use terms ask clients to cache and to stay under about one request per 10 seconds:
 * the price updater asks once per price update (PRICE_UPDATES_PER_HOUR), and for history once
 * per backfill run.
 */

export interface XbtPrices {
  time: number; // when xbt.live computed them, in seconds
  prices: { [currency: string]: number };
}

export interface XbtUsdHistory {
  [time: number]: number; // start of the hour or UTC day, in seconds
}

const HOUR = 3600;

/**
 * The latest prices, or null without a usable USD price
 *
 * @asyncUnsafe
 */
async function $fetchPrices(): Promise<XbtPrices | null> {
  const response = await query('https://xbt.live/api/v1/prices');
  const time = Number(response?.['time']);
  if (!(time > 0)) {
    return null;
  }
  const prices: { [currency: string]: number } = {};
  for (const [currency, value] of Object.entries(response as object)) {
    const price = Number(value);
    if (/^[A-Z]{3}$/.test(currency) && Number.isFinite(price) && price > 0) {
      prices[currency] = price;
    }
  }
  return prices['USD'] > 0 ? { time, prices } : null;
}

/**
 * USD price per hour: the last point of each hour of the chart series (its close), keyed by
 * the start of the hour. The hour still open is left to the live price.
 *
 * @asyncUnsafe
 */
async function $fetchHourlyUsd(): Promise<XbtUsdHistory> {
  const response = await query('https://xbt.live/api/series?m=price&p=1y');
  const points: any[] = Array.isArray(response?.['points']) ? response?.['points'] as any[] : [];
  const openHour = Math.floor(Date.now() / 1000 / HOUR) * HOUR;
  const last: { [hour: number]: { at: number, price: number } } = {};
  for (const point of points) {
    if (!Array.isArray(point) || point.length < 2) {
      continue;
    }
    const at = Number(point[0]) / 1000;
    const price = Number(point[1]);
    if (!(at > 0) || !Number.isFinite(price) || !(price > 0)) {
      continue;
    }
    const hour = Math.floor(at / HOUR) * HOUR;
    if (hour < openHour && (last[hour] === undefined || at >= last[hour].at)) {
      last[hour] = { at, price };
    }
  }
  const history: XbtUsdHistory = {};
  for (const hour in last) {
    history[hour] = last[hour].price;
  }
  return history;
}

/**
 * USD reference rate per UTC day, keyed by 00:00 UTC of the day. Only finalized days are
 * published.
 *
 * @asyncUnsafe
 */
async function $fetchDailyUsd(): Promise<XbtUsdHistory> {
  const response = await query('https://xbt.live/api/v1/reference/daily');
  const days: any[] = Array.isArray(response?.['data']) ? response?.['data'] as any[] : [];
  const history: XbtUsdHistory = {};
  for (const day of days) {
    const time = Date.parse(`${day?.['date']}T00:00:00Z`) / 1000;
    const price = Number(day?.['price_usd']);
    if (time > 0 && Number.isFinite(price) && price > 0) {
      history[time] = price;
    }
  }
  return history;
}

const xbtLive = {
  name: 'xbt.live',
  $fetchPrices,
  /** @asyncUnsafe */
  $fetchUsdHistory: (type: 'hour' | 'day'): Promise<XbtUsdHistory> => type === 'hour' ? $fetchHourlyUsd() : $fetchDailyUsd(),
};

export default xbtLive;
