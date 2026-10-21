create table public.table_qr_mappings (
  token uuid primary key,
  cafe_id uuid not null,
  table_id text not null,
  created_at timestamptz not null default now(),
  foreign key (cafe_id, table_id) references public.tables(cafe_id, id)
);
create index table_qr_mappings_table_idx on public.table_qr_mappings(cafe_id, table_id);
insert into public.table_qr_mappings(token,cafe_id,table_id)
select qr_token,cafe_id,id from public.tables;

create function public.register_primary_table_qr() returns trigger language plpgsql as $$
begin
  insert into public.table_qr_mappings(token,cafe_id,table_id)
  values(new.qr_token,new.cafe_id,new.id)
  on conflict(token) do nothing;
  if not exists(select 1 from public.table_qr_mappings
    where token=new.qr_token and cafe_id=new.cafe_id and table_id=new.id) then
    raise exception 'QR hash already mapped to another table.' using errcode='23505';
  end if;
  return new;
end;
$$;
create trigger tables_register_primary_qr after insert or update of qr_token on public.tables
for each row execute function public.register_primary_table_qr();
