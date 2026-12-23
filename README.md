# PATRONOS QUANT — desk server

The Patronos Quant Trading Desk is a single HTML page (the Claude artifact). On its own it paper-trades.
This repo is the small server that lets it trade a **real Binance USDⓈ-M futures account**, plus the
Percoco strategy rules and the calendar/news feeds the desk already asks for.

**Testnet is the default.** Real money needs two explicit switches (see below).

## What is here

| Path | What it does |
| --- | --- |
| `api/order.js` | Execution. `GET` reports status. `POST` places market orders, brackets (entry + stop loss + take profit that live **on the exchange**), stop moves (break-even/trailing) and closes. |
| `api/account.js` | Read-only: wallet, open positions, working stops. |
| `api/calendar.js` | This week's economic calendar for the desk's event guard. |
| `api/news.js` | Crypto headlines (CoinDesk, Cointelegraph, Decrypt RSS). |
| `lib/percoco.js` | Craig Percoco's rules as pure functions (NY-open window, liquidity sweep, decisive break, 50–61.8% zone, fixed-$ sizing, daily stop). |
| `lib/spot.js` | Binance Spot client (long only). After a buy, a SELL OCO (take profit + stop loss) or a lone stop rests on the exchange. |
| `lib/binance.js` | Signed Binance client. Stops and targets use the Algo Order API (`/fapi/v1/algoOrder`), which Binance requires for conditional orders since Dec 2025. |
| `public/index.html` | Put the desk HTML here (download it from the artifact). |

## Safety rails (enforced on the server, whatever the browser sends)

- Testnet unless `BINANCE_TESTNET=false` **and** `LIVE_TRADING_CONFIRM=I_UNDERSTAND_REAL_MONEY`.
- Every request needs either a signed-in owner account (Supabase access token, user id or email listed in `EXEC_OWNERS`) or the `x-exec-token` header matching `EXEC_TOKEN` (constant-time compare). With `EXEC_OWNERS` set, no token has to be pasted in the browser.
- Server risk engine (`lib/risk.js`) before every new position from any source (desk, Trade panel, signals): `KILL_SWITCH=on` stops all new positions; `MAX_DAILY_LOSS_PCT` (default 3) and `MAX_WEEKLY_LOSS_PCT` (default 6) of the wallet, counted from Binance realized P&L + fees + funding (UTC day, week from Monday). If Binance cannot be checked, the entry is refused. Closing, reducing and stop moves are never blocked.
- Entries carry a client order id (`clientId` from the desk → Binance `newClientOrderId`): a retried request returns the existing order instead of placing a second one, and a lost answer is looked up before reporting a failure.
- Symbol whitelist (`ALLOWED_SYMBOLS`), max notional per entry (`MAX_NOTIONAL_USD`, default $200), leverage up to Binance's own limit per coin and size (leverage brackets); `MAX_LEVERAGE` can set a lower cap (default 125).
- Binance-style pre-trade checks on every futures entry (nothing is sent if one fails): One-way position mode required; one position per symbol; margin mode set first (`MARGIN_TYPE`, default ISOLATED, or chosen in the desk); leverage set and verified, and lowered to Binance's bracket limit for the size; size from the real balance (risk % capped by `MAX_RISK_PCT`, default 2) or a fixed USDT margin; initial margin + fees must fit the available balance; the stop must sit before the estimated liquidation price. `action:'preview'` returns these numbers without trading, and the desk shows them for confirmation.
- A bracket is checked before anything is sent: the stop must be on the losing side of the mark price.
- If the exchange rejects the stop, the entry is closed again at once. A position is never left without a stop.
- Moving a stop places the new stop first and cancels the old one after, so there is no unprotected gap.
- Use an API key with **futures trading only**. Never enable withdrawals. Restrict it to Vercel's IPs if you can.

## Setup

1. Make a **Binance Demo Trading** API key (same Binance login, virtual money): https://demo.binance.com/en/my/settings/api-management
2. Import this repo in Vercel (New Project → this GitHub repo). No build step is needed.
3. In Vercel → Settings → Environment Variables, add (see `.env.example`):
   `BINANCE_DEMO_API_KEY`, `BINANCE_DEMO_API_SECRET`, `EXEC_TOKEN` (a long random string).
   A live pair can sit next to it in `BINANCE_API_KEY` / `BINANCE_API_SECRET`; it is only read once live mode is confirmed.
4. Download the desk HTML from the artifact and save it as `public/index.html`, then redeploy.
5. Open your Vercel URL → **Venues** → paste the same `EXEC_TOKEN` → **Check** → turn on **Mirror to exchange**.
   The status line should say `TESTNET`. **Show exchange account** lists balance, positions and stops.
