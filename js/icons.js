// 内联 SVG 图标：天气图标使用固定填充色，界面小图标跟随 currentColor。
// 所有内容均为本站静态字符串，不包含外部数据，可安全地通过 innerHTML 注入。

const CLOUD = `
  <g class="wx-cloud">
    <circle cx="25" cy="39" r="10.5"></circle>
    <circle cx="37" cy="33" r="13.5"></circle>
    <circle cx="48" cy="40" r="9.5"></circle>
    <rect x="25" y="38" width="23" height="11.5" rx="5.75"></rect>
  </g>`;

const WEATHER = {
  sun: `
    <circle cx="32" cy="32" r="11" fill="#fbbf24"></circle>
    <g stroke="#fbbf24" stroke-width="4" stroke-linecap="round">
      <path d="M32 7v6M32 51v6M7 32h6M51 32h6M14.4 14.4l4.2 4.2M45.4 45.4l4.2 4.2M49.6 14.4l-4.2 4.2M18.6 45.4l-4.2 4.2"></path>
    </g>`,

  moon: `
    <path class="wx-moon" d="M40.5 8.5a23.5 23.5 0 1 0 15 38.4A22 22 0 0 1 40.5 8.5z"></path>
    <circle cx="49" cy="15" r="1.8" fill="#cbd5e1"></circle>
    <circle cx="54" cy="24" r="1.2" fill="#cbd5e1"></circle>`,

  'partly-day': `
    <circle cx="23" cy="22" r="8" fill="#fbbf24"></circle>
    <g stroke="#fbbf24" stroke-width="3" stroke-linecap="round">
      <path d="M23 8v4M23 32v4M9 22h4M33 22h4M13 12l2.8 2.8M30.2 29.2 33 32M33 12l-2.8 2.8M15.8 29.2 13 32"></path>
    </g>
    <g class="wx-cloud">
      <circle cx="30" cy="43" r="8.5"></circle>
      <circle cx="40" cy="37" r="11.5"></circle>
      <circle cx="50" cy="43.5" r="8"></circle>
      <rect x="30" y="42" width="20" height="9.5" rx="4.75"></rect>
    </g>`,

  'partly-night': `
    <g transform="translate(2 -2) scale(0.72)">
      <path class="wx-moon" d="M40.5 8.5a23.5 23.5 0 1 0 15 38.4A22 22 0 0 1 40.5 8.5z"></path>
    </g>
    <g class="wx-cloud">
      <circle cx="30" cy="43" r="8.5"></circle>
      <circle cx="40" cy="37" r="11.5"></circle>
      <circle cx="50" cy="43.5" r="8"></circle>
      <rect x="30" y="42" width="20" height="9.5" rx="4.75"></rect>
    </g>`,

  cloud: CLOUD,

  fog: `
    <g transform="translate(0 -7)">${CLOUD}</g>
    <g stroke="#9fb0c2" stroke-width="3.5" stroke-linecap="round">
      <path d="M15 50h34M21 57h22"></path>
    </g>`,

  drizzle: `
    <g transform="translate(0 -7)">${CLOUD}</g>
    <g stroke="#60a5fa" stroke-width="3.5" stroke-linecap="round">
      <path d="M26 49v4M36 51v4M46 49v4"></path>
    </g>`,

  rain: `
    <g transform="translate(0 -7)">${CLOUD}</g>
    <g stroke="#60a5fa" stroke-width="4" stroke-linecap="round">
      <path d="M25 49l-3 8M35.5 49l-3 8M46 49l-3 8"></path>
    </g>`,

  snow: `
    <g transform="translate(0 -7)">${CLOUD}</g>
    <g class="wx-snow">
      <circle cx="25" cy="53" r="2.6"></circle>
      <circle cx="36" cy="57" r="2.6"></circle>
      <circle cx="47" cy="53" r="2.6"></circle>
    </g>`,

  thunder: `
    <g transform="translate(0 -5)">${CLOUD}</g>
    <path d="M35 42l-8 12h6l-4 10 12-14h-6l4-8z" fill="#facc15"></path>`,
};

const UI = {
  search:
    '<circle cx="10.5" cy="10.5" r="6.5"></circle><path d="M15.3 15.3 21 21"></path>',
  locate:
    '<circle cx="12" cy="12" r="6"></circle><path d="M12 2v3M12 19v3M2 12h3M19 12h3"></path><circle cx="12" cy="12" r="1.6" fill="currentColor" stroke="none"></circle>',
  drop:
    '<path d="M12 3.2s6 6.5 6 10.4a6 6 0 0 1-12 0C6 9.7 12 3.2 12 3.2z"></path>',
  wind:
    '<path d="M3 8h10.5a2.8 2.8 0 1 0-2.8-2.8"></path><path d="M3 12h14.5a3 3 0 1 1-3 3"></path><path d="M3 16h7"></path>',
  pressure:
    '<circle cx="12" cy="12" r="8"></circle><path d="M12 12l4-4"></path><path d="M12 4v1.5M20 12h-1.5M12 20v-1.5M4 12h1.5"></path>',
  eye:
    '<path d="M2.5 12S6 6.5 12 6.5 21.5 12 21.5 12 18 17.5 12 17.5 2.5 12 2.5 12z"></path><circle cx="12" cy="12" r="2.6"></circle>',
  uv:
    '<circle cx="12" cy="12" r="4"></circle><path d="M12 2.5v2M12 19.5v2M2.5 12h2M19.5 12h2M5.2 5.2l1.4 1.4M17.4 17.4l1.4 1.4M18.8 5.2l-1.4 1.4M6.6 17.4l-1.4 1.4"></path>',
  sunrise:
    '<path d="M12 3v6M8.5 6.5 12 3l3.5 3.5"></path><path d="M3 17h18"></path><path d="M6.5 17a5.5 5.5 0 0 1 11 0"></path>',
  refresh:
    '<path d="M20 12a8 8 0 1 1-2.3-5.6"></path><path d="M20 4.5V11h-6.5"></path>',
};

export function weatherIcon(name) {
  const content = WEATHER[name] || WEATHER.cloud;
  return `<svg viewBox="0 0 64 64" aria-hidden="true" focusable="false">${content}</svg>`;
}

export function uiIcon(name) {
  const content = UI[name] || '';
  return `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false">${content}</svg>`;
}
