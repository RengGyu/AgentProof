-- E99 prelaunch: atomic per-tenant usage reservation used by src/lib/usage-quota.ts
-- (tenant analysis limit and webhook quota). Same body as docs/github-app-webhook.md;
-- the table agentproof_usage_records already exists in production.
create or replace function agentproof_reserve_usage_quota(
  p_id text,
  p_tenant_id text,
  p_period text,
  p_feature text,
  p_idempotency_key_hash text,
  p_limit integer,
  p_created_at timestamptz,
  p_records_table text default 'agentproof_usage_records'
) returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_exists boolean;
  v_used integer;
begin
  if p_limit < 0 or p_limit > 1000000 then
    raise exception 'invalid quota limit';
  end if;

  if p_records_table !~ '^[a-zA-Z_][a-zA-Z0-9_]{0,62}$' then
    raise exception 'invalid records table';
  end if;

  perform pg_advisory_xact_lock(hashtextextended(p_tenant_id || ':' || p_period || ':' || p_feature, 0));

  execute format('select exists (select 1 from %I where id = $1)', p_records_table)
    into v_exists
    using p_id;

  execute format(
    'select count(*)::integer from %I where tenant_id = $1 and period = $2 and feature = $3',
    p_records_table
  )
    into v_used
    using p_tenant_id, p_period, p_feature;

  if v_exists then
    return jsonb_build_object('allowed', true, 'duplicate', true, 'used', v_used);
  end if;

  if v_used >= p_limit then
    return jsonb_build_object('allowed', false, 'reason', 'quota-exceeded', 'used', v_used);
  end if;

  execute format(
    'insert into %I (id, tenant_id, period, feature, idempotency_key_hash, created_at) values ($1, $2, $3, $4, $5, $6)',
    p_records_table
  )
    using p_id, p_tenant_id, p_period, p_feature, p_idempotency_key_hash, p_created_at;

  return jsonb_build_object('allowed', true, 'duplicate', false, 'used', v_used + 1);
end;
$$;

revoke execute on function public.agentproof_reserve_usage_quota(text, text, text, text, text, integer, timestamptz, text) from public, anon, authenticated;
grant execute on function public.agentproof_reserve_usage_quota(text, text, text, text, text, integer, timestamptz, text) to service_role;
