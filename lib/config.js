'use strict';
/* Server configuration. Everything sensitive lives in environment variables, never in the browser. */
const LIVE_PHRASE = 'I_UNDERSTAND_REAL_MONEY';

function config(env = process.env) {
  const wantsLive = String(env.BINANCE_TESTNET || 'true').toLowerCase() === 'false';
  const confirmed = env.LIVE_TRADING_CONFIRM === LIVE_PHRASE;
  const testnet = !(wantsLive && confirmed); // live needs BOTH switches; anything else stays on testnet
  // Practice mode = Binance Demo Trading (demo.binance.com): same Binance login, its own API key, virtual money, prices close to the live exchange.
  const base = env.BINANCE_BASE_URL || (testnet ? 'https://demo-fapi.binance.com' : 'https://fapi.binance.com');
  // Both key pairs can be stored side by side. Practice mode reads the DEMO pair first; live mode never reads it.
  const demoPair = testnet && env.BINANCE_DEMO_API_KEY && env.BINANCE_DEMO_API_SECRET;
  const pair = demoPair ? { key: env.BINANCE_DEMO_API_KEY, secret: env.BINANCE_DEMO_API_SECRET } : { key: env.BINANCE_API_KEY || '', secret: env.BINANCE_API_SECRET || '' };
  const num = (v, d) => (v != null && v !== '' && isFinite(+v) ? +v : d);
  return {
    key: pair.key,
    secret: pair.secret,
    token: env.EXEC_TOKEN || '',
    testnet,
    liveBlocked: wantsLive && !confirmed,
    base,
    maxNotional: num(env.MAX_NOTIONAL_USD, testnet ? 15000 : 200),
    // Default follows Binance: up to 125x, and each coin is held to its own Binance limit for the position size (leverage brackets).
    maxLeverage: Math.max(1, Math.min(125, Math.floor(num(env.MAX_LEVERAGE, 125)))),
    marginType: String(env.MARGIN_TYPE || 'ISOLATED').toUpperCase() === 'CROSSED' ? 'CROSSED' : 'ISOLATED',
    maxRiskPct: Math.max(0.1, Math.min(10, num(env.MAX_RISK_PCT, 2))),
    symbols: (env.ALLOWED_SYMBOLS || 'BTCUSDT,ETHUSDT,SOLUSDT,XRPUSDT,XAUUSDT,BNBUSDT,DOGEUSDT,NEARUSDT,TRXUSDT,ADAUSDT,UNIUSDT,LINKUSDT,AVAXUSDT,LTCUSDT,BCHUSDT').split(',').map(s => s.trim().toUpperCase()).filter(Boolean),
    spot: {
      key: (!demoPair && env.BINANCE_SPOT_API_KEY) || pair.key,
      secret: (!demoPair && env.BINANCE_SPOT_API_SECRET) || pair.secret,
      base: env.BINANCE_SPOT_BASE_URL || (testnet ? 'https://demo-api.binance.com' : 'https://api.binance.com'),
    },
    // TradingView / external signal webhook (api/signal.js). Dry run (plan only, nothing sent) unless SIGNAL_DRY_RUN=false.
    signal: {
      secret: env.SIGNAL_SECRET || '',
      dryRunSet: env.SIGNAL_DRY_RUN != null && env.SIGNAL_DRY_RUN !== '',
      dryRun: String(env.SIGNAL_DRY_RUN || 'true').toLowerCase() !== 'false',
      requireSl: String(env.SIGNAL_REQUIRE_SL || 'true').toLowerCase() !== 'false',
      allowReverse: String(env.SIGNAL_ALLOW_REVERSE || 'true').toLowerCase() !== 'false',
      defaultRiskPct: num(env.SIGNAL_RISK_PCT, 0.5),
    },
    telegram: { token: env.TELEGRAM_BOT_TOKEN || '', chat: env.TELEGRAM_CHAT_ID || '' },
    // Server risk engine (lib/risk.js): checked before every new position.
    risk: {
      kill: ['1', 'true', 'on', 'yes'].includes(String(env.KILL_SWITCH || '').toLowerCase()),
      dailyLossPct: Math.max(0, num(env.MAX_DAILY_LOSS_PCT, 3)),
      weeklyLossPct: Math.max(0, num(env.MAX_WEEKLY_LOSS_PCT, 6)),
    },
    // Signed-in Patronos accounts allowed to use the execution server: comma-separated Supabase user ids or emails.
    owners: (env.EXEC_OWNERS || '').split(',').map(s => s.trim().toLowerCase()).filter(Boolean),
    // The desk owner's Supabase user id: may READ the Binance Demo account (api/account.js) without EXEC_OWNERS. Also may close those Demo positions or move their stop/target (api/order.js manage), never open one. Never used with live keys.
    demoViewers: testnet ? (env.DEMO_VIEWERS || '38831852-ee44-4874-b882-286ebe22755e').split(',').map(s => s.trim().toLowerCase()).filter(Boolean) : [],
    supabase: {
      url: env.SUPABASE_URL || 'https://cwilefrymitwhdxqbnuo.supabase.co',
      key: env.SUPABASE_PUBLISHABLE_KEY || 'sb_publishable_w6luTCb9VgE-cywqtOmPew_7zMnSida', // public key, safe to ship
    },
    get hasKeys() { return !!(this.key && this.secret); },
    get hasAuth() { return !!(this.token || this.owners.length); },
    get configured() { return !!(this.key && this.secret && this.hasAuth); },
    get spotConfigured() { return !!(this.spot.key && this.spot.secret && this.hasAuth); },
  };
}

module.exports = { config, LIVE_PHRASE };
