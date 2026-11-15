-- Apply after 202610180001_mobile_push.sql. Keep deployed migrations intact.
-- Devices carry tenant data; deliveries are erased by their existing device
-- FK's ON DELETE CASCADE. Purge devices before their member/session parents.
begin;

create or replace function public.agentproof_personal_deletion_tables()
returns text[] language sql immutable set search_path = '' as $$
 select array['agentproof_mobile_push_devices',
 'agentproof_concierge_feedback','agentproof_concierge_analysis_runs',
 'agentproof_saved_reports','agentproof_analysis_jobs','agentproof_mobile_handoff_codes',
 'agentproof_github_installation_claims','agentproof_github_onboarding_states',
 'agentproof_github_webhook_deliveries','agentproof_usage_records','agentproof_audit_events',
 'agentproof_billing_webhook_events','agentproof_billing_subscriptions',
 'agentproof_tenant_repository_grants','agentproof_concierge_github_sessions',
 'agentproof_github_installations',
 'agentproof_github_identities','agentproof_tenant_auth_sessions','agentproof_tenant_members']::text[];
$$;

-- Use the same lock, pending-deletion and late-write guard as other tenant
-- stores. Readiness still rejects unknown tables, absent stores and guards.
drop trigger if exists agentproof_personal_write_guard on public.agentproof_mobile_push_devices;
create trigger agentproof_personal_write_guard before insert or update on public.agentproof_mobile_push_devices
 for each row execute function public.agentproof_guard_personal_data_write();

revoke all on function public.agentproof_personal_deletion_tables() from public,anon,authenticated,service_role;
commit;
