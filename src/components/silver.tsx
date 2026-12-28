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
  insights: (
    <>
      <rect {...tone} x="2" y="10.500" width="4.500" height="7.500" rx="1.750" />
      <rect {...tone} x="7.750" y="6.500" width="4.500" height="11.500" rx="1.750" />
      <rect x="13.500" y="2" width="4.500" height="16" rx="1.750" />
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
  qr: (
    <>
      <path fillRule="evenodd" d="M3.500 2h4A1.500 1.500 0 0 1 9 3.500v4A1.500 1.500 0 0 1 7.500 9h-4A1.500 1.500 0 0 1 2 7.500v-4A1.500 1.500 0 0 1 3.500 2Zm.750 2.250v2.500h2.500v-2.500Z" />
      <path fillRule="evenodd" d="M12.500 2h4A1.500 1.500 0 0 1 18 3.500v4A1.500 1.500 0 0 1 16.500 9h-4A1.500 1.500 0 0 1 11 7.500v-4A1.500 1.500 0 0 1 12.500 2Zm.750 2.250v2.500h2.500v-2.500Z" />
      <path fillRule="evenodd" d="M3.500 11h4A1.500 1.500 0 0 1 9 12.500v4A1.500 1.500 0 0 1 7.500 18h-4A1.500 1.500 0 0 1 2 16.500v-4A1.500 1.500 0 0 1 3.500 11Zm.750 2.250v2.500h2.500v-2.500Z" />
      <g fill="var(--icon-2)">
        <rect x="11" y="11" width="3" height="3" rx=".900" />
        <rect x="15" y="15" width="3" height="3" rx=".900" />
        <rect x="15" y="11" width="3" height="3" rx=".900" />
        <rect x="11" y="15" width="3" height="3" rx=".900" />
      </g>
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
  shortAnswer: (
    <>
      <rect {...tone} x="1.750" y="5" width="16.500" height="10" rx="2.750" />
      <path {...cut} d="M5.250 10h5.500" />
    </>
  ),
  paragraph: (
    <>
      <rect x="2.250" y="3.250" width="15.500" height="2.750" rx="1.375" />
      <rect {...tone} x="2.250" y="8.625" width="15.500" height="2.750" rx="1.375" />
      <rect {...tone} x="2.250" y="14" width="9" height="2.750" rx="1.375" />
    </>
  ),
  oneChoice: (
    <>
      <circle cx="10" cy="10" r="8" />
      <circle cx="10" cy="10" r="3.250" fill="#fff" />
    </>
  ),
  manyChoices: (
    <>
      <rect x="2" y="2" width="16" height="16" rx="3.750" />
      <path {...cut} strokeWidth="1.800" d="m6.300 10.300 2.500 2.500 4.900-5.300" />
    </>
  ),
  dropdown: (
    <>
      <rect x="1.750" y="2.500" width="16.500" height="6.750" rx="2.250" />
      <path {...cut} d="m11.750 5.100 1.500 1.500 1.500-1.500" />
      <rect {...tone} x="1.750" y="11" width="16.500" height="2.500" rx="1.250" />
      <rect {...tone} x="1.750" y="15" width="11" height="2.500" rx="1.250" />
    </>
  ),
  scale: (
    <>
      <rect {...tone} x="1.500" y="8.750" width="17" height="2.500" rx="1.250" />
      <circle cx="12" cy="10" r="4.250" />
      <circle cx="12" cy="10" r="1.500" fill="#fff" />
    </>
  ),
  dotGrid: (
    <>
      {[4, 10, 16].map((y, row) =>
        [4, 10, 16].map((x, column) => <circle key={`${x} ${y}`} {...(row === column ? {} : tone)} cx={x} cy={y} r="2.250" />),
      )}
    </>
  ),
  boxGrid: (
    <>
      {[1.75, 7.75, 13.75].map((y, row) =>
        [1.75, 7.75, 13.75].map((x, column) => <rect key={`${x} ${y}`} {...(row === column ? {} : tone)} x={x} y={y} width="4.500" height="4.500" rx="1.250" />),
      )}
    </>
  ),
  date: (
    <>
      <path {...tone} d="M2.250 8.250h15.500v6.750a3 3 0 0 1-3 3h-9.500a3 3 0 0 1-3-3Z" />
      <path d="M5.250 3.250h9.500a3 3 0 0 1 3 3v2H2.250v-2a3 3 0 0 1 3-3Z" />
      <path {...line} strokeWidth="2.200" d="M6.250 2.250v2.500M13.750 2.250v2.500" />
      <rect x="10.750" y="11" width="4" height="4" rx="1.100" />
    </>
  ),
  time: (
    <>
      <circle cx="10" cy="10" r="8.250" />
      <path {...cut} strokeWidth="1.800" d="M10 5.500V10l3 2" />
    </>
  ),
  email: (
    <>
      <rect {...tone} x="1.750" y="3.500" width="16.500" height="13" rx="2.750" />
      <path d="M4.500 3.500h11a2.750 2.750 0 0 1 2.750 2.750v.300l-6.900 4.850a2.350 2.350 0 0 1-2.700 0L1.750 6.550v-.300A2.750 2.750 0 0 1 4.500 3.500Z" />
    </>
  ),
  phone: (
    <>
      <rect x="4.500" y="1.500" width="11" height="17" rx="2.750" />
      <path {...cut} d="M8.750 15.500h2.500" />
    </>
  ),
  number: (
    <>
      <path {...line} d="M8 3 6.250 17M13.750 3 12 17" />
      <path {...toneLine} d="M3.500 7.250h13.500M3 12.750h13.500" />
    </>
  ),
  agreement: (
    <>
      <path {...tone} d={PAGE} />
      <path {...cut} strokeWidth="1.800" d="m6.900 11.200 2.100 2.100 4.100-4.500" />
    </>
  ),
  github: (
    <path d="M10 1.800a8.400 8.400 0 0 0-2.660 16.370c.420.080.580-.180.580-.400v-1.500c-2.340.510-2.830-1-2.830-1-.380-.970-.930-1.230-.930-1.230-.760-.520.060-.510.060-.510.850.060 1.290.870 1.290.870.750 1.280 1.960.910 2.440.700.080-.540.290-.910.530-1.120-1.870-.210-3.830-.930-3.830-4.150 0-.920.330-1.670.870-2.250-.090-.220-.380-1.070.080-2.230 0 0 .700-.230 2.310.860a8 8 0 0 1 4.200 0c1.600-1.090 2.300-.860 2.300-.860.460 1.160.170 2.010.090 2.230.540.580.860 1.330.860 2.250 0 3.230-1.960 3.940-3.840 4.150.300.260.570.770.570 1.560v2.310c0 .220.150.480.580.400A8.400 8.400 0 0 0 10 1.800Z" />
  ),
  ticket: (
    <>
      <path {...tone} d="M4 4.250h8.250v11.500H4A2.250 2.250 0 0 1 1.750 13.500v-1.250a2.250 2.250 0 0 0 0-4.500V6.500A2.250 2.250 0 0 1 4 4.250Z" />
      <path d="M13.250 4.250H16a2.250 2.250 0 0 1 2.250 2.250v1.250a2.250 2.250 0 0 0 0 4.500v1.250A2.250 2.250 0 0 1 16 15.750h-2.750Z" />
    </>
  ),
  shield: (
    <>
      <path {...tone} d="M10 1.500v17c-4.600-1.700-7.250-4.900-7.250-9.250V5.200a1.500 1.500 0 0 1 1.050-1.430Z" />
      <path d="M10 1.500v17c4.600-1.700 7.250-4.900 7.250-9.250V5.200a1.500 1.500 0 0 0-1.050-1.430Z" />
    </>
  ),
  coin: (
    <>
      <circle {...tone} cx="10" cy="10" r="8.250" />
      <circle cx="10" cy="10" r="5.500" />
      <path {...cut} d="M10 7.500v5" />
    </>
  ),
  home: (
    <>
      <path {...tone} d="M3.500 9h13v6.250A2.250 2.250 0 0 1 14.250 17.500h-8.500A2.250 2.250 0 0 1 3.500 15.250Z" />
      <path d="M8.600 2.200a2.200 2.200 0 0 1 2.800 0l6.500 5.400a1.250 1.250 0 0 1-.800 2.200H2.900a1.250 1.250 0 0 1-.800-2.200Z" />
      <rect x="8.250" y="12" width="3.500" height="5.500" rx="1" />
    </>
  ),
  laptop: (
    <>
      <path {...tone} d="M5 3h10a2 2 0 0 1 2 2v7.500H3V5a2 2 0 0 1 2-2Z" />
      <path d="M1.500 13.750h17v.500A2.750 2.750 0 0 1 15.750 17H4.250A2.750 2.750 0 0 1 1.500 14.250Z" />
    </>
  ),
  access: (
    <>
      <path {...toneLine} d="M9.500 10.500 16.750 3.250M14 6l2.250 2.250" />
      <path fillRule="evenodd" d="M6.500 8.750a4.500 4.500 0 1 1 0 9 4.500 4.500 0 0 1 0-9Zm0 3a1.500 1.500 0 1 0 0 3 1.500 1.500 0 0 0 0-3Z" />
    </>
  ),
  medical: (
    <>
      <rect {...tone} x="2" y="2" width="16" height="16" rx="4.500" />
      <path d="M8.500 5.500h3v3h3v3h-3v3h-3v-3h-3v-3h3Z" />
    </>
  ),
  people: (
    <>
      <g {...tone}>
        <circle cx="14" cy="6.750" r="2.500" />
        <path d="M12.500 10.500h2A4 4 0 0 1 18.500 14.500v.250a1.500 1.500 0 0 1-1.500 1.500h-4.500Z" />
      </g>
      <circle cx="7.250" cy="6" r="3.250" />
      <path d="M6 10.500h2.500a4.750 4.750 0 0 1 4.750 4.750A1.750 1.750 0 0 1 11.500 17H3a1.750 1.750 0 0 1-1.750-1.750A4.750 4.750 0 0 1 6 10.500Z" />
    </>
  ),
  trophy: (
    <>
      <path {...toneLine} strokeWidth="2" d="M5.500 4.500H2.750v1a3.500 3.500 0 0 0 3.500 3.500M14.500 4.500h2.750v1a3.500 3.500 0 0 1-3.500 3.500" />
      <path d="M5.250 2h9.500v5.500a4.750 4.750 0 0 1-9.500 0Z" />
      <path {...tone} d="M8.900 11.500h2.200v3h2.150a1.250 1.250 0 0 1 1.250 1.250V18h-9v-2.250a1.250 1.250 0 0 1 1.250-1.250H8.900Z" />
    </>
  ),
  briefcase: (
    <>
      <path {...line} strokeWidth="2.100" d="M7 5.500V4.250A1.500 1.500 0 0 1 8.500 2.750h3A1.500 1.500 0 0 1 13 4.250V5.500" />
      <rect {...tone} x="1.750" y="5" width="16.500" height="12" rx="2.750" />
      <path d="M4.500 5h11a2.750 2.750 0 0 1 2.750 2.750v3H1.750v-3A2.750 2.750 0 0 1 4.500 5Z" />
      <path {...cut} d="M10 9.750v2" />
    </>
  ),
  mic: (
    <>
      <path {...toneLine} strokeWidth="2.100" d="M4.250 9.500a5.750 5.750 0 0 0 11.500 0M10 15.250V18M7 18h6" />
      <rect x="6.500" y="1.500" width="7" height="11.250" rx="3.500" />
    </>
  ),
  megaphone: (
    <>
      <path {...tone} d="M5.250 11h4l1.250 5.250a1.400 1.400 0 0 1-1.350 1.750h-1a1.400 1.400 0 0 1-1.350-1.050Z" />
      <path d="M15.250 2.800v12.400a.900.900 0 0 1-1.350.780L8.750 13H5a3.250 3.250 0 0 1-3.250-3.250v-1.500A3.250 3.250 0 0 1 5 5h3.750l5.150-2.980a.900.900 0 0 1 1.350.780Z" />
      <path {...toneLine} strokeWidth="2" d="M17.500 7.250v3.500" />
    </>
  ),
  heart: <path d="M10 17.400 3.150 10.900a4.900 4.900 0 0 1 6.850-7 4.900 4.900 0 0 1 6.850 7Z" />,
  ai: (
    <>
      <path d="M8 2.500c.550 4.300 2.450 6.200 6.750 6.750C10.450 9.800 8.550 11.700 8 16c-.550-4.300-2.450-6.200-6.750-6.750C5.550 8.700 7.450 6.800 8 2.500Z" />
      <path {...tone} d="M15.250 11.250c.300 2.200 1.300 3.200 3.500 3.500-2.200.300-3.200 1.300-3.500 3.500-.300-2.200-1.300-3.200-3.500-3.500 2.200-.300 3.200-1.300 3.500-3.500Z" />
    </>
  ),
  bulb: (
    <>
      <path d="M10 1.500a6.250 6.250 0 0 0-3.500 11.430c.500.330.750.700.750 1.070h5.500c0-.370.250-.740.750-1.070A6.250 6.250 0 0 0 10 1.500Z" />
      <path {...tone} d="M7.250 15.250h5.500v.750a2.500 2.500 0 0 1-2.500 2.500h-.500a2.500 2.500 0 0 1-2.500-2.500Z" />
    </>
  ),
  chat: (
    <>
      <path {...tone} d="M9 8h6.500a3 3 0 0 1 3 3v2a3 3 0 0 1-2 2.830V18l-3.250-2H9a3 3 0 0 1-3-3v-2a3 3 0 0 1 3-3Z" />
      <path d="M4.500 2h8a3 3 0 0 1 3 3v2.500a3 3 0 0 1-3 3H7.750L4.250 13v-2.510A3 3 0 0 1 1.500 7.500V5a3 3 0 0 1 3-3Z" />
    </>
  ),
  bug: (
    <>
      <path {...toneLine} strokeWidth="1.900" d="M2 11h3M15 11h3M3 5.750l2.750 2M17 5.750l-2.750 2M3 16.250l2.750-2M17 16.250l-2.750-2" />
      <path {...tone} d="M6.500 5.250a3.500 3.500 0 0 1 7 0V6h-7Z" />
      <path d="M7 7h6a2 2 0 0 1 2 2v3.500a5 5 0 0 1-10 0V9a2 2 0 0 1 2-2Z" />
      <path {...cut} d="M10 9.500v5" />
    </>
  ),
  book: (
    <>
      <path {...tone} d="M10 4.500c1.600-1.200 4-1.750 7-1.500a1.250 1.250 0 0 1 1.250 1.250v10a1.250 1.250 0 0 1-1.250 1.250c-3-.100-5.400.500-7 1.750Z" />
      <path d="M10 4.500C8.400 3.300 6 2.750 3 3a1.250 1.250 0 0 0-1.250 1.250v10A1.250 1.250 0 0 0 3 15.500c3-.100 5.400.500 7 1.750Z" />
    </>
  ),
  bag: (
    <>
      <path {...tone} d="M4.750 6.250h10.500a1.500 1.500 0 0 1 1.500 1.370l.750 8.250A2 2 0 0 1 15.500 18h-11a2 2 0 0 1-2-2.130l.750-8.250a1.500 1.500 0 0 1 1.500-1.370Z" />
      <path {...line} strokeWidth="2.100" d="M6.750 9V5.250a3.250 3.250 0 0 1 6.500 0V9" />
    </>
  ),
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

/** A two-tone silver icon. "color" makes all of it one colour, "tone" makes it that colour and a lighter one. */
export function SilverIcon({ name, size = 20, color: flat, tone }: { name: IconName; size?: number; color?: string; tone?: string }) {
  const color = flat ?? tone;
  const tones = { "--icon": color ?? "url(#silver-deep)", "--icon-2": flat ?? (tone ? `color-mix(in srgb, ${tone} 52%, white)` : "url(#silver-soft)") } as CSSProperties;
  return (
    <svg width={size} height={size} viewBox="0 0 20 20" fill={color ?? "url(#silver-deep)"} style={tones} className="flex-none" aria-hidden="true">
      {SHAPES[name]}
    </svg>
  );
}
