import { BackButton } from "./BackButton";

export function TermsOfService({ onBack, publicOrigin = "", publicUrls, language, onLanguage }: { onBack?: () => void; publicOrigin?: string; publicUrls?: { privacy: string; deletion: string }; language?: "ko" | "en"; onLanguage?: (language: "ko" | "en") => void }) {
  const origin = publicOrigin.replace(/\/+$/, "");
  const privacyUrl = publicUrls?.privacy ?? `${origin}/privacy`;
  const deletionUrl = publicUrls?.deletion ?? `${origin}/account/delete`;
  return <main className="github-dashboard store-information">
    <div className="store-information-top">{onBack ? <BackButton onClick={onBack} label="Back / 뒤로" /> : <a className="dashboard-secondary-action" href="/">DiffEvidence</a>}</div>
    {language ? null : <h1>DiffEvidence 이용약관 / Terms of Service</h1>}
    {language !== "en" ? <>
    <section id="terms-ko" lang="ko" aria-labelledby="terms-ko-title">
      <h2 id="terms-ko-title">이용약관</h2>
      <p>시행일: 2026년 12월 15일.</p>
      <p>운영자: Renggyu (개인 개발자). 문의: <a href="mailto:wjdrb3434@gmail.com">wjdrb3434@gmail.com</a>.</p>
      <h3>1. 서비스 내용</h3>
      <p>DiffEvidence는 GitHub 풀 리퀘스트(PR)가 밝힌 목적과 실제 변경이 맞는지 보여주는 근거 보고서를 제공합니다. 보고서는 PR 정보, 변경 내용, 검사 결과 같은 확인 가능한 근거를 먼저 모으고, 그 위에 자동 해석을 덧붙입니다.</p>
      <h3>2. 결과의 한계</h3>
      <p>보고서에는 틀리거나 빠진 내용이 있을 수 있으며 정확성이나 완전성을 보증하지 않습니다. 확인되지 않은 항목은 그렇게 표시하며, 보고서는 코드가 안전하거나 올바르다는 보증이 아닙니다. 병합·배포·승인 등 모든 결정과 그 결과는 사용자가 판단하고 책임집니다. 중요한 결정 전에는 원본 코드와 근거를 직접 확인해 주세요.</p>
      <h3>3. 허용되는 사용</h3>
      <p>권한이 있는 저장소에서만 서비스를 사용해 주세요. 서비스를 남용하거나, 자동화된 대량 요청을 보내거나, 접근 제어와 사용 한도를 우회하거나, 서비스 운영을 방해하는 행위는 허용되지 않으며 이런 경우 접근을 제한할 수 있습니다.</p>
      <h3>4. 유료 AI 분석과 사용 한도</h3>
      <p>AI 분석에는 비용이 들기 때문에 계정·저장소별로 사용량과 한도가 있을 수 있고, 한도를 넘으면 분석이 제한되거나 지연될 수 있습니다. 비공개 저장소 분석은 별도 동의가 필요합니다. 데이터 처리 방식은 <a href={privacyUrl}>개인정보처리방침</a>을 따릅니다.</p>
      <h3>5. 계정과 삭제</h3>
      <p>계정은 GitHub 로그인으로 이용합니다. 계정 메뉴의 Delete account 또는 <a href={deletionUrl}>계정 삭제 페이지</a>에서 언제든 삭제를 요청할 수 있으며, 이메일로도 요청할 수 있습니다.</p>
      <h3>6. 서비스 변경과 종료</h3>
      <p>서비스의 기능, 한도, 요금은 바뀔 수 있고 서비스가 중단되거나 종료될 수 있습니다. 이용약관을 바꾸면 이 페이지를 갱신하며, 이용자에게 불리하거나 중요한 변경은 시행 7일 전부터 이 페이지에 알립니다. 변경 후에도 서비스를 계속 이용하면 변경된 약관에 동의한 것으로 봅니다. 약관을 위반하면 접근을 중지하거나 계정을 해지할 수 있습니다.</p>
      <h3>7. 책임의 범위</h3>
      <p>서비스는 있는 그대로 제공됩니다. 관련 법이 허용하는 범위에서 운영자는 보고서에 기반한 결정이나 서비스 중단으로 생긴 손해에 책임을 지지 않습니다. 법이 책임을 배제하지 못하게 한 경우는 그 범위에서 제외합니다.</p>
    </section>
    </> : null}
    {language !== "ko" ? <>
    <section id="terms-en" lang="en" aria-labelledby="terms-en-title">
      <h2 id="terms-en-title">Terms of Service</h2>
      <p>Effective date: December 15, 2026.</p>
      <p>Operator: Renggyu, an individual developer. Contact: <a href="mailto:wjdrb3434@gmail.com">wjdrb3434@gmail.com</a>.</p>
      <h3>1. What the service does</h3>
      <p>DiffEvidence produces evidence reports that show whether a GitHub pull request (PR) matches its stated purpose. A report first gathers checkable evidence, such as PR details, the changes and check results, and then adds an automated interpretation on top.</p>
      <h3>2. Limits of results</h3>
      <p>Reports can be wrong or incomplete, and accuracy and completeness are not guaranteed. Items that could not be confirmed are marked as such, and a report is not a guarantee that code is safe or correct. You decide, and are responsible for, every decision such as merging, deploying or approving. Check the source code and evidence yourself before important decisions.</p>
      <h3>3. Acceptable use</h3>
      <p>Use the service only on repositories you are allowed to use it with. Abuse, automated mass requests, getting around access controls or usage limits, and interfering with the operation of the service are not allowed, and access may be restricted in those cases.</p>
      <h3>4. Paid AI analysis and limits</h3>
      <p>AI analysis has a cost, so usage and limits may apply per account or repository. Past a limit, analysis may be restricted or delayed. Private-repository analysis requires separate consent. How data is handled is described in the <a href={privacyUrl}>Privacy Policy</a>.</p>
      <h3>5. Account and deletion</h3>
      <p>You use the service by signing in with GitHub. You can request deletion at any time with Delete account in the account menu or on the <a href={deletionUrl}>account deletion page</a>, or by email.</p>
      <h3>6. Changes and termination</h3>
      <p>Features, limits and pricing may change, and the service may be paused or ended. If these terms change we update this page. Important or less favorable changes are posted here at least 7 days before they take effect. Continuing to use the service after a change means you accept the updated terms. We may suspend access or end an account that breaks these terms.</p>
      <h3>7. Liability</h3>
      <p>The service is provided as is. To the extent the law allows, the operator is not liable for loss arising from decisions based on a report or from service interruptions. Where the law does not allow liability to be excluded, that part is not excluded.</p>
    </section>
    </> : null}
    <nav className="store-information-links" aria-label="Terms navigation">
      {language && onLanguage ? <span className="store-information-language" role="group" aria-label="Language / 언어"><button type="button" lang="ko" aria-pressed={language === "ko"} onClick={() => onLanguage("ko")}>한국어</button><button type="button" lang="en" aria-pressed={language === "en"} onClick={() => onLanguage("en")}>English</button></span> : <><a href="#terms-ko" lang="ko">한국어</a><a href="#terms-en" lang="en">English</a></>}
      <a href={privacyUrl}>개인정보처리방침 / Privacy policy</a>
    </nav>
  </main>;
}
