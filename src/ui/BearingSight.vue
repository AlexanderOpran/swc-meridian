<template>
  <div class="sight" aria-hidden="true">
    <svg class="bearing" viewBox="-100 -100 200 200" fill="none" stroke="currentColor">
      <g class="scale">
        <circle r="91" stroke-dasharray="0.8 5.156" />
        <path d="M-91 0H-84M84 0H91M0-91V-84M0 84V91" stroke-width="1.5" />
        <path d="M-75-43A86 86 0 0 1-43-75M43 75A86 86 0 0 0 75 43" stroke-width="2" />
      </g>
      <g class="sight-index" fill="currentColor" stroke="none">
        <path d="M-4-99H4L0-93ZM-4 99H4L0 93Z" />
      </g>
    </svg>
    <!-- A square item and a wide ship share the same trajectories, measured from their own edges. -->
    <svg class="starlight" fill="currentColor">
      <g class="dust">
        <circle cx="5%" cy="28%" r="max(1.7px, 0.68%)" />
        <circle cx="33%" cy="6%" r="max(1.3px, 0.47%)" />
        <circle cx="94%" cy="12%" r="max(1.5px, 0.55%)" />
        <circle cx="66%" cy="95%" r="max(1.6px, 0.61%)" />
        <circle cx="4%" cy="74%" r="max(1.4px, 0.54%)" />
        <circle cx="94%" cy="71%" r="max(1.2px, 0.42%)" />
      </g>
      <g class="dust far">
        <circle cx="15%" cy="10%" r="max(1.2px, 0.38%)" />
        <circle cx="61%" cy="5%" r="max(1.4px, 0.52%)" />
        <circle cx="96%" cy="54%" r="max(1.6px, 0.58%)" />
        <circle cx="4%" cy="46%" r="max(1.4px, 0.5%)" />
        <circle cx="89%" cy="89%" r="max(1.2px, 0.4%)" />
      </g>
    </svg>
  </div>
</template>
