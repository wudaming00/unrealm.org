// One geometry for the navigation lockup and the browser icon.
const geometry=`<path d="M41.2 11.1A19.5 19.5 0 1 0 48.8 22.1" fill="none" stroke="#a9d9ed" stroke-width="3.9" stroke-linecap="round"/><path d="M13.6 36.7c7.7 1 12.8-1.9 17.8-7.2 3.1-3.3 6.2-7.6 11-8.7M18.2 43.5c7.8-.5 13-3.8 17.6-9.1 2.2-2.5 4.5-5.1 7.9-6.4" fill="none" stroke="#74afc7" stroke-width="3.3" stroke-linecap="round"/><path d="M20.5 28.7h.1" fill="none" stroke="#a9d9ed" stroke-width="4.4" stroke-linecap="round"/><circle cx="46.5" cy="13.5" r="4" fill="#d9fc7b"/>`;
const root='xmlns="http://www.w3.org/2000/svg" viewBox="0 0 60 60"';
export const brandMark=`<svg ${root} class="brand-mark" aria-hidden="true" focusable="false">${geometry}</svg>`;
export const favicon=`<svg ${root}><rect width="60" height="60" rx="14" fill="#030910"/>${geometry}</svg>`;
