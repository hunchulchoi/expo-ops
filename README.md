# expo-ops — 수출상담회 현장운영 MVP

위시켓 공고 기반 독립 데모. QR 출퇴근·바이어 영접·통역사 호출·셀러 상담 초안 흐름 검증용.

- `apps/api` — Express + node:sqlite, SSE, :3101
- `apps/web` — Vue 3 + Vite, :5173
- `docs/architecture.md` — 데이터 모델·API 계약·운영 규칙
- `docs/demo-script.md` — 5분 시연 순서·예외 시나리오·검수 결과

## 빠른 시작

```bash
npm install
npm run dev -w apps/api   # API (최초 기동 시 샘플 자동 시드)
npm run dev -w apps/web   # Web
npm test                  # 전체 테스트
```
