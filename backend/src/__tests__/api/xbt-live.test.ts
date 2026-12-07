jest.mock('../../utils/axios-query', () => ({ query: jest.fn() }));

import { query } from '../../utils/axios-query';
import xbtLive from '../../tasks/price-feeds/xbt-live-api';

const HOUR = 3600;
const openHour = Math.floor(Date.now() / 1000 / HOUR) * HOUR; // start of the current hour

function respond(data: any): void {
  (query as jest.Mock).mockReset().mockResolvedValue(data);
}

describe('xbt.live', () => {
  test('live prices keep currency codes with a positive price, and the time they were computed', async () => {
    respond({ time: 1796678277, USD: 129.44, EUR: '119.62', JPY: 20804, KRW: 0, XYZ: -3, foo: 7, note: 'x' });
    expect(await xbtLive.$fetchPrices()).toEqual({ time: 1796678277, prices: { USD: 129.44, EUR: 119.62, JPY: 20804 } });
  });

  test('live prices without a time or a USD price are not usable', async () => {
    respond({ USD: 129.44 });
    expect(await xbtLive.$fetchPrices()).toBeNull();
    respond({ time: 1796678277, EUR: 119.62 });
    expect(await xbtLive.$fetchPrices()).toBeNull();
    respond(undefined);
    expect(await xbtLive.$fetchPrices()).toBeNull();
  });

  test('hourly history is the last point of each closed hour, keyed by its start', async () => {
    const ms = (s: number): number => s * 1000;
    respond({ points: [
      [ms(openHour - 2 * HOUR + 60), 130],
      [ms(openHour - 2 * HOUR + 3000), 131.5],
      [ms(openHour - 2 * HOUR + 1200), 129],
      [ms(openHour - HOUR + 10), 0],
      [ms(openHour - HOUR + 20), 'bad'],
      [ms(openHour + 30), 140],
      [ms(openHour - 3 * HOUR)],
    ] });
    expect(await xbtLive.$fetchUsdHistory('hour')).toEqual({ [openHour - 2 * HOUR]: 131.5 });
  });

  test('daily history is the reference rate, keyed by 00:00 UTC of the day', async () => {
    respond({ data: [
      { date: '2026-09-01', price_usd: 164.79816, open_usd: 77000 },
      { date: '2026-12-06', price_usd: 139.21247 },
      { date: 'not a date', price_usd: 1 },
      { date: '2026-12-07', price_usd: null },
    ] });
    expect(await xbtLive.$fetchUsdHistory('day')).toEqual({
      [Date.UTC(2026, 8, 1) / 1000]: 164.79816,
      [Date.UTC(2026, 11, 6) / 1000]: 139.21247,
    });
  });

  test('an unexpected answer gives an empty history', async () => {
    respond({ error: 'busy' });
    expect(await xbtLive.$fetchUsdHistory('hour')).toEqual({});
    expect(await xbtLive.$fetchUsdHistory('day')).toEqual({});
  });
});
