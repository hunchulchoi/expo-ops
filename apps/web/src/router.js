import { createRouter, createWebHistory } from 'vue-router';
import HomeView from './views/HomeView.vue';
import ScanView from './views/ScanView.vue';
import LiveView from './views/LiveView.vue';
import InterpreterView from './views/InterpreterView.vue';
import AdminBadgesView from './views/AdminBadgesView.vue';

export const routes = [
  { path: '/', name: 'home', component: HomeView },
  { path: '/scan', name: 'scan', component: ScanView },
  { path: '/live', name: 'live', component: LiveView },
  { path: '/interpreter', name: 'interpreter', component: InterpreterView },
  { path: '/admin/badges', name: 'admin-badges', component: AdminBadgesView },
  // EXPOOPSMVP-51: 통합 이전 경로는 새 화면으로 리다이렉트
  { path: '/desk', redirect: '/scan' },
  { path: '/consult', redirect: { path: '/scan', query: { mode: 'seller' } } },
  { path: '/board', redirect: '/live' },
  { path: '/ops', redirect: '/live' },
  { path: '/monitor', redirect: '/live' },
];

export const router = createRouter({ history: createWebHistory(), routes });
