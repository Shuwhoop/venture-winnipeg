-- READ-ONLY. Lists what the live database actually has, so it can be compared
-- with supabase/migrations. Paste into the Supabase SQL Editor, run, and send
-- the result (Export > CSV, or copy the table). Changes nothing.

select 'table' as kind, table_name as name, count(*)::text as detail
from information_schema.columns
where table_schema = 'public'
group by table_name

union all
select 'function', routine_name, string_agg(distinct data_type, ',')
from information_schema.routines
where routine_schema = 'public'
  and routine_name not like 'st\_%'
  and routine_name not like '\_st\_%'
  and routine_name not like 'postgis%'
group by routine_name

union all
select 'bucket', id, (case when public then 'public' else 'private' end)
  || ' ' || coalesce(file_size_limit::text, 'no-limit')
from storage.buckets

union all
select 'policy', tablename || '.' || policyname, cmd
from pg_policies
where schemaname = 'public'

union all
select 'migration-record', version, coalesce(name, '')
from supabase_migrations.schema_migrations

order by 1, 2;
