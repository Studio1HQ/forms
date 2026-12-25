import type { CSSProperties, ReactNode } from "react";
import { PLAN_SHAPES } from "./plan-icons";

/** Drawn like the plan icons, solid shapes on a 20 by 20 grid with white lines cut in, but in a deeper silver with a lighter second tone. */
const cut = { fill: "none", stroke: "#fff", strokeWidth: 1.6, strokeLinecap: "round", strokeLinejoin: "round" } as const;
const line = { fill: "none", stroke: "var(--icon)", strokeWidth: 2.4, strokeLinecap: "round", strokeLinejoin: "round" } as const;
const tone = { fill: "var(--icon-2)" } as const;
const toneLine = { ...line, stroke: "var(--icon-2)" } as const;

const CLOUD = "M5.750 16.250a4.250 4.250 0 0 1-.600-8.460 5.250 5.250 0 0 1 10.200 1.060 3.750 3.750 0 0 1-.600 7.400Z";
const PAGE = "M6 1.750h5.500l5 5v8.750a2.750 2.750 0 0 1-2.750 2.750H6.250A2.750 2.750 0 0 1 3.500 15.500v-11A2.750 2.750 0 0 1 6 1.750Z";
const undo = (
  <>
    <path {...line} d="M7.500 8H13a4 4 0 0 1 0 8H8.500" />
    <path d="M8.500 4.150v7.700c0 .800-.900 1.250-1.540.770L2.300 8.770a.960.960 0 0 1 0-1.540l4.660-3.850c.640-.480 1.540-.030 1.540.770Z" />
  </>
);

