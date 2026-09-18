<script setup>
// EXPOOPSMVP-52: TanStack Table 래퍼 — 정렬·필터·컬럼 표시/숨김
import { ref } from 'vue';
import {
  useVueTable,
  getCoreRowModel,
  getSortedRowModel,
  getFilteredRowModel,
  FlexRender,
} from '@tanstack/vue-table';
import { t } from '../i18n.js';

const props = defineProps({
  data: { type: Array, required: true },
  columns: { type: Array, required: true },
  filter: { type: Boolean, default: true },
  emptyText: { type: String, default: '' },
});

const sorting = ref([]);
const globalFilter = ref('');
const columnVisibility = ref({});
const colMenuOpen = ref(false);

const table = useVueTable({
  get data() { return props.data; },
  get columns() { return props.columns; },
  state: {
    get sorting() { return sorting.value; },
    get globalFilter() { return globalFilter.value; },
    get columnVisibility() { return columnVisibility.value; },
  },
  onSortingChange: (up) => { sorting.value = typeof up === 'function' ? up(sorting.value) : up; },
  onGlobalFilterChange: (up) => { globalFilter.value = typeof up === 'function' ? up(globalFilter.value) : up; },
  onColumnVisibilityChange: (up) => { columnVisibility.value = typeof up === 'function' ? up(columnVisibility.value) : up; },
  globalFilterFn: 'includesString',
  // 기본 구현은 첫 행 값 기준으로 판정 — 첫 행이 undefined면 컬럼 전체가 필터에서 빠진다
  getColumnCanGlobalFilter: (col) => col.id !== 'actions',
  getCoreRowModel: getCoreRowModel(),
  getSortedRowModel: getSortedRowModel(),
  getFilteredRowModel: getFilteredRowModel(),
});
</script>

<template>
  <div class="dt-toolbar">
    <input
      v-if="filter"
      class="dt-filter"
      :value="globalFilter"
      :placeholder="t('table.filter')"
      @input="globalFilter = $event.target.value"
    />
    <div class="dt-colvis">
      <button type="button" @click="colMenuOpen = !colMenuOpen">{{ t('table.cols') }} ▾</button>
      <div v-if="colMenuOpen" class="dt-colmenu">
        <label v-for="col in table.getAllLeafColumns().filter((c) => c.getCanHide())" :key="col.id">
          <input type="checkbox" :checked="col.getIsVisible()" @change="col.toggleVisibility($event.target.checked)" />
          {{ col.columnDef.meta?.labelKey ? t(col.columnDef.meta.labelKey) : col.id }}
        </label>
      </div>
    </div>
  </div>
  <table class="data-table">
    <thead>
      <tr v-for="hg in table.getHeaderGroups()" :key="hg.id">
        <th
          v-for="h in hg.headers"
          :key="h.id"
          :class="{ sortable: h.column.getCanSort() }"
          @click="h.column.getCanSort() && h.column.toggleSorting()"
        >
          <FlexRender :render="h.column.columnDef.header" :props="h.getContext()" />
          <span v-if="h.column.getIsSorted() === 'asc'" class="dt-sort">▲</span>
          <span v-else-if="h.column.getIsSorted() === 'desc'" class="dt-sort">▼</span>
        </th>
      </tr>
    </thead>
    <tbody>
      <tr v-for="row in table.getRowModel().rows" :key="row.id">
        <td v-for="cell in row.getVisibleCells()" :key="cell.id" :class="cell.column.columnDef.meta?.tdClass">
          <FlexRender :render="cell.column.columnDef.cell" :props="cell.getContext()" />
        </td>
      </tr>
      <tr v-if="!table.getRowModel().rows.length">
        <td class="muted dt-empty" :colspan="table.getVisibleLeafColumns().length || 1">{{ emptyText || t('table.empty') }}</td>
      </tr>
    </tbody>
  </table>
</template>
