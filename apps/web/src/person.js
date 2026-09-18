// 사람 표시 공용 헬퍼 — 아바타 이미지 있으면 이름 옆에 표시, 영문명은 한글 옆 muted
import { h } from 'vue';

export const avatarImg = (b, cls = 'avatar-xs') =>
  b?.avatarUrl ? h('img', { src: b.avatarUrl, alt: b.displayName, class: cls }) : null;

export const personName = (b) => [
  h('span', b?.displayName ?? '-'),
  b?.nameEn ? h('span', { class: 'person-en' }, b.nameEn) : null,
];

export const personCell = (b) => h('div', { class: 'table-person' }, [avatarImg(b), ...personName(b)]);
