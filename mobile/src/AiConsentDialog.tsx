import { useEffect, useRef } from 'react';
import type { AppLanguage } from '../../src/lib/app-language';

const COPY = {
  en: {
    title: 'Send PR content to Anthropic for AI analysis?',
    intro: 'To make a report, DiffEvidence sends the following to the Claude API of Anthropic, an AI company in the United States:',
    items: ['The PR title and description, and linked issue text', 'Parts of the changed code', 'Test and check results'],
    automatic: 'With automatic analysis on, new pull requests and new commits are sent the same way. You can turn it off in Settings.',
    automaticOn: 'Automatic analysis is on for this account, so new pull requests and new commits are sent the same way.',
    declined: 'If you don’t agree, the analysis does not start. You can still read saved reports.',
    declinedAutomatic: 'If you don’t agree, automatic analysis is turned off for all your repositories. You can still read saved reports.',
    privacy: 'Privacy policy', decline: 'Don’t agree', agree: 'Agree and continue'
  },
  ko: {
    title: 'AI 분석을 위해 PR 내용을 Anthropic에 보낼까요?',
    intro: '보고서를 만들기 위해 아래 내용을 미국 AI 업체 Anthropic의 Claude API로 보냅니다.',
    items: ['PR 제목·설명과 연결된 이슈 글', '변경된 코드 일부', '테스트·검사 결과'],
    automatic: '자동 분석을 켜면 새 PR과 새 커밋도 같은 방식으로 보냅니다. 설정에서 끌 수 있습니다.',
    automaticOn: '이 계정은 자동 분석이 켜져 있어 새 PR과 새 커밋도 같은 방식으로 보냅니다.',
    declinedAutomatic: '동의하지 않으면 모든 저장소의 자동 분석을 끕니다. 저장된 보고서는 계속 볼 수 있습니다.',
    declined: '동의하지 않으면 분석을 시작하지 않습니다. 저장된 보고서는 계속 볼 수 있습니다.',
    privacy: '개인정보처리방침', decline: '동의 안 함', agree: '동의하고 계속'
  }
} as const;

/** Names the AI provider and what it receives, before the first transfer (App Store guideline 5.1.2(i)). Uses the workspace's dialog styles. */
export function AiConsentDialog({ language, automaticOn = false, onAnswer }: { language: AppLanguage; /** Asked because automatic analysis is already on. */ automaticOn?: boolean; onAnswer: (agreed: boolean) => void }) {
  const t = COPY[language];
  const ref = useRef<HTMLElement>(null);
  useEffect(() => { ref.current?.focus(); }, []);
  return <div className="github-dashboard ai-consent-layer">
    <div className="dashboard-dialog-backdrop" aria-hidden="true" />
    <section ref={ref} tabIndex={-1} className="analysis-choice-dialog" role="alertdialog" aria-modal="true" aria-labelledby="ai-consent-title" aria-describedby="ai-consent-body" lang={language === 'ko' ? 'ko' : undefined} onKeyDown={event => { if (event.key === 'Escape') onAnswer(false); }}>
      <div id="ai-consent-body" className="ai-consent-body">
        <h3 id="ai-consent-title">{t.title}</h3>
        <p>{t.intro}</p>
        <ul>{t.items.map(item => <li key={item}>{item}</li>)}</ul>
        <p>{automaticOn ? t.automaticOn : t.automatic}</p>
        <p>{automaticOn ? t.declinedAutomatic : t.declined}</p>
        <a href="/privacy">{t.privacy}</a>
      </div>
      <div className="analysis-choice-actions">
        <button type="button" className="dashboard-text-action" onClick={() => onAnswer(false)}>{t.decline}</button>
        <button type="button" className="dashboard-primary-action" onClick={() => onAnswer(true)}>{t.agree}</button>
      </div>
    </section>
  </div>;
}
