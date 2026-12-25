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

현재 입력은 복사만 하고, 서버로 전송하거나 저장하지 않습니다. 두 디자인을 배포하는 것과 덕담 저장은 별도 작업입니다. 추후 저장을 켤 때 두 디자인에서 같은 쓰기 전용 경로와 같은 비공개 D1 데이터베이스를 사용하세요. API 비밀키와 응답을 저장소에 넣지 마세요.

## 참석 여부

`/sample1`, `/sample2`에 있습니다. 이름 없이 참석 여부, 인원, 이동수단만 `/api/rsvp`로 보내 비공개 Blob의 `rsvp/`에 저장합니다. 같은 폰에서 다시 보내면 앞의 답을 바꿉니다. 집계는 `/guestbook-admin` 맨 위에 나옵니다. 두 샘플이 함께 쓰는 동작은 `samples/rsvp.js`에 있습니다.
