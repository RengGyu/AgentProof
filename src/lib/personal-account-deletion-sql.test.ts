import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import { readFileSync, readdirSync } from "node:fs";
import { personalDeletionStore } from "./personal-deletion-store";
const modulePath = process.env.AGENTPROOF_TEST_PGLITE_MODULE;
type DB = { exec(sql: string): Promise<unknown>; query(sql: string, args?: unknown[]): Promise<{ rows: Record<string, any>[] }>; close(): Promise<void> };
let db: DB;
const call = async (action = "delete", token = "a".repeat(64), source = "github") => (await db.query("select public.agentproof_delete_personal_account($1,$2,$3) as result", [token, source, action])).rows[0].result;
describe.skipIf(!modulePath)("personal account deletion database boundary", () => {
  beforeAll(async () => {
    const { PGlite } = await import(/* @vite-ignore */ modulePath!);
    db = new PGlite();
    await db.exec("create role anon; create role authenticated; create role service_role;");
    await db.exec(readFileSync("supabase/migrations/202608030001_public_github_oauth_beta.sql", "utf8"));
    await db.exec(readFileSync("supabase/migrations/202607160001_tenant_deletion_state.sql", "utf8"));
    await db.exec(`alter table agentproof_tenant_auth_sessions add column auth_source text default 'github', add column github_access_ciphertext text, add column github_refresh_ciphertext text;
      create table agentproof_saved_reports(id text primary key,tenant_id text,report jsonb);
      create table agentproof_analysis_jobs(id text primary key,tenant_id text,status text,locked_at timestamptz,updated_at timestamptz,created_at timestamptz,provider_expires_at timestamptz);
      create table agentproof_github_installations(tenant_id text,installation_id bigint,primary key(tenant_id,installation_id));
      create table agentproof_concierge_github_sessions(token_hash text primary key,tenant_id text,member_id text,installation_id bigint,
        foreign key(tenant_id,installation_id) references agentproof_github_installations,
        foreign key(tenant_id,member_id) references agentproof_tenant_members);
      create table agentproof_tenant_repository_grants(tenant_id text,installation_id bigint,foreign key(tenant_id,installation_id) references agentproof_github_installations);
      create table agentproof_mobile_handoff_codes(tenant_id text,member_id text);
      create table agentproof_billing_subscriptions(tenant_id text);
      create table agentproof_billing_webhook_events(tenant_id text);
      create table agentproof_concierge_feedback(tenant_id text);
      create table agentproof_concierge_analysis_runs(tenant_id text);
      create table agentproof_github_installation_claims(tenant_id text);
      create table agentproof_github_onboarding_states(tenant_id text);
      create table agentproof_github_webhook_deliveries(tenant_id text);`);
    await db.exec(readFileSync("supabase/migrations/202609220001_paid_analysis_budget.sql", "utf8"));
    await db.exec(readFileSync("supabase/migrations/202609300001_self_service_account_deletion.sql", "utf8"));
  });
  beforeEach(async () => {
    await db.exec(`truncate agentproof_personal_deletion_receipts,agentproof_paid_budget_calls,agentproof_paid_budget_runs,agentproof_tenant_deletion_state,agentproof_tenants cascade;
      truncate agentproof_saved_reports,agentproof_analysis_jobs,agentproof_github_installations,agentproof_tenant_repository_grants,agentproof_mobile_handoff_codes,agentproof_usage_records,agentproof_audit_events,agentproof_billing_subscriptions,agentproof_billing_webhook_events cascade;
      insert into agentproof_tenants(tenant_id,name,status,plan) values ('gh_123','Personal','active','beta'),('gh_456','Other','active','beta');
      insert into agentproof_tenant_members values ('gh_123','github:123','owner','active',now()),('gh_456','github:456','owner','active',now());
      insert into agentproof_github_identities values ('123','gh_123','github:123',now()),('456','gh_456','github:456',now());
      insert into agentproof_tenant_auth_sessions(id,token_hash,tenant_id,member_id,created_at,expires_at,auth_source) values ('session1',repeat('a',64),'gh_123','github:123',now(),now()+interval '1 day','github');
      insert into agentproof_saved_reports values ('report1','gh_123','{}'),('report2','gh_456','{}');
      insert into agentproof_github_installations values ('gh_123',123),('gh_456',456);
      insert into agentproof_concierge_github_sessions values (repeat('d',64),'gh_123','github:123',123);
      insert into agentproof_tenant_repository_grants values ('gh_123',123),('gh_456',456);
      insert into agentproof_usage_records(id,tenant_id,period,feature,idempotency_key_hash,created_at)
        values ('usage1','gh_123','2026-09','github_app_analysis',repeat('e',64),now());
      insert into agentproof_audit_events(id,created_at,actor,action,result,tenant_id)
        values ('audit1',now(),'system','test','completed','gh_123');
      insert into agentproof_mobile_handoff_codes values ('gh_123','github:123');`);
  });
  afterAll(async () => db?.close());
  it("purges live personal data and identity/session mappings, preserving another account", async () => {
    expect(await call("status")).toMatchObject({ status: "ready" });
    expect(await call()).toMatchObject({ status: "completed" });
    for (const table of ["tenants", "tenant_members", "github_identities", "tenant_auth_sessions", "saved_reports", "github_installations", "concierge_github_sessions", "tenant_repository_grants", "usage_records", "audit_events", "mobile_handoff_codes", "tenant_deletion_state"]) {
      expect((await db.query(`select count(*)::int as n from agentproof_${table} where tenant_id='gh_123'`)).rows[0].n).toBe(0);
    }
    expect((await db.query("select count(*)::int as n from agentproof_saved_reports where tenant_id='gh_456'")).rows[0].n).toBe(1);
    expect(await call()).toMatchObject({ status: "completed" });
    await expect(db.exec("insert into agentproof_saved_reports values ('late','gh_123','{}')")).rejects.toThrow();
  });
  it("rejects unauthorized, wrong-source and shared-workspace deletion", async () => {
    expect(await call("delete", "z".repeat(64))).toMatchObject({ status: "unauthorized" });
    expect(await call("delete", "a".repeat(64), "mobile")).toMatchObject({ status: "unauthorized" });
    await db.exec("insert into agentproof_tenant_members values ('gh_123','other_member','member','disabled',now())");
    expect(await call()).toMatchObject({ status: "shared_workspace" });
    expect((await db.query("select status from agentproof_tenants where tenant_id='gh_123'")).rows[0].status).toBe("active");
  });
  it("blocks writes and old-session data access while an in-flight job drains, then retries automatically", async () => {
    await db.exec("insert into agentproof_analysis_jobs values ('job','gh_123','processing',now(),now(),now(),null)");
    expect(await call()).toMatchObject({ status: "pending" });
    expect((await db.query("select status from agentproof_tenants where tenant_id='gh_123'")).rows[0].status).toBe("suspended");
    await expect(db.exec("insert into agentproof_saved_reports values ('late','gh_123','{}')")).rejects.toThrow();
    await expect(db.exec("insert into agentproof_tenant_members values ('gh_123','late','member','active',now())")).rejects.toThrow();
    await expect(db.exec("update agentproof_tenants set status='active' where tenant_id='gh_123'")).rejects.toThrow();
    await db.exec("insert into agentproof_tenant_auth_sessions(id,token_hash,tenant_id,member_id,created_at,expires_at,auth_source) values ('resume',repeat('b',64),'gh_123','github:123',now(),now()+interval '1 day','mobile')");
    expect(await call("status", "b".repeat(64), "mobile")).toMatchObject({ status: "pending" });
    await db.exec("delete from agentproof_analysis_jobs where id='job'");
    await db.query("select public.agentproof_continue_personal_deletions()");
    expect(await call()).toMatchObject({ status: "completed" });
  });
  it("rolls back all purges on a store failure and succeeds on retry without operator deletion", async () => {
    await db.exec("create table deletion_test_dependency(report_id text references agentproof_saved_reports(id)); insert into deletion_test_dependency values ('report1')");
    expect(await call()).toMatchObject({ status: "pending", reason: "retry_required" });
    expect((await db.query("select count(*)::int as n from agentproof_tenant_repository_grants where tenant_id='gh_123'")).rows[0].n).toBe(1);
    await db.exec("drop table deletion_test_dependency");
    expect(await call()).toMatchObject({ status: "completed" });
  });
  it("re-login creates a fresh account and never returns removed report data", async () => {
    expect(await call()).toMatchObject({ status: "completed" });
    const a = (await db.query("select * from public.agentproof_github_personal_account('123')")).rows[0];
    const b = (await db.query("select * from public.agentproof_github_personal_account('123')")).rows[0];
    expect(a.tenant_id).not.toBe("gh_123");
    expect(b.tenant_id).toBe(a.tenant_id);
    expect((await db.query("select count(*)::int as n from agentproof_saved_reports where tenant_id=$1", [a.tenant_id])).rows[0].n).toBe(0);
  });
  it("refuses unknown tenant stores, disabled write guards, and missing stores without starting deletion", async () => {
    await db.exec("create table agentproof_unhandled(tenant_id text)");
    expect(await call()).toMatchObject({ status: "unavailable" });
    await db.exec("drop table agentproof_unhandled; alter table agentproof_saved_reports disable trigger agentproof_personal_write_guard");
    expect(await call()).toMatchObject({ status: "unavailable" });
    await db.exec("alter table agentproof_saved_reports enable trigger agentproof_personal_write_guard; alter table agentproof_concierge_feedback rename to missing_feedback");
    expect(await call()).toMatchObject({ status: "unavailable" });
    await db.exec("alter table missing_feedback rename to agentproof_concierge_feedback");
    expect((await db.query("select status from agentproof_tenants where tenant_id='gh_123'")).rows[0].status).toBe("active");
  });
  it("expires receipts and bounds the unlinked cost ledger while preserving recent spend", async () => {
    expect(await call()).toMatchObject({ status: "completed" });
    await db.exec(`update agentproof_personal_deletion_receipts set expires_at=now()-interval '1 hour';
      insert into agentproof_paid_budget_months(period,time_zone) values ('old','UTC'),('recent','UTC') on conflict do nothing;
      insert into agentproof_paid_budget_runs(run_key,owner_id,period,config,created_at) values ('old','00000000-0000-0000-0000-000000000001','old','{}',now()-interval '91 days'),('recent','00000000-0000-0000-0000-000000000002','recent','{}',now());
      insert into agentproof_paid_budget_calls(call_id,run_key,period,reserved_milli_krw,created_at) values ('00000000-0000-0000-0000-000000000001','old','old',10,now()-interval '91 days'),('00000000-0000-0000-0000-000000000002','recent','recent',10,now());`);
    expect(await call()).toMatchObject({ status: "unauthorized" });
    await db.query("select agentproof_continue_personal_deletions()");
    expect((await db.query("select count(*)::int n from agentproof_personal_deletion_receipts")).rows[0].n).toBe(0);
    expect((await db.query("select run_key from agentproof_paid_budget_runs")).rows).toEqual([{run_key:"recent"}]);
    expect((await db.query("select run_key from agentproof_paid_budget_calls")).rows).toEqual([{run_key:"recent"}]);
  });
  it("rejects expired and revoked sessions", async () => {
    await db.exec("update agentproof_tenant_auth_sessions set expires_at=now()-interval '1 second'");
    expect(await call()).toMatchObject({status:"unauthorized"});
    await db.exec("update agentproof_tenant_auth_sessions set expires_at=now()+interval '1 day',revoked_at=now()");
    expect(await call()).toMatchObject({status:"unauthorized"});
  });
  it("retries later requests even when the first 100 keep draining", async () => {
    await db.exec(`insert into agentproof_tenants(tenant_id,name,status,plan)
      select 'acct_retry_'||n,'Retry','suspended','beta' from generate_series(1,101) n;
      insert into agentproof_analysis_jobs(id,tenant_id,status,provider_expires_at)
      select 'retry_job_'||n,'acct_retry_'||n,'processing',now()+interval '1 day' from generate_series(1,100) n;
      insert into agentproof_tenant_deletion_state(tenant_id,status,self_service,started_at,updated_at,required_tables)
      select 'acct_retry_'||n,'active',true,case when n<=100 then now()-interval '2 days' else now()-interval '1 day' end,
        case when n<=100 then now()-interval '1 day' else now() end,
        array[]::text[] from generate_series(1,101) n;`);
    expect((await db.query("select agentproof_continue_personal_deletions() as result")).rows[0].result).toEqual({completed:0,pending:100});
    expect((await db.query("select agentproof_continue_personal_deletions() as result")).rows[0].result.completed).toBe(1);
    expect((await db.query("select count(*)::int as n from agentproof_tenants where tenant_id='acct_retry_101'")).rows[0].n).toBe(0);
  });
  it("does not grant browser roles execution of deletion or signup RPCs", async () => {
    await db.exec("set role anon");
    await expect(call()).rejects.toThrow();
    await expect(db.query("select * from public.agentproof_github_personal_account('123')")).rejects.toThrow();
    await db.exec("reset role");
  });
  it("gives the server role access to newly provisioned usage and audit stores", async () => {
    const rows = (await db.query("select has_table_privilege('service_role','public.agentproof_usage_records','SELECT') as usage, has_table_privilege('service_role','public.agentproof_audit_events','INSERT') as audit")).rows;
    expect(rows[0]).toEqual({ usage: true, audit: true });
  });
});

