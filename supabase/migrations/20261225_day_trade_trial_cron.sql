-- Patronos Day Trade Trial reads the 1 minute chart, so it also runs in the minutes between the normal bot runs
-- (those are at 1, 6, 11 ... and include the trial). The body tells bot-tick to look at the trial only.
-- Deploy bot-tick with trial support first: an older bot-tick ignores the body and would run the whole bot.
create or replace function private.bot_trial_tick() returns void
language plpgsql security definer set search_path = ''
as $$
begin
  perform net.http_post(
    url := 'https://cwilefrymitwhdxqbnuo.supabase.co/functions/v1/bot-tick',
    headers := jsonb_build_object('Content-Type', 'application/json', 'x-cron-secret', (select secret from private.bot_secret where id = 1)),
    body := '{"trial":true}'::jsonb,
    timeout_milliseconds := 30000);
end $$;
revoke execute on function private.bot_trial_tick() from public, anon, authenticated;

select cron.schedule('patronos-trial-tick', '*/5,2-59/5,3-59/5,4-59/5 * * * *', 'select private.bot_trial_tick()');
