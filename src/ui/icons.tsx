/** One icon family: 20 px grid, 1.5 px stroke, round joins. */
const P = {
  search: <path d="M9 15A6 6 0 1 0 9 3a6 6 0 0 0 0 12ZM13.5 13.5 17 17" />,
  close: <path d="m5 5 10 10M15 5 5 15" />,
  settings: <path d="M3 6h8M15 6h2M3 14h2M9 14h8M13 4v4M7 12v4" />,
  favorites: <path d="m10 3 2.1 4.4 4.9.6-3.6 3.4.9 4.8L10 13.9l-4.3 2.3.9-4.8L3 8l4.9-.6L10 3Z" />,
  bookmark: <path d="M6 3.5h8v13l-4-3-4 3v-13Z" />,
  history: <path d="M3.5 10A6.5 6.5 0 1 0 5.6 5.2L3.5 7.2M3.5 3.5v3.7h3.7M10 6.5V10l2.5 1.7" />,
  downloads: <path d="M10 3v9.5M6 8.8l4 3.9 4-3.9M3.5 16.5h13" />,
  extensions: (
    <path d="M8 5a2 2 0 1 1 4 0v1h3a1 1 0 0 1 1 1v3h-.7a2 2 0 1 0 0 4H16v2a1 1 0 0 1-1 1h-3v-.7a2 2 0 1 0-4 0v.7H5a1 1 0 0 1-1-1V7a1 1 0 0 1 1-1h3V5Z" />
  ),
  appearance: (
    <path d="M10 3a7 7 0 1 0 0 14c1.4 0 1.7-1 1.2-1.9-.6-1.2.1-2.6 1.6-2.6H15a2 2 0 0 0 2-2C17 6 14 3 10 3ZM6.5 9.5h.01M9 6.5h.01M12.8 7h.01" />
  ),
  plus: <path d="M10 4v12M4 10h12" />,
  pin: <path d="M7.5 3.5h5l-.6 5 2.6 2.6h-9l2.6-2.6-.6-5ZM10 11.1v5.4" />,
  edit: <path d="M4 16l.7-3.2L13 4.5l2.5 2.5-8.3 8.3L4 16ZM11.5 6l2.5 2.5" />,
  trash: <path d="M4 5.5h12M8 5.5V4h4v1.5M5.5 5.5l.7 11h7.6l.7-11M8.5 8.5v5M11.5 8.5v5" />,
  hide: (
    <path d="M3 3l14 14M8.2 5a8 8 0 0 1 1.8-.2c4.5 0 7 5.2 7 5.2a12 12 0 0 1-2 2.7M5.2 6.6A12 12 0 0 0 3 10s2.5 5.2 7 5.200a7 7 0 0 0 3-.7M8.5 8.600a2 2 0 0 0 2.9 2.9" />
  ),
  link: (
    <path d="M8.5 11.5 11.5 8.500M9 6l1.7-1.700a3.2 3.2 0 0 1 4.6 4.600L13.6 10.600M11 14l-1.7 1.700a3.2 3.2 0 0 1-4.6-4.600L6.4 9.4" />
  ),
  tab: (
    <path d="M3 6.500A1.5 1.5 0 0 1 4.5 5h11A1.5 1.5 0 0 1 17 6.500v7a1.5 1.5 0 0 1-1.5 1.500h-11A1.5 1.5 0 0 1 3 13.500v-7ZM3 8.500h14M9 5v3.5" />
  ),
  window: (
    <path d="M3 6.500A1.5 1.5 0 0 1 4.5 5h11A1.5 1.5 0 0 1 17 6.500v7a1.5 1.5 0 0 1-1.5 1.500h-11A1.5 1.5 0 0 1 3 13.500v-7ZM3 8h14" />
  ),
  restore: <path d="M7 8H3.500V4.500M3.8 8A6.5 6.5 0 1 1 3.5 11" />,
  command: <path d="M4 6l4 4-4 4M10 14.500h6" />,
  globe: (
    <path d="M10 17a7 7 0 1 0 0-14 7 7 0 0 0 0 14ZM3 10h14M10 3c2.2 2 3 4.5 3 7s-.8 5-3 7c-2.2-2-3-4.5-3-7s.8-5 3-7Z" />
  ),
  arrow: <path d="M4 10h12M11.5 5.5 16 10l-4.5 4.5" />,
  check: <path d="m4.5 10.5 3.5 3.5 7.5-8" />,
  chevron: <path d="m7.5 4.5 5.5 5.5-5.5 5.5" />,
  group: (
    <path d="M3.5 6.500v8A1.5 1.5 0 0 0 5 16h10a1.5 1.5 0 0 0 1.5-1.500V8A1.5 1.5 0 0 0 15 6.500h-5L8.5 4.500H5A1.5 1.5 0 0 0 3.5 6v.5Z" />
  ),
  image: (
    <path d="M3.5 5.500A1.5 1.5 0 0 1 5 4h10a1.5 1.5 0 0 1 1.5 1.500v9A1.5 1.5 0 0 1 15 16H5a1.5 1.5 0 0 1-1.5-1.500v-9ZM4 14l4-4 3 3 2-2 3 3M12.5 7.500h.01" />
  ),
  next: <path d="M5 5l6 5-6 5V5ZM14.5 5v10" />,
  clock: <path d="M10 17a7 7 0 1 0 0-14 7 7 0 0 0 0 14ZM10 6v4l2.5 2" />,
  keyboard: (
    <path d="M3 6.500A1.5 1.5 0 0 1 4.5 5h11A1.5 1.5 0 0 1 17 6.500v7a1.5 1.5 0 0 1-1.5 1.500h-11A1.5 1.5 0 0 1 3 13.500v-7ZM6 8h.01M9 8h.01M12 8h.01M14 10.500h.01M6 10.500h.01M8 12.500h4" />
  ),
  type: <path d="M4 6V4.500h12V6M10 4.500v11M7.5 15.500h5" />,
  motion: <path d="M3 12c2.5 0 2.5-5 5-5s2.5 7 5 7 2-4 4-4" />,
  shield: <path d="M10 3l6 2v4.500c0 3.7-2.5 6.2-6 7.5-3.5-1.3-6-3.8-6-7.500V5l6-2Z" />,
  sync: (
    <path d="M4 9a6 6 0 0 1 10.5-3L16 7.500M16 4v3.500h-3.500M16 11a6 6 0 0 1-10.5 3L4 12.500M4 16v-3.500h3.5" />
  ),
  grid: (
    <path d="M4 4h4.500v4.500H4V4ZM11.5 4H16v4.500h-4.500V4ZM4 11.500h4.500V16H4v-4.500ZM11.5 11.500H16V16h-4.500v-4.500Z" />
  ),
  clear: (
    <path d="M10 13.500a3.5 3.5 0 1 0 0-7 3.5 3.5 0 0 0 0 7ZM10 2.500v1.200M10 16.300v1.200M2.5 10h1.200M16.3 10h1.200M4.7 4.700l.8.8M14.5 14.500l.8.8M4.7 15.300l.8-.8M14.5 5.500l.8-.8" />
  ),
  moon: <path d="M16 11.500A6.5 6.5 0 0 1 8.5 4a6.5 6.5 0 1 0 7.5 7.500Z" />,
  partly: (
    <path d="M7.5 3v.8M3 7.500h.8M4.3 4.300l.6.600M10.5 5.800A3.3 3.3 0 1 0 5 9.500M7.5 16h7a2.7 2.7 0 0 0 .3-5.400A4 4 0 0 0 7 11.2 2.4 2.4 0 0 0 7.5 16Z" />
  ),
  cloud: <path d="M6 15h8.500a3 3 0 0 0 .4-6A5 5 0 0 0 5.3 9.5 2.8 2.8 0 0 0 6 15Z" />,
  fog: <path d="M5.5 11.500a2.8 2.8 0 0 1 0-4.500A5 5 0 0 1 15 7.500a2.6 2.6 0 0 1 1 4M4 14h9M7 16.500h9" />,
  rain: (
    <path d="M6 12h8.500a3 3 0 0 0 .4-6A5 5 0 0 0 5.3 6.5 2.8 2.8 0 0 0 6 12ZM7 14.500l-.8 2M10.5 14.500l-.8 2M14 14.500l-.8 2" />
  ),
  snow: (
    <path d="M6 12h8.500a3 3 0 0 0 .4-6A5 5 0 0 0 5.3 6.5 2.8 2.8 0 0 0 6 12ZM7 15h.01M10 16.500h.01M13 15h.01" />
  ),
  storm: (
    <path d="M6 12h8.500a3 3 0 0 0 .4-6A5 5 0 0 0 5.3 6.5 2.8 2.8 0 0 0 6 12ZM10.5 11 8.5 14.200h3L9.8 17.5" />
  ),
};
export type IconName = keyof typeof P;

export const Icon = ({ name, size = 18 }: { name: IconName; size?: number }) => (
  <svg class="icon" width={size} height={size} viewBox="0 0 20 20" aria-hidden="true">
    {P[name]}
  </svg>
);

/** The mark: a disc refracted at the waterline. */
/** The brand mark: an L whose foot is the horizon, and the sun rising from it. Same paths as scripts/build-brand.mjs. */
export const Mark = ({ size = 28 }: { size?: number }) => (
  <svg class="mark" width={size} height={size} viewBox="0 0 32 32" aria-hidden="true">
    <path
      class="mark-l"
      d="M3 6A3 3 0 0 1 6 3H8A3 3 0 0 1 11 6V18A3 3 0 0 0 14 21H26A3 3 0 0 1 29 24V26A3 3 0 0 1 26 29H6A3 3 0 0 1 3 26Z"
    />
    <path class="mark-sun" d="M13.5 3.5V16.5A2 2 0 0 0 15.5 18.5H28.5A15 15 0 0 0 13.5 3.5Z" />
  </svg>
);
