<script setup>
import { useVueTable, getCoreRowModel, FlexRender } from '@tanstack/vue-table';

const props = defineProps({
  data: { type: Array, required: true },
  columns: { type: Array, required: true },
});

const table = useVueTable({
  get data() { return props.data; },
  get columns() { return props.columns; },
  getCoreRowModel: getCoreRowModel(),
});
</script>

<template>
  <table class="data-table">
    <thead>
      <tr v-for="hg in table.getHeaderGroups()" :key="hg.id">
        <th v-for="h in hg.headers" :key="h.id">
          <FlexRender :render="h.column.columnDef.header" :props="h.getContext()" />
        </th>
      </tr>
    </thead>
    <tbody>
      <tr v-for="row in table.getRowModel().rows" :key="row.id">
        <td v-for="cell in row.getVisibleCells()" :key="cell.id" :class="cell.column.columnDef.meta?.tdClass">
          <FlexRender :render="cell.column.columnDef.cell" :props="cell.getContext()" />
        </td>
      </tr>
    </tbody>
  </table>
</template>
