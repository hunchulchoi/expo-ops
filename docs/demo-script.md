# 5분 시연 스크립트 및 검수 결과

## 준비

```bash
npm install && npm run dev -w apps/api &   # :3101
npm run dev -w apps/web &                  # :5173
```

샘플 데이터(`POST /api/seed` 또는 서버 시작 시 자동 시드): 통역사 5, 바이어 7, 셀러 5, 운영 1.
리셋 시 **라이브 상태가 함께 재현**된다 (EXPOOPSMVP-50):

- 통역사: 김통역·정통역 출근, 박통역 지각 출근, 이통역 출근→퇴근, 최통역 미출근
- 바이어: Alpha·Beta·Delta·Epsilon·Zeta 도착 / Gamma 미도착·매칭 없음
- 호출: 상담 중(Alpha) · 취소(Beta, 통역사 미출근) · 응답(Delta) · 호출 중(Epsilon) · 대기(Zeta)
- 매칭 없는 셀러E는 예외 시연용

샘플 명찰 publicId는 `/admin/badges` 또는 `GET /api/badges`에서 확인. 매 실행 시 랜덤 생성되므로 화면에서 복사해 사용.

## 화면 구성 (EXPOOPSMVP-51 통합)

- `/scan` — 스캔 화면: 통역사 출근/퇴근/바이어 도착/셀러 상담 4모드 (구 /desk + /consult)
- `/live` — 현장 화면: 출결 숫자 + 타임라인 + 명단·바이어 큐·호출 관리 (구 /board + /ops + /monitor)
- `/interpreter` — 통역사 응답, `/admin/badges` — 명찰 관리
- 구 경로(/desk·/consult·/board·/ops·/monitor)는 자동 리다이렉트

## 시연 순서 (약 5분)

| # | 화면 | 동작 | 예상 결과 |
|---|------|------|-----------|
| 0 | / | 역할 카드 + 3스텝 가이드 | 스캔·현장·통역사·명찰 카드 + "시연 시작" CTA |
| 1 | /scan | "통역사 출근" → 최통역(미출근 상태) publicId 스캔 | "출근 처리" + 시각 |
| 2 | /live (별도 탭) | 자동 갱신 확인 | 출근 수 증가 + 타임라인에 "최통역 도착" 추가, 새로고침 없이 반영(SSE) |
| 3 | /scan | "바이어 도착" → Buyer Gamma 스캔 | MATCH_NOT_FOUND + 다음 행동 안내 |
| 4 | /scan | "바이어 도착" → Buyer Beta 이미 도착 | DUPLICATE_ARRIVAL 안내 |
| 5 | /live | 바이어 도착 큐 확인 | 대기/도착 분리, 매칭 없음·통역사 미출근 안내 칩 |
| 6 | /interpreter | 통역사 선택 → 호출 응답 → 상담 시작 | 타임라인에 응답·상담 중 이벤트 추가 |
| 7 | /scan | "셀러 상담" 모드 → 셀러A publicId 스캔 | 초안에 셀러·바이어·통역사·호출상태 자동 입력 |
| 8 | /scan | 메모 입력 → 저장 | "저장되었습니다" |

## 예외 4종 시연

| # | 동작 | 예상 결과 |
|---|------|-----------|
| 1 | /scan에서 같은 통역사 30초 내 재스캔 | "방금 스캔한 명찰입니다" (DUPLICATE_SCAN) |
| 2 | /scan에서 Buyer Gamma 스캔 | "사전 매칭 정보가 없습니다" (MATCH_NOT_FOUND) |
| 3 | /live 호출 관리 표에서 "취소" → 통역사 응답 시도 | 취소 칩 표시 + 응답 거부 안내 |
| 4 | SSE 연결 끊고 재접속 | EventSource 자동 재구독, 폴백 폴링 → 복구 |

추가 예외: 없는 명찰 BADGE_NOT_FOUND, 타행사 QR WRONG_EVENT, 퇴근 먼저 INVALID_SEQUENCE,
매칭 없는 셀러E 스캔 MATCH_NOT_FOUND, 상담 미시작 셀러 스캔 CONSULT_NOT_STARTED.

## 자동 시연 (EXPOOPSMVP-54)

공유 URL만 열어도 화면이 알아서 움직이는 모드 — 발표자 조작 불필요.

- **사전 조건**: API 컨테이너에 `DEMO_ENABLED=1` env 필요 (없으면 `/api/demo/start` → 403, 운영 데이터 보호)
- **공유 URL**: `https://expo-ops.devfor.link/live?demo=1` — 접속 즉시 서버 플레이어 시작
- **시나리오** (4초 간격, 약 30초/사이클, 무한 루프):
  리시드 → 최통역 출근 → Buyer Beta 도착·호출 → 응답 → 상담 시작 → 완료 → 박통역 퇴근 → 이통역 재입장 → 리시드
- **실제 도메인 이벤트** — 수동 스캔과 동일한 `attendance.updated`/`call.updated` SSE emit →
  타임라인·명단·큐·호출 표가 폴링 없이 라이브로 움직임
- **배너**: 상단 "자동 시연 중" + 일시정지/재개 버튼 (재개는 진행 지점 이어서). 다른 뷰어가 띄워둔
  상태로 접속해도 마운트 시 서버 상태 동기화
- **부팅 자동 시작**: `DEMO_ENABLED=1` + `DEMO_AUTO=1` → 서버 기동 즉시 재생
- **주의**: 루프마다 DB 전체 리시드 — 데모 전용 환경에서만 사용. 운영 서버엔 `DEMO_ENABLED` 설정 금지

## 검수 결과 (자동 테스트)

- `apps/api`: 69 tests — 스키마, publicId, 시드(+라이브 상태 재현), 명찰, 출퇴근/지각/정정, 요약,
  사람 보드, 바이어 도착/예외, 호출 상태머신, 셀러 초안, SSE 브로드캐스트, E2E 정상+예외 4종,
  데모 플레이어(시나리오 전이·resume 연속·전체 루프 리셋·DEMO_AUTO·DEMO_ENABLED 가드)
- `apps/web`: 48 tests — 라우트·리다이렉트, 헤더/배너, i18n 4로케일, DataTable(정렬·필터·컬럼 숨김),
  스캔 위젯, ScanView 4모드(가이드·힌트·초안), LiveView(타임라인·큐·명단·호출 취소·정정·데모 배너·상태 동기화),
  AdminBadges 표, 홈 가이드

실행: `npm test` → 전체 통과 확인됨 (2026-09-18).

## 이슈 ↔ 구현 매핑

- M0 (1,2): 스키마/시드/publicId/검증 — apps/api src/db·seed·public-id·errors, 라우트·배너·스캔위젯 — apps/web
- M1 (3,4): 명찰/QR + 출퇴근/지각/정정/현황판 — badges·attendance API + /admin/badges·/scan·/live
- M2 (5,6): 바이어 도착/매칭/호출/응답 — buyer-arrive·calls API + /scan·/live·/interpreter
- M3 (7,8): 셀러 초안 + E2E/예외/문서 — seller API + /scan + e2e.test + 본 문서
- 후속 (40~52): 인프라·SSE·매칭가드·Night Ops·i18n·사람 보드·라이브 시드·화면 통합
