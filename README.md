# 약국 결제 관리 (약국결제)

약국 거래처별 월말 결제 금액을 간편하게 관리하고, Google 스프레드시트와 호환되는 `.xlsx` 파일 및 백업 `.json` 파일로 저장할 수 있는 PWA 웹 앱입니다.

## 주요 기능

- **결제 입력**: 만원 단위 간편 입력(예: `1500` → `15,000,000원`, `10.53` → `105,300원`), 분류별/결제일별 보기, 필터링, 전월 금액 비교, 실시간 자동 저장
- **거래처 관리**: 기본 14개 거래처(도매상·일반약 직거래처·기타 일반약·부외품) 제공, 추가/수정/삭제, 카드·현금 빠른 전환
- **내역·통계**: 월별 결제 총액 및 비율 막대, 거래처별 누적·월별 상세 결제내역 조회
- **백업·복원 & 내보내기**: 기기 변경 대비 `.json` 백업/복원(병합 또는 전체 덮어쓰기), 멀티 탭 `.xlsx`(Google 스프레드시트 호환), CSV 저장, TSV 클립보드 복사
- **PWA 지원**: `manifest.webmanifest` 및 `sw.js`를 통한 스마트폰 홈 화면 추가 및 독립 앱 모드 실행

## 프로젝트 구조

```text
├── index.html
├── package.json
├── vite.config.js
├── public/
│   ├── icon.svg
│   ├── manifest.webmanifest
│   └── sw.js
└── src/
    ├── styles/
    │   └── main.css
    └── js/
        ├── constants.js
        ├── state.js
        ├── utils.js
        ├── navigation.js
        ├── export.js
        ├── pwa.js
        ├── main.js
        └── views/
            ├── inputView.js
            ├── suppliersView.js
            ├── historyView.js
            └── backupView.js
```

## 시작하기

### 1. 패키지 설치

```bash
npm install
```

### 2. 개발 서버 실행

```bash
npm run dev
```

`vite.config.js`에 `server.host: true`가 설정되어 있어, 같은 Wi-Fi에 연결된 스마트폰에서도 표시되는 네트워크 주소(`http://<PC-IP>:5173`)로 바로 테스트할 수 있습니다.

### 3. 프로덕션 빌드 및 미리보기

```bash
npm run build
npm run preview
```

빌드 결과물은 `dist/` 폴더에 생성되며, 상대 경로(`base: './'`)로 설정되어 GitHub Pages, Netlify, Vercel, Firebase Hosting 등 어디서든 바로 배포할 수 있습니다.

## 스마트폰 바로 접속 (배포 주소 & QR 코드)

- **접속 주소**: https://ysplazag2-sudo.github.io/pharmacy-payment-manager/

![약국 결제 관리 접속 QR 코드](./docs/qr_android.png)

## 스마트폰 홈 화면 추가 (PWA)

위 주소(HTTPS)에 접속하면 주소창 없는 독립 앱으로 설치할 수 있습니다.

- **Android (Chrome / 삼성 인터넷)**: 상단 **`독립 앱 설치`** 버튼 터치 → **설치** *(카카오톡 등 인앱 브라우저로 열렸다면 메뉴 `⋮` → 다른 브라우저로 열기)*
- **iPhone (Safari)**: 하단 공유 아이콘(⬆️) → **홈 화면에 추가** → **추가**
