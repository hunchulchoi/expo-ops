# Docker Compose & Traefik / Sablier 인프라 구성 문서

## 개요
`expo-ops` 서비스의 컨테이너화, 역방향 프록시(Traefik), 자동 유휴 종료/기동(Sablier), 그리고 공용 인프라(PostgreSQL, MinIO) 네트워크 연동 내역입니다.

## 도메인 및 엔드포인트
- 서비스 URL: `https://expo-ops.devfor.link`
- API 경로: `https://expo-ops.devfor.link/api/*`
- 실시간 SSE 스트림: `https://expo-ops.devfor.link/api/sse`

---

## 아키텍처 구성

```
[인터넷 트래픽] 
       │
       ▼
   [Traefik] (traefik_default 네트워크)
       │  (라우팅: Host(`expo-ops.devfor.link`), SSL letsencrypt)
       │  (미들웨어: sablier-expo-ops@file)
       ▼
 [expo-ops-web] (포트 80, Nginx 1.27 Alpine)
       │  - 정적 Vue SPA 빌드 파일 서빙 (/usr/share/nginx/html)
       │  - /api/ -> http://api:3101 프록시
       │  - /api/sse -> http://api:3101/api/sse 버퍼링 없는 장기 연결 프록시
       ▼
 [expo-ops-api] (포트 3101, Node.js 22 Alpine)
       │  - Express + node:sqlite
       │  - SQLite 볼륨 영속화 (expo_ops_data -> /app/apps/api/data)
       ▼
 [공용 네트워크]
       ├── postgres_default (PostgreSQL 연동 준비)
       └── minio_default (MinIO / S3 연동 준비)
```

---

## 서비스 상세

### 1. `api` 서비스
- **Base Image**: `node:22.23.4-alpine`
- **빌드 방식**: 루트 workspace 기반 의존성 설치(`npm ci --workspace=@expo-ops/api --omit=dev`)
- **Healthcheck**: `wget -qO- http://localhost:3101/api/event/current`
- **네트워크**: `default` (expo-ops_default), `traefik_default`, `postgres_default`, `minio_default`
- **라벨**:
  - `sablier.enable=true`
  - `sablier.group=expo-ops`

### 2. `web` 서비스
- **Base Image**: `nginx:1.27-alpine` (빌더: `node:22.23.4-alpine`)
- **빌드 방식**: Vite 멀티스테이지 정적 파일 빌드 후 Nginx 컨테이너로 복사
- **Healthcheck**: `wget -qO- http://127.0.0.1/`
- **네트워크**: `default` (expo-ops_default), `traefik_default`
- **라벨**:
  - `sablier.enable=true`
  - `sablier.group=expo-ops`
  - `traefik.enable=true`
  - `traefik.docker.allownonrunning=true`
  - `traefik.docker.network=traefik_default`
  - `traefik.http.routers.expo-ops.rule=Host(`expo-ops.devfor.link`)`
  - `traefik.http.routers.expo-ops.entrypoints=web,websecure`
  - `traefik.http.routers.expo-ops.tls=true`
  - `traefik.http.routers.expo-ops.tls.certresolver=letsencrypt`
  - `traefik.http.routers.expo-ops.middlewares=sablier-expo-ops@file`
  - `traefik.http.routers.expo-ops.service=expo-ops`
  - `traefik.http.services.expo-ops.loadbalancer.server.port=80`

---

## Sablier 연동
Traefik Dynamic 설정(`/home/choi/project/conf/traefik/dynamic.yml`)에 다음 미들웨어가 등록되어 있습니다:
```yaml
sablier-expo-ops:
  plugin:
    sablier:
      sablierUrl: http://sablier:10000
      group: expo-ops
      sessionDuration: 1h
      ignoreUserAgent:
        - "(?i)uptime-kuma"
      dynamic:
        theme: wakeup-ko
        displayName: expo-ops.devfor.link
```
- 유휴 1시간 경과 시 `api`, `web` 컨테이너가 자동으로 중지됩니다.
- 브라우저나 클라이언트 접근 시 Sablier 로딩 화면(wakeup-ko)이 표시되며 컨테이너를 자동 기동(healthcheck 통과 확인) 후 본래 페이지로 연결합니다.
- Uptime Kuma 헬스체크 봇은 컨테이너를 불필요하게 깨우지 않도록 예외 처리되어 있습니다.

## SSE 예외 라우터 (EXPOOPSMVP-53)

Sablier 미들웨어는 스트리밍 응답을 버퍼링해 `GET /api/sse`가 무응답(hang)이 됩니다.
`docker-compose.yml`에 전용 라우터 `expo-ops-sse`를 두어 `/api/sse`만 미들웨어를 우회합니다:

```yaml
- "traefik.http.routers.expo-ops-sse.rule=Host(`expo-ops.devfor.link`) && PathPrefix(`/api/sse`)"
- "traefik.http.routers.expo-ops-sse.entrypoints=web,websecure"
- "traefik.http.routers.expo-ops-sse.tls=true"
- "traefik.http.routers.expo-ops-sse.tls.certresolver=letsencrypt"
- "traefik.http.routers.expo-ops-sse.service=expo-ops"
```

- `middlewares` 라벨이 없어 sablier를 거치지 않습니다. Traefik은 `Host+PathPrefix` 라우터를 `Host` 단독 라우터보다 우선 매칭합니다.
- 배포 후 검증: `curl -N -m 5 https://expo-ops.devfor.link/api/sse` → `retry: 3000` + `event: ping`이 즉시 출력되어야 합니다.
- SSE가 붙지 않을 때 클라이언트는 3회 재시도 후 폴링 폴백(`useSse`) — 라우터 우회로 초록 LIVE가 정상 표시되어야 합니다.
