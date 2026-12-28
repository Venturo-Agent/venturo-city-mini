// Hand-drawn strokes share a single 24 × 24 grid.
const paths={
 home:'M2 11 12 3l10 8 M5 9v12h14V9 M9 21v-7h6v7 M15 5V3h4v5',
 cup:'M3 9h14v5a6 6 0 0 1-6 6H9a6 6 0 0 1-6-6z M17 10h2a3 3 0 0 1 0 6h-2 M6 6q-2-2 0-4 M11 6q-2-2 0-4 M2 21h19',
 book:'M12 6q-5-3-10-1v14q5-2 10 1 5-3 10-1V5q-5-2-10 1z M12 6v14 M6 9l3 1 M15 10l3-1',
 sun:'M12 2v2m0 16v2M2 12h2m16 0h2 M5 5l1.5 1.5m11 11L19 19M5 19l1.5-1.5m11-11L19 5 M17 12a5 5 0 1 1-10 0 5 5 0 1 1 10 0',
 sunset:'M2 17h20M6 21h12M6 15a6 6 0 0 1 12 0 M12 3v3M3 7l2 2 M21 7l-2 2',
 moon:'M20.7 14.5A9.2 9.2 0 0 1 9.5 3.3a9 9 0 1 0 11.2 11.2ZM17 2v6M14 5h6',
 people:'M2 20v-2a6 6 0 0 1 12 0v2 M12 7a4 4 0 1 1-8 0 4 4 0 0 1 8 0 M16 4a3.5 3.5 0 0 1 0 7M17 13a6 6 0 0 1 5 6',
 camera:'M3 7h4l2-3h6l2 3h4a1 1 0 0 1 1 1v11a1 1 0 0 1-1 1H3a1 1 0 0 1-1-1V8a1 1 0 0 1 1-1zM16 13a4 4 0 1 1-8 0 4 4 0 0 1 8 0',
 map:'M3 5l6-2 7 3 5-2v15l-5 2-7-3-6 2z M9 3v15 M16 6v15',
 plane:'M2 10 22 2l-7 20-4-9zM11 13 22 2M11 13l-1 7 3-3',
 frame:'M3 5q0-1 1-1h16q1 0 1 1v14q0 1-1 1H4q-1 0-1-1zM3 17l7-7 5 5 2-2 4 4 M15 9h.2',
 coat:'M9 4a3.3 3.3 0 0 0 6 0l6 3-2 5-3-1v10H8V11l-3 1-2-5z',
 bag:'M8 8V6a4 4 0 1 1 8 0v2 M4 9a2 2 0 0 1 2-2h12a2 2 0 0 1 2 2v11a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1zM5 13h14 M12 12v3',
 close:'M5 5l14 14M19 5 5 19',
 check:'M4 12l5 5L20 6',
 arrow:'M4 12h16M14 6l6 6-6 6',
 pin:'M18 9a6 6 0 1 0-12 0c0 4 6 12 6 12s6-8 6-12 M14 9a2 2 0 1 1-4 0 2 2 0 1 1 4 0',
 wave:'M6 14 3 9q-.5-2 1.3-1.6l4 4.6L5 5q0-2 2-1.4l4.1 7L9 3q.1-2.1 2.3-1l3.2 8.1-.4-5.5q.6-1.7 2-.5L18 13l1-2q2.3-3 3-.7l-2 7a7.7 7.7 0 0 1-12 2.9L3 16q-1-2.5 1-2.5l3 1.2',
 stamp:'M7 5a5 5 0 1 1 10 0c0 3-3 4-2 7h3a2 2 0 0 1 2 2v3H4v-3a2 2 0 0 1 2-2h3c1-3-2-4-2-7M4 21h16',
 star:'M12 2l2.6 7.2L22 12l-7.4 2.8L12 22l-2.6-7.2L2 12l7.4-2.8z',
 view:'M3 9V4h5m8 0h5v5M3 15v5h5m8 0h5v-5M9 12h6m-3-3v6',
 link:'M8 13l-1 1a4 4 0 0 0 6 6l4-4a4 4 0 0 0 0-6M16 11l1-1a4 4 0 0 0-6-6L7 8a4 4 0 0 0 0 6M10 14l4-4',
 reset:'M4 10a8 8 0 1 1 .9 6M4 4v6h6',
 sav:'M12 3v12m-5-5 5 5 5-5M4 15v5h16v-5',
 plus:'M4 12h16M12 4v16'
}
export function icon(name){
 return '<svg class="vc-icon" aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.85" stroke-linecap="round" stroke-linejoin="round"><path d="'+(paths[name]||paths.star)+'"/></svg>'
}
export const mark='<svg aria-hidden="true" viewBox="0 0 44 44" width="43" height="43"><path d="M5 36 16 8 27 36 M16 36 27 15 40 36" stroke="#2e6056" stroke-linejoin="round" stroke-linecap="round" stroke-width="4" fill="none"/><circle cx="35" cy="9" r="4.2" fill="#d38728"/><path d="M9 36h27" stroke="#2e6056" stroke-linecap="round" stroke-width="4"/></svg>'
