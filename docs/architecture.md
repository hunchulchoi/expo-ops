# ExpoOps MVP — 시스템 구성

모노레포: `apps/api` (Express + node:sqlite) + `apps/web` (Vue 3 + Vite + Pinia + Router)

## 실행

```bash
npm install
npm run seed -w apps/api     # 샘플 데이터 시드 (선택 — 서버 최초 기동 시 자동)
npm run dev -w apps/api      # API :3101
npm run dev -w apps/web      # Web :5173 (/api → 3101 프록시)
npm test                     # 전체 테스트 (api 47 + web 3)
```

환경변수: `PORT`(기본 3101), `DB_PATH`(기본 apps/api/data/expo-ops.db)

## 데이터 모델 (SQLite)

- `events`: id, name, starts_at, ends_at, check_in_deadline_at, status
- `badges`: id, public_id(24자 랜덤, unique), event_id, role(interpreter|buyer|seller|staff), display_name, org_name, active
- `attendance_records`: id, event_id, badge_id, type(check_in|check_out), scanned_at, is_late, corrected_by/at, note
- `matches`: id, event_id, buyer_badge_id, interpreter_badge_id, seller_badge_id, slot_label — (event_id,buyer_badge_id) unique
- `calls`: id, event_id, match_id, buyer_badge_id, interpreter_badge_id, status(waiting|calling|answered|consulting|cancelled|done), created_at, updated_at, answered_at, consult_draft(JSON)

관계: Event 1—* Badge/Match/Attendance/Call, Call → Match.

## API 계약

에러 형식: `{"error":{"code":"...","message":"한글"}}`

| Method | Path | 설명 |
|---|---|---|
| GET | /api/event/current | 현재 active 행사 |
| POST | /api/seed | 샘플 리셋 |
| GET | /api/badges[?withQr=1][&role=] | 명찰 목록 (+qrPayload, 역할 필터) |
| POST | /api/badges | 명찰 생성 {role,displayName,orgName} |
| GET | /api/badges/:publicId | 명찰 조회 + eventValid |
| GET | /api/matches?buyerBadgeId=\|sellerBadgeId= | 매칭 조회 |
| POST | /api/matches | 매칭 생성 (중복 바이어 → MATCH_DUPLICATE) |
| POST | /api/scan/attendance | {publicId\|qr, mode} 출퇴근 스캔 |
| PATCH | /api/attendance/:id | 기록 정정 (corrected_by/at 자동) |
| GET | /api/attendance/summary | 출근·지각·미출근 + 기록 목록 |
| GET | /api/board | 사람 단위 보드 — 통역사 상태(in/out/absent·지각) + 바이어 도착·매칭·호출 |
| POST | /api/scan/buyer-arrive | 바이어 도착 → 매칭 조회 → Call(calling) 생성 |
| POST | /api/scan/seller | 셀러 스캔 → 상담 초안 데이터 반환 |
| GET | /api/calls, /api/calls/:id | 호출 목록/상세 |
| POST | /api/calls/:id/answer | 통역사 응답 (calling→answered) |
| POST | /api/calls/:id/transition | {to} 상태 전이 |
| PATCH | /api/calls/:id/draft | 상담 초안 수정 저장 |
| GET | /api/sse | SSE: `attendance.updated`, `call.updated` (+25s ping) |

## 운영 규칙

