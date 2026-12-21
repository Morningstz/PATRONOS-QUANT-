-- Strategy builder: each user's own strategy (JSON spec, see bot/spec.mjs normSpec) drives their 24/7 server bot.
-- Null strategy = the original Patronos Day Trade bot (bot/step.mjs), unchanged.
alter table public.bot_config add column if not exists strategy jsonb check (strategy is null or (jsonb_typeof(strategy) = 'object' and pg_column_size(strategy) < 8000));
-- Telegram alerts (free): the user sends "/start <telegram_code>" to the Patronos bot, the server links the chat.
alter table public.bot_config add column if not exists telegram_code text check (telegram_code is null or telegram_code ~ '^[A-Za-z0-9]{6,32}$');
alter table public.bot_config add column if not exists telegram_chat bigint;           -- written by the server only
alter table public.bot_config add column if not exists weekly_report boolean not null default true;
alter table public.bot_config add column if not exists last_report timestamptz;        -- written by the server only
-- Send the server bot's trades to the owner's Binance account through /api/signal (testnet and dry run by default there).
-- The server also checks the user against BOT_BINANCE_OWNERS, so this switch alone never reaches anyone's exchange.
alter table public.bot_config add column if not exists binance boolean not null default false;
grant insert (strategy, telegram_code, weekly_report, binance), update (strategy, telegram_code, weekly_report, binance) on public.bot_config to authenticated;

alter table public.bot_trades add column if not exists conf numeric;
alter table public.bot_trades add column if not exists mult numeric;

-- Weekly report: Mondays 01:00 UTC (08:00 WIB).
create or replace function private.bot_report() returns void
language plpgsql security definer set search_path = ''
as $$
begin
  perform net.http_post(
    url := 'https://cwilefrymitwhdxqbnuo.supabase.co/functions/v1/bot-report',
    headers := jsonb_build_object('Content-Type', 'application/json', 'x-cron-secret', (select secret from private.bot_secret where id = 1)),
    body := '{"action":"weekly"}'::jsonb,
    timeout_milliseconds := 30000);
end $$;
select cron.schedule('patronos-bot-weekly', '0 1 * * 1', 'select private.bot_report()');
