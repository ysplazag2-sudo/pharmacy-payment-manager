import { showToast, openModal } from './utils.js';

let deferredInstallPrompt = null;

/**
 * Check if running in Standalone (Installed PWA / Home Screen Mode)
 */
export function isRunningStandalone() {
  return (
    window.matchMedia('(display-mode: standalone)').matches ||
    window.navigator.standalone === true ||
    document.referrer.includes('android-app://')
  );
}

/**
 * Detect environment characteristics to guide users accurately
 */
function getInstallEnvironment() {
  const ua = navigator.userAgent || '';
  const isInApp = /KAKAOTALK|NAVER|Instagram|FBAN|FBAV|Line/i.test(ua);
  const isIOS = /iPad|iPhone|iPod/.test(ua) && !window.MSStream;
  const isAndroid = /Android/i.test(ua);
  const isSecure = Boolean(window.isSecureContext);

  return { isInApp, isIOS, isAndroid, isSecure };
}

export function initInstallPromptListener() {
  // Pick up any prompt captured before this module loaded
  if (window.__deferredInstallPrompt) {
    deferredInstallPrompt = window.__deferredInstallPrompt;
  }

  window.addEventListener('beforeinstallprompt', (e) => {
    e.preventDefault();
    deferredInstallPrompt = e;
    window.__deferredInstallPrompt = e;
    updateStandaloneUI();
  });

  window.addEventListener('pwa-install-ready', () => {
    if (window.__deferredInstallPrompt) {
      deferredInstallPrompt = window.__deferredInstallPrompt;
      updateStandaloneUI();
    }
  });

  window.addEventListener('appinstalled', () => {
    deferredInstallPrompt = null;
    window.__deferredInstallPrompt = null;
    showToast('독립 앱이 설치되었습니다! 홈 화면에서 바로 실행하세요.', 'success');
    updateStandaloneUI();
  });

  const displayModeQuery = window.matchMedia('(display-mode: standalone)');
  if (typeof displayModeQuery.addEventListener === 'function') {
    displayModeQuery.addEventListener('change', () => updateStandaloneUI());
  }
}

export function updateStandaloneUI() {
  const installBtn = document.getElementById('app-install-badge-btn');
  const textFull = document.getElementById('app-install-text-full');
  const textMobile = document.getElementById('app-install-text-mobile');
  const icon = document.getElementById('app-install-icon');

  if (!installBtn || !textFull || !textMobile || !icon) return;

  if (isRunningStandalone()) {
    installBtn.className = 'inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-full text-xs font-bold bg-emerald-50 text-emerald-800 border border-emerald-200 shrink-0';
    icon.setAttribute('class', 'w-3.5 h-3.5 text-emerald-600');
    icon.innerHTML = `<path stroke-linecap="round" stroke-linejoin="round" d="M9 12.75L11.25 15 15 9.75M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />`;
    textFull.textContent = '독립 앱 실행 중';
    textMobile.textContent = '앱 실행 중';
    installBtn.title = '독립 앱(전체화면) 모드로 실행 중입니다';
    installBtn.onclick = () => showToast('현재 독립 앱(전체화면) 모드로 실행 중입니다.', 'success');
    return;
  }

  icon.innerHTML = `<path stroke-linecap="round" stroke-linejoin="round" d="M12 4.5v11m0 0l-3.5-3.5m3.5 3.5l3.5-3.5M4.5 19.5h15" />`;
  installBtn.onclick = handleInstallButtonClick;

  if (deferredInstallPrompt) {
    // One-click native install ready
    installBtn.className = 'inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-full text-xs font-bold bg-teal-600 text-white border border-teal-600 hover:bg-teal-700 transition shadow-sm shrink-0';
    icon.setAttribute('class', 'w-3.5 h-3.5 text-white');
    textFull.textContent = '독립 앱 설치';
    textMobile.textContent = '앱 설치';
    installBtn.title = '클릭하여 독립 앱으로 바로 설치';
  } else {
    installBtn.className = 'inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-full text-xs font-bold bg-teal-50 text-teal-800 border border-teal-200 hover:bg-teal-100 transition shadow-2xs shrink-0';
    icon.setAttribute('class', 'w-3.5 h-3.5 text-teal-600');
    textFull.textContent = '독립 앱 설치';
    textMobile.textContent = '앱 설치';
    installBtn.title = '독립 앱 설치 및 홈 화면에 추가 안내';
  }
}

