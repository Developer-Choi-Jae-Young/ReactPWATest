import React, { useEffect, useState } from "react";
import "./App.css";

function App() {
  const [installPrompt, setInstallPrompt] = useState(null);
  const [isIOS, setIsIOS] = useState(false);
  const [isStandalone, setIsStandalone] = useState(false);
  const [showIOSGuide, setShowIOSGuide] = useState(false);
  const [canShare, setCanShare] = useState(false);
  const [isSharing, setIsSharing] = useState(false);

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
    setCanShare(typeof navigator.share === "function");

    // 3. Android PWA 설치 이벤트
    const handleBeforeInstallPrompt = (event) => {
      event.preventDefault();
      setInstallPrompt(event);
    };

    // 4. PWA 설치 완료 이벤트
    const handleAppInstalled = () => {
      setInstallPrompt(null);
      setShowIOSGuide(false);

      console.log("PWA 설치 완료");
    };

    // 5. 실행 모드 변경 감지
    const handleDisplayModeChange = () => {
      const standalone =
        displayMode.matches ||
        navigator.standalone === true;

      setIsStandalone(standalone);

      if (standalone) {
        setShowIOSGuide(false);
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

    displayMode.addEventListener(
      "change",
      handleDisplayModeChange
    );

    // 6. iOS 브라우저 접속 시 자동 팝업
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

  // iOS 네이티브 공유 팝업 호출
  const handleIOSInstall = async () => {
    if (!canShare || isSharing) {
      return;
    }

    try {
      setIsSharing(true);

      await navigator.share({
        url: window.location.href,
      });

      console.log("공유 요청 완료");
    } catch (error) {
      if (error.name !== "AbortError") {
        console.error("공유 실패:", error);
      }
    } finally {
      setIsSharing(false);
    }
  };

  return (
    <div className="app-container">
      <h1>React PWA Test</h1>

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
                  <strong>공유 메뉴 열기</strong>
                  <small>Safari의 공유 버튼을 눌러주세요.</small>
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
                  <small>공유 메뉴에서 해당 항목을 선택하세요.</small>
                </div>

                <svg
                  className="step-icon"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="1.8"
                  strokeLinecap="round"
                  aria-hidden="true"
                >
                  <rect x="3" y="3" width="18" height="18" rx="4" />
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

            {/* 네이티브 공유창 호출 */}
            {canShare && (
              <button
                className="install-button share-button"
                onClick={handleIOSInstall}
                disabled={isSharing}
              >
                <svg
                  className="share-icon"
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

                {isSharing
                  ? "공유 메뉴 실행 중..."
                  : "공유 메뉴 열기"}
              </button>
            )}

            <p className="install-notice">
              홈 화면에 추가 항목이 보이지 않는다면
              <br />
              Safari 브라우저 자체의 공유 버튼을 이용해 주세요.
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