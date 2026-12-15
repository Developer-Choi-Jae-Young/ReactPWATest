import React, { useEffect, useRef, useState } from "react";
import "./App.css";

const VIBRATION_DURATION = 3000;
const VIBRATION_INTERVAL = 4000;

// 비동기 타임아웃 처리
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
  return "Notification" in window
    ? Notification.permission
    : "unsupported";
};

function App() {
  const [installPrompt, setInstallPrompt] = useState(null);

  const [isIOS, setIsIOS] = useState(false);
  const [isAndroid, setIsAndroid] = useState(false);
  const [isSamsungBrowser, setIsSamsungBrowser] = useState(false);
  const [isStandalone, setIsStandalone] = useState(false);

  const [showIOSGuide, setShowIOSGuide] = useState(false);
  const [showChromeGuide, setShowChromeGuide] = useState(false);

  const [activeAction, setActiveAction] = useState(null);

  const [notificationPermission, setNotificationPermission] =
    useState(getNotificationPermission);

  const [notificationMessage, setNotificationMessage] =
    useState("");

  // 진동 관련 상태
  const [isVibrating, setIsVibrating] = useState(false);

  const vibrationTimerRef = useRef(null);
  const vibrationActiveRef = useRef(false);

  // 권한 요청 중복 방지
  const pendingPermissionRef = useRef(null);

  const isNotifying = activeAction !== null;

  // ==========================================
  // 반복 진동 타이머 제거
  // ==========================================

  const clearVibrationTimer = () => {
    if (vibrationTimerRef.current !== null) {
      clearInterval(vibrationTimerRef.current);
      vibrationTimerRef.current = null;
    }

    if ("vibrate" in navigator) {
      navigator.vibrate(0);
    }
  };

  // ==========================================
  // 반복 진동 실행
  // ==========================================

  const runVibration = () => {
    if (!vibrationActiveRef.current) return;

    if (document.visibilityState !== "visible") return;

    clearVibrationTimer();

    // 최초 3초 진동
    const success = navigator.vibrate(VIBRATION_DURATION);

    if (!success) {
      vibrationActiveRef.current = false;
      setIsVibrating(false);

      setNotificationMessage(
        "브라우저에서 진동 요청을 실행할 수 없습니다."
      );

      return;
    }

    // 4초마다 3초씩 진동
    // 3초 진동 + 1초 정지
    vibrationTimerRef.current = setInterval(() => {
      if (
        vibrationActiveRef.current &&
        document.visibilityState === "visible"
      ) {
        navigator.vibrate(VIBRATION_DURATION);
      }
    }, VIBRATION_INTERVAL);
  };

  // ==========================================
  // 진동 시작
  // ==========================================

  const startVibration = () => {
    if (!/Android/i.test(navigator.userAgent)) {
      setNotificationMessage(
        "반복 진동은 Android에서만 지원합니다."
      );
      return;
    }

    if (!("vibrate" in navigator)) {
      setNotificationMessage(
        "이 브라우저는 Vibration API를 지원하지 않습니다."
      );
      return;
    }

    // 중복 실행 방지
    if (vibrationActiveRef.current) return;

    vibrationActiveRef.current = true;
    setIsVibrating(true);

    setNotificationMessage(
      "진동벨 작동 중입니다.\n" +
      "3초 진동 → 1초 정지를 반복합니다."
    );

    runVibration();
  };

  // ==========================================
  // 진동 정지
  // ==========================================

  const stopVibration = () => {
    vibrationActiveRef.current = false;

    clearVibrationTimer();

    setIsVibrating(false);

    setNotificationMessage(
      "진동벨이 정지되었습니다."
    );

    console.log("진동 정지");
  };

  // ==========================================
  // 초기 환경 설정
  // ==========================================

  useEffect(() => {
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

    const displayMode = window.matchMedia(
      "(display-mode: standalone)"
    );

    const standalone =
      displayMode.matches ||
      navigator.standalone === true;

    setIsStandalone(standalone);

    setNotificationPermission(
      getNotificationPermission()
    );

    // Android 설치 이벤트
    const handleBeforeInstallPrompt = (event) => {
      event.preventDefault();
      setInstallPrompt(event);
    };

    const handleAppInstalled = () => {
      setInstallPrompt(null);
      setShowIOSGuide(false);
      console.log("PWA 설치 완료");
    };

    // PWA 실행 상태 변경
    const handleDisplayModeChange = () => {
      const standalone =
        displayMode.matches ||
        navigator.standalone === true;

      setIsStandalone(standalone);

      if (standalone) {
        setShowIOSGuide(false);
      }
    };

    // 알림 권한 갱신
    const refreshPermission = () => {
      setNotificationPermission(
        getNotificationPermission()
      );
    };

    // 화면 전환 감지
    const handleVisibilityChange = () => {
      if (document.visibilityState === "hidden") {
        // 백그라운드 진입 시 진동 일시 정지
        clearVibrationTimer();
      } else {
        refreshPermission();

        // 화면 복귀 시 진동 재시작
        if (vibrationActiveRef.current) {
          runVibration();
        }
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
    } else {
      displayMode.addListener(
        handleDisplayModeChange
      );
    }

    // iOS 설치 안내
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
      } else {
        displayMode.removeListener(
          handleDisplayModeChange
        );
      }

      // 컴포넌트 종료 시 진동 정리
      vibrationActiveRef.current = false;
      clearVibrationTimer();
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
      "#Intent;" +
      `scheme=${scheme};` +
      "package=com.android.chrome;" +
      "action=android.intent.action.VIEW;" +
      `S.browser_fallback_url=${fallback};` +
      "end";

    window.location.href = intentUrl;
  };

  // 사이트 주소 복사
  const handleCopyUrl = async () => {
    try {
      await navigator.clipboard.writeText(
        window.location.href
      );

      alert("사이트 주소가 복사되었습니다.");
    } catch {
      window.prompt(
        "사이트 주소를 복사해 주세요.",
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
      console.error("설치 실패:", error);
    } finally {
      setInstallPrompt(null);
    }
  };

  // ==========================================
  // 알림 권한 요청
  // ==========================================

  const requestNotificationPermission = async () => {
    if (!window.isSecureContext) {
      throw new Error("HTTPS 환경이 아닙니다.");
    }

    if (!("Notification" in window)) {
      setNotificationPermission("unsupported");

      throw new Error(
        "Notification API를 지원하지 않습니다."
      );
    }

    let permission = Notification.permission;

    setNotificationPermission(permission);

    if (permission === "granted") {
      return permission;
    }

    if (permission === "denied") {
      throw new Error(
        "알림 권한이 차단되어 있습니다."
      );
    }

    if (pendingPermissionRef.current) {
      throw new Error(
        "이전 알림 권한 요청이 아직 완료되지 않았습니다."
      );
    }

    setNotificationMessage(
      "알림 권한 요청 중입니다."
    );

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

    permission = await withTimeout(
      permissionRequest,
      isSamsungBrowser ? 15000 : 60000,
      "알림 권한 요청 시간 초과"
    );

    setNotificationPermission(permission);

    if (permission !== "granted") {
      throw new Error(
        "알림 권한이 허용되지 않았습니다."
      );
    }

    return permission;
  };

  // ==========================================
  // 오류 처리
  // ==========================================

  const handleNotificationError = (step, error) => {
    const permission = getNotificationPermission();

    setNotificationPermission(permission);

    const message = [
      `실패 단계: ${step}`,
      `오류: ${error.message}`,
      `알림 권한: ${permission}`,
      `Android: ${isAndroid}`,
      `삼성 브라우저: ${isSamsungBrowser}`,
      `PWA 실행: ${isStandalone}`,
    ].join("\n");

    setNotificationMessage(message);

    console.error(message);

    if (
      isAndroid &&
      isSamsungBrowser &&
      step === "알림 권한 요청" &&
      permission !== "granted"
    ) {
      setShowChromeGuide(true);
    }
  };

  // ==========================================
  // 알림 권한 요청 버튼
  // ==========================================

  const handlePermissionRequest = async () => {
    if (isNotifying) return;

    setActiveAction("permission");

    try {
      await requestNotificationPermission();

      setNotificationMessage(
        "알림 권한이 허용되었습니다."
      );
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
  // 시스템 알림 전송 및 반복 진동
  // ==========================================

  const handleNotification = async () => {
    if (isNotifying) return;

    let step = "알림 권한 요청";

    setActiveAction("notification");

    try {
      // 1. 알림 권한 확인
      await requestNotificationPermission();

      // 2. Service Worker 확인
      step = "Service Worker 확인";

      if (!("serviceWorker" in navigator)) {
        throw new Error(
          "Service Worker를 지원하지 않습니다."
        );
      }

      const existing = await withTimeout(
        navigator.serviceWorker.getRegistration(),
        8000,
        "Service Worker 조회 시간 초과"
      );

      if (!existing) {
        throw new Error(
          "Service Worker가 등록되지 않았습니다."
        );
      }

      const registration = await withTimeout(
        navigator.serviceWorker.ready,
        10000,
        "Service Worker 활성화 시간 초과"
      );

      // 3. 시스템 알림
      step = "시스템 알림 전송";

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

            data: {
              url: window.location.href,
              timestamp: Date.now(),
            },
          }
        ),
        10000,
        "알림 전송 시간 초과"
      );

      setNotificationMessage(
        "알림 API 호출 성공!"
      );

      // 4. Android인 경우 반복 진동 시작
      if (isAndroid) {
        startVibration();
      }

    } catch (error) {
      handleNotificationError(step, error);

    } finally {
      setActiveAction(null);
    }
  };

  // ==========================================
  // 브라우저 환경 확인
  // ==========================================

  const handleEnvironmentCheck = async () => {
    if (isNotifying) return;

    setActiveAction("environment");

    try {
      let serviceWorkerStatus = "미지원";

      if ("serviceWorker" in navigator) {
        const registration = await withTimeout(
          navigator.serviceWorker.getRegistration(),
          8000,
          "Service Worker 조회 시간 초과"
        );

        serviceWorkerStatus =
          registration?.active?.state || "비활성화";
      }

      const message = [
        "브라우저 환경 정보",
        "",
        `Android: ${isAndroid}`,
        `iOS: ${isIOS}`,
        `삼성 브라우저: ${isSamsungBrowser}`,
        `PWA 실행: ${isStandalone}`,
        `HTTPS: ${window.isSecureContext}`,
        `알림 권한: ${getNotificationPermission()}`,
        `Vibration API: ${"vibrate" in navigator}`,
        `Push API: ${"PushManager" in window}`,
        `Service Worker: ${serviceWorkerStatus}`,
        `진동벨 활성화: ${vibrationActiveRef.current}`,
        `화면 상태: ${document.visibilityState}`,
        "",
        `UserAgent: ${navigator.userAgent}`,
      ].join("\n");

      setNotificationMessage(message);

    } catch (error) {
      setNotificationMessage(error.message);

    } finally {
      setActiveAction(null);
    }
  };

  return (
    <div className="app-container">
      <h1>React PWA Test</h1>

      <p style={{ fontSize: "12px", opacity: 0.6 }}>
        Notification Test v4.0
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
        {isSamsungBrowser
          ? "Samsung Internet"
          : isIOS
          ? "iOS"
          : isAndroid
          ? "Android Browser"
          : "Desktop Browser"}
      </div>

      {/* 삼성 브라우저 안내 */}
      {isAndroid && isSamsungBrowser && (
        <div className="notification-container">
          <p style={{ color: "#f59e0b" }}>
            삼성 브라우저에서 알림 권한 요청이
            정상적으로 처리되지 않을 수 있습니다.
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

          <button
            className="notification-button"
            onClick={handlePermissionRequest}
            disabled={isNotifying}
          >
            {activeAction === "permission"
              ? "권한 요청 중..."
              : "🔐 알림 권한 요청"}
          </button>

          <button
            className="notification-button"
            onClick={handleNotification}
            disabled={isNotifying || isVibrating}
          >
            {activeAction === "notification"
              ? "알림 전송 중..."
              : "🔔 알림 보내기"}
          </button>

          <button
            className="notification-button"
            onClick={handleEnvironmentCheck}
            disabled={isNotifying}
          >
            🔍 브라우저 및 환경 확인
          </button>
        </div>
      )}

      {/* ==================================
          Android 전용 진동벨 기능
          ================================== */}

      {isAndroid && (
        <div className="notification-container">
          <h2 style={{ margin: "5px 0 10px" }}>
            📳 Android 진동벨
          </h2>

          <div className="notification-status">
            <span>진동벨 상태</span>

            <span
              className={`permission-badge ${
                isVibrating ? "granted" : "default"
              }`}
            >
              {isVibrating ? "작동 중" : "대기 중"}
            </span>
          </div>

          <button
            className="notification-button"
            onClick={startVibration}
            disabled={isVibrating || isNotifying}
            style={{
              backgroundColor: "#16a34a",
            }}
          >
            📳 진동 테스트
          </button>

          <button
            className="notification-button"
            onClick={stopVibration}
            disabled={!isVibrating}
            style={{
              backgroundColor: "#dc2626",
            }}
          >
            ⏹ 진동 정지
          </button>

          {isVibrating && (
            <div
              style={{
                padding: "20px",
                borderRadius: "14px",
                backgroundColor:
                  "rgba(22,163,74,0.15)",
                color: "#16a34a",
                fontWeight: "bold",
                lineHeight: "1.8",
              }}
            >
              🔔 주문하신 음료가 준비되었습니다!

              <br />

              정지 버튼을 눌러 진동벨을 종료해 주세요.
            </div>
          )}

          <p className="notification-description">
            3초 진동 → 1초 정지 → 반복
          </p>
        </div>
      )}

      {/* 실행 결과 */}
      {notificationMessage && (
        <div
          className="notification-container"
          role="status"
          style={{
            whiteSpace: "pre-wrap",
            overflowWrap: "anywhere",
            textAlign: "left",
            fontSize: "13px",
            lineHeight: "1.7",
          }}
        >
          {notificationMessage}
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

      {/* iOS 설치 버튼 */}
      {!isStandalone && isIOS && (
        <button
          className="install-button"
          onClick={() => setShowIOSGuide(true)}
        >
          아이폰 앱 설치하기
        </button>
      )}

      {/* Chrome 이용 안내 */}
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

            <h2
              className="sheet-title"
              id="chrome-guide-title"
            >
              Chrome 이용 안내
            </h2>

            <p className="sheet-description">
              삼성 브라우저에서 알림이 정상적으로
              작동하지 않는 경우 Chrome을 이용해 주세요.
            </p>

            <button
              className="install-button"
              onClick={handleOpenChrome}
            >
              Chrome으로 열기
            </button>

            <button
              className="close-button"
              style={{ marginTop: "10px" }}
              onClick={() => {
                window.location.href =
                  "https://play.google.com/store/apps/details?id=com.android.chrome";
              }}
            >
              Chrome 설치하기
            </button>

            <button
              className="close-button"
              style={{ marginTop: "10px" }}
              onClick={handleCopyUrl}
            >
              사이트 주소 복사
            </button>

            <button
              className="close-button"
              style={{ marginTop: "10px" }}
              onClick={() => setShowChromeGuide(false)}
            >
              닫기
            </button>
          </div>
        </div>
      )}

      {/* iOS 설치 안내 */}
      {isIOS && showIOSGuide && !isStandalone && (
        <div
          className="ios-overlay"
          onClick={() => setShowIOSGuide(false)}
        >
          <div
            className="ios-install-sheet"
            role="dialog"
            aria-modal="true"
            aria-labelledby="ios-guide-title"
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
              id="ios-guide-title"
            >
              앱을 설치해 주세요
            </h2>

            <p className="sheet-description">
              홈 화면에 추가하면 앱처럼 사용할 수 있습니다.
            </p>

            <div className="install-steps">
              <div className="install-step">
                <span className="step-number">1</span>
                <div className="step-content">
                  <strong>공유 버튼 누르기</strong>
                  <small>
                    Safari 공유 버튼을 눌러주세요.
                  </small>
                </div>
              </div>

              <div className="install-step">
                <span className="step-number">2</span>
                <div className="step-content">
                  <strong>홈 화면에 추가</strong>
                  <small>
                    공유 메뉴에서 선택해 주세요.
                  </small>
                </div>
              </div>

              <div className="install-step">
                <span className="step-number">3</span>
                <div className="step-content">
                  <strong>추가 버튼 누르기</strong>
                  <small>
                    웹 앱으로 열기 옵션이 있다면 활성화하세요.
                  </small>
                </div>
              </div>
            </div>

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