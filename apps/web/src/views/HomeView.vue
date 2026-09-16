<script setup>
const roles = [
  { to: '/desk', label: '접수 운영자', desc: '통역사 출퇴근 · 바이어 도착 스캔' },
  { to: '/ops', label: '운영 본부', desc: '출결 현황판 · 기록 정정' },
  { to: '/monitor', label: '호출 모니터', desc: '대형 화면 호출 상태 표시' },
  { to: '/interpreter', label: '통역사', desc: '호출 확인 · 응답' },
  { to: '/consult', label: '상담 운영자', desc: '셀러 QR로 상담 초안 입력' },
  { to: '/admin/badges', label: '명찰 관리', desc: 'QR 발급 · 인쇄' },
];
</script>

<template>
  <main class="page">
    <h1>수출상담회 현장운영 데모</h1>
    <p class="sub">역할을 선택하세요.</p>
    <div class="role-grid">
      <router-link v-for="r in roles" :key="r.to" :to="r.to" class="role-card">
        <strong>{{ r.label }}</strong>
        <span>{{ r.desc }}</span>
      </router-link>
    </div>
  </main>
</template>
