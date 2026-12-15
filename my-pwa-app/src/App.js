import React, { useEffect, useState } from "react";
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

// 현재 알림 권한 확인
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
  const [isSamsungBrowser, setIsSamsungBrowser] = useState(false);
  const [isStandalone, setIsStandalone] = useState(false);
  const [showIOSGuide, setShowIOSGuide] = useState(false);

  // 알림 관련 상태
  const [isNotifying, setIsNotifying] = useState(false);

  const [notificationPermission, setNotificationPermission] =
    useState(getNotificationPermission);

  const [notificationMessage, setNotificationMessage] =
    useState("");

  useEffect(() => {
    // 1. 브라우저 및 OS 감지
    const userAgent = navigator.userAgent;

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

    // 2. PWA 실행 모드 감지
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

    console.log("UserAgent:", userAgent);
    console.log("iOS:", ios);
    console.log("Android:", android);
    console.log("삼성 브라우저:", samsungBrowser);
    console.log("PWA 실행:", standalone);
    console.log("HTTPS:", window.isSecureContext);
    console.log(
      "알림 권한:",
      getNotificationPermission()
    );

    // 4. Android PWA 설치 이벤트
    const handleBeforeInstallPrompt = (event) => {
      event.preventDefault();
      setInstallPrompt(event);
    };

    // 5. PWA 설치 완료 이벤트
    const handleAppInstalled = () => {
      setInstallPrompt(null);
      setShowIOSGuide(false);

      console.log("PWA 설치 완료");
    };

    // 6. 실행 모드 변경 감지
    const handleDisplayModeChange = () => {
      const standalone =
        displayMode.matches ||
        navigator.standalone === true;

      setIsStandalone(standalone);

      if (standalone) {
        setShowIOSGuide(false);
      }
    };

    // 7. 알림 권한 변경 확인
    const handleFocus = () => {
      setNotificationPermission(
        getNotificationPermission()
      );
    };

    const handleVisibilityChange = () => {
      if (document.visibilityState === "visible") {
        setNotificationPermission(
          getNotificationPermission()
        );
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

    window.addEventListener("focus", handleFocus);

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
      displayMode.addListener(handleDisplayModeChange);
    }

    // 8. iOS 브라우저 접속 시 자동 팝업
    if (ios && !standalone) {
      setShowIOSGuide(true);
    }

    return () => {
      window.removeEventListener(
        "beforeinstallprompt",
        handleBeforeInstallPrompt
      );

      window.removeEventListener(
        "appinstalled",
        handleAppInstalled
      );

      window.removeEventListener("focus", handleFocus);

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

  // Android PWA 설치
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

  // 알림 권한 요청
  // 반드시 사용자의 버튼 클릭 이벤트에서 호출
  const requestNotificationPermission = async () => {
    if (!window.isSecureContext) {
      throw new Error(
        "알림 기능은 HTTPS 환경에서 사용할 수 있습니다."
      );
    }

    if (!("Notification" in window)) {
      setNotificationPermission("unsupported");

      throw new Error(
        "이 브라우저는 Notification API를 지원하지 않습니다."
      );
    }

    let permission = Notification.permission;

    console.log("권한 요청 전:", permission);

    setNotificationPermission(permission);

    // 권한이 미설정 상태일 때만 요청
    if (permission === "default") {
      setNotificationMessage(
        "알림 권한 요청 중입니다. 권한 팝업을 확인해 주세요."
      );

      permission = await withTimeout(
        Notification.requestPermission(),
        30000,
        "알림 권한 요청에 30초 동안 응답이 없습니다."
      );
    }

    setNotificationPermission(permission);

    console.log("권한 요청 후:", permission);

    if (permission === "denied") {
      throw new Error(
        "알림 권한이 차단되어 있습니다.\n" +
        "브라우저 사이트 권한 및 기기 앱 알림 설정을 확인해 주세요."
      );
    }

    if (permission !== "granted") {
      throw new Error(
        "알림 권한이 허용되지 않았습니다."
      );
    }

    return permission;
  };

  // 오류 정보 생성
  const createErrorMessage = (step, error) => {
    return [
      `실패 단계: ${step}`,
      `오류: ${error.message}`,
      `알림 권한: ${getNotificationPermission()}`,
      `Android: ${isAndroid}`,
      `iOS: ${isIOS}`,
      `삼성 브라우저: ${isSamsungBrowser}`,
      `PWA 실행: ${isStandalone}`,
      `HTTPS: ${window.isSecureContext}`,
      `Service Worker 지원: ${"serviceWorker" in navigator}`,
    ].join("\n");
  };

  // 알림 권한 요청만 테스트
  const handlePermissionRequest = async () => {
    if (isNotifying) return;

    setIsNotifying(true);
    setNotificationMessage("");

    try {
      const before = getNotificationPermission();

      const after =
        await requestNotificationPermission();

      const message = [
        "알림 권한 요청 성공",
        `요청 전: ${before}`,
        `요청 후: ${after}`,
      ].join("\n");

      console.log(message);

      setNotificationMessage(message);

      alert(message);
    } catch (error) {
      const message = createErrorMessage(
        "알림 권한 요청",
        error
      );

      setNotificationPermission(
        getNotificationPermission()
      );

      setNotificationMessage(message);

      console.error(message);

      alert(message);
    } finally {
      setIsNotifying(false);
    }
  };

  // PWA 시스템 알림 보내기
  const handleNotification = async () => {
    if (isNotifying) return;

    let step = "초기화";

    setIsNotifying(true);
    setNotificationMessage("");

    try {
      // 1. 알림 권한 요청
      // 다른 비동기 작업보다 먼저 실행
      step = "알림 권한 요청";

      await requestNotificationPermission();

      // 2. Service Worker 지원 여부 확인
      step = "Service Worker 지원 확인";

      if (!("serviceWorker" in navigator)) {
        throw new Error(
          "Service Worker를 지원하지 않습니다."
        );
      }

      // 3. Service Worker 등록 확인
      step = "Service Worker 등록 확인";

      setNotificationMessage(
        "Service Worker 등록 상태 확인 중..."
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

      console.log(
        "Service Worker 등록 정보:",
        existing
      );

      // 4. Service Worker 활성화 대기
      step = "Service Worker 활성화";

      setNotificationMessage(
        "Service Worker 활성화 대기 중..."
      );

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

      console.log(
        "Service Worker 상태:",
        registration.active.state
      );

      // 5. 시스템 알림 전송
      step = "시스템 알림 전송";

      setNotificationMessage(
        "시스템 알림 전송 중..."
      );

      // 브라우저 호환성 확인을 위해 최소 옵션 사용
      await withTimeout(
        registration.showNotification(
          "주문이 완료되었습니다! ☕",
          {
            body:
              "주문하신 음료가 준비되었습니다. " +
              "카운터에서 수령해 주세요.",

            tag: `order-complete-${Date.now()}`,
          }
        ),
        10000,
        "시스템 알림 전송 시간 초과"
      );

      // 6. 알림 API 호출 성공
      setNotificationMessage(
        "알림 API 호출 성공! 기기의 알림창을 확인해 주세요."
      );

      console.log("알림 API 호출 성공");

    } catch (error) {
      console.error("알림 전송 실패:", error);

      setNotificationPermission(
        getNotificationPermission()
      );

      const message = createErrorMessage(
        step,
        error
      );

      setNotificationMessage(message);

      alert(message);

    } finally {
      setIsNotifying(false);
    }
  };

  // 브라우저 및 Service Worker 상태 확인
  const handleEnvironmentCheck = async () => {
    if (isNotifying) return;

    setIsNotifying(true);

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
          serviceWorkerScope = registration.scope;

          if (registration.active) {
            serviceWorkerStatus =
              registration.active.state;
          } else if (registration.installing) {
            serviceWorkerStatus =
              registration.installing.state;
          } else if (registration.waiting) {
            serviceWorkerStatus =
              registration.waiting.state;
          } else {
            serviceWorkerStatus = "비활성화";
          }
        }
      }

      const message = [
        "환경 정보",
        "",
        `Android: ${isAndroid}`,
        `iOS: ${isIOS}`,
        `삼성 브라우저: ${isSamsungBrowser}`,
        `PWA 실행: ${isStandalone}`,
        `HTTPS: ${window.isSecureContext}`,
        `Notification API: ${"Notification" in window}`,
        `알림 권한: ${getNotificationPermission()}`,
        `Push API: ${"PushManager" in window}`,
        `Vibration API: ${"vibrate" in navigator}`,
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

      alert(message);

    } catch (error) {
      setNotificationMessage(error.message);

      alert(error.message);
    } finally {
      setIsNotifying(false);
    }
  };

  return (
    <div className="app-container">
      <h1>React PWA Test</h1>

      {/* 배포 버전 확인 */}
      <p
        style={{
          fontSize: "12px",
          opacity: 0.6,
          textAlign: "center",
        }}
      >
        Notification Test v2.0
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
      <div
        className="status-card"
        style={{ marginTop: "10px" }}
      >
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

      {/* PWA 알림 기능 */}
      {(!isIOS || isStandalone) && (
        <div className="notification-container">

          {/* 알림 권한 상태 */}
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

          {/* 알림 권한 요청 버튼 */}
          <button
            className="notification-button"
            onClick={handlePermissionRequest}
            disabled={isNotifying}
          >
            {isNotifying
              ? "처리 중..."
              : "🔐 알림 권한 요청"}
          </button>

          {/* 시스템 알림 테스트 버튼 */}
          <button
            className="notification-button"
            onClick={handleNotification}
            disabled={isNotifying}
            style={{ marginTop: "10px" }}
          >
            {isNotifying
              ? "처리 중..."
              : "🔔 알림 보내기"}
          </button>

          {/* 환경 정보 확인 버튼 */}
          <button
            className="notification-button"
            onClick={handleEnvironmentCheck}
            disabled={isNotifying}
            style={{ marginTop: "10px" }}
          >
            🔍 브라우저 및 환경 확인
          </button>

          <p className="notification-description">
            알림 권한을 허용한 후 테스트 알림을
            전송해 주세요.
          </p>

          {/* 알림 권한 차단 안내 */}
          {notificationPermission === "denied" && (
            <p
              className="notification-description"
              style={{
                color: "#ef4444",
                whiteSpace: "pre-wrap",
              }}
            >
              {isSamsungBrowser
                ? "삼성 브라우저의 사이트 알림 권한과 기기의 앱 알림 설정을 확인해 주세요."
                : "브라우저 및 기기 설정에서 알림 권한을 허용해 주세요."}
            </p>
          )}

          {/* 삼성 브라우저 안내 */}
          {isSamsungBrowser && (
            <p
              className="notification-description"
              style={{
                color: "#f59e0b",
                fontSize: "13px",
              }}
            >
              삼성 브라우저에서 알림 권한 요청이
              완료되지 않는 경우 일반 브라우저
              모드에서도 테스트해 주세요.
            </p>
          )}

          {/* 알림 및 디버그 메시지 */}
          {notificationMessage && (
            <div
              role="status"
              style={{
                marginTop: "15px",
                padding: "15px",
                backgroundColor: "rgba(128,128,128,0.15)",
                borderRadius: "10px",
                fontSize: "13px",
                textAlign: "left",
                whiteSpace: "pre-wrap",
                overflowWrap: "anywhere",
                lineHeight: "1.6",
              }}
            >
              {notificationMessage}
            </div>
          )}
        </div>
      )}

      {/* Android 설치 버튼 */}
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

      {/* iOS 설치 안내 버튼 */}
      {!isStandalone && isIOS && (
        <button
          className="install-button"
          onClick={() => setShowIOSGuide(true)}
        >
          아이폰 앱 설치하기
        </button>
      )}

      {/* iOS 설치 안내 팝업 */}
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
                <span className="step-number">
                  1
                </span>

                <div className="step-content">
                  <strong>
                    공유 버튼 누르기
                  </strong>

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
                <span className="step-number">
                  2
                </span>

                <div className="step-content">
                  <strong>
                    홈 화면에 추가
                  </strong>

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
                <span className="step-number">
                  3
                </span>

                <div className="step-content">
                  <strong>
                    추가 버튼 누르기
                  </strong>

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
              Safari 브라우저의 공유 버튼을
              눌러주세요.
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