describe.skipIf(!modulePath)("personal deletion with repository schemas", () => {
  let actual: DB;
  let tenantTables: string[];
  beforeAll(async () => {
    const { PGlite } = await import(/* @vite-ignore */ modulePath!);
    const { pgcrypto } = await import(/* @vite-ignore */ modulePath!.replace(/index\.js$/, "contrib/pgcrypto.js"));
    actual = new PGlite({ extensions: { pgcrypto } });
    await actual.exec("create role anon; create role authenticated; create role service_role; create schema extensions;");
    await actual.exec(readFileSync("supabase/migrations/202608030001_public_github_oauth_beta.sql", "utf8"));
    for (const [file, table] of [
      ["docs/github-app-onboarding.md", "agentproof_github_installations"],
      ["docs/github-app-onboarding.md", "agentproof_github_onboarding_states"],
      ["docs/github-app-webhook.md", "agentproof_analysis_jobs"],
      ["docs/github-app-webhook.md", "agentproof_usage_records"],
      ["docs/github-app-webhook.md", "agentproof_github_webhook_deliveries"],
      ["docs/saved-report-storage.md", "agentproof_saved_reports"]
    ]) {
      const block = [...readFileSync(file, "utf8").matchAll(/```sql\n([\s\S]*?)```/g)].map(match=>match[1]).find(sql=>sql.includes(`create table if not exists ${table} (`));
      if (!block) throw new Error(`Missing documented schema: ${table}`);
      await actual.exec(block);
    }
    for (const migration of readdirSync("supabase/migrations").filter(name=>name.endsWith(".sql")).sort()) {
      let sql = readFileSync(`supabase/migrations/${migration}`, "utf8");
      if (migration === "202609300001_self_service_account_deletion.sql") {
        // Older deployments can have the service-store configuration without
        // these two documented tables; the deletion migration must add them.
        await actual.exec("drop table agentproof_usage_records, agentproof_audit_events");
      }
      // PGlite exercises data schemas/functions, not Supabase's managed
      // network scheduler or Vault. Leave the new deletion migration intact.
      if (migration === "202608110001_analysis_jobs_canonical_recovery.sql") {
        sql = sql.replace(/^create extension if not exists (pg_net|pg_cron).*$/gm, "");
        sql = sql.slice(0, sql.indexOf("\ndo $$\nbegin\n  if exists (select 1 from vault.decrypted_secrets"));
      }
      await actual.exec(sql);
    }
    tenantTables = (await actual.query("select table_name from information_schema.columns where table_schema='public' and column_name='tenant_id' and table_name like 'agentproof_%' order by table_name")).rows.map(row=>row.table_name);
  }, 20000);
  afterAll(async () => actual?.close());

  it("covers catalog-derived tenant stores and FK-owned data without copying the deletion allowlist", async () => {
    const tables=(await actual.query(`select t.table_name, array_agg(c.column_name order by c.ordinal_position) as columns
      from information_schema.tables t join information_schema.columns c using(table_schema,table_name)
      where t.table_schema='public' and t.table_type='BASE TABLE' and t.table_name like 'agentproof_%'
      group by t.table_name order by t.table_name`)).rows;
    const fks=(await actual.query(`select child.relname as child, parent.relname as parent, k.confdeltype as delete_action
      from pg_constraint k join pg_class child on child.oid=k.conrelid join pg_namespace cn on cn.oid=child.relnamespace
      join pg_class parent on parent.oid=k.confrelid join pg_namespace pn on pn.oid=parent.relnamespace
      where k.contype='f' and cn.nspname='public' and pn.nspname='public' order by child.relname,parent.relname`)).rows;
    // Discover ownership from the installed schema, independently of the purge function.
    const owned=new Set(tenantTables);
    for(let size=-1;size!==owned.size;){size=owned.size;for(const fk of fks)if(owned.has(fk.parent))owned.add(fk.child);}
    const targets=new Set<string>((await actual.query("select agentproof_personal_deletion_tables() as tables")).rows[0].tables);
    targets.add("agentproof_tenants");targets.add("agentproof_tenant_deletion_state");
    const purged=new Set(targets);
    for(let size=-1;size!==purged.size;){size=purged.size;for(const fk of fks)if(fk.delete_action==='c'&&purged.has(fk.parent))purged.add(fk.child);}
    const guardTables=(await actual.query(`select c.relname as name from pg_trigger t join pg_class c on c.oid=t.tgrelid
      where t.tgname='agentproof_personal_write_guard' and t.tgenabled='O'
      and t.tgfoid='public.agentproof_guard_personal_data_write()'::regprocedure`)).rows.map(row=>row.name);
    console.info("ACCOUNT_DELETION_SCHEMA_AUDIT",JSON.stringify({tables:tables.map(row=>({...row,ownership:owned.has(row.table_name)?"tenant_or_fk_owned":"unlinked_service_state",purge:targets.has(row.table_name)?"explicit":purged.has(row.table_name)?"cascade":owned.has(row.table_name)?"unhandled_owned":"not_tenant_owned",guard:guardTables.includes(row.table_name)})),foreignKeys:fks}));
    const appStore = personalDeletionStore({
      NODE_ENV: "test", AGENTPROOF_SELF_SERVICE_DELETION_ENABLED: "true", CRON_SECRET: "schema-fixture",
      SUPABASE_URL: "https://schema.invalid", SUPABASE_SERVICE_ROLE_KEY: "fixture-key"
    });
    expect(appStore?.requiredTables.slice().sort()).toEqual(tenantTables.slice().sort());
    expect((await actual.query("select agentproof_personal_deletion_ready($1) as ready", [appStore!.requiredTables])).rows[0].ready).toBe(true);
    expect(tenantTables.filter(table=>!targets.has(table))).toEqual([]);
    expect([...owned].filter(table=>!purged.has(table))).toEqual([]);
    expect(tables.filter(row=>row.columns.some((c:string)=>['member_id','github_user_id','user_id','session_hash'].includes(c))&&!owned.has(row.table_name))).toEqual([]);
    expect(tenantTables.filter(table=>!['agentproof_tenants','agentproof_tenant_deletion_state'].includes(table)&&!guardTables.includes(table))).toEqual([]);
    expect((await actual.query("select agentproof_personal_deletion_ready() as ready")).rows[0].ready).toBe(true);
  });

  it("executes the production inspection SQL using catalog and read-only readiness checks only", async () => {
    const sql = readFileSync("docs/account-deletion-production-check.sql", "utf8");
    const statements = sql.replace(/--[^\n]*/g, "").split(";").map(value => value.trim()).filter(Boolean);
    expect(statements.length).toBeGreaterThan(0);
    for (const statement of statements) {
      expect(statement).toMatch(/^(select|with)\b/i);
      const executable = statement.replace(/'(?:''|[^'])*'/g, "''");
      expect(executable).not.toMatch(/\b(insert|update|delete|alter|create|drop|truncate)\b|agentproof_(?:delete_personal_account|continue_personal_deletions|finish_personal_deletion)\s*\(/i);
      await actual.query(statement);
    }
  });

  it("records report feedback only for the account's own report, through the server role, with a daily limit", async () => {
    const [owner,other]=[(await actual.query("select * from agentproof_github_personal_account('771')")).rows[0],(await actual.query("select * from agentproof_github_personal_account('772')")).rows[0]];
    await actual.query("insert into agentproof_saved_reports(id,tenant_id,report,created_at,expires_at) values('feedback-own',$1,'{}',now(),now()+interval '1 day'),('feedback-other',$2,'{}',now(),now()+interval '1 day')",[owner.tenant_id,other.tenant_id]);
    const record=(report:string,verdict='unknown',category='other',memo:string|null=null,member=owner.member_id)=>actual.query("select agentproof_record_report_feedback($1,$2,$3,'row',$4,$5,$6) result",[owner.tenant_id,member,report,verdict,category,memo]);
    await actual.exec("set role service_role");
    try {
      expect((await record('feedback-own')).rows[0].result).toBe('saved');
      for(const attempt of [()=>record('feedback-other'),()=>record('missing'),()=>record('feedback-own','unknown','other',null,other.member_id),()=>record('feedback-own','fit'),()=>record('feedback-own','unknown','spam'),()=>record('feedback-own','unknown','other','x'.repeat(501))])await expect(attempt()).rejects.toThrow();
      await expect(actual.query("select * from agentproof_report_feedback")).rejects.toThrow();
      await expect(actual.query("insert into agentproof_report_feedback(tenant_id,member_id,report_id,row_id,shown_verdict,category) values($1,$2,'feedback-own','row','unknown','other')",[owner.tenant_id,owner.member_id])).rejects.toThrow();
    } finally {await actual.exec("reset role");}
    await actual.exec("set role anon");
    try {await expect(record('feedback-own')).rejects.toThrow();} finally {await actual.exec("reset role");}
    await actual.query("insert into agentproof_report_feedback(tenant_id,member_id,report_id,row_id,shown_verdict,category) select $1,$2,'feedback-own','row','unknown','other' from generate_series(1,99)",[owner.tenant_id,owner.member_id]);
    expect((await record('feedback-own')).rows[0].result).toBe('limited');
    // Operator reading queries run as documented, against the installed schema.
    for(const [,sql] of readFileSync("docs/report-feedback.md","utf8").matchAll(/```sql\n([\s\S]*?)```/g))expect((await actual.query(sql)).rows.length).toBeGreaterThan(0);
    for(const account of [owner,other])await actual.query("delete from agentproof_saved_reports where tenant_id=$1",[account.tenant_id]);
    await actual.query("insert into agentproof_tenant_auth_sessions(id,token_hash,tenant_id,member_id,created_at,expires_at,auth_source) values('feedback-session',repeat('5',64),$1,$2,now(),now()+interval '1 day','github')",[owner.tenant_id,owner.member_id]);
    // The deployed app does not know this table yet: the migration alone must not block its deletion flow.
    const previous=personalDeletionStore({NODE_ENV:"test",AGENTPROOF_SELF_SERVICE_DELETION_ENABLED:"true",CRON_SECRET:"schema-fixture",SUPABASE_URL:"https://schema.invalid",SUPABASE_SERVICE_ROLE_KEY:"fixture-key"})!.requiredTables.filter(table=>table!=='agentproof_report_feedback');
    expect((await actual.query("select agentproof_delete_personal_account(repeat('5',64),'github','delete',$1) result",[previous])).rows[0].result).toEqual({status:'completed'});
    expect((await actual.query("select count(*)::int n from agentproof_report_feedback where tenant_id=$1",[owner.tenant_id])).rows[0].n).toBe(0);
    await expect(record('feedback-own')).rejects.toThrow('report_feedback_member_invalid');
  },20000);

  it("purges all populated catalog-owned stores and push deliveries while preserving another account and blocking late writes", async () => {
    expect((await actual.query("select to_regclass('public.agentproof_usage_records') as usage, to_regclass('public.agentproof_audit_events') as audit")).rows[0])
      .toEqual({usage:"agentproof_usage_records",audit:"agentproof_audit_events"});
    const accounts=[];
    for(const [id,web,mobile,push] of [['987','c','d','e'],['654','f','9','8']]){
      const owner=(await actual.query("select * from agentproof_github_personal_account($1)",[id])).rows[0];
      const tenant=owner.tenant_id,member=owner.member_id,device=`00000000-0000-0000-0000-${id.padStart(12,'0')}`,run=id.padStart(64,'0');
      accounts.push({tenant,member,device,web:web.repeat(64),mobile:mobile.repeat(64),push:push.repeat(64)});
      for(const [source,token] of [['github',web],['mobile',mobile]])await actual.query("insert into agentproof_tenant_auth_sessions(id,token_hash,tenant_id,member_id,created_at,expires_at,auth_source) values ($1,$2,$3,$4,now(),now()+interval '1 day',$5)",[`${id}-${source}`,token.repeat(64),tenant,member,source]);
      await actual.query("insert into agentproof_github_installations(tenant_id,installation_id,status,created_at,updated_at) values($1,$2,'active',now(),now())",[tenant,Number(id)]);
      await actual.query("insert into agentproof_tenant_repository_grants(tenant_id,installation_id,repository_id,repository_full_name) values($1,$2,123,'fixture/repo')",[tenant,Number(id)]);
      await actual.query("insert into agentproof_concierge_analysis_runs(request_key,tenant_id,installation_id,repository_id,status,bounded_reason) values($1,$2,$3,123,'completed','fixture')",[run,tenant,Number(id)]);
      await actual.query(`insert into agentproof_concierge_feedback(tenant_id,schema_version,partner_id,session_ordinal,case_id_or_hash,task_source_quality,pr_size_bucket,pre_report_gap_category,found_top_gap_within_30s,top_gap_agreement,first_inspection_action,reprompt_action,usefulness,operator_assisted,operator_minutes_bucket,actual_repeat_use_ordinal,bounded_reason_category)
        values($1,'concierge-feedback.v2','partner_12345678',1,$2,'explicit_task','small','none',true,'agree','file','not_used',3,false,'0',1,'other')`,[tenant,run]);
      for(const version of ['first','second'])await actual.query("select * from agentproof_store_tenant_report($1,now(),null,'{}'::jsonb,$2,$3,123,7,repeat('a',40))",[`${id}-${version}`,tenant,Number(id)]);
      await actual.query("insert into agentproof_github_installation_claims(id,browser_token_hash,operator_code_hash,tenant_id,installation_id,status,expires_at,created_at) values($1,$2,$2,$3,$4,'pending',now()+interval '1 day',now())",[id,run,tenant,Number(id)]);
      await actual.query("insert into agentproof_github_onboarding_states(id,kind,token_hash,tenant_id,expires_at,created_at) values($1,'install',$2,$3,now()+interval '1 day',now())",[id,run,tenant]);
      await actual.query("insert into agentproof_github_webhook_deliveries(id,tenant_id,status,event,delivery_id,installation_id,repository_full_name,pull_request_number,head_sha,action,created_at,updated_at,expires_at) values($1,$2,'completed','pull_request',$1,$3,'fixture/repo',7,repeat('a',40),'opened',now(),now(),now()+interval '1 day')",[id,tenant,Number(id)]);
      await actual.query("insert into agentproof_usage_records(id,tenant_id,period,feature,idempotency_key_hash,created_at) values($1,$2,'2026-11','github_app_analysis',$3,now())",[id,tenant,run]);
      await actual.query("insert into agentproof_audit_events(id,created_at,actor,action,result,tenant_id) values($1,now(),'system','fixture','completed',$2)",[id,tenant]);
      await actual.query("insert into agentproof_mobile_handoff_codes(code_hash,tenant_id,member_id,verifier_hash,expires_at) values($1,$2,$3,$1,now()+interval '1 day')",[run,tenant,member]);
      await actual.query("insert into agentproof_analysis_jobs(id,tenant_id,status,idempotency_key_hash,canonical_key_hash,event,installation_id,repository_full_name,pull_request_number,pull_request_url,head_sha) values($1,$2,'completed',$3,$3,'pull_request',$4,'fixture/repo',7,'https://github.com/fixture/repo/pull/7',repeat('a',40))",[id,tenant,run,Number(id)]);
      await actual.query("select agentproof_mobile_push_device($1,$2,'register','ios',$3,'synthetic-encrypted-token')",[mobile.repeat(64),device,push.repeat(64)]);
      expect((await actual.query("select agentproof_record_report_feedback($1,$2,$3,'row','supports','verdict_wrong','fixture memo') result",[tenant,member,(await actual.query("select id from agentproof_saved_reports where tenant_id=$1 limit 1",[tenant])).rows[0].id])).rows[0].result).toBe('saved');
      await actual.query("insert into agentproof_mobile_push_deliveries(event_key,device_id,token_hash,state) values($1,$2,$3,'sent')",[run,device,push.repeat(64)]);
    }
    const [owner,other]=accounts;
    const snapshot=async(tenant:string)=>Object.fromEntries(await Promise.all(tenantTables.map(async table=>[table,(await actual.query(`select to_jsonb(t) as row from public.${table} t where tenant_id=$1 order by to_jsonb(t)::text`,[tenant])).rows])));
    const before=await snapshot(owner.tenant),otherBefore=await snapshot(other.tenant);
    for(const table of tenantTables.filter(t=>t!=='agentproof_tenant_deletion_state')){expect(before[table].length,table).toBeGreaterThan(0);expect(otherBefore[table].length,table).toBeGreaterThan(0);}
    // Both retained report generations keep the existing nullable-expiry contract.
    for(const rows of [before.agentproof_saved_reports,otherBefore.agentproof_saved_reports])expect(rows.map((entry:any)=>entry.row.expires_at)).toEqual([null,null]);
    const otherDeliveries=(await actual.query("select * from agentproof_mobile_push_deliveries where device_id=$1",[other.device])).rows;
    // A real accepted deletion first drains a worker, retaining data and blocking
    // writes. Keep the completed job so the final purge must still erase it.
    await actual.query(`insert into agentproof_analysis_jobs(id,tenant_id,status,idempotency_key_hash,canonical_key_hash,event,installation_id,repository_full_name,pull_request_number,pull_request_url,head_sha,locked_at,running_revision)
      select 'draining-job',tenant_id,'processing',repeat('7',64),repeat('7',64),event,installation_id,repository_full_name,pull_request_number,pull_request_url,head_sha,now(),desired_revision
      from agentproof_analysis_jobs where tenant_id=$1`,[owner.tenant]);
    await actual.exec("set role service_role");
    try {expect((await actual.query("select agentproof_delete_personal_account($1,'github','delete') result",[owner.web])).rows[0].result).toEqual({status:'pending',reason:'work_draining'});}
    finally {await actual.exec("reset role");}
    await expect(actual.query("update agentproof_mobile_push_devices set enabled=false where tenant_id=$1",[owner.tenant])).rejects.toThrow('personal account deletion is in progress');
    await expect(actual.query("select agentproof_mobile_push_device($1,$2,'register','ios',$3,'synthetic-encrypted-token')",[owner.mobile,owner.device,owner.push])).rejects.toThrow('push_session_invalid');
    expect((await actual.query("select count(*)::int n from agentproof_tenant_deletion_state where tenant_id=$1",[owner.tenant])).rows[0].n).toBe(1);
    await actual.query("delete from agentproof_analysis_jobs where id='draining-job' and tenant_id=$1",[owner.tenant]);
    expect((await actual.query("select count(*)::int n from agentproof_analysis_jobs where tenant_id=$1",[owner.tenant])).rows[0].n).toBe(1);
    await actual.exec("set role service_role");
    let result;
    try {result=(await actual.query("select agentproof_delete_personal_account($1,'github','delete') result",[owner.web])).rows[0].result;expect(result).toEqual({status:'completed'});}
    finally {await actual.exec("reset role");}
    const after=await snapshot(owner.tenant);
    for(const table of tenantTables)expect(after[table],table).toEqual([]);
    expect((await actual.query("select * from agentproof_mobile_push_deliveries where device_id=$1",[owner.device])).rows).toEqual([]);
    expect(await snapshot(other.tenant)).toEqual(otherBefore);
    expect((await actual.query("select * from agentproof_mobile_push_deliveries where device_id=$1",[other.device])).rows).toEqual(otherDeliveries);
    await expect(actual.query("select agentproof_mobile_push_device($1,$2,'register','ios',$3,'synthetic-encrypted-token')",[owner.mobile,owner.device,owner.push])).rejects.toThrow('push_session_invalid');
    await expect(actual.query("insert into agentproof_mobile_push_devices(device_id,tenant_id,member_id,session_hash,platform,token_hash,token_ciphertext) values($1,$2,$3,$4,'ios',$5,'synthetic')",[owner.device,owner.tenant,owner.member,owner.mobile,owner.push])).rejects.toThrow('personal account is unavailable');
    console.info('ACCOUNT_DELETION_E2E',JSON.stringify({result,tenantRows:tenantTables.map(table=>({table,before:before[table].length,after:after[table].length,other:otherBefore[table].length})),pushDeliveryRows:{before:1,after:0,otherPreserved:otherDeliveries.length},pendingAndPostDeletionWritesBlocked:true,otherAccountUnchanged:true,workerJobDrainedBeforePurge:true}));
  },20000);
});
