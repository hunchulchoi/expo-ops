<script setup>
const roles = [
  { to: '/desk', label: '접수 데스크', desc: '통역사 출퇴근 · 바이어 도착 스캔', icon: 'scan' },
  { to: '/ops', label: '운영 본부', desc: '출결 현황판 · 기록 정정 · 호출 관리', icon: 'grid' },
  { to: '/monitor', label: '호출 모니터', desc: '현장 대형 화면 — 호출 상태 실시간 표시', icon: 'screen' },
  { to: '/interpreter', label: '통역사', desc: '호출 확인 · 응답 · 상담 시작', icon: 'headset' },
  { to: '/consult', label: '상담 운영자', desc: '셀러 QR 스캔 → 상담 초안 자동 입력', icon: 'note' },
  { to: '/admin/badges', label: '명찰 관리', desc: 'QR 발급 · 인쇄', icon: 'badge' },
];
const ICONS = {
  scan: 'M3 7V5a2 2 0 0 1 2-2h2M17 3h2a2 2 0 0 1 2 2v2M21 17v2a2 2 0 0 1-2 2h-2M7 21H5a2 2 0 0 1-2-2v-2M7 12h10',
  grid: 'M4 4h6v6H4zM14 4h6v6h-6zM4 14h6v6H4zM14 14h6v6h-6z',
  screen: 'M3 4h18v12H3zM8 20h8M12 16v4',
  headset: 'M4 13a8 8 0 0 1 16 0M4 13v4a2 2 0 0 0 2 2h1v-6H6M20 13v4a2 2 0 0 1-2 2h-1v-6h1',
  note: 'M6 3h9l4 4v14H6zM9 12h7M9 16h5',
  badge: 'M6 3h12v18H6zM9 7h6M9 11h6M9 15h4',
};
</script>

<template>
  <main class="page">
    <div class="hero">
      <div class="wordmark">EXPOOPS</div>
      <h1>수출상담회 현장운영</h1>
      <p>QR 출퇴근 · 바이어 영접 · 통역사 호출 · 상담 초안 — 행사 당일 흐름을 한 화면에서.</p>
    </div>
    <div class="role-grid">
      <router-link v-for="r in roles" :key="r.to" :to="r.to" class="role-card">
        <div class="role-icon">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">
            <path :d="ICONS[r.icon]" />
          </svg>
        </div>
        <div>
          <strong>{{ r.label }}</strong>
          <span>{{ r.desc }}</span>
        </div>
      </router-link>
    </div>
  </main>
</template>
