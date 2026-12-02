-- DiffEvidence / AgentProof @ 17fb77fe. Read-only candidate. No live run.
-- Execute this preflight SELECT by itself. Continue only if history_relation is non-null.
SELECT to_regclass('supabase_migrations.schema_migrations') AS history_relation;

-- Execute this SELECT/CTE separately against the verified target if the relation exists.
BEGIN TRANSACTION READ ONLY;
WITH local_migrations(version, filename) AS (
  VALUES
    ('202607120001', '202607120001_github_installation_single_tenant.sql'),
    ('202607120002', '202607120002_github_installation_claims.sql'),
    ('202607140001', '202607140001_concierge_private_beta.sql'),
    ('202607160001', '202607160001_tenant_deletion_state.sql'),
    ('202608030001', '202608030001_public_github_oauth_beta.sql'),
    ('202608040000', '202608040000_saved_reports_tenant_access_baseline.sql'),
    ('202608040001', '202608040001_saved_reports_stale_metadata.sql'),
    ('202608040002', '202608040002_tenant_auth_session_insert_grant.sql'),
    ('202608040003', '202608040003_personal_installation_owner_claim.sql'),
    ('202608040004', '202608040004_tenant_deletion_state_service_role_select.sql'),
    ('202608050001', '202608050001_github_webhook_delivery_tenant_scope.sql'),
    ('202608060001', '202608060001_audit_events.sql'),
    ('202608070001', '202608070001_repository_llm_analysis_mode.sql'),
    ('202608090001', '202608090001_saved_reports_same_head_upsert.sql'),
    ('202608090002', '202608090002_analysis_jobs_openai_background.sql'),
    ('202608100001', '202608100001_analysis_jobs_openai_webhook.sql'),
    ('202608100002', '202608100002_analysis_jobs_openai_semantic_retry.sql'),
    ('202608110001', '202608110001_analysis_jobs_canonical_recovery.sql'),
    ('202608120001', '202608120001_hybrid_planner_pilot.sql'),
    ('202609220001', '202609220001_paid_analysis_budget.sql'),
    ('202609240001', '202609240001_github_session_credentials.sql'),
    ('202609240002', '202609240002_private_analysis_consent.sql'),
    ('202609250001', '202609250001_automatic_analysis_once_per_head.sql'),
    ('202609290001', '202609290001_mobile_handoff_codes.sql'),
    ('202609290002', '202609290002_mobile_session_source.sql'),
    ('202609300001', '202609300001_self_service_account_deletion.sql'),
    ('202610010001', '202610010001_retained_pr_report_versions.sql'),
    ('202610020001', '202610020001_account_inbox_dismissal.sql'),
    ('202610150001', '202610150001_repository_report_language.sql'),
    ('202610180001', '202610180001_mobile_push.sql'),
    ('202610210001', '202610210001_workspace_analysis_queue.sql'),
    ('202611150001', '202611150001_account_deletion_mobile_push.sql')
),
remote_history AS (
  SELECT version
  FROM supabase_migrations.schema_migrations
)
SELECT
  COALESCE(local_migrations.version, remote_history.version) AS version,
  local_migrations.filename,
  CASE
    WHEN local_migrations.version IS NULL THEN 'remote_only'
    WHEN remote_history.version IS NULL THEN 'missing_history'
    ELSE 'recorded'
  END AS history_status
FROM local_migrations
FULL OUTER JOIN remote_history ON local_migrations.version = remote_history.version
ORDER BY COALESCE(local_migrations.version, remote_history.version);
ROLLBACK;
