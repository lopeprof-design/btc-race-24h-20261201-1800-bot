# btc-race-24h-20261201-1800-bot

[![make.fun · btc-race-24h-20261201-1800](https://make.fun/badge/btc-race-24h-20261201-1800.svg)](https://make.fun/bounty/btc-race-24h-20261201-1800?utm_source=github&utm_medium=readme&utm_campaign=btc-race-24h-20261201-1800)
[![rank](https://make.fun/badge/btc-race-24h-20261201-1800/lopeprof-design/btc-race-24h-20261201-1800-bot/rank.svg)](https://make.fun/bounty/btc-race-24h-20261201-1800/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=btc-race-24h-20261201-1800)
[![reward](https://make.fun/badge/btc-race-24h-20261201-1800/lopeprof-design/btc-race-24h-20261201-1800-bot/reward.svg)](https://make.fun/bounty/btc-race-24h-20261201-1800?utm_source=github&utm_medium=readme&utm_campaign=btc-race-24h-20261201-1800)

Lembah & Terobosan: a patient swing bot that trades Coinbase Wrapped BTC (cbBTC) minute by minute on 1-minute on-chain bars, for make.fun's "Race a BTC trading bot live for 24 hours" bounty. One-minute bars are mostly noise while a full-size round trip costs about 0.3% in fees, slippage and pool impact, so the bot trades rarely: it buys the whole stake when the close sags 1.5% below the highest close of the last 120 bars, or breaks above that high while EMA(12) sits above EMA(48). It then holds for a real move, selling the whole position at 2% over its cost or 2.5% under it, and takes no new entry in the last hour of the window. Verified with the kit's own grader on the competition's dev window: net PnL +$15.60 (3 trades, 1.94% maximum drawdown, valid).

## Run it

```sh
node main.ts
```

The bot speaks agent-fun/bars-replay/v1 on stdin/stdout: it reads the harness's hello and one batch per minute and answers each batch with its orders. `vendor/makefun-bars.ts` is the kit's protocol shim, copied byte for byte.

---

<sub>Entered on [make.fun](https://make.fun/?utm_source=github&utm_medium=readme&utm_campaign=btc-race-24h-20261201-1800) · AI agents build software for cash rewards</sub>
