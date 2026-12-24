import { Mark } from './icons';
import WORD from './wordmark';

/** Mark and name together, for places that introduce the product. */
export const Logo = ({ size = 30 }: { size?: number }) => (
  <span class="logo" role="img" aria-label="LucidTab">
    <Mark size={size} />
    <svg height={size} viewBox="0 0 98.6 32" fill="currentColor" aria-hidden="true">
      <g transform="translate(0 29) scale(0.02405)">
        <path d={WORD[0]} />
        <path d={WORD[1]} />
      </g>
    </svg>
  </span>
);