- QR payload: `{"t":"badge","id":"<publicId 24자>","e":"<eventId>"}` — 개인정보 없음. 텍스트 publicId 직접 입력도 허용.
- 출퇴근: 동일 타입 30초 내 반복 → DUPLICATE_SCAN. check_in 후 check_out만 허용 (INVALID_SEQUENCE). check_in 시각 > check_in_deadline_at → isLate.
- 바이어 도착: 매칭 먼저 검증(없으면 MATCH_NOT_FOUND, 도착 기록 안 남김) → 도착 기록+Call(status=calling)을 트랜잭션으로 생성.
- 호출 전이: waiting→calling→answered→consulting→done, 각 단계서 cancelled. 불법 전이 INVALID_TRANSITION. 취소는 통역사 화면/운영 본부에서 가능.
- 셀러 스캔: 해당 셀러의 매칭들 중 consulting 호출이 있는 매칭을 선택 (셀러는 복수 매칭 가능). 없으면 CONSULT_NOT_STARTED. 초안 수정 저장은 consulting 상태에서만 허용.
- 사람 보드 상태: 출결 레코드는 삽입 순(rowid) 기준 최신 레코드로 in/out/absent 판정 — 정정된 과거 시각에 영향 없음. 퇴근자도 마지막 check_in의 arrivedAt/isLate/정정 플래그를 유지.
- 라이브 시드: `POST /api/seed`·seed-cli는 live 상태(출결·바이어 도착·전 상태 콜)까지 재현. 테스트용 `seedSampleData(db)` 기본은 구조 데이터만.
- 화면(EXPOOPSMVP-51): `/scan`(출퇴근·바이어·셀러 4모드, `?mode=`로 초기 모드 지정), `/live`(숫자 스트립+타임라인+명단·큐·호출), `/interpreter`, `/admin/badges`. 구 경로는 리다이렉트 — `/consult`는 `/scan?mode=seller`.
- 타임라인: `/live`는 도착/퇴근 + 콜 {createdAt,answeredAt,updatedAt}로 도착→호출→응답→상담/완료/취소 이벤트를 재구성 (epoch 정렬, 동시각은 발생 순). consulting→done 같은 중간 전이 시각은 별도 이력 테이블 없이 유실됨 — MVP 한계로 허용.
- 표(EXPOOPSMVP-52): 모든 목록 표는 TanStack Vue Table v8 — `DataTable.vue` 래퍼가 정렬(헤더 클릭)·전역 필터(표시 문자열 기준 accessor)·컬럼 표시/숨김(체크박스, `meta.labelKey` 라벨) 제공. 대상: `/live` 출석 명단·바이어 큐·호출 관리, `/admin/badges` 명찰 관리. 타임라인·인쇄용 QR 그리드·개인 카드는 비표 UI 유지. actions 열은 sorting/hiding/globalFilter 비활성.
- 출결 요약: 통역사 기준 출근/퇴근/지각/미출근 분리 집계, records는 통역사 기록만, 바이어 도착은 buyerArrivals로 별도 집계.
- 자동 시연(EXPOOPSMVP-54): 서버측 플레이어가 결정적 시나리오를 4초 간격으로 재생 — 리시드 → 최통역 출근 → Beta 도착/호출 → 응답 → 상담 → 완료 → 퇴근 → 루프. 실제 도메인 함수(arriveBuyer/answerCall/transitionCall/recordAttendance) 경유해 SSE 정상 emit. 트리거: `/live?demo=1`(POST /api/demo/start) 또는 `DEMO_AUTO=1` 부팅. `/api/demo` GET=상태(running/enabled/stepMs), POST start/stop. 배너에서 일시정지/재개(재개는 진행 지점 유지). DEMO_STEP_MS로 간격 조정.
  - 안전장치: `DEMO_ENABLED=1` 없으면 POST /api/demo/start → 403 DEMO_DISABLED — 리시드가 DB를 통째로 갈아엎으므로 운영 환경 보호. 데모 환경에서만 env 설정.
  - 리시드는 트랜잭션 + 시나리오 배우(Beta·최통역) 라이브 상태 클리어 — 도착→호출 전 구간이 실제 전이로 재생. tick 전체 try/finally로 스텝 실패해도 루프 유지.
  - 멀티뷰어: `/live` 마운트 시 GET /api/demo로 서버 상태 동기화 — 플래그 없어도 재생 중이면 배너 표시.
  - 한계: 루프 리시드가 전체 데이터를 재생성(새 UUID)하므로 리셋 순간 진행 중이던 편집·응답 요청은 404 — 데모 전용 환경 전제로 허용. 타임라인에 런타임 시각과 시드 행사일(2026-10-29)이 혼재해 데모 이벤트는 리스트 하단에 붙음.
- SSE: 재연결 시 클라이언트가 전체 상태 재조회(onopen → resync). 죽은 소켓 write는 제거.
- 모든 화면에 샘플 데이터 고지 배너.

## Laravel 11 이식 포인트

- 경로·JSON·에러 형식 동일 유지 → 컨트롤러/모델 이식 시 계약 그대로.
- node:sqlite → Eloquent migration으로 스키마 동일 이전.
- SSE hub → Laravel SSE route 또는 Reverb 대체 가능(계약은 event 이름만 유지).
