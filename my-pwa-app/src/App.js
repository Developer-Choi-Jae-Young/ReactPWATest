import React, { useEffect, useState } from "react";
import "./App.css";

function App() {
  const [installPrompt, setInstallPrompt] = useState(null);
  const [isIOS, setIsIOS] = useState(false);
  const [isStandalone, setIsStandalone] = useState(false);
  const [showIOSGuide, setShowIOSGuide] = useState(false);

  // 알림 관련 상태
  const [isNotifying, setIsNotifying] = useState(false);
  const [notificationPermission, setNotificationPermission] =
    useState("default");
  const [notificationMessage, setNotificationMessage] = useState("");

  useEffect(() => {
    // 1. iOS 감지
    const ios =
      /iPhone|iPad|iPod/i.test(navigator.userAgent) ||
      (navigator.platform === "MacIntel" &&
        navigator.maxTouchPoints > 1);

    // 2. PWA 실행 모드 감지
    const displayMode = window.matchMedia(
      "(display-mode: standalone)"
    );

    const standalone =
      displayMode.matches ||
      navigator.standalone === true;

    setIsIOS(ios);
    setIsStandalone(standalone);

    // 3. 알림 권한 확인
    if ("Notification" in window) {
      setNotificationPermission(Notification.permission);
    }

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
      if ("Notification" in window) {
        setNotificationPermission(Notification.permission);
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

    displayMode.addEventListener(
      "change",
      handleDisplayModeChange
    );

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

      displayMode.removeEventListener(
        "change",
        handleDisplayModeChange
      );
    };
  }, []);

  // Android PWA 설치
  const handleInstall = async () => {
    if (!installPrompt) return;

    try {
      await installPrompt.prompt();

      const { outcome } = await installPrompt.userChoice;

      console.log("설치 결과:", outcome);
    } catch (error) {
      console.error("설치 오류:", error);
    } finally {
      setInstallPrompt(null);
    }
  };

  // PWA 알림 보내기 (Android 브라우저 / PWA, iOS PWA)
  const handleNotification = async () => {
    if (isNotifying) return;

    if (!window.isSecureContext) {
      alert("알림은 HTTPS 환경에서 사용할 수 있습니다.");
      return;
    }

    if (!("Notification" in window)) {
      alert("이 브라우저는 알림을 지원하지 않습니다.");
      return;
    }

    setIsNotifying(true);
    setNotificationMessage("");
    let timer;

    try {
      let permission = Notification.permission;
      console.log("요청 전 알림 권한:", permission);

      // 사용자 클릭 직후 권한 요청 (다른 비동기 작업보다 먼저)
      if (permission === "default") {
        permission = await Notification.requestPermission();
      }

      setNotificationPermission(permission);
      console.log("요청 후 알림 권한:", permission);

      if (permission === "denied") {
        alert(
          "알림이 차단되어 있습니다.\n" +
          "브라우저 사이트 권한 및 기기 앱 알림 설정에서 허용해 주세요."
        );
        return;
      }

      if (permission !== "granted") {
        alert("알림 권한이 아직 허용되지 않았습니다. 다시 시도해 주세요.");
        return;
      }

      if (!("serviceWorker" in navigator)) {
        throw new Error("Service Worker를 지원하지 않습니다.");
      }

      const existing = await navigator.serviceWorker.getRegistration();
      if (!existing) {
        throw new Error("Service Worker가 등록되지 않았습니다.");
      }

      // 활성화 대기 (ready가 무한 대기하지 않도록 제한)
      const registration = await Promise.race([
        navigator.serviceWorker.ready,
        new Promise((_, reject) => {
          timer = setTimeout(() => {
            reject(new Error("Service Worker 활성화 대기 시간 초과"));
          }, 8000);
        }),
      ]);

      await registration.showNotification("주문이 완료되었습니다! ☕", {
        body: "주문하신 음료가 준비되었습니다. 카운터에서 수령해 주세요.",
        icon: `${process.env.PUBLIC_URL}/logo192.png`,
        badge: `${process.env.PUBLIC_URL}/logo192.png`,
        tag: `order-complete-${Date.now()}`,
        silent: false,
        vibrate: [300, 150, 300, 150, 300],
        data: {
          url: window.location.href,
          timestamp: Date.now(),
        },
      });

      setNotificationMessage("알림 API 호출 성공. 기기의 알림창을 확인해 주세요.");
      console.log("알림 API 호출 성공");
    } catch (error) {
      console.error("알림 전송 실패:", error);
      setNotificationMessage(`알림 전송 실패: ${error.message}`);
      alert(`알림 전송 실패: ${error.message}`);
    } finally {
      clearTimeout(timer);
      setIsNotifying(false);
    }
  };

  return (
    <div className="app-container">
      <h1>React PWA Test</h1>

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

      {/* PWA 알림 기능 */}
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
                : "미설정"}
            </span>
          </div>

          <button
            className="notification-button"
            onClick={handleNotification}
            disabled={isNotifying}
          >
            {isNotifying
              ? "알림 전송 중..."
              : notificationPermission === "default"
              ? "🔔 알림 권한 요청 및 테스트"
              : "🔔 알림 보내기"}
          </button>

          <p className="notification-description">
            버튼을 누르면 필요한 경우 권한을 요청하고 테스트 알림을 전송합니다.
          </p>
          {notificationMessage && (
            <p role="status" className="notification-description">
              {notificationMessage}
            </p>
          )}
        </div>
      )}

      {/* Android 설치 버튼 */}
      {!isStandalone && !isIOS && installPrompt && (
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
                <span className="step-number">1</span>

                <div className="step-content">
                  <strong>공유 버튼 누르기</strong>

                  <small>
                    Safari 브라우저의 공유 버튼을 눌러주세요.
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
                    공유 메뉴에서 해당 항목을 선택하세요.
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
                    웹 앱으로 열기 옵션이 있다면 활성화하세요.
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
              공유 버튼이 보이지 않으면 더 보기 메뉴를 확인해 주세요.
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