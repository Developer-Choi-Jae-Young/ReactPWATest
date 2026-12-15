import React, { useEffect, useRef, useState } from "react";
import "./App.css";

// 비동기 작업 타임아웃 처리
const withTimeout = (promise, ms, message) => {
  let timer;

  return Promise.race([
    promise,
    new Promise((_, reject) => {
      timer = setTimeout(() => {
        reject(new Error(message));
      }, ms);
    }),
  ]).finally(() => clearTimeout(timer));
};

// 알림 권한 확인
const getNotificationPermission = () => {
  if (!("Notification" in window)) {
    return "unsupported";
  }

  return Notification.permission;
};

function App() {
  const [installPrompt, setInstallPrompt] = useState(null);

  const [isIOS, setIsIOS] = useState(false);
  const [isAndroid, setIsAndroid] = useState(false);
  const [isSamsungBrowser, setIsSamsungBrowser] =
    useState(false);

  const [isStandalone, setIsStandalone] = useState(false);

  // 설치 안내 팝업
  const [showIOSGuide, setShowIOSGuide] = useState(false);
  const [showChromeGuide, setShowChromeGuide] =
    useState(false);

  // 알림 관련 상태
  const [activeAction, setActiveAction] = useState(null);

  const isNotifying = activeAction !== null;

  const [notificationPermission, setNotificationPermission] =
    useState(getNotificationPermission);

  const [notificationMessage, setNotificationMessage] =
    useState("");

  // 권한 요청 중복 방지
  const pendingPermissionRef = useRef(null);

  useEffect(() => {
    const userAgent = navigator.userAgent;

    // 1. OS 및 브라우저 감지
    const ios =
      /iPhone|iPad|iPod/i.test(userAgent) ||
      (navigator.platform === "MacIntel" &&
        navigator.maxTouchPoints > 1);

    const android = /Android/i.test(userAgent);

    const samsungBrowser =
      /SamsungBrowser/i.test(userAgent);

    setIsIOS(ios);
    setIsAndroid(android);
    setIsSamsungBrowser(samsungBrowser);

    // 2. PWA 실행 상태 확인
    const displayMode = window.matchMedia(
      "(display-mode: standalone)"
    );

    const standalone =
      displayMode.matches ||
      navigator.standalone === true;

    setIsStandalone(standalone);

    // 3. 알림 권한 확인
    setNotificationPermission(
      getNotificationPermission()
    );

    // 4. Android 설치 이벤트
    const handleBeforeInstallPrompt = (event) => {
      event.preventDefault();

      setInstallPrompt(event);
    };

    // 5. 설치 완료 이벤트
    const handleAppInstalled = () => {
      setInstallPrompt(null);
      setShowIOSGuide(false);

      console.log("PWA 설치 완료");
    };

    // 6. PWA 실행 상태 변경
    const handleDisplayModeChange = () => {
      const standalone =
        displayMode.matches ||
        navigator.standalone === true;

      setIsStandalone(standalone);

      if (standalone) {
        setShowIOSGuide(false);
      }
    };

    // 7. 알림 권한 갱신
    const refreshPermission = () => {
      setNotificationPermission(
        getNotificationPermission()
      );
    };

    const handleVisibilityChange = () => {
      if (document.visibilityState === "visible") {
        refreshPermission();
      }
    };

    window.addEventListener(
      "beforeinstallprompt",
      handleBeforeInstallPrompt
    );

    window.addEventListener(
      "appinstalled",
      handleAppInstalled
    );

    window.addEventListener(
      "focus",
      refreshPermission
    );

    document.addEventListener(
      "visibilitychange",
      handleVisibilityChange
    );

    if (displayMode.addEventListener) {
      displayMode.addEventListener(
        "change",
        handleDisplayModeChange
      );
    } else if (displayMode.addListener) {
      displayMode.addListener(
        handleDisplayModeChange
      );
    }

    // 8. iOS 자동 설치 안내
    if (ios && !standalone) {
      setShowIOSGuide(true);
    }

    console.log("브라우저 환경:", {
      userAgent,
      ios,
      android,
      samsungBrowser,
      standalone,
      permission: getNotificationPermission(),
    });

    return () => {
      window.removeEventListener(
        "beforeinstallprompt",
        handleBeforeInstallPrompt
      );

      window.removeEventListener(
        "appinstalled",
        handleAppInstalled
      );

      window.removeEventListener(
        "focus",
        refreshPermission
      );

      document.removeEventListener(
        "visibilitychange",
        handleVisibilityChange
      );

      if (displayMode.removeEventListener) {
        displayMode.removeEventListener(
          "change",
          handleDisplayModeChange
        );
      } else if (displayMode.removeListener) {
        displayMode.removeListener(
          handleDisplayModeChange
        );
      }
    };
  }, []);

  // ==========================================
  // Chrome 실행
  // ==========================================

  const handleOpenChrome = () => {
    const currentUrl = new URL(window.location.href);

    const scheme =
      currentUrl.protocol.replace(":", "");

    const target =
      currentUrl.host +
      currentUrl.pathname +
      currentUrl.search;

    const fallback = encodeURIComponent(
      "https://play.google.com/store/apps/details?id=com.android.chrome"
    );

    const intentUrl =
      `intent://${target}` +
      `#Intent;` +
      `scheme=${scheme};` +
      `package=com.android.chrome;` +
      `action=android.intent.action.VIEW;` +
      `S.browser_fallback_url=${fallback};` +
      `end`;

    console.log("Chrome Intent:", intentUrl);

    // Android Chrome 실행 시도
    window.location.href = intentUrl;
  };

  // ==========================================
  // 사이트 주소 복사
  // ==========================================

  const handleCopyUrl = async () => {
    try {
      await navigator.clipboard.writeText(
        window.location.href
      );

      alert(
        "주소가 복사되었습니다.\n" +
        "Chrome을 실행하고 주소를 붙여넣어 주세요."
      );

    } catch (error) {
      window.prompt(
        "아래 주소를 복사한 후 Chrome에서 열어 주세요.",
        window.location.href
      );
    }
  };

  // ==========================================
  // Android PWA 설치
  // ==========================================

  const handleInstall = async () => {
    if (!installPrompt) return;

    try {
      await installPrompt.prompt();

      const { outcome } =
        await installPrompt.userChoice;

      console.log("설치 결과:", outcome);

    } catch (error) {
      console.error("설치 오류:", error);

    } finally {
      setInstallPrompt(null);
    }
  };

  // ==========================================
  // 알림 권한 요청
  // ==========================================

  const requestNotificationPermission = async () => {
    if (!window.isSecureContext) {
      throw new Error(
        "HTTPS 환경에서만 알림을 사용할 수 있습니다."
      );
    }

    if (!("Notification" in window)) {
      setNotificationPermission("unsupported");

      throw new Error(
        "Notification API를 지원하지 않습니다."
      );
    }

    let permission = Notification.permission;

    console.log("권한 요청 전:", permission);

    setNotificationPermission(permission);

    // 이미 허용된 상태
    if (permission === "granted") {
      return permission;
    }

    // 이미 차단된 상태
    if (permission === "denied") {
      throw new Error(
        "알림 권한이 차단되었습니다.\n" +
        "브라우저 및 앱 알림 설정을 확인해 주세요."
      );
    }

    // 미설정 상태에서 권한 요청
    if (permission === "default") {
      setNotificationMessage(
        "알림 권한 요청 중입니다.\n" +
        "권한 팝업을 확인해 주세요."
      );

      // 기존 권한 요청이 끝나지 않았다면 중복 호출 방지
      if (pendingPermissionRef.current) {
        throw new Error(
          "이전 알림 권한 요청이 아직 완료되지 않았습니다."
        );
      }

      // 사용자 클릭 이벤트에서 직접 권한 요청
      const permissionRequest =
        Notification.requestPermission();

      pendingPermissionRef.current =
        permissionRequest;

      const clearPending = () => {
        pendingPermissionRef.current = null;

        setNotificationPermission(
          getNotificationPermission()
        );
      };

      permissionRequest.then(
        clearPending,
        clearPending
      );

      // 삼성 인터넷은 진단 목적의 15초 제한 적용
      const timeout = isSamsungBrowser
        ? 15000
        : 60000;

      permission = await withTimeout(
        permissionRequest,
        timeout,
        "알림 권한 요청 시간 초과"
      );
    }

    setNotificationPermission(permission);

    console.log("권한 요청 후:", permission);

    if (permission !== "granted") {
      throw new Error(
        `알림 권한이 허용되지 않았습니다. (${permission})`
      );
    }

    return permission;
  };

  // ==========================================
  // 오류 메시지 처리
  // ==========================================

  const handleNotificationError = (
    step,
    error
  ) => {
    const permission =
      getNotificationPermission();

    setNotificationPermission(permission);

    const message = [
      `실패 단계: ${step}`,
      `오류: ${error.message}`,
      `알림 권한: ${permission}`,
      `Android: ${isAndroid}`,
      `삼성 브라우저: ${isSamsungBrowser}`,
      `PWA 실행: ${isStandalone}`,
      `HTTPS: ${window.isSecureContext}`,
    ].join("\n");

    setNotificationMessage(message);

    console.error(message);

    // 삼성 브라우저에서 권한 요청 실패 시
    // Chrome 전환 안내 팝업 표시
    if (
      isAndroid &&
      isSamsungBrowser &&
      step === "알림 권한 요청" &&
      permission !== "granted"
    ) {
      setShowChromeGuide(true);

      return;
    }

    alert(message);
  };

  // ==========================================
  // 알림 권한 요청 버튼
  // ==========================================

  const handlePermissionRequest = async () => {
    if (isNotifying) return;

    setActiveAction("permission");
    setNotificationMessage("");

    try {
      const before =
        getNotificationPermission();

      const after =
        await requestNotificationPermission();

      const message = [
        "알림 권한 확인 성공",
        `요청 전: ${before}`,
        `요청 후: ${after}`,
      ].join("\n");

      setNotificationMessage(message);

      console.log(message);

    } catch (error) {
      handleNotificationError(
        "알림 권한 요청",
        error
      );

    } finally {
      setActiveAction(null);
    }
  };

  // ==========================================
  // 시스템 알림 보내기
  // ==========================================

  const handleNotification = async () => {
    if (isNotifying) return;

    let step = "초기화";

    setActiveAction("notification");
    setNotificationMessage("");

    try {
      // 1. 알림 권한 확인
      step = "알림 권한 요청";

      await requestNotificationPermission();

      // 2. Service Worker 지원 확인
      step = "Service Worker 지원 확인";

      if (!("serviceWorker" in navigator)) {
        throw new Error(
          "Service Worker를 지원하지 않습니다."
        );
      }

      // 3. Service Worker 등록 확인
      step = "Service Worker 등록 확인";

      setNotificationMessage(
        "Service Worker 확인 중..."
      );

      const existing = await withTimeout(
        navigator.serviceWorker.getRegistration(),
        8000,
        "Service Worker 등록 확인 시간 초과"
      );

      if (!existing) {
        throw new Error(
          "Service Worker가 등록되지 않았습니다."
        );
      }

      // 4. Service Worker 활성화 대기
      step = "Service Worker 활성화";

      const registration = await withTimeout(
        navigator.serviceWorker.ready,
        10000,
        "Service Worker 활성화 시간 초과"
      );

      if (!registration.active) {
        throw new Error(
          "활성화된 Service Worker가 없습니다."
        );
      }

      // 5. 시스템 알림 보내기
      step = "시스템 알림 전송";

      setNotificationMessage(
        "시스템 알림 전송 중..."
      );

      await withTimeout(
        registration.showNotification(
          "주문이 완료되었습니다! ☕",
          {
            body:
              "주문하신 음료가 준비되었습니다. " +
              "카운터에서 수령해 주세요.",

            icon:
              `${process.env.PUBLIC_URL}/logo192.png`,

            badge:
              `${process.env.PUBLIC_URL}/logo192.png`,

            tag: `order-complete-${Date.now()}`,

            silent: false,

            vibrate: [300, 150, 300, 150, 300],

            data: {
              url: window.location.href,
              timestamp: Date.now(),
            },
          }
        ),
        10000,
        "시스템 알림 전송 시간 초과"
      );

      setNotificationMessage(
        "알림 API 호출 성공!\n" +
        "기기의 알림창을 확인해 주세요."
      );

      console.log("알림 API 호출 성공");

    } catch (error) {
      handleNotificationError(step, error);

    } finally {
      setActiveAction(null);
    }
  };

  // ==========================================
  // 브라우저 및 환경 정보 확인
  // ==========================================

  const handleEnvironmentCheck = async () => {
    if (isNotifying) return;

    setActiveAction("environment");

    let serviceWorkerStatus = "미지원";
    let serviceWorkerScope = "-";

    try {
      if ("serviceWorker" in navigator) {
        serviceWorkerStatus = "미등록";

        const registration = await withTimeout(
          navigator.serviceWorker.getRegistration(),
          8000,
          "Service Worker 조회 시간 초과"
        );

        if (registration) {
          serviceWorkerScope =
            registration.scope;

          serviceWorkerStatus =
            registration.active?.state ||
            registration.installing?.state ||
            registration.waiting?.state ||
            "비활성화";
        }
      }

      const message = [
        "브라우저 환경 정보",
        "",
        `Android: ${isAndroid}`,
        `iOS: ${isIOS}`,
        `삼성 브라우저: ${isSamsungBrowser}`,
        `PWA 실행: ${isStandalone}`,
        `HTTPS: ${window.isSecureContext}`,
        "",
        `Notification API: ${"Notification" in window}`,
        `알림 권한: ${getNotificationPermission()}`,
        `권한 요청 대기: ${!!pendingPermissionRef.current}`,
        `Push API: ${"PushManager" in window}`,
        `Vibration API: ${"vibrate" in navigator}`,
        "",
        `Service Worker: ${serviceWorkerStatus}`,
        `Service Worker Scope: ${serviceWorkerScope}`,
        `Service Worker Controller: ${
          "serviceWorker" in navigator &&
          !!navigator.serviceWorker.controller
        }`,
        "",
        `UserAgent: ${navigator.userAgent}`,
      ].join("\n");

      setNotificationMessage(message);

      console.log(message);

    } catch (error) {
      setNotificationMessage(
        `환경 확인 실패: ${error.message}`
      );

    } finally {
      setActiveAction(null);
    }
  };

  return (
    <div className="app-container">
      <h1>React PWA Test</h1>

      {/* 배포 버전 */}
      <p
        style={{
          fontSize: "12px",
          opacity: 0.6,
        }}
      >
        Notification Test v3.0
      </p>

      {/* PWA 실행 상태 */}
      <div className="status-card">
        <span
          className={`status-dot ${
            isStandalone ? "active" : ""
          }`}
        />

        <span>
          {isStandalone
            ? "PWA 앱으로 실행 중"
            : "브라우저로 실행 중"}
        </span>
      </div>

      {/* 브라우저 정보 */}
      <div className="status-card">
        <span>
          {isSamsungBrowser
            ? "Samsung Internet"
            : isIOS
            ? "iOS"
            : isAndroid
            ? "Android Browser"
            : "Desktop Browser"}
        </span>
      </div>

      {/* 삼성 브라우저 안내 */}
      {isAndroid && isSamsungBrowser && (
        <div
          style={{
            padding: "16px",
            marginBottom: "20px",
            background: "rgba(245,158,11,0.12)",
            border: "1px solid rgba(245,158,11,0.4)",
            borderRadius: "14px",
          }}
        >
          <strong
            style={{
              color: "#f59e0b",
              fontSize: "15px",
            }}
          >
            ⚠️ 삼성 브라우저 알림 호환성 안내
          </strong>

          <p
            className="notification-description"
            style={{ margin: "12px 0" }}
          >
            일부 삼성 브라우저 환경에서는 PWA의
            알림 권한 요청이 정상적으로 처리되지
            않을 수 있습니다.
          </p>

          <button
            className="notification-button"
            onClick={() => setShowChromeGuide(true)}
          >
            Chrome으로 이용하기
          </button>
        </div>
      )}

      {/* 알림 기능 */}
      {(!isIOS || isStandalone) && (
        <div className="notification-container">

          <div className="notification-status">
            <span>알림 권한 상태</span>

            <span
              className={`permission-badge ${notificationPermission}`}
            >
              {notificationPermission === "granted"
                ? "허용됨"
                : notificationPermission === "denied"
                ? "차단됨"
                : notificationPermission === "unsupported"
                ? "미지원"
                : "미설정"}
            </span>
          </div>

          {/* 알림 권한 요청 */}
          <button
            className="notification-button"
            onClick={handlePermissionRequest}
            disabled={isNotifying}
          >
            {activeAction === "permission"
              ? "권한 요청 중..."
              : "🔐 알림 권한 요청"}
          </button>

          {/* 알림 전송 */}
          <button
            className="notification-button"
            onClick={handleNotification}
            disabled={isNotifying}
          >
            {activeAction === "notification"
              ? "알림 전송 중..."
              : "🔔 알림 보내기"}
          </button>

          {/* 환경 정보 */}
          <button
            className="notification-button"
            onClick={handleEnvironmentCheck}
            disabled={isNotifying}
          >
            {activeAction === "environment"
              ? "환경 확인 중..."
              : "🔍 브라우저 및 환경 확인"}
          </button>

          <p className="notification-description">
            알림 권한을 허용한 후 테스트 알림을
            전송해 주세요.
          </p>

          {/* 디버그 결과 */}
          {notificationMessage && (
            <div
              role="status"
              style={{
                padding: "15px",
                backgroundColor:
                  "rgba(128,128,128,0.15)",
                borderRadius: "12px",
                textAlign: "left",
                fontSize: "13px",
                whiteSpace: "pre-wrap",
                overflowWrap: "anywhere",
                lineHeight: "1.7",
              }}
            >
              {notificationMessage}
            </div>
          )}
        </div>
      )}

      {/* Android PWA 설치 */}
      {!isStandalone &&
        !isIOS &&
        installPrompt && (
          <button
            className="install-button"
            onClick={handleInstall}
          >
            앱 설치하기
          </button>
        )}

      {/* iOS 설치 버튼 */}
      {!isStandalone && isIOS && (
        <button
          className="install-button"
          onClick={() => setShowIOSGuide(true)}
        >
          아이폰 앱 설치하기
        </button>
      )}

      {/* ==================================
          Chrome 전환 안내 팝업
          ================================== */}

      {showChromeGuide && (
        <div
          className="ios-overlay"
          onClick={() => setShowChromeGuide(false)}
        >
          <div
            className="ios-install-sheet"
            role="dialog"
            aria-modal="true"
            aria-labelledby="chrome-guide-title"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="sheet-handle" />

            {/* Chrome 안내 아이콘 */}
            <div
              style={{
                fontSize: "52px",
                marginBottom: "16px",
                textAlign: "center",
              }}
            >
              🌐
            </div>

            <h2
              className="sheet-title"
              id="chrome-guide-title"
            >
              Chrome 브라우저 이용 안내
            </h2>

            <p className="sheet-description">
              삼성 브라우저에서는 일부 환경에서
              알림 기능이 정상적으로 작동하지
              않을 수 있습니다.
              <br />
              <br />
              주문 완료 알림을 테스트하려면
              Chrome 브라우저를 이용해 주세요.
            </p>

            <div className="install-steps">
              <div className="install-step">
                <span className="step-number">1</span>

                <div className="step-content">
                  <strong>Chrome으로 열기</strong>

                  <small>
                    아래 버튼을 눌러 Chrome을
                    실행해 주세요.
                  </small>
                </div>
              </div>

              <div className="install-step">
                <span className="step-number">2</span>

                <div className="step-content">
                  <strong>알림 권한 허용</strong>

                  <small>
                    알림 권한 요청 버튼을 누른 후
                    알림을 허용해 주세요.
                  </small>
                </div>
              </div>

              <div className="install-step">
                <span className="step-number">3</span>

                <div className="step-content">
                  <strong>앱 설치하기</strong>

                  <small>
                    알림이 정상적으로 작동하면
                    Chrome에서 앱을 설치해 주세요.
                  </small>
                </div>
              </div>
            </div>

            <button
              className="install-button"
              onClick={handleOpenChrome}
            >
              Chrome으로 열기
            </button>

            <button
              className="close-button"
              style={{ marginTop: "10px" }}
              onClick={handleCopyUrl}
            >
              📋 사이트 주소 복사
            </button>

            <p className="install-notice">
              Chrome이 자동으로 열리지 않는다면
              사이트 주소를 복사한 후 Chrome에서
              직접 접속해 주세요.
            </p>

            <button
              className="close-button"
              onClick={() => setShowChromeGuide(false)}
            >
              현재 브라우저 계속 사용하기
            </button>
          </div>
        </div>
      )}

      {/* ==================================
          iOS 설치 안내 팝업
          ================================== */}

      {isIOS && showIOSGuide && !isStandalone && (
        <div
          className="ios-overlay"
          onClick={() => setShowIOSGuide(false)}
        >
          <div
            className="ios-install-sheet"
            role="dialog"
            aria-modal="true"
            aria-labelledby="install-title"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="sheet-handle" />

            <img
              className="app-icon"
              src={`${process.env.PUBLIC_URL}/logo192.png`}
              alt="앱 아이콘"
            />

            <h2
              className="sheet-title"
              id="install-title"
            >
              앱을 설치해 주세요
            </h2>

            <p className="sheet-description">
              홈 화면에 추가하면 별도의 앱 다운로드 없이
              <br />
              편리하게 서비스를 이용할 수 있어요.
            </p>

            <div className="install-steps">

              {/* STEP 1 */}
              <div className="install-step">
                <span className="step-number">1</span>

                <div className="step-content">
                  <strong>공유 버튼 누르기</strong>

                  <small>
                    Safari 브라우저의 공유 버튼을
                    눌러주세요.
                  </small>
                </div>

                <svg
                  className="step-icon"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="1.8"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  aria-hidden="true"
                >
                  <path d="M12 16V2" />
                  <path d="M7 7l5-5 5 5" />
                  <path d="M7 10H5a2 2 0 0 0-2 2v8a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-8a2 2 0 0 0-2-2h-2" />
                </svg>
              </div>

              {/* STEP 2 */}
              <div className="install-step">
                <span className="step-number">2</span>

                <div className="step-content">
                  <strong>홈 화면에 추가</strong>

                  <small>
                    공유 메뉴에서 해당 항목을
                    선택하세요.
                  </small>
                </div>

                <svg
                  className="step-icon"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="1.8"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  aria-hidden="true"
                >
                  <rect
                    x="3"
                    y="3"
                    width="18"
                    height="18"
                    rx="4"
                  />

                  <path d="M12 7v10M7 12h10" />
                </svg>
              </div>

              {/* STEP 3 */}
              <div className="install-step">
                <span className="step-number">3</span>

                <div className="step-content">
                  <strong>추가 버튼 누르기</strong>

                  <small>
                    웹 앱으로 열기 옵션이 있다면
                    활성화하세요.
                  </small>
                </div>

                <svg
                  className="step-icon"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  aria-hidden="true"
                >
                  <path d="M5 12l4 4L19 6" />
                </svg>
              </div>
            </div>

            <p className="install-notice">
              Safari 브라우저의 공유 버튼을 눌러주세요.
              <br />
              공유 버튼이 보이지 않으면
              더 보기 메뉴를 확인해 주세요.
            </p>

            <button
              className="close-button"
              onClick={() => setShowIOSGuide(false)}
            >
              나중에 하기
            </button>
          </div>
        </div>
      )}
    </div>
  );
}

export default App;