export function handleInstallButtonClick() {
  if (isRunningStandalone()) {
    showToast('현재 독립 앱(전체화면) 모드로 실행 중입니다.', 'success');
    return;
  }
  triggerInstallOrShowGuide();
}

export async function triggerInstallOrShowGuide() {
  // Sync with early global capture if needed
  if (!deferredInstallPrompt && window.__deferredInstallPrompt) {
    deferredInstallPrompt = window.__deferredInstallPrompt;
  }

  // 1. Native one-click install prompt (Android/PC Chrome, Edge, Samsung Internet, etc.)
  if (deferredInstallPrompt) {
    const promptEvent = deferredInstallPrompt;
    deferredInstallPrompt = null;
    window.__deferredInstallPrompt = null;

    try {
      await promptEvent.prompt();
      const choiceResult = await promptEvent.userChoice;
      if (choiceResult.outcome === 'accepted') {
        showToast('홈 화면에 독립 앱 설치를 시작했습니다!', 'success');
        setTimeout(updateStandaloneUI, 1000);
      } else {
        showToast('앱 설치가 취소되었습니다. 언제든 다시 누르실 수 있습니다.', 'info');
      }
    } catch (err) {
      console.warn('Install prompt error:', err);
      showEnvironmentInstallGuide();
    }
    updateStandaloneUI();
    return;
  }

  // 2. Tailored instructions when browser does not expose beforeinstallprompt
  showEnvironmentInstallGuide();
}

