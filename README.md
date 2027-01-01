# 모바일 청첩장

`index.html`은 기존 단일 페이지이자 두 디자인에 공통으로 쓰는 청첩장 원본입니다. 예식 정보·지도·덕담 동작은 여기서 한 번만 수정합니다. `themes/friend.css`는 친구용 디자인만 바꿉니다.

## Cloudflare Pages

- Build command: `node build.mjs`
- Build output directory: `dist`
- Production branch: `main`
- 루트(`지홍유진.love`)와 `/main`에는 `build.mjs`의 `HOME`에 적은 샘플이 나옵니다. 현재 `sample1`입니다. `/friend`는 세이지·크림 티켓 스타일입니다.
- 예전 `/main`(아이보리 종이 청첩장)은 지금 배포되지 않습니다. 원본 `index.html`은 `/friend`를 만드는 데 계속 쓰이므로 지우지 마세요.
- 기존에 등록한 한글 도메인의 DNS와 현재 연결 상태를 확인한 다음 Custom domains로 추가합니다. DNS를 바꾸기 전에 웹사이트·메일 레코드를 확인하세요.

## 샘플

`samples/<이름>/index.html`은 `/<이름>` 주소로 나갑니다. 현재 `/sample1`, `/sample2`가 있고 기존 두 디자인과는 별개의 페이지입니다. 같은 폴더의 나머지 파일(CSS·JS·글꼴 등)은 `/assets/<이름>/`에, 공통 사진 `photos/`는 `/assets/photos/`에 배포됩니다. 예식 정보가 바뀌면 샘플 파일도 각각 고쳐야 합니다.

## 덕담

모든 청첩장의 덕담은 `/api/guestbook`으로 보내 비공개 Blob의 `messages/`에 저장합니다.

## 관리 페이지

`/guestbook-admin`에서 덕담과 참석 답을 봅니다. 비밀번호는 Vercel 환경 변수 `GUESTBOOK_ADMIN_PASSWORD`(24자 이상)이고, 저장소에는 넣지 마세요. 화면의 내용은 `api/guestbook-admin.mjs`가, 모양과 동작은 `admin/`이 맡습니다. `admin/`은 누구나 볼 수 있는 파일이니 덕담이나 이름을 넣지 마세요.

## 참석 여부

`/sample1`, `/sample2`에 있습니다. 참석 여부, 신랑측·신부측, 이름을 받고, 참석이면 인원과 식사 여부도 받습니다. `/api/rsvp`로 보내 비공개 Blob의 `rsvp/`에 저장합니다. 같은 폰에서 같은 이름으로 다시 보내면 앞의 답을 바꾸고, 다른 이름으로 보내면 따로 저장합니다. 집계와 이름은 `/guestbook-admin`의 참석 탭에 나옵니다. 두 샘플이 함께 쓰는 동작은 `samples/rsvp.js`에 있습니다.

## 지도

"오시는 길"의 지도는 카카오 지도입니다. `samples/map.html`의 `data-key`는 카카오 디벨로퍼스의 JavaScript 키이고, 그 앱에 등록한 주소에서만 작동합니다. 주소가 바뀌면 카카오 디벨로퍼스의 JavaScript SDK 도메인에도 추가하세요. 지도를 못 불러오면 지도 칸은 사라지고 지도 앱 버튼만 남습니다. 동작은 `samples/common.js`에 있습니다.

## 계좌

`accounts.json`은 공개 저장소에서 두 샘플이 공유하므로 새 계좌번호는 커밋하지 않습니다. 신랑 측 부모님 계좌는 Vercel Production의 `WEDDING_GROOM_PARENTS`에 `who`, `name`, `bank`, `number`가 모두 문자열인 두 객체의 JSON 배열로 저장합니다. 빌드하면 기본 청첩장(`/`, `/main`, `/sample1`)의 공개 HTML과 복사 버튼에 들어갑니다. 변수 변경 후 다시 배포하세요. 변수가 없는 로컬 환경과 `/sample2`에서는 빈 칸이 "준비 중"으로 나옵니다. 복사 버튼과 T맵 버튼의 동작은 `samples/common.js`에 있습니다.
