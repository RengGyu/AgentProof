# D6. 스크린샷 규격과 촬영 계획

2026-11-18(KST) 공식 가이드 기준. 수치가 바뀌면 현재 스토어 업로드 슬롯과 공식 규격을 사용한다. 현재 iOS 프로젝트는 `TARGETED_DEVICE_FAMILY = "1,2"`로 iPad도 대상이다. [iOS 프로젝트](../../mobile/ios/App/App.xcodeproj/project.pbxproj)

| 업로드 슬롯 | 픽셀·형식·수량 |
|---|---|
| Apple iPhone Dynamic Island medium | 기본 계획 iPhone 16 Pro/17의 1206 × 2622 세로. 1179 × 2556도 해당 디스플레이에 허용된다. 1–10장, JPEG 또는 투명도 없는 PNG. |
| Apple iPhone Dynamic Island large | 별도 큰 화면용 선택 세트 1320 × 2868 세로. 기종별 1290 × 2796 또는 1260 × 2736도 공식 표에서 허용된다. 콘솔이 보조 iPhone 슬롯을 요구하면 요구된 해당 크기도 제공한다. |
| Apple iPad 13-inch | 2064 × 2752 세로 또는 2048 × 2732 세로. 1–10장, JPEG 또는 투명도 없는 PNG. iPad 실제 앱 레이아웃에서 촬영. |
| Google Play Phone | 1080 × 1920 세로 4장 계획. JPEG 또는 24-bit RGB PNG, alpha 없음. 일반 스크린샷 최소 2장 필요·기기 슬롯당 최대 8장, 짧은 변 320px 이상, 긴 변 3840px 이하이자 짧은 변의 2배 이하. |
| Google Play Tablets / Chromebook | 배포 장치와 콘솔 슬롯이 해당할 때 각 폼팩터에서 1920 × 1080 가로(또는 1080 × 1920 세로) 4장 계획. 7″와 10″에서 각각 기기 레이아웃으로 캡처. |
| Google Play Feature graphic | 스크린샷과 별도 자산. 1024 × 500, JPEG 또는 24-bit RGB PNG, alpha 없음. |