function showEnvironmentInstallGuide() {
  const { isInApp, isIOS, isSecure } = getInstallEnvironment();
  let title = '독립 앱으로 설치하기';
  let subtitle = '현재 브라우저 환경에 맞는 설치 방법을 안내합니다.';
  let bodyHTML = '';

  if (!isSecure) {
    title = 'HTTPS 주소에서 설치 가능';
    subtitle = '현재 보안 연결(HTTPS)이 아닌 HTTP 주소로 접속 중입니다.';
    bodyHTML = `
      <div class="space-y-3 text-slate-700 text-xs sm:text-sm">
        <div class="rounded-xl bg-amber-50 border border-amber-200 p-3.5 text-amber-950 space-y-1.5">
          <div class="font-bold">왜 바로 설치 창이 뜨지 않나요?</div>
          <p class="text-xs leading-relaxed">
            현재 접속 주소(<code class="bg-amber-100 px-1 rounded">${window.location.origin}</code>)가 <strong>HTTP</strong>여서 Android/iOS 브라우저가 독립 앱(PWA) 설치와 오프라인 실행을 차단합니다.
          </p>
        </div>
        <div class="rounded-xl bg-teal-50/70 border border-teal-200 p-3.5 text-teal-950 space-y-1.5">
          <div class="font-bold">해결 방법 (1회 무료 배포)</div>
          <ol class="list-decimal list-inside text-xs space-y-1 leading-relaxed">
            <li>빌드된 <strong>dist</strong> 폴더를 <strong>Netlify Drop</strong>, <strong>Vercel</strong>, <strong>Cloudflare Pages</strong> 등에 올립니다.</li>
            <li>발급된 <strong>https://...</strong> 주소를 스마트폰에서 엽니다.</li>
            <li>상단 <strong>[독립 앱 설치]</strong> 버튼을 누르면 바로 설치 창이 뜹니다.</li>
          </ol>
        </div>
      </div>
    `;
  } else if (isInApp) {
    title = '외부 브라우저로 열어주세요';
    subtitle = '인앱 브라우저에서는 독립 앱 설치가 제한됩니다.';
    bodyHTML = `
      <div class="space-y-3 text-slate-700 text-xs sm:text-sm">
        <div class="rounded-xl bg-amber-50 border border-amber-200 p-3.5 text-amber-950 space-y-1.5">
          <div class="font-bold">카카오톡·네이버·인스타그램 내부 브라우저 감지</div>
          <p class="text-xs leading-relaxed">
            인앱 브라우저에서는 주소창 없는 독립 앱(PWA) 설치가 지원되지 않습니다.
          </p>
        </div>
        <div class="rounded-xl bg-teal-50/70 border border-teal-200 p-3.5 text-teal-950 space-y-1.5">
          <div class="font-bold">설치 방법</div>
          <p class="text-xs leading-relaxed">
            화면 우측 상단 또는 하단 메뉴(<strong>⋮</strong> / <strong>⋯</strong>)를 누른 뒤 <strong>[다른 브라우저로 열기]</strong>(Android: <strong>Chrome</strong>, iPhone: <strong>Safari</strong>)를 선택해 설치해 주세요.
          </p>
        </div>
      </div>
    `;
  } else if (isIOS) {
    title = 'iPhone / iPad 홈 화면에 추가';
    subtitle = 'Safari에서 2단계만 진행하면 독립 앱으로 실행됩니다.';
    bodyHTML = `
      <div class="space-y-3 text-slate-700 text-xs sm:text-sm">
        <div class="rounded-xl bg-teal-50/70 border border-teal-200 p-3.5 text-teal-950 space-y-2">
          <div class="font-bold">iOS는 보안 정책상 자동 설치 팝업이 없습니다.</div>
          <ol class="list-decimal list-inside text-xs space-y-1.5 leading-relaxed">
            <li><strong>Safari</strong> 하단의 <strong>공유 버튼(⬆️)</strong>을 누릅니다.</li>
            <li>메뉴를 올려 <strong>[홈 화면에 추가]</strong> → 우측 상단 <strong>[추가]</strong>를 누릅니다.</li>
          </ol>
        </div>
        <p class="text-[11px] text-slate-500 leading-relaxed">
          홈 화면에 생성된 <strong>약국결제</strong> 아이콘으로 실행하면 Safari 주소창이 없는 독립 앱 화면으로 열립니다.
        </p>
      </div>
    `;
  } else {
    title = '브라우저 메뉴에서 독립 앱 설치';
    subtitle = '자동 설치 팝업이 아직 준비되지 않았거나 이미 닫혔습니다.';
    bodyHTML = `
      <div class="space-y-3 text-slate-700 text-xs sm:text-sm">
        <div class="rounded-xl bg-teal-50/70 border border-teal-200 p-3.5 text-teal-950 space-y-2">
          <div class="font-bold">직접 설치하는 방법</div>
          <ul class="list-disc list-inside text-xs space-y-1.5 leading-relaxed">
            <li><strong>PC (Chrome / Edge)</strong>: 주소창 오른쪽의 <strong>앱 설치(🖥️↓)</strong> 아이콘 클릭</li>
            <li><strong>Android Chrome</strong>: 우측 상단 <strong>⋮</strong> → <strong>[앱 설치]</strong> 또는 <strong>[홈 화면에 추가]</strong></li>
            <li><strong>삼성 인터넷</strong>: 하단 <strong>≡</strong> → <strong>[현재 페이지 추가]</strong> → <strong>[홈 화면]</strong></li>
          </ul>
        </div>
        <p class="text-[11px] text-slate-500 leading-relaxed">
          이미 설치되어 있다면 홈 화면(또는 앱 서랍)의 <strong>약국결제</strong> 아이콘으로 실행해 주세요.
        </p>
      </div>
    `;
  }

  openModal({
    title,
    subtitle,
    bodyHTML,
    actions: [
      {
        label: '닫기',
        className: 'px-4 py-2 rounded-xl text-xs font-semibold bg-slate-100 text-slate-700 hover:bg-slate-200'
      }
    ]
  });
}

/**
 * Register static Service Worker for PWA installability & offline cache
 */
export function registerPwaServiceWorker() {
  if ('serviceWorker' in navigator && window.isSecureContext) {
    navigator.serviceWorker.register('./sw.js').catch(() => {});
  }
}
