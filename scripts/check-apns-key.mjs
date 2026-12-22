// Checks an Apple push key without sending a notification: Apple rejects a made-up device,
// but only after it has accepted the key. Prints Apple's answer, never the key.
// Usage: node scripts/check-apns-key.mjs <TEAM_ID> [path to AuthKey_XXXXXXXXXX.p8]
import { sign } from 'node:crypto';
import { readFileSync, readdirSync, statSync } from 'node:fs';
import { connect } from 'node:http2';
import { homedir } from 'node:os';
import { basename, join } from 'node:path';

const team = process.argv[2];
const folder = join(homedir(), 'Downloads');
const newest = () => readdirSync(folder).filter(name => /^AuthKey_[A-Z0-9]+\.p8$/.test(name))
  .map(name => join(folder, name)).sort((a, b) => statSync(b).mtimeMs - statSync(a).mtimeMs)[0];
const path = process.argv[3] ?? newest();
if (!team || !path) { console.log('Team ID 또는 AuthKey_*.p8 파일이 없습니다.'); process.exit(1); }
const keyId = /AuthKey_([A-Z0-9]+)/.exec(basename(path))?.[1] ?? '';
const encode = value => Buffer.from(JSON.stringify(value)).toString('base64url');
const unsigned = `${encode({ alg: 'ES256', kid: keyId })}.${encode({ iss: team, iat: Math.floor(Date.now() / 1000) })}`;
const token = `${unsigned}.${sign('SHA256', Buffer.from(unsigned), { key: readFileSync(path, 'utf8'), dsaEncoding: 'ieee-p1363' }).toString('base64url')}`;

const ask = host => new Promise(resolve => {
  const client = connect(`https://${host}`);
  const timer = setTimeout(() => { client.destroy(); resolve('응답 없음'); }, 10000);
  const finish = value => { clearTimeout(timer); client.destroy(); resolve(value); };
  client.on('error', error => finish(`연결 실패 ${error.code ?? ''}`));
  const request = client.request({ ':method': 'POST', ':path': `/3/device/${'a'.repeat(64)}`, authorization: `bearer ${token}`,
    'apns-topic': 'app.agentproof.mobile', 'apns-push-type': 'alert' });
  let status = 0, body = '';
  request.on('response', headers => { status = Number(headers[':status']); });
  request.on('data', chunk => { body += chunk; });
  request.on('error', error => finish(`요청 실패 ${error.code ?? ''}`));
  request.on('end', () => { let reason = ''; try { reason = JSON.parse(body).reason; } catch { /* empty body */ } finish(`${status} ${reason}`); });
  request.end(JSON.stringify({ aps: { alert: 'check' } }));
});
const [production, sandbox] = await Promise.all([ask('api.push.apple.com'), ask('api.sandbox.push.apple.com')]);
console.log(`키 ID ${keyId} / 팀 ID ${team}`);
console.log(`운영: ${production}\n개발: ${sandbox}`);
console.log(production.includes('BadDeviceToken') ? '=> 키 정상. Vercel에 넣은 값을 다시 확인하세요.' : '=> 이 키로는 운영 알림을 보낼 수 없습니다.');