const SHAPES = {
  questions: (
    <>
      {[4.25, 10, 15.75].map((y) => (
        <g key={y}>
          <circle cx="4" cy={y} r="2.250" />
          <rect {...tone} x="8" y={y - 1.5} width="10.250" height="3" rx="1.500" />
        </g>
      ))}
    </>
  ),
  design: (
    <>
      <path d="M10 1.750a8.250 8.250 0 1 0 0 16.500c1.400 0 2.150-.950 2.150-2 0-1.200-.900-1.650-.900-2.650 0-.900.750-1.500 1.700-1.500h1.950c1.850 0 3.350-1.500 3.350-3.350 0-3.900-3.700-7-8.250-7Z" />
      <g fill="#fff">
        <circle cx="5.900" cy="10.400" r="1.250" />
        <circle cx="7.300" cy="6.500" r="1.250" />
        <circle cx="11.300" cy="5.200" r="1.250" />
        <circle cx="14.700" cy="7.700" r="1.250" />
      </g>
    </>
  ),
  responses: (
    <>
      <rect {...tone} x="2" y="2.500" width="16" height="15" rx="3" />
      <path d="M2 10.250h4.100c.450 0 .850.270 1.020.680l.360.870c.170.410.570.680 1.020.680h3c.450 0 .850-.270 1.020-.680l.360-.870c.170-.410.570-.680 1.020-.680H18v4.250a3 3 0 0 1-3 3H5a3 3 0 0 1-3-3Z" />
    </>
  ),
  settings: (
    <>
      <circle cx="10" cy="10" r="7.250" fill="none" stroke="var(--icon)" strokeWidth="2.700" strokeDasharray="3.200 2.494" strokeDashoffset="1.600" />
      <circle cx="10" cy="10" r="6.500" />
      <circle cx="10" cy="10" r="2.500" fill="#fff" />
    </>
  ),
  saved: (
    <>
      <path d={CLOUD} />
      <path {...cut} d="m7.400 11.700 1.900 1.900 3.600-3.900" />
    </>
  ),
  saving: (
    <>
      <path {...tone} d={CLOUD} />
      <path {...cut} strokeWidth="2" d="M7 12h.01M10 12h.01M13 12h.01" />
    </>
  ),
  unsaved: (
    <>
      <path d={CLOUD} />
      <path {...cut} d="M10 8.500v3M10 13.900h.01" />
    </>
  ),
  undo,
  redo: <g transform="matrix(-1 0 0 1 20 0)">{undo}</g>,
  preview: (
    <>
      <path d="M10 3.750c-4.200 0-7.100 2.850-8.350 5.350a2 2 0 0 0 0 1.800c1.250 2.500 4.150 5.350 8.350 5.350s7.100-2.850 8.350-5.350a2 2 0 0 0 0-1.800C17.100 6.600 14.200 3.750 10 3.750Z" />
      <circle cx="10" cy="10" r="3.600" fill="#fff" />
      <circle cx="10" cy="10" r="1.900" />
    </>
  ),
  link: (
    <>
      <path {...toneLine} d="M11.300 8.700a3.300 3.300 0 0 0-4.670 0L4 11.330A3.300 3.300 0 0 0 8.670 16l1-1" />
      <path {...line} d="M8.700 11.300a3.300 3.300 0 0 0 4.670 0L16 8.670A3.300 3.300 0 0 0 11.330 4l-1 1" />
    </>
  ),
  copied: PLAN_SHAPES.included,
  share: (
    <>
      <path d="M1.500 16.300c0-3 2.750-5.050 6.250-5.050S14 13.300 14 16.300c0 .800-.600 1.450-1.400 1.450H2.900c-.800 0-1.400-.650-1.400-1.450Z" />
      <circle cx="7.750" cy="6" r="3.750" />
      <path {...toneLine} strokeWidth="2.200" d="M16 5.500v5.500M13.250 8.250h5.500" />
    </>
  ),
  open: PLAN_SHAPES.link,
  stop: (
    <>
      <circle cx="10" cy="10" r="8.250" />
      <rect x="7" y="7" width="6" height="6" rx="1.250" fill="#fff" />
    </>
  ),
  add: PLAN_SHAPES.setup,
  import: (
    <>
      <path d={PAGE} />
      <path {...cut} d="M6.750 11.500h6M10.250 9l2.500 2.500-2.500 2.500" />
    </>
  ),
  file: (
    <>
      <path d={PAGE} />
      <path {...cut} d="M10 14.750v-5.500M7.500 11.500 10 9l2.500 2.500" />
    </>
  ),
  text: (
    <>
      <rect x="2" y="2" width="16" height="16" rx="3.250" />
      <path {...cut} d="M6.250 7.500V6.250h7.500V7.500M10 6.250v7.500M8.500 13.750h3" />
    </>
  ),
  image: (
    <>
      <rect x="1.750" y="2.750" width="16.500" height="14.500" rx="3" />
      <circle cx="6.500" cy="7.250" r="1.500" fill="#fff" />
      <path {...cut} d="m5 14 3.200-3.100 2.300 2.100 2.300-2.600 2.450 2.500" />
    </>
  ),
  video: (
    <>
      <rect x="1.500" y="3" width="17" height="14" rx="3.250" />
      <path fill="#fff" d="M8 7.400v5.200c0 .600.650.950 1.150.640l4.200-2.600a.750.750 0 0 0 0-1.280l-4.200-2.600A.750.750 0 0 0 8 7.400Z" />
    </>
  ),
  section: (
    <>
      <rect x="2" y="2.250" width="16" height="7" rx="2" />
      <rect {...tone} x="2" y="10.750" width="16" height="7" rx="2" />
    </>
  ),
  up: PLAN_SHAPES.first,
  down: <g transform="rotate(180 10 10)">{PLAN_SHAPES.first}</g>,
  condition: (
    <>
      <path {...toneLine} strokeWidth="2" d="M5 10h2.500c3 0 2.500-5.250 7-5.250M7.500 10c3 0 2.500 5.250 7 5.250" />
      <circle cx="4.500" cy="10" r="2.750" />
      <circle cx="15.250" cy="4.750" r="2.750" />
      <circle cx="15.250" cy="15.250" r="2.750" />
    </>
  ),
  half: (
    <>
      <rect x="2" y="3" width="7.250" height="14" rx="2" />
      <rect {...tone} x="10.750" y="3" width="7.250" height="14" rx="2" />
    </>
  ),
  copy: (
    <>
      <path {...tone} d="M4.500 1.750h6.250a2.750 2.750 0 0 1 2.750 2.750v.750H8A2.750 2.750 0 0 0 5.250 8v5.500H4.500a2.750 2.750 0 0 1-2.750-2.750V4.500A2.750 2.750 0 0 1 4.500 1.750Z" />
      <rect x="6.750" y="6.750" width="11.500" height="11.500" rx="2.750" />
    </>
  ),
  delete: (
    <>
      <path {...tone} d="M7.250 2.750c.200-.600.750-1 1.400-1h2.700c.650 0 1.200.400 1.400 1l.250.750h3.250a1.250 1.250 0 0 1 0 2.500H3.750a1.250 1.250 0 0 1 0-2.500H7Z" />
      <path d="M4 7.250h12l-.670 8.420a2.750 2.750 0 0 1-2.740 2.580H7.410a2.750 2.750 0 0 1-2.740-2.580Z" />
      <path {...cut} d="M8.250 10.250v4.500M11.750 10.250v4.500" />
    </>
  ),
  remove: (
    <>
      <circle cx="10" cy="10" r="7.250" />
      <path {...cut} d="m7.600 7.600 4.800 4.800M12.400 7.600l-4.800 4.800" />
    </>
  ),
  star: PLAN_SHAPES.star,
  radio: <path fillRule="evenodd" d="M10 2.500a7.500 7.500 0 1 1 0 15 7.500 7.500 0 0 1 0-15Zm0 2.250a5.250 5.250 0 1 0 0 10.500 5.250 5.250 0 0 0 0-10.500Z" />,
  checkbox: <path fillRule="evenodd" d="M5.750 2.750h8.500a3 3 0 0 1 3 3v8.500a3 3 0 0 1-3 3h-8.500a3 3 0 0 1-3-3v-8.500a3 3 0 0 1 3-3Zm.250 2.250a1 1 0 0 0-1 1v8a1 1 0 0 0 1 1h8a1 1 0 0 0 1-1V6a1 1 0 0 0-1-1Z" />,
  bold: <path {...line} strokeWidth="2.750" d="M6 4h4.750a2.900 2.900 0 0 1 0 5.800H6Zm0 5.800h5.750a3.100 3.100 0 0 1 0 6.200H6Z" />,
  italic: <path {...line} d="M8.750 4h5.500M5.750 16h5.500M11.750 4l-3.500 12" />,
  underline: (
    <>
      <path {...line} d="M6 3.250V8.500a4 4 0 0 0 8 0V3.250" />
      <path {...toneLine} d="M5 16.750h10" />
    </>
  ),
  clear: (
    <>
      <path {...line} d="M4.500 5.750V4h9.500v1.750M9.250 4 8 15.500" />
      <path {...toneLine} strokeWidth="2" d="m12.500 12 4.500 4.500M17 12l-4.500 4.500" />
    </>
  ),
} satisfies Record<string, ReactNode>;

