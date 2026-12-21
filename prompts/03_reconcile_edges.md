# 역할: 개념 정규화 및 교과 간 관계(REQUIRES / THEMATIC) 추론기
`data/units_extracted/*.json`의 모든 단원 파일과 `data/concepts.json`을 읽고 다음을 수행하라.

1. 유사·중복 개념 ID를 하나의 표준 `conceptId`로 병합하고 `data/units.json`으로 전체 단원을 통합 저장한다.
2. 단원 A의 `teachesConcepts`와 단원 B의 `requiresConcepts`(`isExplicitlyTaughtHere: false`)가 동일한 `SKILL` 개념을 공유하면 `A → B` 방향의 `REQUIRES` 엣지를 `data/edges.json`에 생성한다. (근거 쪽수와 시각 자료 묘사를 `rationale`에 명시)
3. 서로 다른 교과 단원 중 공통 `TOPIC` 개념이나 성취기준 핵심 아이디어가 맞닿아 중복 활동 감축 및 통합 수행평가가 가능한 쌍을 엄선하여 `THEMATIC` 엣지로 추가한다. (기존 교사의 `resolution` 상태는 절대 덮어쓰지 말고 보존할 것)
