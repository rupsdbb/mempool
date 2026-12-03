jest.mock('../../utils/axios-query', () => ({ query: jest.fn() }));

import { query } from '../../utils/axios-query';
import XbtBtcRate from '../../tasks/price-feeds/xbt-btc-rate';

const HOUR = 3600;
const now = Math.floor(Date.now() / 1000 / HOUR) * HOUR; // start of the current hour

function nonKyc(bars: [number, number, number][]): any {
  return { bars: bars.map(([time, close, volume]) => ({ time: time * 1000, close, volume })) };
}
function neoxa(candles: [number, number, number][]): any {
  return { success: true, candles: candles.map(([time, close, volume]) => ({ time, close, volume })) };
}
function respond(nonKycData: any, neoxaData: any): void {
  (query as jest.Mock).mockImplementation(async (url: string) => url.includes('nonkyc') ? nonKycData : neoxaData);
}

describe('XbtBtcRate', () => {
  test('the live rate comes from the most recent non-dust trade, whichever exchange it was on', async () => {
    respond(
      nonKyc([[now - 2 * HOUR, 0.0028, 50], [now - HOUR, 0.0029, 0.001]]),
      neoxa([[now - 30 * 24 * HOUR, 0.0033, 20]]),
    );
    expect(await new XbtBtcRate().$fetchRatio()).toEqual({ ratio: 0.0028, time: now - 2 * HOUR, source: 'NonKYC' });
  });

  test('a stalled exchange reports its last trade time, so its rate can be judged stale', async () => {
    respond(nonKyc([]), neoxa([[now - 30 * 24 * HOUR, 0.0033, 20]]));
    expect(await new XbtBtcRate().$fetchRatio()).toEqual({ ratio: 0.0033, time: now - 30 * 24 * HOUR, source: 'Neoxa' });
  });

  test('history skips dust and open candles and prefers NonKYC where both traded', async () => {
    respond(
      nonKyc([[now - 3 * HOUR, 0.0028, 40], [now - 2 * HOUR, 0.5, 0.00003], [now, 0.0027, 10]]),
      neoxa([[now - 4 * HOUR, 0.0031, 15], [now - 3 * HOUR, 0.0033, 15]]),
    );
    expect(await new XbtBtcRate().$fetchRatioHistory('hour')).toEqual({
      [now - 4 * HOUR]: 0.0031,
      [now - 3 * HOUR]: 0.0028,
    });
  });

  test('history fails only when every exchange fails', async () => {
    (query as jest.Mock).mockImplementation(async (url: string) => {
      if (url.includes('nonkyc')) {
        throw new Error('down');
      }
      return neoxa([[now - 2 * HOUR, 0.0031, 15]]);
    });
    expect(await new XbtBtcRate().$fetchRatioHistory('hour')).toEqual({ [now - 2 * HOUR]: 0.0031 });

    (query as jest.Mock).mockRejectedValue(new Error('down'));
    await expect(new XbtBtcRate().$fetchRatioHistory('hour')).rejects.toThrow('down');
  });
});
