<svg class="icon" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
    @switch($icon)
        @case('orders') <path d="M9 5H5v16h14V5h-4M9 3h6v4H9zM9 12h6m-6 4h4"/> @break
        @case('cube') <path d="M12 2 2.8 7v10l9.2 5 9.2-5V7L12 2Zm0 10 9.2-5M12 12 2.8 7m9.2 5v10M7.4 4.5l9.2 5"/> @break
        @case('cabinet') <path d="M4 3h16v17H4zM12 3v17M9 11v2m6-2v2M6 20v2m12-2v2"/> @break
        @case('arrow') <path d="m6 9 6 6 6-6"/> @break
        @case('out') <path d="M10 4H4v16h6m5-13 5 5-5 5m5-5H9"/> @break
        @case('menu') <path d="M3 6h18M3 12h18M3 18h18"/> @break
        @case('save') <path d="M4 3h12l5 5v13H3V3zM8 3v6h8V3M7 21v-8h10v8"/> @break
        @case('size') <path d="M3 7h18v10H3zM7 7v4m5-4v3m5-3v4"/> @break
        @case('list') <path d="M4 4h16v16H4zM4 10h16M4 15h16M10 10v10"/> @break
        @case('reset') <path d="M3 11a9 9 0 1 1 2 7M3 4v7h7"/> @break
        @case('close') <path d="m6 6 12 12M6 18 18 6"/> @break
        @case('fit') <path d="M8 4H4v4m12-4h4v4M8 20H4v-4m12 4h4v-4"/> @break
        @case('move') <path d="M7 8c-4 1-5 2-5 4s4 4 10 4 10-2 10-4-1-3-5-4M5 5l3 3-3 3"/> @break
        @case('layers') <path d="m12 3 10 5-10 5L2 8zM2 12l10 5 10-5M2 16l10 5 10-5"/> @break
        @case('print') <path d="M6 9V3h12v6M6 17H3V9h18v8h-3M6 14h12v7H6z"/> @break
    @endswitch
</svg>
