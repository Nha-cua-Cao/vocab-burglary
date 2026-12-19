import type { ReactNode, SVGProps } from 'react';

export interface IconProps extends Omit<SVGProps<SVGSVGElement>, 'children'> {
  size?: number;
}

function make(paths: ReactNode, fill = false) {
  return function Icon({ size = 20, ...rest }: IconProps) {
    return (
      <svg
        width={size}
        height={size}
        viewBox="0 0 24 24"
        fill={fill ? 'currentColor' : 'none'}
        stroke={fill ? 'none' : 'currentColor'}
        strokeWidth={2}
        strokeLinecap="round"
        strokeLinejoin="round"
        aria-hidden="true"
        focusable="false"
        {...rest}
      >
        {paths}
      </svg>
    );
  };
}

export const PlayIcon = make(<path d="M8 5.5v13l11-6.5z" />, true);
export const LockIcon = make(
  <>
    <rect x="5" y="11" width="14" height="9" rx="2" />
    <path d="M8 11V8a4 4 0 0 1 8 0v3" />
  </>,
);
export const MicIcon = make(
  <>
    <rect x="9" y="3" width="6" height="11" rx="3" />
    <path d="M5 11a7 7 0 0 0 14 0M12 18v3" />
  </>,
);
export const MicActiveIcon = make(
  <>
    <rect x="9" y="3" width="6" height="11" rx="3" fill="currentColor" />
    <path d="M5 11a7 7 0 0 0 14 0M12 18v3" />
    <path d="M2 9v4M22 9v4" />
  </>,
);
export const CheckIcon = make(<path d="m5 12.5 4.5 4.5L19 7.5" />);
export const CrossIcon = make(<path d="m6 6 12 12M18 6 6 18" />);
export const GearIcon = make(
  <>
    <circle cx="12" cy="12" r="3" />
    <path d="M12 2.5v3M12 18.5v3M2.5 12h3M18.5 12h3M5.3 5.3l2.1 2.1M16.6 16.6l2.1 2.1M18.7 5.3l-2.1 2.1M7.4 16.6l-2.1 2.1" />
  </>,
);
export const BookIcon = make(
  <>
    <path d="M4 5.5A1.5 1.5 0 0 1 5.5 4H11v16H5.5A1.5 1.5 0 0 0 4 21.5z" />
    <path d="M20 5.5A1.5 1.5 0 0 0 18.5 4H13v16h5.5a1.5 1.5 0 0 1 1.5 1.5z" />
  </>,
);
export const ShuffleIcon = make(
  <>
    <path d="M3 7h3.5c5 0 5 10 10 10H21M3 17h3.5c1.8 0 3-.8 4-2M21 7h-4.5c-1.8 0-3 .8-4 2" />
    <path d="m18.5 4.5 2.5 2.5-2.5 2.5M18.5 14.5l2.5 2.5-2.5 2.5" />
  </>,
);
export const ArrowLeftIcon = make(<path d="M19 12H5m6-6-6 6 6 6" />);
export const ArrowRightIcon = make(<path d="M5 12h14m-6-6 6 6-6 6" />);
export const VolumeIcon = make(
  <>
    <path d="M4 9.5v5h3.5L12 18.5v-13L7.5 9.5z" />
    <path d="M15.5 9a4 4 0 0 1 0 6M18 6.5a7.5 7.5 0 0 1 0 11" />
  </>,
);
export const SkipIcon = make(
  <>
    <path d="M5 5.5v13l9-6.5z" />
    <path d="M18 5v14" />
  </>,
);
export const RefreshIcon = make(
  <>
    <path d="M20 11a8 8 0 0 0-14.5-4.2L4 8.5" />
    <path d="M4 4v4.5h4.5M4 13a8 8 0 0 0 14.5 4.2L20 15.5" />
    <path d="M20 20v-4.5h-4.5" />
  </>,
);

export const ICONS = {
  play: PlayIcon,
  lock: LockIcon,
  mic: MicIcon,
  'mic-active': MicActiveIcon,
  check: CheckIcon,
  cross: CrossIcon,
  gear: GearIcon,
  book: BookIcon,
  shuffle: ShuffleIcon,
  'arrow-left': ArrowLeftIcon,
  'arrow-right': ArrowRightIcon,
  volume: VolumeIcon,
  skip: SkipIcon,
  refresh: RefreshIcon,
} as const;
