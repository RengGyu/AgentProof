import {readdirSync,readFileSync} from 'node:fs';
import {join} from 'node:path';
import {describe,expect,it} from 'vitest';
import {PURPOSE_GENERATION_FIRST_BACKOFF_MS,PURPOSE_GENERATION_RETRY_AFTER_CAP_MS,PURPOSE_GENERATION_RETRY_STATUSES,purposeGenerationRetryDelayMs} from './purpose-generation';

const dir='supabase/migrations';
/** The newest migration that (re)defines the paid generation ledger function is the one a fresh database runs last. */
function latestLedgerMigration() {
  const files=readdirSync(dir).filter(f=>f.endsWith('.sql')).sort()
    .filter(f=>/create\s+(?:or\s+replace\s+)?function\s+public\.agentproof_paid_generation_budget\s*\(/i.test(readFileSync(join(dir,f),'utf8')));
  return files.at(-1)!;
}
function ledgerRetryStatuses(sql:string) {
  const clauses=[...sql.matchAll(/p_retry->>'decision'='retry_planned'[\s\S]*?p_retry->'status'\s+not\s+in\s*\(([^)]*)\)/g)];
  expect(clauses).toHaveLength(1);
  return [...clauses[0][1].matchAll(/'(\d{3})'::jsonb/g)].map(m=>Number(m[1])).sort((a,b)=>a-b);
}

describe('paid generation retry statuses',()=>{
  it('retries exactly the statuses the newest ledger migration accepts as retry_planned',()=>{
    const file=latestLedgerMigration();
    expect(file).toBe('202612150001_paid_generation_retry_rate_limit.sql');
    expect(ledgerRetryStatuses(readFileSync(join(dir,file),'utf8'))).toEqual([...PURPOSE_GENERATION_RETRY_STATUSES].sort((a,b)=>a-b));
  });
  it('changes only the status list from the original ledger function',()=>{
    const body=(f:string)=>readFileSync(join(dir,f),'utf8').replace(/^[\s\S]*?create (?:or replace )?function/,'function')
      .replace(/p_retry->'status' not in \([^)]*\)/,'STATUSES');
    expect(body('202612150001_paid_generation_retry_rate_limit.sql')).toBe(body('202611200001_paid_generation_retry.sql').slice(body('202611200001_paid_generation_retry.sql').indexOf('function public.agentproof_paid_generation_budget(')));
  });
  it('waits a 429 retry-after within the cap and keeps the first backoff otherwise',()=>{
    const h=(v?:string)=>new Headers(v===undefined?{}:{'retry-after':v});
    expect(purposeGenerationRetryDelayMs(429,h('3'))).toBe(3000);
    expect(purposeGenerationRetryDelayMs(429,h('1.5'))).toBe(1500);
    expect(purposeGenerationRetryDelayMs(429,h('60'))).toBe(PURPOSE_GENERATION_RETRY_AFTER_CAP_MS);
    expect(purposeGenerationRetryDelayMs(429,h('0'))).toBe(PURPOSE_GENERATION_FIRST_BACKOFF_MS);
    for(const v of [undefined,'','-1','soon','Wed, 21 Oct 2026 07:28:00 GMT'])expect(purposeGenerationRetryDelayMs(429,h(v))).toBe(PURPOSE_GENERATION_FIRST_BACKOFF_MS);
    for(const s of [502,503,504,529])expect(purposeGenerationRetryDelayMs(s,h('5'))).toBe(PURPOSE_GENERATION_FIRST_BACKOFF_MS);
  });
});
