"use client";

import { ChevronDown, ChevronUp, Move } from "lucide-react";
import { useRef, type KeyboardEvent, type PointerEvent } from "react";
import { BANNER, isImageId, type Design } from "@/lib/design";
import { Banner } from "./art";
import styles from "./banner-frame.module.css";

type Props = { design: Design; onChange: (change: Partial<Design>) => void };
type Drag = { part: "picture" | "edge"; x: number; y: number; width: number; from: Required<Pick<Design, "bannerHeight" | "bannerX" | "bannerY">>; hiddenX: number; hiddenY: number };

const between = (value: number, min: number, max: number) => Math.round(Math.min(max, Math.max(min, value)));

/** The chosen banner. Drag the picture to choose what shows, or its lower edge to make it taller or shorter. */
export function BannerFrame({ design, onChange }: Props) {
  const box = useRef<HTMLDivElement>(null);
  const drag = useRef<Drag | null>(null);
  const picture = isImageId(design.banner);
  const { bannerHeight = BANNER.percent, bannerX = 50, bannerY = 50 } = design;

  const resize = (height: number) => onChange({ bannerHeight: between(height, BANNER.min, BANNER.max) });
  const move = (x: number, y: number) => onChange({ bannerX: between(x, 0, 100), bannerY: between(y, 0, 100) });

  function start(part: Drag["part"], e: PointerEvent<HTMLElement>) {
    if (e.button !== 0) return;
    const { width, height } = box.current!.getBoundingClientRect();
    const image = box.current!.querySelector("img");
    // How much of the picture is cut off on each axis, which is how far it can move.
    const scale = image?.naturalWidth ? Math.max(width / image.naturalWidth, height / image.naturalHeight) : 0;
    drag.current = {
      part,
      x: e.clientX,
      y: e.clientY,
      width,
      from: { bannerHeight, bannerX, bannerY },
      hiddenX: image ? image.naturalWidth * scale - width : 0,
      hiddenY: image ? image.naturalHeight * scale - height : 0,
    };
    e.currentTarget.setPointerCapture(e.pointerId);
  }

  function follow(e: PointerEvent<HTMLElement>) {
    const d = drag.current;
    if (!d) return;
    const [dx, dy] = [e.clientX - d.x, e.clientY - d.y];
    if (d.part === "edge") return resize(d.from.bannerHeight + (dy / d.width) * 100);
    move(d.hiddenX > 1 ? d.from.bannerX - (dx / d.hiddenX) * 100 : d.from.bannerX, d.hiddenY > 1 ? d.from.bannerY - (dy / d.hiddenY) * 100 : d.from.bannerY);
  }

  const stop = () => {
    drag.current = null;
  };
  function onKey(e: KeyboardEvent, keys: Record<string, () => void>) {
    if (!keys[e.key]) return;
    e.preventDefault();
    keys[e.key]();
  }

  return (
    <div className={styles.frame}>
      <div ref={box} className={styles.box}>
        <Banner design={design} />
      </div>
      {picture && (
        <div
          role="slider"
          tabIndex={0}
          aria-label="Banner position"
          aria-orientation="vertical"
          aria-valuemin={0}
          aria-valuemax={100}
          aria-valuenow={bannerY}
          className={styles.picture}
          onPointerDown={(e) => start("picture", e)}
          onPointerMove={follow}
          onPointerUp={stop}
          onPointerCancel={stop}
          onKeyDown={(e) =>
            onKey(e, {
              ArrowUp: () => move(bannerX, bannerY - 5),
              ArrowDown: () => move(bannerX, bannerY + 5),
              ArrowLeft: () => move(bannerX - 5, bannerY),
              ArrowRight: () => move(bannerX + 5, bannerY),
            })
          }
        >
          <Move size={16} strokeWidth={2.25} aria-hidden="true" />
        </div>
      )}
      <div
        role="slider"
        tabIndex={0}
        aria-label="Banner height"
        aria-orientation="vertical"
        aria-valuemin={BANNER.min}
        aria-valuemax={BANNER.max}
        aria-valuenow={bannerHeight}
        className={styles.edge}
        onPointerDown={(e) => start("edge", e)}
          onPointerMove={follow}
          onPointerUp={stop}
          onPointerCancel={stop}
        onKeyDown={(e) => onKey(e, { ArrowUp: () => resize(bannerHeight - 1), ArrowDown: () => resize(bannerHeight + 1), Home: () => resize(BANNER.min), End: () => resize(BANNER.max) })}
      >
        <span>
          <ChevronUp size={12} strokeWidth={3} aria-hidden="true" />
          <ChevronDown size={12} strokeWidth={3} aria-hidden="true" />
        </span>
      </div>
    </div>
  );
}
