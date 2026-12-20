"use client";

import { useRef } from "react";
import type { EditableLabel } from "./types";

const RISK_STYLE: Record<string, string> = {
  safe: "border-neutral-900 bg-neutral-900/10",
  caution: "border-amber-600 bg-amber-500/20",
  danger: "border-red-600 bg-red-500/25",
};

type Drag = { key: string; mode: "move" | "resize"; startX: number; startY: number; box: EditableLabel["box"] };

/**
 * Boxes on one photo: click to select, drag to move, drag the corner handle to resize.
 * Coordinates stay on the 0-1000 scale of the photo.
 */
export function PinEditor({
  photoUrl,
  labels,
  numberOf,
  selected,
  onSelect,
  onChangeBox,
}: {
  photoUrl: string;
  labels: EditableLabel[];
  numberOf: (key: string) => number;
  selected: string | null;
  onSelect: (key: string) => void;
  onChangeBox: (key: string, box: EditableLabel["box"]) => void;
}) {
  const frame = useRef<HTMLDivElement>(null);
  const drag = useRef<Drag | null>(null);

  function start(e: React.PointerEvent, l: EditableLabel, mode: Drag["mode"]) {
    e.stopPropagation();
    e.preventDefault();
    (e.target as Element).setPointerCapture(e.pointerId);
    onSelect(l.key);
    drag.current = { key: l.key, mode, startX: e.clientX, startY: e.clientY, box: l.box };
  }

  function move(e: React.PointerEvent) {
    const d = drag.current;
    const rect = frame.current?.getBoundingClientRect();
    if (!d || !rect) return;
    const dx = ((e.clientX - d.startX) / rect.width) * 1000;
    const dy = ((e.clientY - d.startY) / rect.height) * 1000;
    const b = d.box;
    const next =
      d.mode === "move"
        ? { ...b, x: clamp(b.x + dx, 0, 1000 - b.w), y: clamp(b.y + dy, 0, 1000 - b.h) }
        : { ...b, w: clamp(b.w + dx, 15, 1000 - b.x), h: clamp(b.h + dy, 15, 1000 - b.y) };
    onChangeBox(d.key, roundBox(next));
  }

  return (
    <div ref={frame} className="relative w-full touch-none select-none" onPointerMove={move} onPointerUp={() => (drag.current = null)}>
      {/* eslint-disable-next-line @next/next/no-img-element -- short-lived signed URL from a private bucket */}
      <img src={photoUrl} alt="" draggable={false} className="block w-full rounded-md" />
      {labels.map((l) => (
        <div
          key={l.key}
          onPointerDown={(e) => start(e, l, "move")}
          className={`absolute cursor-move rounded border-2 ${RISK_STYLE[l.risk]} ${selected === l.key ? "ring-2 ring-sky-500" : ""}`}
          style={{ left: `${l.box.x / 10}%`, top: `${l.box.y / 10}%`, width: `${l.box.w / 10}%`, height: `${l.box.h / 10}%` }}
        >
          <span className="absolute -left-2.5 -top-2.5 flex h-5 min-w-5 items-center justify-center rounded-full bg-neutral-900 px-1 text-xs font-bold text-white">
            {numberOf(l.key)}
          </span>
          {selected === l.key && (
            <span
              onPointerDown={(e) => start(e, l, "resize")}
              className="absolute -bottom-1.5 -right-1.5 h-3 w-3 cursor-se-resize rounded-sm border border-white bg-sky-500"
            />
          )}
        </div>
      ))}
    </div>
  );
}

function clamp(v: number, lo: number, hi: number) {
  return Math.min(hi, Math.max(lo, v));
}

function roundBox(b: EditableLabel["box"]) {
  return { x: Math.round(b.x), y: Math.round(b.y), w: Math.round(b.w), h: Math.round(b.h) };
}
