import type { SVGProps } from 'react';

type IconProps = SVGProps<SVGSVGElement> & { size?: number };

function Icon({ size = 16, children, ...rest }: IconProps) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 16 16"
      fill="none"
      stroke="currentColor"
      strokeWidth={1.4}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      focusable="false"
      {...rest}
    >
      {children}
    </svg>
  );
}

export const SunIcon = (p: IconProps) => (
  <Icon {...p}>
    <circle cx="8" cy="8" r="2.9" />
    <path d="M8 1.6v1.3M8 13.1v1.3M1.6 8h1.3M13.1 8h1.3M3.5 3.5l.9.9M11.6 11.6l.9.9M3.5 12.5l.9-.9M11.6 4.4l.9-.9" />
  </Icon>
);

export const MoonIcon = (p: IconProps) => (
  <Icon {...p}>
    <path d="M13.2 9.6A5.6 5.6 0 0 1 6.4 2.8a5.6 5.6 0 1 0 6.8 6.8Z" />
  </Icon>
);

export const FormatIcon = (p: IconProps) => (
  <Icon {...p}>
    <path d="M2.5 4h11M5 8h8.5M5 12h6" />
    <path d="M2.5 8h.01M2.5 12h.01" strokeWidth={2} />
  </Icon>
);

export const CopyIcon = (p: IconProps) => (
  <Icon {...p}>
    <rect x="5.2" y="5.2" width="8.3" height="8.3" rx="1.8" />
    <path d="M10.8 5.2V3.9a1.4 1.4 0 0 0-1.4-1.4H3.9a1.4 1.4 0 0 0-1.4 1.4v5.5a1.4 1.4 0 0 0 1.4 1.4h1.3" />
  </Icon>
);

export const CheckIcon = (p: IconProps) => (
  <Icon {...p}>
    <path d="M3.2 8.4l3 3 6.6-6.8" strokeWidth={1.7} />
  </Icon>
);

export const ClearIcon = (p: IconProps) => (
  <Icon {...p}>
    <path d="M3 4.3h10M6.4 4.3V3a.8.8 0 0 1 .8-.8h1.6a.8.8 0 0 1 .8.8v1.3M4.3 4.3l.6 8.6a1.2 1.2 0 0 0 1.2 1.1h3.8a1.2 1.2 0 0 0 1.2-1.1l.6-8.6" />
  </Icon>
);

export const ChevronUpIcon = (p: IconProps) => (
  <Icon {...p}>
    <path d="M4 10l4-4 4 4" strokeWidth={1.6} />
  </Icon>
);

export const ChevronDownIcon = (p: IconProps) => (
  <Icon {...p}>
    <path d="M4 6l4 4 4-4" strokeWidth={1.6} />
  </Icon>
);

export const SplitIcon = (p: IconProps) => (
  <Icon {...p}>
    <rect x="1.8" y="2.8" width="12.4" height="10.4" rx="2" />
    <path d="M8 2.8v10.4" />
  </Icon>
);

export const UnifiedIcon = (p: IconProps) => (
  <Icon {...p}>
    <rect x="1.8" y="2.8" width="12.4" height="10.4" rx="2" />
    <path d="M4.5 6.2h7M4.5 9.8h5" />
  </Icon>
);

export const CompareIcon = (p: IconProps) => (
  <Icon {...p}>
    <path d="M2.8 5.5h9.4M9.6 2.9l2.6 2.6-2.6 2.6M13.2 10.5H3.8M6.4 7.9l-2.6 2.6 2.6 2.6" />
  </Icon>
);

export const WarningIcon = (p: IconProps) => (
  <Icon {...p}>
    <path d="M7.1 2.6a1 1 0 0 1 1.8 0l5.4 9.6a1 1 0 0 1-.9 1.5H2.6a1 1 0 0 1-.9-1.5Z" />
    <path d="M8 6.3v3" />
    <path d="M8 11.5h.01" strokeWidth={2} />
  </Icon>
);

export const InfoIcon = (p: IconProps) => (
  <Icon {...p}>
    <circle cx="8" cy="8" r="6.2" />
    <path d="M8 7.3v3.6" />
    <path d="M8 5h.01" strokeWidth={2} />
  </Icon>
);

export const ImportIcon = (p: IconProps) => (
  <Icon {...p}>
    <path d="M8 2.5v7.2M5.2 6.9 8 9.7l2.8-2.8" />
    <path d="M2.8 10.2v1.6a1.7 1.7 0 0 0 1.7 1.7h7a1.7 1.7 0 0 0 1.7-1.7v-1.6" />
  </Icon>
);

export const FileIcon = (p: IconProps) => (
  <Icon {...p}>
    <path d="M9.2 1.9H4.6a1.3 1.3 0 0 0-1.3 1.3v9.6a1.3 1.3 0 0 0 1.3 1.3h6.8a1.3 1.3 0 0 0 1.3-1.3V5.4Z" />
    <path d="M9.2 1.9v3.5h3.5" />
  </Icon>
);

// "language-json" glyph from Brightlayer UI Icons by etn-ccis (MIT License), via SVG Repo:
// https://www.svgrepo.com/svg/503398/language-json
const JSON_GLYPH =
  'M5,3H7V5H5v5a2,2,0,0,1-2,2,2,2,0,0,1,2,2v5H7v2H5c-1.07-.27-2-.9-2-2V15a2,2,0,0,0-2-2H0V11H1A2,2,0,0,0,3,9V5A2,2,0,0,1,5,3M19,3a2,2,0,0,1,2,2V9a2,2,0,0,0,2,2h1v2H23a2,2,0,0,0-2,2v4a2,2,0,0,1-2,2H17V19h2V14a2,2,0,0,1,2-2,2,2,0,0,1-2-2V5H17V3h2M12,15a1,1,0,1,1-1,1,1,1,0,0,1,1-1M8,15a1,1,0,1,1-1,1,1,1,0,0,1,1-1m8,0a1,1,0,1,1-1,1A1,1,0,0,1,16,15Z';

export function AppIcon({ size = 20 }: { size?: number }) {
  return (
    // App tile: a rounded square in the Compare button's blue with a white {…} glyph inside.
    <svg width={size} height={size} viewBox="0 0 24 24" aria-hidden="true" focusable="false">
      <rect width="24" height="24" rx="5.5" style={{ fill: 'var(--blue)' }} />
      <path d={JSON_GLYPH} fill="#fff" transform="translate(12 12) scale(.62) translate(-12 -12)" />
    </svg>
  );
}
