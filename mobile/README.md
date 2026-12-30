# DiffEvidence 모바일 앱

웹 서비스와 같은 보고서를 휴대폰에서 읽는 앱입니다. React 화면을 Capacitor로 감싼 iOS·Android 프로젝트이고, 분석과 저장은 웹 서버가 합니다.

- 화면 코드는 `src/`에 있고, 보고서 화면은 저장소 맨 위 `src/`의 것을 함께 씁니다.
- 로그인 정보는 기기의 보안 저장소(iOS Keychain, Android Keystore)에만 둡니다.
- 로그인 없이 예시 자료로 화면을 둘러볼 수 있습니다.

## 빌드

저장소 맨 위에서 `pnpm install`을 먼저 실행합니다. 그다음 이 폴더에서 실행합니다.

```bash
pnpm install --ignore-workspace
VITE_AGENTPROOF_API_URL=https://서버-주소 pnpm build
pnpm exec cap sync ios
pnpm exec cap sync android
```

그 뒤 Xcode로 `ios/App/App.xcworkspace`를, Android Studio로 `android/`를 엽니다. 알림을 쓰려면 서버에 APNs·FCM 설정이 필요하고, Android는 `android/app/google-services.json`도 필요합니다. 이 파일은 저장소에 올리지 않습니다.

## 확인

```bash
pnpm typecheck
```

시험은 저장소 맨 위에서 실행합니다.

```bash
pnpm exec vitest run --config mobile/vitest.config.ts
```
