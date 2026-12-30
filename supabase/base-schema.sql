-- Base tables created before the first file in supabase/migrations.
-- Apply this file once to an empty database, then apply supabase/migrations in name order.
-- Every table is reached only from the server with the service role, so none has a client policy.

-- table: agentproof_github_installations
create table if not exists agentproof_github_installations (
  tenant_id text not null,
  installation_id bigint not null,
  account_id bigint,
  account_login text,
  account_type text,
  status text not null check (status in ('active', 'suspended', 'deleted')),
  created_at timestamptz not null,
  updated_at timestamptz not null,
  suspended_at timestamptz,
  deleted_at timestamptz,
  primary key (tenant_id, installation_id)
);

create unique index if not exists agentproof_github_installations_installation_idx
  on agentproof_github_installations (installation_id);

create index if not exists agentproof_github_installations_tenant_idx
  on agentproof_github_installations (tenant_id);

alter table agentproof_github_installations enable row level security;

-- table: agentproof_github_onboarding_states
create table if not exists agentproof_github_onboarding_states (
  id text primary key,
  kind text not null check (kind in ('install', 'activation')),
  token_hash text not null,
  tenant_id text not null,
  nonce_hash text,
  installation_id bigint,
  expires_at timestamptz not null,
  created_at timestamptz not null,
  used_at timestamptz
);

create unique index if not exists agentproof_github_onboarding_states_token_idx
  on agentproof_github_onboarding_states (kind, token_hash);

create index if not exists agentproof_github_onboarding_states_expiry_idx
  on agentproof_github_onboarding_states (expires_at);

alter table agentproof_github_onboarding_states enable row level security;

-- table: agentproof_analysis_jobs
create table if not exists agentproof_analysis_jobs (
  id text primary key,
  status text not null check (status in ('queued', 'processing', 'completed', 'failed_retryable', 'failed_terminal')),
  tenant_id text,
  idempotency_key_hash text not null,
  delivery_id text,
  event text not null,
  action text,
  installation_id bigint not null,
  repository_id bigint,
  repository_full_name text not null,
  pull_request_number integer not null,
  pull_request_url text not null,
  head_sha text not null,
  save_report boolean not null default false,
  comment boolean not null default false,
  slack_summary boolean not null default false,
  attempts integer not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  run_after timestamptz not null default now(),
  locked_at timestamptz,
  completed_at timestamptz,
  error_code text,
  error_summary text,
  result_summary jsonb,
  claim_generation text,
  provider_response_id text,
  provider_status text check (provider_status is null or provider_status in ('submitting', 'queued', 'in_progress')),
  provider_poll_attempts integer not null default 0 check (provider_poll_attempts between 0 and 100),
  provider_submitted_at timestamptz,
  provider_expires_at timestamptz
);

create index if not exists agentproof_analysis_jobs_status_run_after_idx
  on agentproof_analysis_jobs (status, run_after);

create index if not exists agentproof_analysis_jobs_tenant_created_idx
  on agentproof_analysis_jobs (tenant_id, created_at desc);

create index if not exists agentproof_analysis_jobs_status_updated_idx
  on agentproof_analysis_jobs (status, updated_at);

-- table: agentproof_usage_records
create table if not exists agentproof_usage_records (
  id text primary key,
  tenant_id text not null,
  period text not null,
  feature text not null check (feature in ('github_app_analysis')),
  idempotency_key_hash text not null,
  created_at timestamptz not null
);

create index if not exists agentproof_usage_records_tenant_period_feature_idx
  on agentproof_usage_records (tenant_id, period, feature);

create unique index if not exists agentproof_usage_records_unique_delivery_idx
  on agentproof_usage_records (tenant_id, period, feature, idempotency_key_hash);

alter table agentproof_usage_records enable row level security;

-- table: agentproof_github_webhook_deliveries
create table if not exists agentproof_github_webhook_deliveries (
  id text primary key,
  tenant_id text,
  status text not null check (status in ('processing', 'completed', 'failed_retryable')),
  event text not null,
  delivery_id text not null,
  installation_id bigint not null,
  repository_full_name text not null,
  pull_request_number integer not null,
  head_sha text not null,
  action text not null,
  result_summary jsonb,
  error_code text,
  error_summary text,
  created_at timestamptz not null,
  updated_at timestamptz not null,
  expires_at timestamptz not null
);

create index if not exists agentproof_github_webhook_deliveries_expires_at_idx
  on agentproof_github_webhook_deliveries (expires_at);

create index if not exists agentproof_github_webhook_deliveries_tenant_expires_idx
  on agentproof_github_webhook_deliveries (tenant_id, expires_at);

alter table agentproof_github_webhook_deliveries enable row level security;

-- table: agentproof_saved_reports
create table if not exists agentproof_saved_reports (
  id text primary key,
  report jsonb not null,
  tenant_id text,
  access_token_hash text,
  created_at timestamptz not null,
  expires_at timestamptz not null
);

create index if not exists agentproof_saved_reports_expires_at_idx
  on agentproof_saved_reports (expires_at);

create index if not exists agentproof_saved_reports_tenant_id_idx
  on agentproof_saved_reports (tenant_id);

create index if not exists agentproof_saved_reports_access_token_hash_idx
  on agentproof_saved_reports (access_token_hash);

alter table agentproof_saved_reports enable row level security;
