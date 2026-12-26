const icons = {
    overview: '<path d="M3.5 11.2 12 4l8.5 7.2v8.3a1 1 0 0 1-1 1h-5v-5.5h-5v5.5h-5a1 1 0 0 1-1-1z"/>',

    calendar: '<rect x="3.5" y="5.5" width="17" height="15" rx="2.5"/><path d="M7.5 3.5v4m9-4v4M3.5 10h17m-12 4h1m5 0h1m-7 3h1m5 0h1"/>',

    courses: '<path d="M5 4.5h11a3 3 0 0 1 3 3v13H7a3 3 0 0 1-3-3v-10a3 3 0 0 1 1-3Z"/><path d="M8 5v15m3-11h5m-5 3h4"/>',

    assessments: '<rect x="5" y="5" width="15" height="16" rx="2"/><rect x="9" y="3" width="7" height="4" rx="1"/><path d="m9 13 2 2 5-5m-7 8h7"/>',

    grades: '<path d="M4 20h16M6 16v-5h3v5m3 0V8h3v8m3 0V4h3v12"/>',

    garden: '<path d="M12 20v-8m0 1C5 13 3.5 8.5 4 5c5 0 8 2 8 8Zm0 2c0-6 3-8 8-8 .5 4-1 8-8 8Z"/><path d="M8 20h8"/>',

    settings: '<path d="M4 6h5m4 0h7M4 12h10m4 0h2M4 18h2m4 0h10"/><circle cx="11" cy="6" r="2"/><circle cx="16" cy="12" r="2"/><circle cx="8" cy="18" r="2"/>',

    more: '<circle cx="5" cy="12" r="1"/><circle cx="12" cy="12" r="1"/><circle cx="19" cy="12" r="1"/>'
};


export function uiIcon(name, size = 20) {
    return `
        <svg
            width="${size}"
            height="${size}"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            stroke-width="1.75"
            stroke-linecap="round"
            stroke-linejoin="round"
            aria-hidden="true"
        >
            ${icons[name] || icons.more}
        </svg>
    `;
}