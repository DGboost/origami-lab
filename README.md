# Origami Lab · 종이접기 실험실

연 모양과 하트부터 나비, 판다, 티라노사우루스까지 16개 작품을 단계별로 접어 보는 독립 웹 앱입니다. 브라우저에서 접기 애니메이션을 계산하므로 계정, 별도 API, 데이터베이스나 환경 변수가 필요 없습니다.

## 로컬 실행

Node.js 24.15 이상과 npm을 사용합니다.

```sh
npm ci
npm run dev
```

[레슨 목록](http://localhost:5173/)에서 단면·양면 색종이로 작품을 고르거나 PDF 설명서를 받을 수 있습니다. 레슨에서는 재생 속도와 단계 반복을 조절하고, 종이를 드래그해 시점을 바꾸거나 휠·두 손가락으로 확대합니다. 방향키와 `+`, `-`, `0`도 사용할 수 있습니다.

## 테스트와 배포

```sh
npm test
npm run build
npm run preview
```

`npm run build`는 타입 검사 후 `dist/`를 만듭니다. 이 폴더를 정적 웹 서버의 루트에 배포하세요. 하위 경로에 배포할 때는 `npm run build -- --base=/origami-lab/`처럼 경로를 지정합니다.

독립 컨테이너로 실행하려면:

```sh
docker build -t origami-lab .
docker run --rm -p 8080:8080 origami-lab
```

## 작품 추가

[레슨 제작 가이드](docs/origami-lessons.md)에 단계별 좌표, 겹 순서, PDF 제작과 검증 방법을 정리했습니다. 작품의 출처는 각 레슨 모듈에 표시합니다. PDF와 `.fold` 파일은 각각 인쇄용 설명서와 기하 데이터입니다.
