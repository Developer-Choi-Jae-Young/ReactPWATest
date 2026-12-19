# React PWA Test

React로 만든 PWA 기능 테스트 앱입니다. 카페 주문 완료 상황을 예시로 시스템 알림과 Android 진동벨을 시험하고, 기기별 설치 및 브라우저 지원 상태를 확인할 수 있습니다.

## 주요 기능

- **PWA 설치:** Android에서는 브라우저가 설치 이벤트를 제공할 때 설치 버튼을 표시합니다. iOS에서는 Safari의 ‘홈 화면에 추가’ 절차를 안내합니다.
- **알림 테스트:** 알림 권한을 요청하고, 등록된 Service Worker의 `showNotification()`으로 주문 완료 알림을 표시합니다.
- **Android 진동벨:** 알림 전송 후 또는 ‘진동 테스트’ 버튼으로 3초 진동, 1초 정지를 반복합니다. ‘진동 정지’ 버튼으로 종료할 수 있습니다. 화면이 숨겨지면 진동을 멈추고, 다시 보이면 재개를 시도합니다.
- **환경 확인:** OS, 브라우저, PWA 실행 여부, 보안 컨텍스트, 알림 권한, 브라우저 API 및 Service Worker 상태를 화면에 표시합니다.
- **삼성 브라우저 안내:** 알림 권한 요청이 실패하면 Chrome으로 열기, 설치하기, 주소 복사 기능을 안내합니다.

## 실행 방법

Node.js와 npm이 필요합니다. 저장소 루트에서 다음 명령을 실행하세요.

```bash
cd my-pwa-app
npm ci
npm start
```

개발 서버는 기본적으로 `http://localhost:3000`에서 열립니다. 배포용 파일은 `npm run build`로 `my-pwa-app/build`에 생성합니다.

## 테스트 방법

1. 앱을 열고 ‘브라우저 및 환경 확인’에서 기기와 API 지원 상태를 확인합니다.
2. ‘알림 권한 요청’을 누르고 브라우저의 권한 요청을 허용합니다.
3. ‘알림 보내기’를 누르면 주문 완료 시스템 알림을 전송합니다. Android에서는 전송 후 반복 진동도 시작합니다.
4. Android에서 진동만 확인하려면 ‘진동 테스트’를 누르고, 끝낼 때 ‘진동 정지’를 누릅니다.

알림은 보안 컨텍스트(HTTPS 또는 localhost)와 Notification API, 활성화된 Service Worker가 필요합니다. Service Worker 등록은 **프로덕션 빌드에서만** 실행되므로, 알림까지 시험하려면 빌드 결과물을 HTTPS 또는 localhost로 제공하세요. `npm start` 개발 서버에서는 Service Worker가 등록되지 않아 ‘알림 보내기’가 실패할 수 있습니다.

이 앱은 현재 열린 페이지에서 직접 알림을 보내는 테스트 앱입니다. 서버에서 보내는 푸시 알림이나 앱이 닫힌 상태의 알림 전송은 구현되어 있지 않습니다. 진동은 Android의 Vibration API를 지원하는 브라우저에서 화면이 켜져 있을 때 동작하며, 실제 알림 표시와 진동 동작은 기기 및 브라우저 설정에 따라 달라질 수 있습니다.

## 프로젝트 구성

| 경로 | 역할 |
| --- | --- |
| `my-pwa-app/src/App.js` | 설치 안내, 알림, 진동, 환경 확인 UI와 동작 |
| `my-pwa-app/src/service-worker.js` | 앱 파일 사전 캐시와 이미지 런타임 캐시 |
| `my-pwa-app/src/serviceWorkerRegistration.js` | 프로덕션 Service Worker 등록 |
| `my-pwa-app/public/manifest.json` | 앱 이름, 아이콘, 독립 실행 화면 설정 |

기술 스택은 React, Create React App(`react-scripts`), Workbox 기반 Service Worker입니다.
