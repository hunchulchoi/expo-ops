import { createRouter, createWebHistory } from 'vue-router';
import HomeView from './views/HomeView.vue';
import DeskView from './views/DeskView.vue';
import OpsView from './views/OpsView.vue';
import MonitorView from './views/MonitorView.vue';
import InterpreterView from './views/InterpreterView.vue';
import ConsultView from './views/ConsultView.vue';
import AdminBadgesView from './views/AdminBadgesView.vue';
import BoardView from './views/BoardView.vue';

export const routes = [
  { path: '/', name: 'home', component: HomeView },
  { path: '/desk', name: 'desk', component: DeskView },
  { path: '/board', name: 'board', component: BoardView },
  { path: '/ops', name: 'ops', component: OpsView },
  { path: '/monitor', name: 'monitor', component: MonitorView },
  { path: '/interpreter', name: 'interpreter', component: InterpreterView },
  { path: '/consult', name: 'consult', component: ConsultView },
  { path: '/admin/badges', name: 'admin-badges', component: AdminBadgesView },
];

export const router = createRouter({ history: createWebHistory(), routes });
