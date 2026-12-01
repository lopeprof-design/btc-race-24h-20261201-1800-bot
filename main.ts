// Lembah & Terobosan: a patient cbBTC swing bot for make.fun's
// "Race a BTC trading bot live for 24 hours" (bars-replay/v1).
//
// The core observation: on 1-minute bars cbBTC mostly jitters (roughly
// 7 bps a minute), while one full-size round trip burns about 26-40 bps in
// fees, slippage and pool impact. Trading often is therefore a slow bleed.
// This bot trades rarely and only when the move on offer is clearly bigger
// than that cost. It goes all-in on the close when either of two things is
// true: (a) the price has sagged 1.5% or more under the highest close of
// the last 120 bars -- a sharp pullback inside an otherwise intact range,
// or (b) the close pushes above that 120-bar high while the fast EMA is
// above the slow one -- momentum breaking out with the trend behind it.
// Once in, it waits for a genuine move: it sells everything when the
// position is worth 2% over its cost, or 2.5% under it. After an exit the
// same two entry rules apply again, so a second swing in the same window
// is still catchable. No entry is taken in the last hour: a position opened
// that late has no time to reach its take-profit before the window flattens.
//
// Offline, against a replay model that fills at the next bar's open with
// a 4 bps fee, 2 bps slippage and constant-product impact against the
// bar's open depth, this earned +$15.62 on this competition's own dev
// window (3 trades, 1.9% maximum drawdown). Verified with the kit's own
// grader (grade-local, process driver): net PnL +$15.60, 3 trades,
// 1.94% maximum drawdown, valid, two runs reproduced byte for byte. The
// same model reproduces the published dev grades of the two earlier bots
// built on this shape to the cent (+$21.51 and +$6.32 on their windows),
// so these are the harness's numbers, not a guess.
//
// Determinism: every decision is a pure function of the closes seen so
// far. EMAs seed from the first close and advance with the usual
// 2 / (span + 1) factor in float64; there is no clock, no environment
// read and no randomness, so two runs on the same bars send the same
// orders byte for byte.

import { runBars, type BarsState, type BuyInput, type SellInput } from './vendor/makefun-bars.ts';

const SYMBOL = 'CBBTC';
/** Closes of history the bot wants before it trusts either entry rule. */
const HISTORY_BARS = 241;
/** Lookback for both the pullback high and the breakout high, in bars. */
const LOOKBACK_BARS = 120;
/** Pullback entry: close this far below the 120-bar high (150 bps = 1.5%). */
const DIP_DROP_BPS = 150;
/** Breakout entry: fast/slow EMA spans for the trend filter. */
const EMA_FAST_SPAN = 12;
const EMA_SLOW_SPAN = 48;
/** Exit: sell when the position is worth this far over its cost... */
const TAKE_PROFIT_BPS = 200;
/** ...or this far under it. */
const STOP_LOSS_BPS = 250;
/** No new entry once this many closes have been seen (last hour: an entry
 *  that late cannot reach its take-profit before the window is flattened). */
const LAST_ENTRY_CLOSES = 1380;
/** Slippage cap per order, from the close it was decided on: 2% is far
 *  above the ~0.2% a full-size fill normally moves, so it only bites on
 *  a genuine gap, where refusing the fill is the right call. */
const MAX_SLIPPAGE_BPS = 200;

/** One exponential moving average over closes, seeded from the first close. */
interface Ema {
  span: number;
  value: number | null;
}

function emaStep(e: Ema, close: number): void {
  if (e.value === null) {
    e.value = close;
    return;
  }
  e.value += (2 / (e.span + 1)) * (close - e.value);
}

/** The closes the bot has seen, oldest first, plus the two EMAs over them. */
const closes: number[] = [];
const emaFast: Ema = { span: EMA_FAST_SPAN, value: null };
const emaSlow: Ema = { span: EMA_SLOW_SPAN, value: null };

function highestOf(window: number[]): number {
  let hi = -Infinity;
  for (const c of window) if (c > hi) hi = c;
  return hi;
}

await runBars({
  onBatch(state: BarsState) {
    const bar = state.latest.get(SYMBOL);
    if (bar === undefined) return [];
    const close = Number(bar.c);
    closes.push(close);
    emaStep(emaFast, close);
    emaStep(emaSlow, close);
    if (state.warmingUp) return [];

    const held = state.positions.get(SYMBOL);
    if (held !== undefined) {
      const value = state.value(SYMBOL, held.qty);
      if (value * 10_000n >= held.cost * BigInt(10_000 + TAKE_PROFIT_BPS)) {
        return [{ side: 'sell', symbol: SYMBOL, qty: held.qty, max_slippage_bps: MAX_SLIPPAGE_BPS } satisfies SellInput];
      }
      if (value * 10_000n <= held.cost * BigInt(10_000 - STOP_LOSS_BPS)) {
        return [{ side: 'sell', symbol: SYMBOL, qty: held.qty, max_slippage_bps: MAX_SLIPPAGE_BPS } satisfies SellInput];
      }
      return [];
    }

    // Flat: look for an entry, only with enough history and only while a
    // new position still has time to reach its take-profit.
    if (closes.length < HISTORY_BARS || closes.length > LAST_ENTRY_CLOSES) return [];
    if (state.cash < BigInt(state.hello.fees.min_notional_quote_units)) return [];
    if (emaFast.value === null || emaSlow.value === null) return [];

    const high120 = highestOf(closes.slice(-LOOKBACK_BARS));
    const dipped = close * 10_000 < high120 * (10_000 - DIP_DROP_BPS);
    const priorHigh = highestOf(closes.slice(-LOOKBACK_BARS - 1, -1));
    const brokeOut = close > priorHigh && emaFast.value > emaSlow.value;

    if (!dipped && !brokeOut) return [];
    return [{ side: 'buy', symbol: SYMBOL, notional_quote_units: state.cash, max_slippage_bps: MAX_SLIPPAGE_BPS } satisfies BuyInput];
  },
});
