alter table public.tables add column qr_token uuid default gen_random_uuid();
update public.tables set qr_token = gen_random_uuid() where qr_token is null;
alter table public.tables alter column qr_token set not null;
alter table public.tables add constraint tables_qr_token_key unique (qr_token);
