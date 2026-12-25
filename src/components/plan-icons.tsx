import type { ReactNode } from "react";

/** Solid shapes on a 20 by 20 grid. Lines cut into a shape are white, the colour of the cards. */
const cut = { fill: "none", stroke: "#fff", strokeWidth: 1.5, strokeLinecap: "round", strokeLinejoin: "round" } as const;

export const PLAN_SHAPES = {
  included: (
    <>
      <circle cx="10" cy="10" r="8" />
      <path {...cut} d="m6.75 10.25 2.25 2.25 4.500-4.750" />
    </>
  ),
  credits: (
    <>
      <path d="M2.500 6c0-2.050 3.350-3.500 7.500-3.500s7.500 1.450 7.500 3.500v8c0 2.050-3.350 3.500-7.500 3.500S2.500 16.050 2.500 14V6Z" />
      <path {...cut} strokeWidth="1.250" d="M2 6.500c.6 1.800 3.950 3 8 3s7.400-1.200 8-3M2 10.750c.6 1.800 3.950 3 8 3s7.400-1.200 8-3" />
    </>
  ),
  price: (
    <>
      <path d="M2.500 4.250c0-.97.78-1.750 1.750-1.750h5.300c.46 0 .91.18 1.240.51l6.200 6.200c.68.68.68 1.790 0 2.470l-5.310 5.310c-.68.68-1.790.68-2.470 0l-6.200-6.200a1.750 1.750 0 0 1-.51-1.240v-5.300Z" />
      <circle cx="6.500" cy="6.500" r="1.350" fill="#fff" />
    </>
  ),
  blast: (
    <>
      <rect x="1.750" y="3.750" width="16.500" height="12.500" rx="2.500" />
      <path {...cut} d="m4.750 7.250 5.250 3.900 5.250-3.900" />
    </>
  ),
  sections: (
    <>
      <rect x="2.500" y="2.500" width="15" height="6.750" rx="2" />
      <rect x="2.500" y="10.750" width="15" height="6.750" rx="2" />
      <path {...cut} d="M5.750 5.875h5M5.750 14.125h5" />
    </>
  ),
  design: (
    <>
      <path fillRule="evenodd" d="M10 2a8 8 0 1 1 0 16 8 8 0 0 1 0-16Zm0 1.750v12.500a6.250 6.250 0 0 0 0-12.500Z" />
    </>
  ),
  charts: (
    <>
      <rect x="2.500" y="10.500" width="4" height="7" rx="1.250" />
      <rect x="8" y="6.500" width="4" height="11" rx="1.250" />
      <rect x="13.500" y="2.500" width="4" height="15" rx="1.250" />
    </>
  ),
  star: (
    <path d="M9.070 2.480c.38-.77 1.480-.77 1.860 0l1.850 3.750 4.140.600c.85.120 1.190 1.170.58 1.770l-3 2.920.71 4.120c.15.850-.74 1.500-1.510 1.100L10 14.790l-3.700 1.950c-.77.400-1.660-.250-1.510-1.100l.71-4.120-3-2.920c-.61-.600-.27-1.650.58-1.770l4.140-.600 1.850-3.750Z" />
  ),
  referrals: (
    <>
      <circle cx="7" cy="10" r="5.250" />
      <circle cx="13" cy="10" r="5.250" />
      <path {...cut} d="M10 5.690a5.250 5.250 0 0 1 0 8.620 5.250 5.250 0 0 1 0-8.620Z" />
    </>
  ),
  agent: (
    <>
      <rect x="1.750" y="2.750" width="16.500" height="14.500" rx="2.750" />
      <path {...cut} d="m5.500 7.250 2.750 2.750-2.750 2.750M10.750 12.750h3.750" />
    </>
  ),
  setup: (
    <>
      <path d="M10 1.750a8.250 8.250 0 1 1 0 16.500 8.250 8.250 0 0 1 0-16.500Z" />
      <path {...cut} d="M10 6.250v7.500M6.250 10h7.500" />
    </>
  ),
  unbranded: (
    <>
      <rect x="2.500" y="1.750" width="15" height="16.500" rx="2.500" />
      <path {...cut} d="M6 6h8M6 9.500h5" />
    </>
  ),
  link: (
    <>
      <rect x="2.250" y="2.250" width="15.500" height="15.500" rx="3" />
      <path {...cut} d="M7 13l6-6M8.250 7H13v4.750" />
    </>
  ),
  first: <path d="M10.900 2.300a1.250 1.250 0 0 0-1.800 0l-5.750 6c-.750.800-.200 2.100.900 2.100H6.500v6.100c0 .700.550 1.250 1.250 1.250h4.500c.700 0 1.250-.550 1.250-1.250v-6.100h2.250c1.100 0 1.650-1.300.900-2.100l-5.750-6Z" />,
} satisfies Record<string, ReactNode>;

export type PlanIconName = keyof typeof PLAN_SHAPES;

/** The silver every plan icon is filled with. Put it on the page once. */
export function SilverFill() {
  return (
    <svg width="0" height="0" className="absolute" aria-hidden="true">
      <linearGradient id="silver" gradientUnits="userSpaceOnUse" x1="4" y1="1" x2="15" y2="19">
        <stop offset="0" stopColor="#c6cad0" />
        <stop offset="0.45" stopColor="#8b9099" />
        <stop offset="0.6" stopColor="#a9aeb6" />
        <stop offset="1" stopColor="#6d727b" />
      </linearGradient>
    </svg>
  );
}

export function PlanIcon({ name }: { name: PlanIconName }) {
  return (
    <svg width="18" height="18" viewBox="0 0 20 20" fill="url(#silver)" aria-hidden="true">
      {PLAN_SHAPES[name]}
    </svg>
  );
}
