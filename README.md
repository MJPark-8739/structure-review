# structure-review

건축구조기술사 필기시험을 매일 준비하는 홈 화면 앱(PWA)입니다. 이론 카드, 펜으로 쓰는 기출 풀이와 채점, 풀이에 대해 묻기, 오답노트와 복습, 단원 시험, 진도표가 있습니다.

이 저장소에는 앱 화면만 있습니다. 책 그림, 문제 목록, 공부 기록, 토큰과 키는 여기에 없습니다. 책과 기록은 비공개 저장소에 있고, 앱의 설정에서 토큰을 넣은 기기에서만 열립니다.

- 화면: `js/`, `app.css`, `home.css`. 이론 카드와 개념도: `data/`.
- 기록과 책 그림은 기기의 IndexedDB에 두고 GitHub contents API로 비공개 저장소와 맞춥니다(`js/home.js`).
- 펜으로 쓴 답안은 기기의 IndexedDB에 획으로 두었다가 그림으로 만들어 올립니다(`js/pen.js`).
- 채점과 질문은 사용자가 넣은 API 키로 Claude API를 바로 부릅니다. 키가 없으면 질문을 공유 창으로 넘깁니다. 안전 분류기가 답을 막으면 다른 Claude 모델이 이어서 답하도록 server-side fallback을 켜 두었습니다.
- `sw.js`와 `index.html`의 버전은 빌드할 때 적힙니다. 손으로 고치면 새 버전이 기기에 들어가지 않습니다.

`vendor/`에는 KaTeX(MIT)와 Anthropic TypeScript SDK(Apache-2.0)가 들어 있습니다. 자세한 내용은 `vendor/LICENSES.txt`에 있습니다.