[Apple 스크린샷 필수 기기·픽셀](https://developer.apple.com/help/app-store-connect/reference/app-information/screenshot-specifications) · [Google Play 미리보기 에셋](https://support.google.com/googleplay/android-developer/answer/9866151)

## 장면 순서

| 순서 | 장면 | 촬영 방법 |
|---|---|---|
| 01 | 보고서 요약 | 승인된 예시 PR의 보고서를 실제 제출 앱에서 연다. PR 주제와 요구사항 요약이 읽히는 상태. |
| 02 | 근거 상세 | 요구사항 행을 펼쳐 검사/파일 참조와 한계를 보여준다. 화면에 실제 표시되는 데이터를 사용. |
| 03 | 저장소와 PR 목록 | 승인된 테스트 저장소를 선택해 PR 목록과 저장 보고서 상태를 보여준다. |
| 04 | 최근 활동 | Workspace menu → Inbox로 들어가 승인된 알림 활동이 있는 상태. 불가능하면 근거가 있는 다른 실제 워크스페이스 화면 사용. |
| 05 | 보고서 언어 설정(선택) | Workspace menu → Settings에서 보고서 언어 선택 장면. 한국어 소개에는 한국어 보고서 화면이 있으면 사용하되 앱 전체 UI 번역으로 표시하지 않는다. |

샘플로 캡처할 때는 Fictional sample 표시를 유지하고 그 모드에 없는 저장소·로그인·Inbox 기능은 별도 승인된 실제 캡처로만 제공한다. 확인 전인 검사 상태 또는 분석 결과를 시각적으로 만들어 넣지 않는다. 실제 저장소/개인 데이터, 이메일, 토큰이 포함되지 않았는지 확인한다. iOS·Android 앱과 기기 레이아웃별로 각각 검수한다. 앱 버전, 언어, 기기, 장면명, 원본과 내보낸 픽셀, 슬롯, 샘플 사용 여부를 기록한다. [샘플 구현](../../src/components/StoreReviewDemo.tsx) · [워크스페이스 구현](../../src/components/PublicGitHubDashboard.tsx) · [Apple §2.3](https://developer.apple.com/app-store/review/guidelines/#accurate-metadata)

| 파일명 예 | 슬롯 | 앱/언어 | 실기기 또는 시뮬레이터 | 크기 | 자원 |
|---|---|---|---|---|---|
| `ios-iphone-medium-en-US-01-report.png` | Apple iPhone medium | DiffEvidence / en-US | iPhone 16 Pro | 1206 × 2622 | 승인된 샘플/예시 PR |
| `ios-ipad-13-ko-KR-02-evidence.png` | Apple iPad 13″ | DiffEvidence / ko-KR | iPad Pro 13″ | 2064 × 2752 | 승인된 한국어 예시 |
| `play-phone-en-US-03-prs.png` | Google Play Phone | DiffEvidence / en-US | Android 폰 | 1080 × 1920 | 승인된 예시 PR |

표는 제출용 파일명과 장면 예시다.

## E85 Play 휴대전화 스크린샷 (2026-12-11)

1080 × 1920 세로 PNG, 24-bit RGB(알파 없음), 각 250 KB 이하. 실제 화면 컴포넌트와 앱 CSS를 로컬 Chrome(360 × 640 CSS, DPR 3)에 띄워 찍었다(`scripts/dev/report-screen`). 기기 프레임·상태 표시줄 없음. 보고서 화면은 내장 가상 샘플(가상 저장소, "가상 샘플 · 읽기 전용" 표시 유지)이라 제3자 저장소 문장이 없다. 한국어 세트의 보고서는 한국어 샘플이다. 로그인·개인정보·삭제 화면은 앱 자체가 영어(개인정보는 한·영 병기)라 두 세트에 같은 화면이 들어간다.

| 파일 | 화면 | 출처 |
|---|---|---|
| [ko 01](screenshots/ko/play-phone-ko-KR-01-report-summary.png) · [en 01](screenshots/en/play-phone-en-US-01-report-summary.png) | 보고서 요약: 목적 카드와 판정, 남은 확인 한 줄 | 샘플 |
| [ko 02](screenshots/ko/play-phone-ko-KR-02-row-evidence.png) · [en 02](screenshots/en/play-phone-en-US-02-row-evidence.png) | 행을 펼친 근거: 수정, 요약 근거 파일 칩, 참고 | 샘플 |
| [ko 03](screenshots/ko/play-phone-ko-KR-03-check-and-conflict.png) · [en 03](screenshots/en/play-phone-en-US-03-check-and-conflict.png) | 확인 필요와 불일치 행(판정이 틀릴 수 있음을 숨기지 않음) | 샘플 |
| [ko 04](screenshots/ko/play-phone-ko-KR-04-sign-in.png) · [en 04](screenshots/en/play-phone-en-US-04-sign-in.png) | 로그인 첫 화면(심사 빌드: View sample report 버튼 포함) | 실화면 |
| [ko 05](screenshots/ko/play-phone-ko-KR-05-privacy.png) · [en 05](screenshots/en/play-phone-en-US-05-privacy.png) | 앱 안 개인정보처리방침 | 실화면 |
| [ko 06](screenshots/ko/play-phone-ko-KR-06-account-deletion.png) · [en 06](screenshots/en/play-phone-en-US-06-account-deletion.png) | 로그인 전 계정 삭제 안내. 좌우 여백이 없는 실제 모습이라 목록 업로드는 권하지 않음 | 실화면 |

04는 심사 빌드(`VITE_AGENTPROOF_STORE_REVIEW_DEMO_ENABLED=true`) 화면이다. 일반 배포 빌드에는 View sample report 버튼이 없으므로, 일반 빌드를 올린다면 기기에서 다시 찍는다.

### 기기·운영 환경에서 찍어야 하는 화면

로그인과 운영 API가 있어야 실제 모습이 나와 로컬에서 만들지 않았다. Android 1080 × 1920 에뮬레이터(또는 실기기)에서 제출 빌드로 찍고, 상태 표시줄이 들어가면 1080 × 1920을 유지한 채 저장한다.

1. **저장소와 PR 목록**: 심사용 계정으로 로그인 → 상단 저장소 메뉴에서 공개 샘플 저장소 선택 → PR 목록과 저장 보고서 상태가 보이는 상태.
2. **분석 진행 중**: 같은 저장소에서 저장 보고서가 없는 PR을 골라 Generate report → '서버에서 분석 중… / 분석은 보통 1~3분 걸립니다' 줄이 보일 때. 유료 분석 1회가 생긴다.
3. **문제 신고(선택)**: 저장 보고서 행을 펼쳐 맨 아래 '이 행의 문제 신고'를 연 상태. 보내기는 누르지 않는다(마이그레이션 `202612040001` 적용 전에는 저장되지 않음).
4. **로그인 후 계정 삭제**: Workspace menu → Delete account 화면.

## 11월 18일 실제 촬영 결과 (E85 이전 화면 — 업로드하지 않는다)

아래 사진은 표가 넓은 화면용으로 보이던 E84 이전 보고서 화면과 옛 샘플("2 change descriptions in details", 판정 칩만 있는 행)이다. 현재 화면과 다르므로 위 E85 세트로 대체한다.


| 촬영 환경 | 사진과 확인한 내용 | 제출 상태 |
|---|---|---|
| Android API 36 에뮬레이터 · 1080 × 1920 | [샘플 요약](/Users/jeonggyuju/.codex/artifacts/agentproof-mobile-20261118/android-sample-final-rgb.png) · [펼친 상세](/Users/jeonggyuju/.codex/artifacts/agentproof-mobile-20261118/android-detail-final-rgb.png) · [환영](/Users/jeonggyuju/.codex/artifacts/agentproof-mobile-20261118/android-welcome-final-rgb.png) · [개인정보](/Users/jeonggyuju/.codex/artifacts/agentproof-mobile-20261118/android-privacy-final-rgb.png) | 실제 OS 뷰포트에서 촬영한 Play Phone 후보 4장. 원본과 무알파 RGB 후보의 크기·픽셀을 확인했다. |
| Android API 36 에뮬레이터 · 1080 × 2400 | 비로그인 샘플의 [접힌 요약](/Users/jeonggyuju/.codex/artifacts/agentproof-mobile-20261118/android-sample.png)과 [펼친 행](/Users/jeonggyuju/.codex/artifacts/agentproof-mobile-20261118/android-sample-expanded.png). 실제 앱 화면과 시스템 표시줄이 들어 있다. | 동작 기록. 긴 변이 짧은 변의 2배를 넘는다. Play 후보는 위 1080 × 1920 세트에 있다. |
| 로컬 Chrome · 360 × 640 CSS · DPR 3 · 1080 × 1920 RGB | 동일 최종 웹 번들의 [환영](/Users/jeonggyuju/.codex/artifacts/agentproof-mobile-20261118/browser-welcome.png), [샘플 요약](/Users/jeonggyuju/.codex/artifacts/agentproof-mobile-20261118/browser-sample.png), [상세 진입](/Users/jeonggyuju/.codex/artifacts/agentproof-mobile-20261118/browser-detail.png), [상세 본문](/Users/jeonggyuju/.codex/artifacts/agentproof-mobile-20261118/browser-detail-content.png), [개인정보](/Users/jeonggyuju/.codex/artifacts/agentproof-mobile-20261118/browser-privacy.png). 로그인 없이 localhost에서 촬영했다. | 장면과 문구 검수용. 네이티브 제출 이미지로 확인되지 않았다. |
| iPhone 17 Pro 시뮬레이터 · 1206 × 2622 | [샘플 요약](/Users/jeonggyuju/.codex/artifacts/agentproof-mobile-20261118/iphone-sample-final-rgb.png) · [펼친 상세](/Users/jeonggyuju/.codex/artifacts/agentproof-mobile-20261118/iphone-detail-final-rgb.png) · [환영](/Users/jeonggyuju/.codex/artifacts/agentproof-mobile-20261118/iphone-welcome-final-rgb.png) · [개인정보](/Users/jeonggyuju/.codex/artifacts/agentproof-mobile-20261118/iphone-privacy-final-rgb.png) | 실제 앱에서 촬영한 무알파 RGB PNG 4장. 원본과 동일한 크기·픽셀을 확인했다. |
| iPad Pro 13″(M5) 시뮬레이터 · 2064 × 2752 | [샘플 요약](/Users/jeonggyuju/.codex/artifacts/agentproof-mobile-20261118/ipad-sample-final-rgb.png) · [펼친 상세](/Users/jeonggyuju/.codex/artifacts/agentproof-mobile-20261118/ipad-detail-final-rgb.png) · [환영](/Users/jeonggyuju/.codex/artifacts/agentproof-mobile-20261118/ipad-welcome-final-rgb.png) · [개인정보](/Users/jeonggyuju/.codex/artifacts/agentproof-mobile-20261118/ipad-privacy-final-rgb.png) | 실제 앱에서 촬영한 무알파 RGB PNG 4장. 원본과 동일한 크기·픽셀을 확인했다. |

[빌드·촬영 기록](/Users/jeonggyuju/.codex/artifacts/agentproof-mobile-20261118/C-RESULT.md) · [감독관이 눈으로 확인한 7개 화면 축소 보기](/Users/jeonggyuju/.codex/artifacts/agentproof-20261118-supervisor/C-visual-inspection.jpg)

[네이티브 사진 미리보기](/Users/jeonggyuju/.codex/artifacts/agentproof-20261118-supervisor/D6-native-contact.jpg) · [감독관 픽셀 검증](/Users/jeonggyuju/.codex/artifacts/agentproof-20261118-supervisor/D6-pixel-verification.json)

iOS는 시뮬레이터용 앱에 최종 웹 번들을 복사했고 Android는 디버그 APK를 사용했다. 두 실행 번들의 JS SHA-256은 최종 웹 번들과 일치한다. 서명 배포 빌드와 실기기 동작은 제출 전에 확인한다.