6. Let it trade testnet for at least a few weeks. Compare the journal with the testnet account.
7. Only then, if you choose: create a real futures key, set `BINANCE_TESTNET=false` and
   `LIVE_TRADING_CONFIRM=I_UNDERSTAND_REAL_MONEY`, keep `MAX_NOTIONAL_USD` small, redeploy.

## Paper, Futures or Spot

In the desk's Venues dialog, **Trading account** picks one of: Paper trading (nothing sent), Real · Binance Futures
(long and short), or Real · Binance Spot (long only; shorts stay on paper because spot cannot short). The badge next to
Autopilot always shows which one is active, and whether it is TESTNET or LIVE MONEY.
The demo key covers spot too. A separate live spot key goes in `BINANCE_SPOT_API_KEY` / `BINANCE_SPOT_API_SECRET`.

## How the desk uses it

- Strategy fill → `POST {action:'bracket', symbol, side, quantity, sl, tp}`. With the runner on, only the stop goes
  to the exchange (the desk takes half at 4R and trails the rest).
- Break-even, runner trail, partial → `POST {action:'move-stop', symbol, sl}`.
- Close / kill switch → `POST {action:'close', symbol}`.

## Percoco mode

Added to the desk as a fourth selectivity. It keeps the Patronos change-of-character + fair value gap model and adds:
NY open only (9:30–11:30 New York time), a liquidity sweep before the change of character, a decisive big-bodied
close-through (no chop), a gap that overlaps the 50–61.8% retracement, 4R target, break-even only after a close beyond
the prior swing, fixed-dollar risk, and a stop after 2 losses or 3 trades a day. Percoco reports win rates in the high
30s to 40s; the edge has to come from the 1:4 targets. Backtest it on the desk before trusting it.

