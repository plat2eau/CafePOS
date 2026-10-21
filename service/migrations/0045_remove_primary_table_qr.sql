-- Existing tokens remain ordinary mappings in table_qr_mappings.
drop trigger tables_register_primary_qr on public.tables;
drop function public.register_primary_table_qr();
alter table public.tables drop column qr_token;
