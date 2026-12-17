-- Removes everything partner-merge-fixture.sql and the scenario created for the synthetic unit. Variable: mst.
\set ON_ERROR_STOP on
\encoding UTF8
begin;
select set_config('cleanup.mst', :'mst', false);
do $$
declare r record; n bigint; moved bigint; pass int := 0; last_err text;
begin
  if current_database() <> 'trustbook_agent_test' then raise exception 'wrong database %', current_database(); end if;
  loop
    pass := pass + 1; moved := 0;
    for r in select c.table_schema s, c.table_name t, c.column_name col
             from information_schema.columns c join information_schema.tables x
               on x.table_schema = c.table_schema and x.table_name = c.table_name and x.table_type = 'BASE TABLE'
             where c.column_name in ('mst', 'tax_code') and c.table_schema not in ('pg_catalog', 'information_schema')
    loop
      begin
        execute format('delete from %I.%I where %I::text = %L', r.s, r.t, r.col, current_setting('cleanup.mst'));
        get diagnostics n = row_count; moved := moved + n;
      exception when others then last_err := r.s || '.' || r.t || ': ' || sqlerrm;
      end;
    end loop;
    begin
      delete from public.k_users where username in ('e2e_pm_manager', 'e2e_pm_accountant');
      get diagnostics n = row_count; moved := moved + n;
    exception when others then last_err := 'k_users: ' || sqlerrm;
    end;
    exit when moved = 0 or pass > 20;
  end loop;
  for r in select c.table_schema s, c.table_name t, c.column_name col
           from information_schema.columns c join information_schema.tables x
             on x.table_schema = c.table_schema and x.table_name = c.table_name and x.table_type = 'BASE TABLE'
           where c.column_name in ('mst', 'tax_code') and c.table_schema not in ('pg_catalog', 'information_schema')
  loop
    execute format('select count(*) from %I.%I where %I::text = %L', r.s, r.t, r.col, current_setting('cleanup.mst')) into n;
    if n > 0 then raise exception '% rows left in %.%; last error: %', n, r.s, r.t, last_err; end if;
  end loop;
end $$;
commit;
