-- Server bot can trade at any hour when the user turns the New York open filter off (default: NY open only).
alter table public.bot_config add column if not exists any_hour boolean not null default false;
