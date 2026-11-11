import {it,expect} from 'vitest';
import {containsSecretPattern,redactSecrets,redactSecretsPreservingLines} from './redact';
import {isPurposeReview} from './purpose-summary';
import {createVerifiedAuthenticity,verifyVerifiedAuthenticity} from './report-authenticity';
// Synthetic values only; none of these is a real credential.
const ALLOWED=[
 'secrets_dir=[]','secrets_dir = [] disables loading','secrets_dir: list','secrets_dir=None','secrets_dir={}','password: str','api_key: Optional[str]',
 'token_type: Literal["bearer"]','secrets_dir=["/run/secrets"]','secret_file=./secrets/key.txt','token_url=https://example.com/oauth/token',
 'max_tokens=32768','token = get_token()','secret = settings.secret_key','the password field is required','명시한 secrets_dir=[]는 로딩을 비활성화합니다.',
 'show_envvar=True with token: ""','password=""'];
const REFUSED=[
 'api_key=fixture_secret_value','password="Zk8qP2wLm"','token: 4f9a2c7e1b8d','SECRET_KEY = "django-insecure-a8f3k2"',
 'AWS_SECRET_ACCESS_KEY=wJalrXUtnFEMI/K7MDENG/bPxRfiCYEXAMPLEKEY','Authorization: Bearer abcdefghij.klmnop','token=eyJhbGciOiJIUzI1NiJ9.eyJzdWIiOiIxIn0.c2lnbmF0dXJl',
 'ghp_'+'a'.repeat(36),'github_pat_'+'b'.repeat(30),'sk-'+'c'.repeat(24),'AKIA'+'D'.repeat(16),'https://hooks.slack.com/services/T000/B000/'+'e'.repeat(24),
 '-----BEGIN PRIVATE KEY-----\nabc\n-----END PRIVATE KEY-----','db_password=https://user:p4ssw0rd@db.example.com','{"secret": "plain-secret-value"}','namespace.secret=prod-secret-value'];

it('lets normal configuration notation, types, paths, URLs, numbers and code references through, and refuses identifiable credentials',()=>{
 for(const t of ALLOWED)expect(containsSecretPattern(t),t).toBe(false);
 for(const t of REFUSED)expect(containsSecretPattern(t),t).toBe(true);
 // A credential next to allowed notation is still found, in either order.
 expect(containsSecretPattern('secrets_dir=[] and api_key=fixture_secret_value')).toBe(true);expect(containsSecretPattern('api_key=fixture_secret_value; secrets_dir=[]')).toBe(true);
});
it('gives the same answer on repeated and interleaved calls (no shared expression state)',()=>{
 for(let i=0;i<3;i++)for(const t of (i%2?[...ALLOWED,...REFUSED].reverse():[...REFUSED,...ALLOWED]))expect(containsSecretPattern(t)).toBe(REFUSED.includes(t));
});
it('keeps masking of collected source unchanged: broad masking still hides every refused value and conservatively masks notation',()=>{
 for(const t of REFUSED)expect(redactSecrets(t)).not.toBe(t);
 expect(redactSecrets('secrets_dir=[]')).toContain('[redacted]');expect(redactSecretsPreservingLines('a\napi_key=fixture_secret_value\nb').split('\n')).toHaveLength(3);
});
it('stores a row that names secret-like settings, refuses one carrying a credential, and keeps signatures exact',()=>{
 const id=(p:string,n:string)=>p+'_'+n.repeat(24),head='a'.repeat(40),base='b'.repeat(40),r1=id('pe','1');
 const review=(text:string):any=>({version:1,flow:'explore_final_v1',locale:'en',headSha:head,baseSha:base,clauses:[{clauseId:id('pc','a'),goalId:id('pg','a'),purpose:'Prefer explicit secrets_dir',implementation:'supports',changeDescriptions:[{text:'Explicit secrets_dir wins.',evidenceRefs:[r1]}],testDescriptions:[],evidenceRefs:[r1],counterEvidenceRefs:[],readerRow:{version:1,change:{text,from:['change:0'],evidenceRefs:[r1]},notes:[]}}],references:[{id:r1,path:'src/a.py',side:'head',revision:head,startLine:1,endLine:3}]});
 const ok=review('An explicit secrets_dir=[] now disables loading from secrets directories.');expect(isPurposeReview(ok)).toBe(true);
 expect(isPurposeReview(review('The fixture sets api_key=fixture_secret_value.'))).toBe(false);
 const env:any={purposeReview:ok},secret='s'.repeat(40);env.authenticity=createVerifiedAuthenticity(env,secret);expect(verifyVerifiedAuthenticity(env,secret)).toBe(true);
 const t=structuredClone(env);t.purposeReview.clauses[0].readerRow.change.text+=' x';expect(verifyVerifiedAuthenticity(t,secret)).toBe(false);
});
