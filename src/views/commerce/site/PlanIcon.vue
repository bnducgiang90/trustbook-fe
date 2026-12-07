<template>
  <svg :width="size" :height="size" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false">
    <template v-if="name === 'household'">
      <path d="M4 10.5 5.5 5h13L20 10.5" />
      <path d="M4 10.5h16v1a3 3 0 0 1-5.33 1.9A3 3 0 0 1 12 14.5a3 3 0 0 1-2.67-1.1A3 3 0 0 1 4 11.5z" />
      <path d="M5.5 14.5V20h13v-5.5" /><path d="M10 20v-3.5h4V20" />
    </template>
    <template v-else-if="name === 'document'">
      <rect x="4" y="3.5" width="16" height="17" rx="1.5" /><path d="M8 8h8M8 12h8M8 16h5" />
    </template>
    <template v-else-if="name === 'structure'">
      <rect x="9" y="3" width="6" height="5" rx="1" /><rect x="3" y="16" width="6" height="5" rx="1" /><rect x="15" y="16" width="6" height="5" rx="1" />
      <path d="M12 8v4M6 16v-2h12v2" />
    </template>
    <template v-else-if="name === 'people'">
      <circle cx="9" cy="8" r="3.2" /><path d="M3.5 19.5a5.5 5.5 0 0 1 11 0" /><circle cx="17" cy="9.5" r="2.6" /><path d="M15.5 14.6a4.6 4.6 0 0 1 5.5 4.9" />
    </template>
    <template v-else-if="name === 'calendar'">
      <rect x="3.5" y="5" width="17" height="15" rx="1.5" /><path d="M3.5 10h17M8 3v4M16 3v4" />
    </template>
    <template v-else-if="name === 'arrow'">
      <path d="M5 12h14M13 6l6 6-6 6" />
    </template>
    <template v-else-if="name === 'chevron'">
      <path d="m6 9 6 6 6-6" />
    </template>
  </svg>
</template>

<script>
export default {
  name: 'PlanIcon',
  props: {
    name: { type: String, required: true },
    size: { type: Number, default: 20 }
  }
}
</script>
