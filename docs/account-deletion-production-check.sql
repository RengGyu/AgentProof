-- Read-only production migration inspection. Prepared 2026-11-16.
-- Run sections 1-4 in Supabase SQL Editor for the intended Production project.
-- This file contains no application-row reads, DDL or DML. Never replace it
-- with delete/continue/finish RPC calls, even as SELECTs: those mutate data.
-- Production migration state remains UNKNOWN until the owner executes and
-- reviews these results. No migration is applied by this file.

-- 1. Required table presence. Optional legacy/billing tables may be absent
-- unless enabled by actual deployment configuration.
with expected(table_name, required) as (values
 ('agentproof_tenants',true),('agentproof_tenant_members',true),
 ('agentproof_github_identities',true),('agentproof_tenant_auth_sessions',true),
 ('agentproof_tenant_deletion_state',true),('agentproof_saved_reports',true),
 ('agentproof_analysis_jobs',true),('agentproof_tenant_repository_grants',true),
 ('agentproof_github_installations',true),('agentproof_github_installation_claims',true),
 ('agentproof_github_onboarding_states',true),('agentproof_github_webhook_deliveries',true),
 ('agentproof_usage_records',true),('agentproof_audit_events',true),
 ('agentproof_concierge_analysis_runs',true),('agentproof_concierge_feedback',true),
 ('agentproof_mobile_handoff_codes',true),('agentproof_mobile_push_devices',true),
 ('agentproof_report_feedback',true),
 ('agentproof_mobile_push_deliveries',true),('agentproof_personal_deletion_receipts',true),
 ('agentproof_concierge_github_sessions',false),('agentproof_billing_subscriptions',false),
 ('agentproof_billing_webhook_events',false)
)
select e.table_name,e.required,c.oid is not null as installed,c.relrowsecurity as rls_enabled
from expected e left join pg_class c on c.oid=to_regclass('public.'||e.table_name)
order by e.table_name;

-- 2. Deletion/push/session columns: compare with checked-in migrations,
-- especially self_service/required_tables and token/session/FK identity.
select table_name,column_name,data_type,is_nullable,column_default
from information_schema.columns
where table_schema='public' and table_name in (
 'agentproof_tenant_deletion_state','agentproof_personal_deletion_receipts',
 'agentproof_tenant_auth_sessions','agentproof_mobile_handoff_codes',
 'agentproof_mobile_push_devices','agentproof_mobile_push_deliveries',
 'agentproof_report_feedback')
order by table_name,ordinal_position;

-- 3. Exact function signatures and installed definitions. Compare against
-- 202609300001_self_service_account_deletion.sql,
-- 202610180001_mobile_push.sql, 202611150001_account_deletion_mobile_push.sql
-- and 202612040001_report_feedback.sql. The latest deletion_tables definition
-- must include push devices and report feedback; readiness
-- must reject unhandled tenant tables, missing required stores and guards.
with expected(signature) as (values
 ('public.agentproof_personal_deletion_tables()'),
 ('public.agentproof_personal_deletion_ready(text[])'),
 ('public.agentproof_guard_personal_account()'),
 ('public.agentproof_guard_personal_data_write()'),
 ('public.agentproof_delete_personal_account(text,text,text,text[])'),
 ('public.agentproof_finish_personal_deletion(text)'),
 ('public.agentproof_continue_personal_deletions()'),
 ('public.agentproof_github_personal_account(text)'),
 ('public.agentproof_mobile_push_device(text,uuid,text,text,text,text)'),
 ('public.agentproof_mobile_push_current(uuid,text,text,bigint)'),
 ('public.agentproof_mobile_push_session_revoked()'),
 ('public.agentproof_record_report_feedback(text,text,text,text,text,text,text)')
)
select e.signature,p.oid is not null as installed,p.prosecdef as security_definer,
 p.provolatile,pg_get_functiondef(p.oid) as definition
from expected e left join pg_proc p on p.oid=to_regprocedure(e.signature)
order by e.signature;

-- 4. Enabled guard/session-revocation triggers and cascade FK definitions.
-- Expect root personal_account_guard; personal_write_guard on every present
-- tenant purge target (including push devices); session_revoked trigger on
-- auth sessions. tgenabled must be O, not D. Inspect trigger/function identity.
select c.relname as table_name,t.tgname,t.tgenabled,
 p.proname as function_name,pg_get_triggerdef(t.oid) as definition
from pg_trigger t join pg_class c on c.oid=t.tgrelid
join pg_namespace n on n.oid=c.relnamespace join pg_proc p on p.oid=t.tgfoid
where n.nspname='public' and not t.tgisinternal
 and (t.tgname in ('agentproof_personal_write_guard','agentproof_personal_account_guard',
 'agentproof_mobile_push_session_revoked') or c.relname in ('agentproof_mobile_push_devices','agentproof_report_feedback'))
order by c.relname,t.tgname;

select child.relname as child_table,parent.relname as parent_table,
 con.conname,con.confdeltype,pg_get_constraintdef(con.oid) as definition
from pg_constraint con join pg_class child on child.oid=con.conrelid
join pg_class parent on parent.oid=con.confrelid join pg_namespace n on n.oid=child.relnamespace
where con.contype='f' and n.nspname='public'
 and child.relname in ('agentproof_mobile_push_devices','agentproof_mobile_push_deliveries','agentproof_report_feedback')
order by child.relname,con.conname;

-- 5. Run only after section 3 confirms both signatures exist and its definitions
-- match the checked-in read-only functions. ready=true checks database schema,
-- not environment URL/key parity, cron delivery, actual deletion or provider
-- erasure. If billing is configured, pass its names in p_required as well.
select public.agentproof_personal_deletion_tables() as purge_targets;
select public.agentproof_personal_deletion_ready(array[
 'agentproof_tenants','agentproof_tenant_members','agentproof_github_identities',
 'agentproof_tenant_auth_sessions','agentproof_tenant_deletion_state',
 'agentproof_saved_reports','agentproof_analysis_jobs','agentproof_tenant_repository_grants',
 'agentproof_github_installations','agentproof_github_installation_claims',
 'agentproof_github_onboarding_states','agentproof_github_webhook_deliveries',
 'agentproof_usage_records','agentproof_audit_events','agentproof_concierge_analysis_runs',
 'agentproof_concierge_feedback','agentproof_mobile_handoff_codes','agentproof_mobile_push_devices',
 'agentproof_report_feedback'
]::text[]) as required_schema_ready;
