'use strict';
/* Optional Telegram alerts. Free: make a bot with @BotFather, put TELEGRAM_BOT_TOKEN and TELEGRAM_CHAT_ID in Vercel.
   Never throws and never blocks a trade for long: a failed or slow alert is skipped. */
async function notify(cfg, text, deps = {}) {
  const t = cfg && cfg.telegram;
  if (!t || !t.token || !t.chat) return { sent: false, reason: 'not configured' };
  const f = deps.fetch || globalThis.fetch;
  const ctl = typeof AbortController === 'function' ? new AbortController() : null;
  const timer = ctl ? setTimeout(() => ctl.abort(), deps.timeoutMs || 3000) : null;
  try {
    const r = await f(`https://api.telegram.org/bot${t.token}/sendMessage`, {
      method: 'POST', headers: { 'content-type': 'application/json' }, signal: ctl ? ctl.signal : undefined,
      body: JSON.stringify({ chat_id: t.chat, text: String(text).slice(0, 4000), disable_web_page_preview: true }),
    });
    return { sent: !!(r && r.ok) };
  } catch (e) {
    return { sent: false, reason: e.name === 'AbortError' ? 'timeout' : 'error' };
  } finally { if (timer) clearTimeout(timer); }
}

module.exports = { notify };
