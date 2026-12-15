import React, { useEffect, useState } from "react";

function App() {
  const [installPrompt, setInstallPrompt] = useState(null);
  const [isIOS, setIsIOS] = useState(false);
  const [isStandalone, setIsStandalone] = useState(false);
  const [showIOSGuide, setShowIOSGuide] = useState(false);

  useEffect(() => {
    // iOS 감지
    const ios =
      /iPhone|iPad|iPod/i.test(navigator.userAgent) ||
      (navigator.platform === "MacIntel" &&
        navigator.maxTouchPoints > 1);

    // PWA 모드로 실행 중인지 확인
    const standalone =
      window.matchMedia("(display-mode: standalone)").matches ||
      window.navigator.standalone === true;

    setIsIOS(ios);
    setIsStandalone(standalone);

    // Android Chrome 등의 설치 이벤트
    const handleBeforeInstallPrompt = (event) => {
      event.preventDefault();
      setInstallPrompt(event);
    };

    const handleAppInstalled = () => {
      setInstallPrompt(null);
    };

    window.addEventListener(
      "beforeinstallprompt",
      handleBeforeInstallPrompt
    );

    window.addEventListener(
      "appinstalled",
      handleAppInstalled
    );

    // 아이폰 브라우저에서 접속하면 설치 안내 표시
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
    };
  }, []);

  // Android PWA 설치
  const handleInstall = async () => {
    if (!installPrompt) return;

    await installPrompt.prompt();

    const { outcome } = await installPrompt.userChoice;

    console.log("설치 결과:", outcome);

    setInstallPrompt(null);
  };

  return (
    <div style={{ padding: "20px" }}>
      <h1>React PWA Test</h1>

      <p>
        {isStandalone
          ? "PWA 앱으로 실행 중"
          : "브라우저로 실행 중"}
      </p>

      {/* Android 설치 버튼 */}
      {!isStandalone && installPrompt && (
        <button onClick={handleInstall}>
          앱 설치하기
        </button>
      )}

      {/* iOS 설치 버튼 */}
      {!isStandalone && isIOS && (
        <button onClick={() => setShowIOSGuide(true)}>
          아이폰 앱 설치하기
        </button>
      )}

      {/* iOS 설치 안내 팝업 */}
      {showIOSGuide && !isStandalone && (
        <div
          style={{
            position: "fixed",
            bottom: 0,
            left: 0,
            right: 0,
            background: "#fff",
            padding: "24px",
            borderRadius: "20px 20px 0 0",
            boxShadow: "0 -4px 20px #0003",
            zIndex: 9999,
          }}
        >
          <h2>앱을 설치해 주세요</h2>

          <p>1. Safari에서 웹사이트를 열어주세요.</p>
          <p>2. 공유 버튼을 눌러주세요.</p>
          <p>3. 홈 화면에 추가를 선택해주세요.</p>
          <p>4. 웹 앱으로 열기를 활성화해주세요.</p>
          <p>5. 추가 버튼을 눌러주세요.</p>

          <button onClick={() => setShowIOSGuide(false)}>
            닫기
          </button>
        </div>
      )}
    </div>
  );
}

export default App;