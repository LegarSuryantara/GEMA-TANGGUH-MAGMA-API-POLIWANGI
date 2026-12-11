const base = {
  width: 24,
  height: 24,
  viewBox: "0 0 24 24",
  fill: "none",
  stroke: "currentColor",
  strokeWidth: 1.8,
  strokeLinecap: "round",
  strokeLinejoin: "round",
  "aria-hidden": true,
};

const I = (children) =>
  function Icon({ size = 24, ...rest }) {
    return (
      <svg {...base} width={size} height={size} {...rest}>
        {children}
      </svg>
    );
  };

export const ShieldIcon = I(
  <>
    <path d="M12 3l7 3v5.5c0 4.2-2.9 7.9-7 9.5-4.1-1.6-7-5.3-7-9.5V6l7-3z" />
    <path d="M8 13l2.5-2.5 2 2L16 9" />
  </>
);
export const BellIcon = I(
  <>
    <path d="M6 16V11a6 6 0 1112 0v5l1.5 2h-15L6 16z" />
    <path d="M10 20.5a2 2 0 004 0" />
  </>
);
export const VolcanoIcon = I(
  <>
    <path d="M3 20l6-10h6l6 10H3z" />
    <path d="M10 6c0-1.5 1-1.5 1-3M14 6c0-1 .8-1.2.8-2.2" />
    <path d="M7.5 20l3-5 2 3 1.5-2 2.5 4" />
  </>
);
export const PulseIcon = I(<path d="M2 12h5l2-5 4 10 2.5-5H22" />);
export const WaveIcon = I(
  <>
    <path d="M3 16c3 0 3-2 6-2s3 2 6 2 3-2 6-2" />
    <path d="M4 12c0-4 3-7 7-7 3 0 5 2 5 4s-2 3-3 2" />
  </>
);
export const SlopeIcon = I(
  <>
    <path d="M4 4v16h16L4 4z" />
    <path d="M14 6h.01M17 9h.01M17 5.5h.01" />
  </>
);
export const WarningIcon = I(
  <>
    <path d="M12 3l10 18H2L12 3z" />
    <path d="M12 10v5M12 18h.01" />
  </>
);
export const CheckIcon = I(<path d="M5 12.5l4.5 4.5L19 7.5" />);
export const ChevronIcon = I(<path d="M6 15l6-6 6 6" />);
export const PlusIcon = I(<path d="M12 5v14M5 12h14" />);
export const MinusIcon = I(<path d="M5 12h14" />);
export const ArrowUpIcon = I(<path d="M12 19V5M6 11l6-6 6 6" />);
export const HomeIcon = I(
  <>
    <path d="M4 11l8-7 8 7" />
    <path d="M6 10v10h12V10" />
  </>
);

export const ArrowUpRightIcon = I(<path d="M7 17L17 7M8 7h9v9" />);

export const UserIcon = I(
  <>
    <circle cx="12" cy="8" r="3.5" />
    <path d="M5 20c.8-3.6 3.5-5.5 7-5.5s6.2 1.9 7 5.5" />
  </>
);

export const UsersIcon = I(
  <>
    <path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2" />
    <circle cx="9" cy="7" r="4" />
    <path d="M22 21v-2a4 4 0 0 0-3-3.87" />
    <path d="M16 3.13a4 4 0 0 1 0 7.75" />
  </>
);

export const CloseIcon = I(
  <>
    <path d="M18 6 6 18" />
    <path d="M6 6l12 12" />
  </>
);

export const MapPinIcon = I(
  <>
    <path d="M21 10c0 7-9 13-9 13s-9-6-9-13a9 9 0 0 1 18 0z" />
    <circle cx="12" cy="10" r="3" />
  </>
);

export const SchoolIcon = I(
  <>
    <path d="M22 10 12 5 2 10l10 5 10-5z" />
    <path d="M6 12v5c3 3 9 3 12 0v-5" />
  </>
);

export const TentIcon = I(
  <>
    <path d="M3 20h18L12 4 3 20z" />
    <path d="M12 12v8" />
  </>
);

