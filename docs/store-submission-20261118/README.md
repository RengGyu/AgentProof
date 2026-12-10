# DiffEvidence 스토어 제출 자료

기준 소스는 `17fb77fe`이며 정책 확인일은 2026-11-18(KST)이다. 앱 이름은 DiffEvidence, iOS 번들 ID와 Android 패키지명은 `app.agentproof.mobile`, 소스의 사용자 표시 버전은 `1.0`이다. 실제 제출 파일의 버전과 빌드 번호는 업로드 대상에서 확인한다. [iOS 프로젝트](../../mobile/ios/App/App.xcodeproj/project.pbxproj) · [Android 빌드 설정](../../mobile/android/app/build.gradle)

| 항목 | 문서 |
|---|---|
| D1 스토어 소개·분류·연령 | [ko/en 입력 원고](D1-listings-and-ratings.md) |
| D2 개인정보 | [애플·구글 신고 매핑](D2-privacy.md) |
| D3 Apple 로그인 정책 | [4.8 적용 논리와 심사 메모](D3-apple-login.md) |
| D4 심사 접근 | [GitHub 로그인과 2FA](D4-review-access.md) |
| D5 Play 비공개 테스트 | [ko/en 모집·안내와 14일 운영표](D5-play-test.md) |
| D6 스크린샷 | [기기 규격과 장면표](D6-screenshots.md) |
| D8 Play 비공개 테스트 점검(E85) | [Data safety·소개문·스크린샷·심사·테스트](D8-play-closed-test-e85.md) |
| D7 마이그레이션 이력 | [판단 및 보정 초안](D7-migration-history.md) · [32개 버전 비교 SQL](D7-migration-compare.sql) |

- **VERIFIED**는 소스, 문서 또는 직접 확인한 사실이다. **REPORTED**는 제3자의 보고다. **UNCLEAR**는 최종 바이너리·콘솔·계약·운영 증거 등으로 확인할 항목이다.
- 공개 [개인정보처리방침](https://agentproof-pearl.vercel.app/privacy), [계정 삭제](https://agentproof-pearl.vercel.app/account/delete)는 2026-11-18 익명 HTTPS 요청에서 각 HTTP 200이었다. 11월 17일 웹 배포 영수증에 한국어·영어 정책과 로그인 후 삭제 입력 화면 표시가 기록됐다. 실제 삭제 완료는 미확인이다.
- 제출 전에 운영자가 확인할 항목은 D2의 배포 SDK·호스팅·처리 계약, D3/D4의 Apple 판단과 재사용 가능한 정식 심사 접근, D5의 Play 계정 적용 여부, D6의 스토어 업로드용 실제 캡처다. D7은 향후 DB 배포를 위한 별도 운영 작업이다.

11월 18일 무서명 빌드와 실제 촬영물은 [빌드 인계](/Users/jeonggyuju/.codex/artifacts/agentproof-mobile-20261118/C-RESULT.md)와 [D6 촬영 결과](D6-screenshots.md)에 있다.