Sources: [NY open strategy transcript](https://tubescript.cc/transcript/SSxTZKhAkG0),
[strategy summary](https://youtubesummary.com/summary/V4mZcx_0EjE),
[background](https://futureshive.com/blog/craig-percoco-inevitrade-military-veteran-trader).

## Tests

```
npm test
```

Nothing here is financial advice. Leveraged futures can lose more than the stop if price gaps.

## Manual trading panel

The desk's **Trade** panel works like the Binance order panel, through the same server and keys: USD-M futures (Isolated/Cross, leverage, Limit/Market, size in USDT or coin with 25–100% buttons, TP/SL, reduce-only) and Spot (Limit/Market buy and sell). Positions show entry, mark, liquidation, margin and PNL (ROE) with Market / 50% close and TP/SL edit; open orders and TP/SL can be cancelled; Assets shows balances and position mode. New futures positions pass the same margin, leverage and liquidation checks as the strategy, and every order is shown for confirmation first. API: `POST /api/order` with `manual:true` (see `lib/manual.js`).

### Leverage follows Binance
By default (Venues → Leverage & margin → *Follow Binance*) every futures order, from the autopilot or the Trade panel, uses the leverage and margin mode set on Binance for that coin at the moment the order is sent (`leverage:'binance'`, `marginType:'binance'`). Changing the leverage or margin mode in the Trade panel changes it on Binance itself (`action:'leverage'`). Leverage can go as high as Binance allows for that coin and size. If you set `MAX_LEVERAGE`, a higher Binance setting is lowered to it for that order.

### Live positions on the chart
Open paper positions and the Binance futures positions (refreshed every 5 s) are shown above the top chart with live P&L, and the Binance entry, stop loss, take profit and liquidation levels are drawn on it.

## My strategy: strategy builder (Dec 2026)

Top bar → **My strategy** (also in the Day Trade rulebook). Build a bot strategy from blocks, backtest it on Binance data next to the built-in Day Trade, and send it to the 24/7 server bot.

| Block | Options |
| --- | --- |
| Entry | Patronos Day Trade, trend pullback (EMA), range breakout (Donchian + ATR stop), RSI reversal |
| Filters | Trend regime: 1h ADX(14) ≥ N and price on the trade's side of the 1h EMA 200 (sits out sideways markets) · 4H confirmation: 4h close and EMA slope agree |
| Exits | Final target in R, partial take profit (e.g. 50% at 1R) then stop to break-even, ATR trailing stop for the rest, time exit |
| Size | Confidence score per signal (ADX, 4H, signal quality, volume) scales the base size 0.5–1.5×, never above 2% of capital |
| Limits | Max losses / trades a day, daily kill switch in R |

- Engine: `bot/spec.mjs` (one file for the desk, the server bot and research; `node bot/extract.mjs` copies it into the Edge Functions, `node builder/build.mjs` into the desk; build order upgrades → onboard → builder → ui).
- Server: `bot_config.strategy` (null = the original Day Trade bot, unchanged). `bot-tick` sends Telegram alerts (open, TP1, close, kill switch) and, for accounts in `private.bot_binance_owner` who switched "Send to Binance" on, posts each step to `/api/signal` (`buy`/`sell` with stop, `reduce`, `move_stop`, `close`). The Vercel server keeps its rails: testnet and dry run until `BINANCE_TESTNET` / `SIGNAL_DRY_RUN` are changed there.
- Edge Function secrets: `TELEGRAM_BOT_TOKEN` (one Patronos bot from @BotFather). The bot reaches `/api/signal` with one-time tickets, so it needs no shared secret; only the Binance keys go in Vercel.
- `bot-report`: Telegram linking (`/start <code>`), test message, weekly report (pg_cron Mondays 01:00 UTC = 08:00 WIB).
- `node research/walkforward.mjs 365`: 1-year walk-forward test (re-pick the best variant of the last 90 days every 30 days); results in `research/walkforward-results.md`.

## Upgrades from competitor research (Dec 2026)

Built after studying 3Commas, Pionex, Cryptohopper, Bitsgap, Hyperliquid/Hyperdash, Binance/Bybit/OKX tools, Freqtrade and Hummingbot.
The desk code lives in `upgrades/` and is injected into `public/index.html` by `node upgrades/build.mjs` (re-runnable, `up:*` markers).

| Feature | Where | What it does |
| --- | --- | --- |
| Scale orders | Trade panel → Scale | A ladder of 2–20 limit orders between two prices (even, more at the lower price, or more at the higher price), one confirmation for all. |
| TWAP | Trade panel → TWAP | Splits a size into 2–60 market slices over 1–240 minutes while the desk is open; resumes after a reload, stops itself on an error. |
| Grid bot | Bots → Grid | Spot grid (arithmetic) on the paper account at live prices, optional stop/take, Auto range from the last 7 days, backtest 7/30 days. |
| DCA bot | Bots → DCA | Long or short with safety orders (deviation, step scale, volume scale), take profit from the average, optional stop; repeats cycles; backtest. |
| Risk guard | Bots → Risk guard | Daily loss limit, losing streak stop, cooldown after a loss, max drawdown lock. Blocks every new entry (autopilot, Trade panel, Scale, TWAP, bots); closes and reduce-only still work. |
| Signals | `api/signal.js`, Bots → Signals | TradingView webhook. Dry run by default. |
| Telegram | `lib/notify.js` | Optional alerts for every signal. |

Bot fills and round trips are saved in Results (paper account, strategy "Grid bot" / "DCA bot").

### Signal webhook environment variables

| Variable | Default | Meaning |
| --- | --- | --- |
| `SIGNAL_SECRET` | (empty = signals off) | Shared secret in the alert JSON (`secret`) or the `x-signal-secret` header. Separate from `EXEC_TOKEN`. |
| `SIGNAL_DRY_RUN` | `true` | Check and log only. Set `false` to send orders (still testnet unless the server is switched to live). |
| `SIGNAL_REQUIRE_SL` | `true` | Refuse entries without `sl` or `slPct`. |
| `SIGNAL_ALLOW_REVERSE` | `true` | Close an opposite position before entering. |
| `SIGNAL_RISK_PCT` | `0.5` | Default risk per trade (capped by `MAX_RISK_PCT`). |
| `TELEGRAM_BOT_TOKEN`, `TELEGRAM_CHAT_ID` | (empty) | Telegram alerts. |

Alert message example:

```json
{ "secret": "YOUR_SIGNAL_SECRET", "symbol": "{{ticker}}", "action": "{{strategy.order.action}}", "slPct": 1.5, "tpPct": 4, "riskPct": 0.5 }
```


## Free AI review and agent chat (optional)

Set `GEMINI_API_KEY` (free key from aistudio.google.com) in Vercel; `GEMINI_MODEL` defaults to `gemini-flash-latest`.
`/api/confirm` then gives the desk an AI second opinion before a trade, and `/api/ask` answers HQ agent chat.
Hard rules are applied on top of the AI (high-impact event within the hour, entry into an opposing higher-timeframe gap, under 1.5R → always rejected), so the AI can only make the desk more careful. The AI never places orders and never skips the risk engine. Without the key the desk uses its local rule check.