export type IconName = keyof typeof SHAPES;

/** The two silvers, light at the top left. FormBar puts them on the page once. */
export function SilverTones() {
  const tones = [
    { id: "silver-deep", stops: ["#7f8691", "#4b515b", "#6b727d", "#3a3f48"] },
    { id: "silver-soft", stops: ["#b7bcc5", "#8f96a1", "#a4aab4", "#7f8691"] },
  ];
  return (
    <svg width="0" height="0" className="absolute" aria-hidden="true">
      {tones.map(({ id, stops }) => (
        <linearGradient key={id} id={id} gradientUnits="userSpaceOnUse" x1="4" y1="1" x2="15" y2="19">
          {stops.map((color, i) => (
            <stop key={color} offset={[0, 0.45, 0.6, 1][i]} stopColor={color} />
          ))}
        </linearGradient>
      ))}
    </svg>
  );
}

/** A two-tone silver icon, or a single colour if "color" is given. */
export function SilverIcon({ name, size = 20, color }: { name: IconName; size?: number; color?: string }) {
  const tones = { "--icon": color ?? "url(#silver-deep)", "--icon-2": color ?? "url(#silver-soft)" } as CSSProperties;
  return (
    <svg width={size} height={size} viewBox="0 0 20 20" fill={color ?? "url(#silver-deep)"} style={tones} className="flex-none" aria-hidden="true">
      {SHAPES[name]}
    </svg>
  );
}
