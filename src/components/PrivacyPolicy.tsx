import { BackButton } from "./BackButton";

export function PrivacyPolicy({ onBack, publicOrigin = "", publicUrls, language, onLanguage }: { onBack?: () => void; publicOrigin?: string; publicUrls?: { privacy: string; deletion: string }; language?: "ko" | "en"; onLanguage?: (language: "ko" | "en") => void }) {
  const origin = publicOrigin.replace(/\/+$/, "");
  const privacyUrl = publicUrls?.privacy ?? `${origin}/privacy`;
  const termsUrl = `${origin}/terms`;
  const deletionUrl = publicUrls?.deletion ?? `${origin}/account/delete`;
  return <main className="github-dashboard store-information">
    <div className="store-information-top">{onBack ? <BackButton onClick={onBack} label="Back / 뒤로" /> : <a className="dashboard-secondary-action" href="/">DiffEvidence</a>}</div>
    {language ? null : <h1>DiffEvidence 개인정보처리방침 / Privacy Policy</h1>}
    {language !== "en" ? <>
    <section id="privacy-ko" lang="ko" aria-labelledby="privacy-ko-title">
      <h2 id="privacy-ko-title">개인정보처리방침</h2>
      <p>운영자: Renggyu (개인 개발자, Google Play 개발자명: Renggyu). 개인정보 문의 및 삭제 요청: <a href="mailto:wjdrb3434@gmail.com">wjdrb3434@gmail.com</a>.</p>
      <p>시행일: <time dateTime="2026-11-16">2026년 11월 16일</time> (대한민국 표준시, Asia/Seoul). 이 방침은 DiffEvidence 서비스와 모바일 앱에 적용되며, 아래 2026년 12월 변경 사항은 각 항목에 적힌 때부터 적용됩니다.</p>
      <div className="policy-updates" role="note" aria-label="2026년 12월 변경 사항">
      <p>2026년 12월 변경: 보고서 문제 신고의 수집 항목과 보관 방법을 추가했습니다. 이 변경은 신고 기능이 서비스에 게시되는 때부터 적용됩니다.</p>
      <p>2026년 12월 변경: AI 분석·작성 처리업체를 OpenAI에서 Anthropic으로 바꿨습니다. 이 변경은 Anthropic 경로가 서비스에 게시되는 때부터 적용됩니다.</p>
      <p>2026년 12월 변경: 모바일 앱이 다시 시작해도 로그인을 유지하도록 세션 bearer를 기기 보안 저장소에 보관합니다. 이 변경은 해당 앱 버전이 배포되는 때부터 적용됩니다.</p>
      <p>2026년 12월 변경: 모바일 세션 유효기간을 12시간에서 사용할 때 갱신되는 90일 비활동 만료(로그인 후 최대 1년)로 바꿨습니다. 이 변경은 서비스에 게시되는 때부터 적용됩니다.</p>
      <p>2026년 12월 변경: 웹사이트 첫 화면의 방문 집계(Vercel Web Analytics)를 추가했습니다. 모바일 앱에는 적용되지 않으며, 이 변경은 웹사이트에 게시되는 때부터 적용됩니다.</p>
      </div>
      <h3>1. 수집하는 정보와 이용 목적</h3>
      <ul>
        <li>GitHub 식별자, 계정·회원 식별자, 세션, 저장소 권한과 설치 정보를 로그인·접근 제어·저장소 연결에 사용합니다. 서버는 세션 해시와 암호화한 GitHub 인증정보를 처리할 수 있습니다.</li>
        <li>사용자가 분석을 요청하거나 허용하면 PR 제목·설명, 연결된 이슈 본문, 변경 diff와 선택한 코드 구간, 테스트·검사 근거를 분석하고 보고서 생성에 사용합니다. 보고서의 판정은 AI가 자동으로 작성하며 틀릴 수 있습니다. 비공개 저장소 분석에는 별도 동의가 필요합니다. 저장 보고서는 요약, 경로와 참조를 보관하며 원본 소스·diff·로그 전체나 인증정보를 보고서에 저장하지 않습니다.</li>
        <li>선택적 알림에는 무작위 설치 ID, 플랫폼, push 등록 토큰과 계정·세션 연결을 사용합니다. 토큰은 서버에서 암호화합니다. 알림에는 일반 안내와 불투명한 보고서·이벤트 식별자만 넣으며 보고서를 열려면 인증이 필요합니다.</li>
        <li>서비스 운영·접근 제어·오류 대응을 위해 작업 상태와 오류, 사용량·할당량, 감사·설정·구독 상태 및 비용 기록을 처리합니다. 호스팅 요청·오류 로그와 사용자가 이메일로 보낸 문의 내용도 해당 응답과 운영에 사용합니다.</li>
        <li>사용자가 보고서 행의 문제를 신고하면 보고서 ID, 행 ID, 신고 당시 표시된 판정, 선택한 항목, 메모(선택, 500자 이내), 시각과 계정을 저장하고 오류 확인과 서비스 개선에 사용합니다. 소스 코드와 PR 본문을 신고에 복사하지 않습니다. 메모는 사용자가 쓴 내용이 저장되므로 코드, 비밀번호나 개인정보를 적지 마세요. 알려진 형식의 비밀값은 저장 전에 가리지만 모두 찾아낸다고 보장하지 않습니다.</li>
        <li>웹사이트 첫 화면의 방문 수와 유입 경로를 알기 위해 Vercel Web Analytics를 사용합니다. 방문 시각, 첫 화면 주소와 홍보용 표시(ref, utm), 이전 사이트 주소, 대략적인 지역, 기기 종류, 운영체제와 브라우저를 수집합니다. 쿠키를 쓰지 않고 요청 정보로 만든 해시로 방문자를 구분하며, Vercel은 이 구분값을 24시간 뒤 폐기한다고 설명합니다. 로그인 후 화면, 보고서와 모바일 앱에서는 이 집계를 하지 않습니다.</li>
      </ul>
      <h3>2. 처리업체와 외부 전송</h3>
      <p>GitHub는 로그인과 저장소 연결에, Vercel은 웹·API 호스팅에, Supabase는 계정·보고서·운영 데이터 저장에 사용합니다. AI 분석·작성에는 Anthropic (미국)의 Claude API로 위의 제한된 PR·이슈·코드·검사 자료를 전송합니다. 선택적 알림은 Apple APNs 또는 Google Firebase Cloud Messaging을 사용합니다. 사용자가 설정한 GitHub 댓글과 Slack 요약은 해당 서비스에 전달됩니다. 업체별 처리 위치와 보관에는 해당 서비스의 정책과 실제 구성이 적용됩니다.</p>
      <p>Anthropic의 <a href="https://platform.claude.com/docs/en/manage-claude/api-and-data-retention">공식 API 데이터 보관 문서</a>는 보관된 데이터를 명시적 허락 없이 모델 학습에 사용하지 않는다고 설명합니다. 같은 문서는 이 서비스가 쓰는 모델의 대화 내용(요청과 응답)을 기본적으로 보관하지 않는다고 설명하지만, 사용 정책 위반으로 표시된 요청과 응답은 최대 2년 보관될 수 있고 구조화 출력의 JSON 스키마는 마지막 사용 후 최대 24시간 캐시됩니다. 이 서비스는 Anthropic의 Zero Data Retention 적용이나 공급자의 무보관을 보장하지 않습니다.</p>
      <h3>3. 보관과 삭제</h3>
      <p>계정·권한·설정과 별도 만료가 없는 개인별 사용량·감사·작업 기록은 계정 삭제 시 관련 개인 데이터와 함께 삭제합니다. 유지형 보고서는 보고서 또는 계정 삭제까지 보관하며 기존 만료형 보고서는 지정된 만료일을 따릅니다. 기본 임시 보고서 만료는 24시간입니다. 보고서 문제 신고 기록은 계정 삭제 시 함께 삭제합니다. 보고서만 삭제하거나 보고서가 만료되면 신고 기록은 남으며, 아래 이메일로 신고 기록의 삭제를 따로 요청할 수 있습니다.</p>
      <p>모바일 세션은 사용할 때 갱신되는 90일 비활동 만료를 사용하며, 로그인 후 최대 1년까지 유효합니다. 앱은 다시 시작해도 로그인을 유지하도록 이 세션의 bearer와 서버 주소만 기기 보안 저장소(Android Keystore 키로 암호화, iOS 키체인)에 보관하고, 로그아웃·계정 삭제 시 또는 세션 만료를 확인하면 기기에서 지웁니다. 90일 동안 사용하지 않거나 로그인 후 1년이 지나면 다시 로그인해야 합니다. GitHub 웹 세션은 사용 시 갱신되는 30일 비활동 만료를 사용하고 브라우저 로그인 쿠키는 최대 400일 설정됩니다. 인증 교환용 일회성 코드는 2분간 유효합니다. 접근 만료는 모든 서버 기록의 즉시 물리 삭제를 뜻하지 않으며, 만료·철회된 GitHub 인증정보는 예약 정리에서 제거합니다.</p>
      <p>push 연결은 로그아웃·세션 철회·계정 삭제로 제거되며 만료 세션은 사용할 수 없습니다. 기기 토큰과 전달 기록은 후속 전송에서도 정리합니다. 전달 기록의 7일 기준 정리는 전송 시 수행되므로 정확히 7일 후 삭제를 보장하지 않습니다. 로컬 무작위 설치 ID는 앱 데이터에 남을 수 있습니다.</p>
      <p>계정과 연결이 끊긴 호출·실행 비용 기록에는 90일 정리 기준, 해시만 있는 삭제 확인 기록에는 24시간 만료를 적용하며 실제 제거는 정리 작업이 실행될 때 이루어집니다. 개인과 연결되지 않은 월별 집계 비용·한도 카운터는 계속 남을 수 있습니다. 호스팅·처리업체의 로그와 사본은 해당 공급자 정책을 따릅니다. 선택적 분석 진단을 켜면 재마스킹한 제한된 무효 응답이 서버 진단 로그에 포함될 수 있으며 저장 보고서에는 포함하지 않습니다.</p>
      <p><a href="https://supabase.com/kb/faqs/platform/free-plan-backups">Supabase의 Free 플랜 백업 안내</a>는 Free 플랜에서 자동 백업을 제공하지 않는다고 설명합니다. <a href="https://supabase.com/docs/guides/platform/backups">공식 백업 정책</a>이 적용되며 이 앱은 공급자 백업·사본의 즉시 삭제나 일정한 만료를 보장하지 않습니다. 이전 백업 복원 시 과거 삭제가 자동으로 다시 적용되는 것은 아닙니다.</p>
      <h3>4. 삭제 요청과 선택권</h3>
      <p>계정 메뉴의 계정 삭제 또는 <a href={deletionUrl}>계정 삭제 페이지</a>에서 같은 GitHub 계정으로 로그인하고 DELETE를 입력할 수 있습니다. 또는 <a href="mailto:wjdrb3434@gmail.com">wjdrb3434@gmail.com</a>으로 삭제를 요청할 수 있습니다. Renggyu는 삭제 요청일로부터 30일 이내에 처리합니다. 요청한 계정의 본인 확인이 필요할 수 있습니다. 진행 중 작업이 있으면 삭제는 대기하며 완료 응답 전에는 완료된 것으로 보지 마세요.</p>
      <p>공유 작업공간은 다른 회원의 데이터를 함께 지우지 않도록 개인 계정 전체 삭제를 직접 실행할 수 없습니다. 이 경우 같은 이메일로 본인의 정보 삭제를 요청해 주세요. GitHub 계정·저장소는 삭제하지 않으며 공유 GitHub App을 제거하지 않습니다.</p>
      <p>알림 권한은 선택 사항이며 앱·기기 설정에서 철회할 수 있습니다. 저장소 설정에서 분석과 연동 동의를 관리합니다. 오프라인 로그아웃은 서버 철회를 확인하지 못할 수 있고 이미 전달된 OS 알림은 회수되지 않을 수 있습니다. 접근·수정 문의도 위 이메일로 보내 주세요.</p>
      <h3>5. 보호와 변경 안내</h3>
      <p>HTTPS와 계정별 접근 제어를 사용합니다. 서버 인증정보 암호화는 종단간 암호화를 뜻하지 않습니다. 서비스의 수집·처리 방식이 변경되면 이 페이지와 해당 스토어 신고 내용을 갱신합니다.</p>
    </section>
    </> : null}
    {language !== "ko" ? <>
    <section id="privacy-en" lang="en" aria-labelledby="privacy-en-title">
      <h2 id="privacy-en-title">Privacy Policy</h2>
      <p>Operator: Renggyu, an individual developer (Google Play developer name: Renggyu). Privacy questions and deletion requests: <a href="mailto:wjdrb3434@gmail.com">wjdrb3434@gmail.com</a>.</p>
      <p>Effective date: <time dateTime="2026-11-16">November 16, 2026</time> (Korea Standard Time, Asia/Seoul). This policy applies to the DiffEvidence service and mobile app; the December 2026 updates below each apply from the point stated in that update.</p>
      <div className="policy-updates" role="note" aria-label="December 2026 updates">
      <p>December 2026 update: added what is collected and kept when you report a problem with a report. It applies when that feature is published to the service.</p>
      <p>December 2026 update: the AI analysis and writing processor changed from OpenAI to Anthropic. It applies when the Anthropic route is published to the service.</p>
      <p>December 2026 update: the mobile app keeps its session bearer in device secure storage so sign-in survives app restarts. It applies when that app version is released.</p>
      <p>December 2026 update: mobile sessions changed from 12 hours to a rolling 90-day inactivity expiry, renewed when used and valid at most one year after sign-in. It applies when the change is published to the service.</p>
      <p>December 2026 update: added visit counting on the website home page (Vercel Web Analytics). It does not apply to the mobile app and applies when the change is published to the website.</p>
      </div>
      <h3>1. Information and purposes</h3>
      <ul>
        <li>We use GitHub identity, account/member identifiers, sessions, repository permissions and installation metadata for sign-in, access control and repository connections. Server records may contain session hashes and encrypted GitHub credentials.</li>
        <li>When you request or enable analysis, we use the PR title and description, linked issue text, the diff and selected code excerpts, and test/check evidence to produce evidence reports. Report verdicts are written automatically by AI and can be wrong. Private-repository analysis requires separate consent. Saved reports retain summaries, paths and references, excluding full source, diff/log dumps and credentials from the report projection.</li>
        <li>Optional notifications use a random installation ID, platform, push registration token and account/session binding. Tokens are encrypted server-side. Notifications contain generic text and opaque report/event identifiers; opening a report requires authentication.</li>
        <li>We process job/error, usage/quota, audit, settings, subscription-status and cost records to operate the service, control access and handle failures. Hosting request/error logs and information you send by email are used for operations and responding to your request.</li>
        <li>If you report a problem with a report row, we store the report ID, row ID, the verdict shown at that time, your choice, your note (optional, up to 500 characters), the time and your account, and use them to check errors and improve the service. Source code and PR text are not copied into it. Your note is stored as you wrote it, so do not include code, passwords or personal information. Secrets in known formats are masked before storage, without a guarantee that all are found.</li>
        <li>We use Vercel Web Analytics to learn how many people visit the website home page and where they come from. It collects the visit time, the home page address with campaign labels (ref, utm), the referring site, approximate location, device type, operating system and browser. It uses no cookies: visitors are told apart by a hash made from the request, which Vercel states is discarded after 24 hours. Signed-in screens, reports and the mobile app are not counted this way.</li>
      </ul>
      <h3>2. Providers and transfers</h3>
      <p>GitHub supports sign-in and repository connections, Vercel hosts the web/API service, and Supabase stores account, report and operational data. AI analysis and writing send the bounded PR/issue/code/check material above to the Claude API of Anthropic (United States). Optional notifications use Apple APNs or Google Firebase Cloud Messaging. User-enabled GitHub comments and Slack summaries are sent to those services. Processing locations and retention follow each provider&apos;s policies and actual configuration.</p>
      <p>Anthropic&apos;s <a href="https://platform.claude.com/docs/en/manage-claude/api-and-data-retention">official API data retention documentation</a> states that retained data are never used for model training without express permission. The same documentation states that conversation content (prompts and outputs) for the models this service uses is not retained by default, but inputs and outputs flagged for usage-policy violations may be retained for up to 2 years, and structured-output JSON schemas are cached for up to 24 hours since last use. This service does not guarantee Anthropic Zero Data Retention enrollment or zero provider retention.</p>
      <h3>3. Retention and removal</h3>
      <p>Account, permission, settings and identifiable usage/audit/job records without a separate expiry are removed with associated personal data on account deletion. Retained reports remain until report or account deletion; existing expiring reports keep their assigned expiry. Temporary reports expire after 24 hours by default. Problem reports you send are removed on account deletion. They remain when only the evidence report is deleted or expires; you can ask for their removal at the email address below.</p>
      <p>Mobile sessions use a rolling 90-day inactivity expiry, renewed when used, and are valid at most one year after sign-in. To keep you signed in across app restarts, the app keeps only that session's bearer and the server address in the device's secure storage (encrypted with an Android Keystore key, or the iOS Keychain) and erases them from the device on sign-out, account deletion, or when it finds the session expired. After 90 days without use, or one year after sign-in, sign-in is required again. GitHub web sessions use a rolling 30-day inactivity expiry; the browser sign-in cookie is configured for up to 400 days. A single-use authentication exchange code is valid for two minutes. Access expiry does not immediately erase every server record; scheduled cleanup removes expired/revoked GitHub credentials.</p>
      <p>Push bindings are removed on logout/session revocation/account deletion; expired sessions are ineligible. Later notification dispatch also prunes tokens and delivery records. The seven-day delivery-record cleanup runs during dispatch and is not a guaranteed seven-day deletion schedule. The random local installation ID may remain in app data.</p>
      <p>Unlinked call/run cost records have a 90-day cleanup threshold and hash-only deletion confirmation records expire after 24 hours; physical removal depends on cleanup running. Monthly aggregate cost/limit counters without an account link may remain. Hosting/provider logs and copies follow provider policies. If optional analysis diagnostics are enabled, a bounded, re-masked invalid response may appear in server diagnostic logs, excluding the saved report.</p>
      <p><a href="https://supabase.com/kb/faqs/platform/free-plan-backups">Supabase&apos;s Free plan guidance</a> states that automatic backups are not provided on the Free plan. The <a href="https://supabase.com/docs/guides/platform/backups">official backup policy</a> applies; this app does not guarantee immediate erasure or a fixed expiry for provider backups/copies. Restoring an older backup does not automatically reapply earlier deletions.</p>
      <h3>4. Deletion requests and choices</h3>
      <p>Use Delete account in the account menu or the <a href={deletionUrl}>account deletion page</a>, sign in with the same GitHub account and type DELETE. You can also request deletion at <a href="mailto:wjdrb3434@gmail.com">wjdrb3434@gmail.com</a>. Renggyu will process deletion requests within 30 days of the request. Account ownership verification may be required. Active work can delay the automated flow; only a completed response confirms completion.</p>
      <p>Shared workspaces refuse direct whole-account deletion to protect other members&apos; data. In that case, request removal of your information through the same email address. We do not delete your GitHub account/repositories or uninstall the shared GitHub App.</p>
      <p>Notification permission is optional and can be withdrawn in app/device settings. Repository settings control analysis and integration opt-ins. Offline logout may not confirm server revocation, and accepted OS notifications may not be recalled. Send access/correction questions to the email above.</p>
      <h3>5. Protection and updates</h3>
      <p>We use HTTPS and account-scoped access controls. Server credential encryption is not an end-to-end encryption claim. We update this page and relevant store declarations when collection or processing practices change.</p>
    </section>
    </> : null}
    <nav className="store-information-links" aria-label="Privacy navigation">
      {language && onLanguage ? <span className="store-information-language" role="group" aria-label="Language / 언어"><button type="button" lang="ko" aria-pressed={language === "ko"} onClick={() => onLanguage("ko")}>한국어</button><button type="button" lang="en" aria-pressed={language === "en"} onClick={() => onLanguage("en")}>English</button></span> : <><a href="#privacy-ko" lang="ko">한국어</a><a href="#privacy-en" lang="en">English</a></>}
      <a href={privacyUrl}>공개 방침 / Public policy</a>
      <a href={termsUrl}>이용약관 / Terms of service</a>
    </nav>
  </main>;
}
