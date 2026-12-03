-- Apply after 202611150001_account_deletion_mobile_push.sql.
-- A user's "this result is wrong" note on one report row. No source code, PR
-- text or report content is copied here; the memo is the user's own words.
-- Rows are erased with the account (explicit purge list below) and with the
-- member (FK). Table, purge list and write guard must land together: a tenant
-- table outside the purge list makes account deletion refuse to start.
begin;

create table public.agentproof_report_feedback (
 id uuid primary key default gen_random_uuid(),
 tenant_id text not null,
 member_id text not null,
 report_id text not null check(char_length(report_id) between 1 and 200),
 row_id text not null check(char_length(row_id) between 1 and 200),
 shown_verdict text not null check(shown_verdict in ('supports','core_supported','contradicts','intent_conflict','unknown')),
 category text not null check(category in ('verdict_wrong','explanation_wrong','missing','other')),
 memo text check(char_length(memo) between 1 and 500),
 created_at timestamptz not null default now(),
 foreign key(tenant_id,member_id) references public.agentproof_tenant_members(tenant_id,member_id) on delete cascade
);
create index agentproof_report_feedback_created_idx on public.agentproof_report_feedback(created_at desc);
create index agentproof_report_feedback_member_idx on public.agentproof_report_feedback(tenant_id,member_id,created_at);
alter table public.agentproof_report_feedback enable row level security;
revoke all on public.agentproof_report_feedback from public,anon,authenticated,service_role;

create or replace function public.agentproof_personal_deletion_tables()
returns text[] language sql immutable set search_path = '' as $$
 select array['agentproof_report_feedback','agentproof_mobile_push_devices',
 'agentproof_concierge_feedback','agentproof_concierge_analysis_runs',
 'agentproof_saved_reports','agentproof_analysis_jobs','agentproof_mobile_handoff_codes',
 'agentproof_github_installation_claims','agentproof_github_onboarding_states',
 'agentproof_github_webhook_deliveries','agentproof_usage_records','agentproof_audit_events',
 'agentproof_billing_webhook_events','agentproof_billing_subscriptions',
 'agentproof_tenant_repository_grants','agentproof_concierge_github_sessions',
 'agentproof_github_installations',
 'agentproof_github_identities','agentproof_tenant_auth_sessions','agentproof_tenant_members']::text[];
$$;
revoke all on function public.agentproof_personal_deletion_tables() from public,anon,authenticated,service_role;

create trigger agentproof_personal_write_guard before insert or update on public.agentproof_report_feedback
 for each row execute function public.agentproof_guard_personal_data_write();

-- The only write path. The report must belong to the caller's own workspace.
create function public.agentproof_record_report_feedback(p_tenant text,p_member text,p_report text,p_row text,
 p_verdict text,p_category text,p_memo text default null)
returns text language plpgsql security definer set search_path = '' as $$
begin
 if not exists(select 1 from public.agentproof_tenant_members m join public.agentproof_tenants t on t.tenant_id=m.tenant_id
   where m.tenant_id=p_tenant and m.member_id=p_member and m.status='active' and t.status in ('active','trialing')) then
   raise exception 'report_feedback_member_invalid';
 end if;
 if not exists(select 1 from public.agentproof_saved_reports r where r.id=p_report and r.tenant_id=p_tenant) then
   raise exception 'report_feedback_report_invalid';
 end if;
 perform pg_advisory_xact_lock(hashtextextended('report-feedback:'||p_tenant||':'||p_member,0));
 if (select count(*) from public.agentproof_report_feedback where tenant_id=p_tenant and member_id=p_member
   and created_at>clock_timestamp()-interval '24 hours')>=100 then return 'limited'; end if;
 insert into public.agentproof_report_feedback(tenant_id,member_id,report_id,row_id,shown_verdict,category,memo)
 values(p_tenant,p_member,p_report,p_row,p_verdict,p_category,p_memo);
 return 'saved';
end;
$$;
revoke all on function public.agentproof_record_report_feedback(text,text,text,text,text,text,text) from public,anon,authenticated;
grant execute on function public.agentproof_record_report_feedback(text,text,text,text,text,text,text) to service_role;
commit;
