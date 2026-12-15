import React, {
  useEffect,
  useRef,
  useState,
  useCallback,
} from "react";

import "./App.css";

const VIBRATION_DURATION = 3000;
const VIBRATION_INTERVAL = 4000;

const CHROME_STORE_URL =
  "https://play.google.com/store/apps/details?id=com.android.chrome";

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
  const [isSamsungBrowser, setIsSamsungBrowser] =
    useState(false);

  const [isStandalone, setIsStandalone] = useState(false);

  const [showIOSGuide, setShowIOSGuide] = useState(false);
  const [showChromeGuide, setShowChromeGuide] =
    useState(false);

  // 알림 관련 상태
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
  // useCallback 적용
  // ==========================================

  const clearVibrationTimer = useCallback(() => {
    if (vibrationTimerRef.current !== null) {
      clearInterval(vibrationTimerRef.current);
      vibrationTimerRef.current = null;
    }

    if ("vibrate" in navigator) {
      navigator.vibrate(0);
    }
  }, []);

  // ==========================================
  // 반복 진동 실행
  // useCallback 적용
  // ==========================================

  const runVibration = useCallback(() => {
    if (!vibrationActiveRef.current) return;

    if (document.visibilityState !== "visible") return;

    if (!("vibrate" in navigator)) {
      vibrationActiveRef.current = false;
      setIsVibrating(false);
      return;
    }

    clearVibrationTimer();

    // 최초 3초 진동
    const success = navigator.vibrate(
      VIBRATION_DURATION
    );

    if (!success) {
      vibrationActiveRef.current = false;

      setIsVibrating(false);

      setNotificationMessage(
        "브라우저에서 진동 요청을 실행할 수 없습니다."
      );

      return;
    }

    // 4초마다 3초 진동
    // 3초 진동 + 1초 정지 반복
    vibrationTimerRef.current = setInterval(() => {
      if (
        vibrationActiveRef.current &&
        document.visibilityState === "visible"
      ) {
        const success = navigator.vibrate(
          VIBRATION_DURATION
        );

        if (!success) {
          vibrationActiveRef.current = false;

          clearVibrationTimer();

          setIsVibrating(false);

          setNotificationMessage(
            "브라우저에서 반복 진동이 중단되었습니다."
          );
        }
      }
    }, VIBRATION_INTERVAL);

  }, [clearVibrationTimer]);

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
      "3초 진동 → 1초 정지를 반복합니다.\n" +
      "정지 버튼을 누르면 종료됩니다."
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

    // OS 및 브라우저 감지
    const ios =
      /iPhone|iPad|iPod/i.test(userAgent) ||
      (
        navigator.platform === "MacIntel" &&
        navigator.maxTouchPoints > 1
      );

    const android = /Android/i.test(userAgent);

    const samsungBrowser =
      /SamsungBrowser/i.test(userAgent);

    setIsIOS(ios);
    setIsAndroid(android);
    setIsSamsungBrowser(samsungBrowser);

    // PWA 실행 모드 감지
    const displayMode = window.matchMedia(
      "(display-mode: standalone)"
    );

    const standalone =
      displayMode.matches ||
      navigator.standalone === true;

    setIsStandalone(standalone);

    // 현재 알림 권한 확인
    setNotificationPermission(
      getNotificationPermission()
    );

    // Android PWA 설치 이벤트
    const handleBeforeInstallPrompt = (event) => {
      event.preventDefault();

      setInstallPrompt(event);
    };

    // PWA 설치 완료 이벤트
    const handleAppInstalled = () => {
      setInstallPrompt(null);
      setShowIOSGuide(false);

      console.log("PWA 설치 완료");
    };

    // PWA 실행 상태 변경 감지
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
        // 백그라운드에서는 진동 일시 정지
        clearVibrationTimer();
      } else {
        refreshPermission();

        // 화면 복귀 시 진동 재시작
        if (vibrationActiveRef.current) {
          runVibration();
        }
      }
    };

    // 이벤트 등록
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

    // iOS 설치 안내 자동 표시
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

    // 컴포넌트 종료 시 이벤트 및 타이머 정리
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

      vibrationActiveRef.current = false;

      clearVibrationTimer();
    };

    // React Hook 의존성 수정
  }, [clearVibrationTimer, runVibration]);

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
      CHROME_STORE_URL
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

  // ==========================================
  // 사이트 주소 복사
  // ==========================================

  const handleCopyUrl = async () => {
    try {
      await navigator.clipboard.writeText(
        window.location.href
      );

      alert(
        "사이트 주소가 복사되었습니다.\n" +
        "Chrome에서 붙여넣어 주세요."
      );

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

    setNotificationPermission(permission);

    console.log("권한 요청 전:", permission);

    // 이미 허용된 상태
    if (permission === "granted") {
      return permission;
    }

    // 이미 차단된 상태
    if (permission === "denied") {
      throw new Error(
        "알림 권한이 차단되어 있습니다.\n" +
        "브라우저 및 앱 알림 설정을 확인해 주세요."
      );
    }

    // 권한 요청 중복 방지
    if (pendingPermissionRef.current) {
      throw new Error(
        "이전 알림 권한 요청이 아직 완료되지 않았습니다."
      );
    }

    setNotificationMessage(
      "알림 권한 요청 중입니다.\n" +
      "권한 팝업을 확인해 주세요."
    );

    // 사용자 클릭 이벤트에서 권한 요청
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

    // 삼성 브라우저 15초
    // 그 외 브라우저 60초
    permission = await withTimeout(
      permissionRequest,
      isSamsungBrowser ? 15000 : 60000,
      "알림 권한 요청 시간 초과"
    );

    setNotificationPermission(permission);

    console.log("권한 요청 후:", permission);

    if (permission !== "granted") {
      throw new Error(
        "알림 권한이 허용되지 않았습니다."
      );
    }

    return permission;
  };

  // ==========================================
  // 알림 오류 처리
  // ==========================================

  const handleNotificationError = (step, error) => {
    const permission =
      getNotificationPermission();

    setNotificationPermission(permission);

    const message = [
      `실패 단계: ${step}`,
      `오류: ${error.message}`,
      `알림 권한: ${permission}`,
      `Android: ${isAndroid}`,
      `iOS: ${isIOS}`,
      `삼성 브라우저: ${isSamsungBrowser}`,
      `PWA 실행: ${isStandalone}`,
      `HTTPS: ${window.isSecureContext}`,
    ].join("\n");

    setNotificationMessage(message);

    console.error(message);

    // 삼성 브라우저 권한 요청 실패 시
    // Chrome 전환 안내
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
  // 시스템 알림 및 반복 진동
  // ==========================================

  const handleNotification = async () => {
    if (isNotifying || isVibrating) return;

    let step = "알림 권한 요청";

    setActiveAction("notification");

    try {
      // 1. 알림 권한 확인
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
        "Service Worker 조회 시간 초과"
      );

      if (!existing) {
        throw new Error(
          "Service Worker가 등록되지 않았습니다."
        );
      }

      // 4. Service Worker 활성화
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

      // 5. 시스템 알림 전송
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

      // 6. Android 반복 진동 시작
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

        serviceWorkerStatus = registration
          ? (
              registration.active?.state ||
              registration.installing?.state ||
              registration.waiting?.state ||
              "비활성화"
            )
          : "미등록";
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
        `Vibration API: ${"vibrate" in navigator}`,
        `Push API: ${"PushManager" in window}`,
        `Service Worker: ${serviceWorkerStatus}`,
        "",
        `진동벨 활성화: ${vibrationActiveRef.current}`,
        `화면 상태: ${document.visibilityState}`,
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
        Notification Test v4.1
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
          <strong style={{ color: "#f59e0b" }}>
            삼성 브라우저 호환성 안내
          </strong>

          <p className="notification-description">
            일부 삼성 브라우저 환경에서는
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

      {/* ==================================
          알림 기능
          ================================== */}

      {(!isIOS || isStandalone) && (
        <div className="notification-container">
          <h2 style={{ margin: "5px 0 10px" }}>
            🔔 알림 기능
          </h2>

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

          {/* 시스템 알림 전송 */}
          <button
            className="notification-button"
            onClick={handleNotification}
            disabled={isNotifying || isVibrating}
          >
            {activeAction === "notification"
              ? "알림 전송 중..."
              : "🔔 알림 보내기"}
          </button>

          {/* 환경 확인 */}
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
            알림 권한을 허용한 후 테스트해 주세요.
          </p>
        </div>
      )}

      {/* ==================================
          Android 전용 진동벨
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

          {/* 진동 시작 */}
          <button
            className="notification-button"
            onClick={startVibration}
            disabled={isVibrating || isNotifying}
            style={{
              backgroundColor: "#16a34a",
            }}
          >
            {isVibrating
              ? "📳 진동 작동 중..."
              : "📳 진동 테스트"}
          </button>

          {/* 진동 정지 */}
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

          {/* 진동 중 안내 */}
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

              정지 버튼을 눌러
              진동벨을 종료해 주세요.
            </div>
          )}

          <p className="notification-description">
            3초 진동 → 1초 정지 → 반복
          </p>

          <p className="notification-description">
            화면을 켜 둔 상태에서 작동합니다.
          </p>
        </div>
      )}

      {/* ==================================
          실행 결과 및 디버그 메시지
          ================================== */}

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
          Chrome 이용 안내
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
              Chrome 이용 안내
            </h2>

            <p className="sheet-description">
              삼성 브라우저에서 알림이 정상적으로
              작동하지 않는 경우 Chrome을
              이용해 주세요.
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
                  CHROME_STORE_URL;
              }}
            >
              Chrome 설치하기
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
              사이트 주소를 복사하여 직접 접속해 주세요.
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
              홈 화면에 추가하면 별도의 앱 다운로드 없이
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
                    선택해 주세요.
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