export const WindIcon = I(
  <>
    <path d="M17.7 7.7a2.5 2.5 0 1 1 1.8 4.3H2" />
    <path d="M9.6 4.6A2 2 0 1 1 11 8H2" />
    <path d="M12.6 19.4A2 2 0 1 0 14 16H2" />
  </>
);

export const CrosshairIcon = I(
  <>
    <circle cx="12" cy="12" r="10" />
    <polygon points="16.24 7.76 14.12 14.12 7.76 16.24 9.88 9.88 16.24 7.76" />
  </>
);

export const BanIcon = I(
  <>
    <circle cx="12" cy="12" r="10" />
    <line x1="15" y1="9" x2="9" y2="15" />
    <line x1="9" y1="9" x2="15" y2="15" />
  </>
);

export const GasIcon = I(
  <>
    <path d="M5 19c1-3 3.5-5 7-5s6 2 7 5H5z" />
    <path d="M9 11c0-1.5 1-2 1-3.5M12.5 10.5c0-1.5 1-2 1-3.5M16 11c0-1.5 1-2 1-3.5" />
  </>
);

export const AshCloudIcon = I(
  <>
    <path d="M17.5 14a3.5 3.5 0 0 0 .5-6.96A5.5 5.5 0 0 0 7.2 8.5 3 3 0 0 0 7.5 14h10z" />
    <circle cx="8" cy="17.5" r="0.8" fill="currentColor" />
    <circle cx="12" cy="18.5" r="0.8" fill="currentColor" />
    <circle cx="16" cy="17.5" r="0.8" fill="currentColor" />
  </>
);

export const CrackIcon = I(
  <>
    <rect x="4" y="6" width="16" height="12" rx="2" />
    <path d="M12 6l-2 4.5 3 2.5-2 5" />
  </>
);

export const WheelchairIcon = I(
  <>
    <circle cx="14" cy="4" r="1.5" />
    <path d="M12 8h4l1 5h3" />
    <path d="M10 13a4 4 0 1 0 4 4" />
  </>
);

export const UploadIcon = I(
  <>
    <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" />
    <polyline points="17 8 12 3 7 8" />
    <line x1="12" y1="3" x2="12" y2="15" />
  </>
);

export const CameraIcon = I(
  <>
    <path d="M23 19a2 2 0 0 1-2 2H3a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h4l2-3h6l2 3h4a2 2 0 0 1 2 2z" />
    <circle cx="12" cy="13" r="4" />
  </>
);

export const WifiOffIcon = I(
  <>
    <line x1="2" y1="2" x2="22" y2="22" />
    <path d="M8.5 16.5a5 5 0 0 1 7 0" />
    <path d="M2 8.82a15 15 0 0 1 4.17-2.65" />
    <path d="M10.66 5c4.01-.36 8.14.9 11.34 3.76" />
    <path d="M16.85 11.25a10 10 0 0 1 2.22 1.68" />
    <path d="M5 13a10 10 0 0 1 5.24-2.76" />
    <line x1="12" y1="20" x2="12.01" y2="20" />
  </>
);

export const BroadcastIcon = I(
  <>
    <circle cx="12" cy="12" r="2" />
    <path d="M16.24 7.76a6 6 0 0 1 0 8.49m-8.48-.01a6 6 0 0 1 0-8.49" />
    <path d="M19.07 4.93a10 10 0 0 1 0 14.14m-14.14 0a10 10 0 0 1 0-14.14" />
  </>
);

export const CopyIcon = I(
  <>
    <rect x="9" y="9" width="13" height="13" rx="2" />
    <path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1" />
  </>
);

export const TruckIcon = I(
  <>
    <rect x="1" y="6" width="14" height="10" rx="1" />
    <path d="M15 10h4l3 3v3h-7" />
    <circle cx="6" cy="18" r="2" />
    <circle cx="18" cy="18" r="2" />
  </>
);

export const MinusCircleIcon = I(
  <>
    <circle cx="12" cy="12" r="10" />
    <line x1="8" y1="12" x2="16" y2="12" />
  </>
);

export const HAZARD_ICONS = {
  volcano: VolcanoIcon,
  pulse: PulseIcon,
  wave: WaveIcon,
  slope: SlopeIcon,
  ban: BanIcon,
};