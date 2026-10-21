alter table public.tables add column qr_code text;
alter table public.tables add constraint tables_qr_code_format check (
  qr_code is null or (length(qr_code) between 1 and 64 and qr_code ~ '^[a-z0-9]([a-z0-9-]*[a-z0-9])?$')
);
create unique index tables_cafe_qr_code_key on public.tables (cafe_id, qr_code) where qr_code is not null;

-- Serialize every table writer, including config sync, within its cafe. Legacy IDs
-- and aliases share a namespace so resolving a printed code is unambiguous.
create function public.enforce_table_qr_namespace() returns trigger language plpgsql as $$
begin
  perform 1 from public.cafes where id = new.cafe_id for update;
  if exists (
    select 1 from public.tables t where t.cafe_id = new.cafe_id
      and (tg_op = 'INSERT' or t.id <> old.id)
      and (t.qr_code = new.id or (new.qr_code is not null and (t.id = new.qr_code or t.qr_code = new.qr_code)))
  ) then
    raise exception 'QR code is already used by another table in this cafe.' using errcode = '23505';
  end if;
  return new;
end;
$$;
create trigger tables_qr_namespace before insert or update of id, cafe_id, qr_code on public.tables
for each row execute function public.enforce_table_qr_namespace();
