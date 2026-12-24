import { shift } from './catalog';

/**
 * Editorial's own artwork: flat shapes in the palette's colours, built around the idea of the mark,
 * a form displaced where it meets water. Drawn in SVG, so it is sharp at any size and weighs nothing.
 */
export const ABSTRACTS = {
  refraction: 'Refraction',
  strata: 'Strata',
  eclipse: 'Eclipse',
  tide: 'Tide',
} as const;

const Refraction = ({ n }: { n: number }) => {
  const bands = [0, 1, 2, 3, 4, 5, 6, 7];
  const offs = [0, 0, 0, 46, -34, 62, -22, 40];
  return (
    <>
      <rect width="600" height="900" fill="var(--art-1)" />
      <rect y="450" width="600" height="450" fill="var(--art-2)" />
      {bands.map((i) => (
        <clipPath id={`r${i}`} key={i}>
          <rect
            y={i < 3 ? 150 * i : 450 + (i - 3) * 62}
            width="600"
            height={i < 3 ? 151 : i === 7 ? 300 : 63}
          />
        </clipPath>
      ))}
      {bands.map((i) => (
        <g clip-path={`url(#r${i})`} key={i}>
          <g
            class="drift"
            style={{ '--dx': `${(offs[(i + n) % 8] ?? 0) * (i < 3 ? 0 : 1)}px`, '--d': `${-i * 1.7}s` }}
          >
            <circle cx="300" cy="450" r="212" fill="var(--art-3)" />
          </g>
        </g>
      ))}
    </>
  );
};
const Strata = ({ n }: { n: number }) => (
  <>
    <rect width="600" height="900" fill="var(--art-1)" />
    <circle cx={390 - (n % 3) * 90} cy="250" r="118" fill="var(--art-3)" class="float" />
    {[0, 1, 2, 3, 4].map((i) => (
      <path
        key={i}
        class="drift"
        style={{ '--dx': `${i % 2 ? 26 : -26}px`, '--d': `${-i * 2}s` }}
        fill={`color-mix(in oklab, var(--art-2) ${100 - i * 18}%, var(--art-4))`}
        d={`M-60 ${430 + i * 96} C 90 ${360 + i * 96 + ((i + n) % 3) * 26}, 210 ${500 + i * 96}, 340 ${430 + i * 96} S 560 ${380 + i * 96}, 680 ${450 + i * 96} V 960 H -60 Z`}
      />
    ))}
  </>
);
const Eclipse = ({ n }: { n: number }) => (
  <>
    <rect width="600" height="900" fill="var(--art-2)" />
    <circle cx="300" cy="430" r="250" fill="var(--art-3)" />
    <circle class="float" cx={n % 2 ? 210 : 390} cy="430" r="250" fill="var(--art-1)" />
    <rect y="680" width="600" height="220" fill="var(--art-4)" />
    <clipPath id="ec">
      <rect y="680" width="600" height="220" />
    </clipPath>
    <circle clip-path="url(#ec)" cx={n % 2 ? 330 : 270} cy="800" r="250" fill="var(--art-3)" opacity=".5" />
  </>
);
const Tide = ({ n }: { n: number }) => (
  <>
    <rect width="600" height="900" fill="var(--art-1)" />
    {Array.from({ length: 11 }, (_, i) => (
      <ellipse
        // biome-ignore lint/suspicious/noArrayIndexKey: fixed list
        key={i}
        class="drift"
        style={{ '--dx': `${Math.sin((i + n) * 0.9) * 38}px`, '--d': `${-i}s` }}
        cx="300"
        cy={900 - i * 34}
        rx={560 - i * 44}
        ry={470 - i * 36}
        fill={`color-mix(in oklab, var(--art-${i % 2 ? 2 : 4}), var(--art-3) ${i * 9}%)`}
      />
    ))}
  </>
);

export function Abstract({ name }: { name: string }) {
  const n = shift.value;
  const A = { refraction: Refraction, strata: Strata, eclipse: Eclipse, tide: Tide }[name] ?? Refraction;
  return (
    <svg class="abstract" viewBox="0 0 600 900" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
      <A n={n} />
    </svg>
  );
}
