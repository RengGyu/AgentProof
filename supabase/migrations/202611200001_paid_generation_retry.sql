-- Each generation attempt has its own charged or held amount in the existing ledger.
create table public.agentproof_paid_generation_attempts (
  call_id uuid primary key references public.agentproof_paid_budget_calls(call_id) on delete cascade,
  request_id uuid not null,
  attempt smallint not null check (attempt in (1,2)),
  stage text not null check (stage in ('analysis','writer')),
  settlement jsonb,
  retry_wait jsonb,
  unique(request_id,attempt)
);
alter table public.agentproof_paid_generation_attempts enable row level security;
revoke all on public.agentproof_paid_generation_attempts from public,anon,authenticated;

create function public.agentproof_paid_generation_budget(
  p_action text, p_run text, p_owner uuid, p_call uuid, p_reserve bigint default null,
  p_charge bigint default null, p_config jsonb default null, p_retry jsonb default null
) returns jsonb language plpgsql security definer set search_path=pg_catalog,public as $$
declare
  generation public.agentproof_paid_generation_attempts%rowtype;
  attempt_id uuid; attempt_no smallint; attempt_stage text;
  charge_state text; prior_charge bigint; result jsonb; metadata jsonb;
  invalid_request constant jsonb := '{"allowed":false,"reason":"invalid_request"}';
  duplicate constant jsonb := '{"allowed":false,"reason":"duplicate"}';
begin
  -- Use the money ledger's lock so linkage and accounting commit together.
  perform pg_advisory_xact_lock(20260922,300005000);
  if jsonb_typeof(p_retry) is distinct from 'object' then return invalid_request; end if;

  if p_action='reserve' then
    if not (p_retry ?& array['requestId','attempt','stage']) or
       coalesce(p_retry->>'requestId','') !~ '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$' or
       p_retry->'attempt' not in ('1'::jsonb,'2'::jsonb) or
       coalesce(p_retry->>'stage','') not in ('analysis','writer') then return invalid_request; end if;
    attempt_id=(p_retry->>'requestId')::uuid;
    attempt_no=(p_retry->>'attempt')::smallint;
    attempt_stage=p_retry->>'stage';
    if exists(select 1 from public.agentproof_paid_generation_attempts
        where request_id=attempt_id and attempt=attempt_no) then return duplicate; end if;
    if attempt_no=2 and not exists(
      select 1 from public.agentproof_paid_generation_attempts g
        join public.agentproof_paid_budget_calls c using(call_id)
        join public.agentproof_paid_budget_runs r using(run_key)
      where g.request_id=attempt_id and g.attempt=1 and g.stage=attempt_stage
        and r.run_key=p_run and r.owner_id=p_owner and c.state='unknown'
        and g.settlement->>'decision'='retry_planned' and g.retry_wait->>'outcome'='elapsed'
    ) then return duplicate; end if;
    result=public.agentproof_paid_budget('reserve',p_run,p_owner,p_call,p_reserve,null,p_config);
    if result->>'allowed'='true' then
      insert into public.agentproof_paid_generation_attempts(call_id,request_id,attempt,stage)
        values(p_call,attempt_id,attempt_no,attempt_stage);
    end if;
    return result;
  end if;

  select g.* into generation from public.agentproof_paid_generation_attempts g
    join public.agentproof_paid_budget_calls c using(call_id)
    join public.agentproof_paid_budget_runs r using(run_key)
    where g.call_id=p_call and r.run_key=p_run and r.owner_id=p_owner;
  if not found then return duplicate; end if;

  if p_action='settle' then
    if not (p_retry ?& array['decision','status','dispatched']) or
       coalesce(p_retry->>'decision','') not in ('processed','failed','retry_planned') or
       (p_retry->'status'<>'null'::jsonb and
          (jsonb_typeof(p_retry->'status') is distinct from 'number' or coalesce(p_retry->>'status','') !~ '^[1-5][0-9]{2}$')) or
       jsonb_typeof(p_retry->'dispatched') is distinct from 'boolean' or
       (p_retry->'dispatched'='false'::jsonb and
         (p_charge is distinct from 0 or p_retry->>'decision'<>'failed' or p_retry->'status'<>'null'::jsonb)) or
       (p_retry->>'decision'='retry_planned' and
         (generation.attempt<>1 or p_charge is not null or
          p_retry->'status' not in ('502'::jsonb,'503'::jsonb,'504'::jsonb))) then return invalid_request; end if;
    metadata=jsonb_build_object('decision',p_retry->'decision','status',p_retry->'status','dispatched',p_retry->'dispatched');
    select state,charged_milli_krw into charge_state,prior_charge
      from public.agentproof_paid_budget_calls where call_id=p_call;
    if generation.settlement is not null then
      if generation.settlement is distinct from metadata or prior_charge is distinct from p_charge then return duplicate; end if;
      return '{"allowed":true}';
    end if;
    if charge_state<>'pending' then return duplicate; end if;
    result=public.agentproof_paid_budget('settle',p_run,p_owner,p_call,null,p_charge,null);
    if result->>'allowed'='true' then
      update public.agentproof_paid_generation_attempts set settlement=metadata where call_id=p_call;
    end if;
    return result;
  end if;

  if p_action='retry_wait' then
    if generation.attempt<>1 or coalesce(generation.settlement->>'decision','')<>'retry_planned' or
       coalesce(p_retry->>'outcome','') not in ('elapsed','aborted') or
       jsonb_typeof(p_retry->'waitMs') is distinct from 'number' or
       coalesce(p_retry->>'waitMs','') !~ '^[0-9]{1,12}$' then return invalid_request; end if;
    metadata=jsonb_build_object('outcome',p_retry->'outcome','waitMs',p_retry->'waitMs');
    if generation.retry_wait is not null and generation.retry_wait is distinct from metadata then return duplicate; end if;
    update public.agentproof_paid_generation_attempts set retry_wait=metadata
      where call_id=p_call and retry_wait is null;
    return '{"allowed":true}';
  end if;
  return invalid_request;
end;
$$;
revoke all on function public.agentproof_paid_generation_budget(text,text,uuid,uuid,bigint,bigint,jsonb,jsonb) from public,anon,authenticated;
grant execute on function public.agentproof_paid_generation_budget(text,text,uuid,uuid,bigint,bigint,jsonb,jsonb) to service_role;
