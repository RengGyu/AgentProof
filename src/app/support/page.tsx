import type { Metadata } from "next";

export const metadata: Metadata = { title: "DiffEvidence 지원 / Support" };

const CONTACT = "wjdrb3434@gmail.com";

/** The App Store support URL: the same published contact as the privacy policy, in both languages. */
export default function SupportPage() {
  return <main className="github-dashboard store-information">
    <div className="store-information-top"><a className="dashboard-secondary-action" href="/">DiffEvidence</a></div>
    <h1>DiffEvidence 지원 / Support</h1>
    <section id="support-ko" lang="ko" aria-labelledby="support-ko-title">
      <h2 id="support-ko-title">지원</h2>
      <p>문의와 오류 신고: <a href={`mailto:${CONTACT}`}>{CONTACT}</a> (운영자: Renggyu). 비밀번호, 토큰, 비공개 코드는 메일에 적지 마세요.</p>
      <h3>저장소가 목록에 없어요</h3>
      <p>GitHub에서 DiffEvidence 앱이 그 저장소에 설치되어 있고, 로그인한 계정에 접근 권한이 있는지 확인해 주세요.</p>
      <h3>보고서 내용이 틀린 것 같아요</h3>
      <p>보고서는 자동으로 작성되며 틀릴 수 있습니다. 보고서의 해당 항목에서 문제를 신고할 수 있고, 근거로 표시된 코드를 직접 확인할 수 있습니다.</p>
      <h3>계정을 삭제하고 싶어요</h3>
      <p>설정의 계정 삭제 또는 <a href="/account/delete">계정 삭제 페이지</a>를 이용해 주세요.</p>
    </section>
    <section id="support-en" lang="en" aria-labelledby="support-en-title">
      <h2 id="support-en-title">Support</h2>
      <p>Questions and problem reports: <a href={`mailto:${CONTACT}`}>{CONTACT}</a> (operator: Renggyu). Please do not send passwords, tokens or private code by email.</p>
      <h3>A repository is missing</h3>
      <p>Check that the DiffEvidence app is installed on that repository in GitHub and that the account you signed in with can access it.</p>
      <h3>A report looks wrong</h3>
      <p>Reports are written automatically and can be wrong. You can report a problem on the row itself and check the cited code directly.</p>
      <h3>Delete my account</h3>
      <p>Use Delete account in Settings, or the <a href="/account/delete">account deletion page</a>.</p>
    </section>
    <nav className="store-information-links" aria-label="Support navigation">
      <a href="/privacy">개인정보처리방침 / Privacy</a><a href="/terms">이용약관 / Terms</a>
    </nav>
  </main>;
}
