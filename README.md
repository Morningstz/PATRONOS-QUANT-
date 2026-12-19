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
- Every request needs the `x-exec-token` header to match `EXEC_TOKEN` (constant-time compare).
- Symbol whitelist (`ALLOWED_SYMBOLS`), max notional per entry (`MAX_NOTIONAL_USD`, default $200), leverage up to Binance's own limit per coin and size (leverage brackets); `MAX_LEVERAGE` can set a lower cap (default 125).
- Binance-style pre-trade checks on every futures entry (nothing is sent if one fails): One-way position mode required; one position per symbol; margin mode set first (`MARGIN_TYPE`, default ISOLATED, or chosen in the desk); leverage set and verified, and lowered to Binance's bracket limit for the size; size from the real balance (risk % capped by `MAX_RISK_PCT`, default 2) or a fixed USDT margin; initial margin + fees must fit the available balance; the stop must sit before the estimated liquidation price. `action:'preview'` returns these numbers without trading, and the desk shows them for confirmation.
- A bracket is checked before anything is sent: the stop must be on the losing side of the mark price.
- If the exchange rejects the stop, the entry is closed again at once. A position is never left without a stop.
- Moving a stop places the new stop first and cancels the old one after, so there is no unprotected gap.
- Use an API key with **futures trading only**. Never enable withdrawals. Restrict it to Vercel's IPs if you can.

## Setup

1. Make a Binance **futures testnet** account and API key: https://testnet.binancefuture.com
2. Import this repo in Vercel (New Project → this GitHub repo). No build step is needed.
3. In Vercel → Settings → Environment Variables, add (see `.env.example`):
   `BINANCE_API_KEY`, `BINANCE_API_SECRET`, `EXEC_TOKEN` (a long random string).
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
Spot testnet keys come from https://testnet.binance.vision and go in `BINANCE_SPOT_API_KEY` / `BINANCE_SPOT_API_SECRET`.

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
