# 5분 시연 스크립트 및 검수 결과

## 준비

```bash
npm install && npm run dev -w apps/api &   # :3101
npm run dev -w apps/web &                  # :5173
```

샘플 데이터(자동 시드): 통역사 3(김통역/이통역/박통역), 바이어 3(Alpha/Beta/Gamma), 셀러 3(A/B/C), 운영 1.
매칭: Alpha↔김통역+셀러A, Beta↔이통역+셀러B. Gamma·셀러C = 매칭 없음(예외 시연용).

샘플 명찰 publicId는 `/admin/badges` 또는 `GET /api/badges`에서 확인. 매 실행 시 랜덤 생성되므로 화면에서 복사해 사용.

## 시연 순서 (약 5분)

| # | 화면 | 동작 | 예상 결과 |
|---|------|------|-----------|
| 0 | / | 역할 카드 확인 | 6개 역할 카드 + 샘플 고지 배너 |
| 1 | /desk | "통역사 출근" 모드 → 김통역 publicId 입력 → 스캔 처리 | "출근 처리됨" + 시각 |
| 2 | /ops (별도 탭) | 자동 갱신 확인 | 출근 1 / 미출근 2, 새로고침 없이 반영(SSE) |
| 3 | /desk | "바이어 도착" 모드 → Buyer Alpha publicId 스캔 | 도착 시각 + 담당 통역사 김통역 + 셀러A + 호출 생성 |
| 4 | /monitor (별도 탭) | 대형 카드 확인 | "호출 중 — Buyer Alpha / 김통역" 카드 즉시 표시 |
| 5 | /interpreter | 통역사=김통역 선택 → 응답하기 | 상태 answered, 모니터 "응답함"으로 갱신 |
| 6 | /interpreter | 상담 시작 버튼 | 상태 consulting, 모니터 "상담 중" |
| 7 | /consult | 셀러A publicId 스캔 | 초안에 셀러·바이어·통역사·호출상태 자동 입력 |
| 8 | /consult | 메모 입력 → 저장 | "저장되었습니다" |

## 예외 4종 시연

| # | 동작 | 예상 결과 |
|---|------|-----------|
| 1 | /desk에서 같은 통역사 30초 내 재스캔 | "방금 스캔한 명찰입니다" (DUPLICATE_SCAN) |
| 2 | /desk에서 Buyer Gamma 스캔 | "사전 매칭 정보가 없습니다" (MATCH_NOT_FOUND) |
| 3 | /ops 호출 관리 표(또는 /interpreter)에서 "취소" → 통역사 응답 시도 | 모니터 "취소됨" 표시 + 응답 거부 안내 |
| 4 | SSE 연결 끊고 재접속 | EventSource 자동 재구독, 이후 변경 정상 수신 |

추가 예외: 없는 명찰 BADGE_NOT_FOUND, 타행사 QR WRONG_EVENT, 퇴근 먼저 INVALID_SEQUENCE,
매칭 없는 셀러 MATCH_NOT_FOUND, 상담 미시작 셀러 스캔 CONSULT_NOT_STARTED.

## 검수 결과 (자동 테스트)

- `apps/api`: 47 tests — 스키마, publicId, 시드, 명찰, 출퇴근/지각/정정, 요약, 바이어 도착/예외,
  호출 상태머신, 셀러 초안, SSE 브로드캐스트, E2E 정상+예외 4종
- `apps/web`: 3 tests — 라우트, 샘플 배너, 수동 스캔 입력

실행: `npm test` → 전체 통과 확인됨 (2026-09-16).

## 이슈 ↔ 구현 매핑

- M0 (1,2): 스키마/시드/publicId/검증 — apps/api src/db·seed·public-id·errors, 라우트·배너·스캔위젯 — apps/web
- M1 (3,4): 명찰/QR + 출퇴근/지각/정정/현황판 — badges·attendance API + /admin/badges·/desk·/ops
- M2 (5,6): 바이어 도착/매칭/호출/모니터/응답 — buyer-arrive·calls API + /desk·/monitor·/interpreter
- M3 (7,8): 셀러 초안 + E2E/예외/문서 — seller API + /consult + e2e.test + 본 문서
