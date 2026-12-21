-- Server bot sizes like the desk's Bot settings "Fixed margin $": margin x leverage = position,
-- loss at the stop still capped at 2% of the bot's capital. Null margin_usd = size by risk_pct (old behaviour).
alter table public.bot_config add column if not exists margin_usd numeric check (margin_usd is null or (margin_usd >= 1 and margin_usd <= 10000000));
alter table public.bot_config add column if not exists leverage integer not null default 5 check (leverage between 1 and 125);
grant insert (margin_usd, leverage), update (margin_usd, leverage) on public.bot_config to authenticated;
-- 20261221_bot_any_hour added any_hour without letting users write it, so every save from the desk failed.
grant insert (any_hour), update (any_hour) on public.bot_config to authenticated;
