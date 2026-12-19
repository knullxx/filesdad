"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { aspectRatioNumber, clampCropRect } from "@/lib/image/math";
import type { CropAspectPreset, CropRect } from "@/lib/image/types";

interface DragState {
  readonly mode: "move" | "se";
  readonly startClientX: number;
  readonly startClientY: number;
  readonly startRect: CropRect;
  readonly stageW: number;
  readonly stageH: number;
}

export function ImageCropperCanvas({
  imageUrl,
  naturalWidth,
  naturalHeight,
  aspectPreset,
  customAspectRatio,
  cropRect,
  disabled = false,
  onChangeCrop,
}: {
  readonly imageUrl: string;
  readonly naturalWidth: number;
  readonly naturalHeight: number;
  readonly aspectPreset: CropAspectPreset;
  readonly customAspectRatio?: number | null;
  readonly cropRect: CropRect;
  readonly disabled?: boolean;
  readonly onChangeCrop: (next: CropRect) => void;
}) {
  const stageRef = useRef<HTMLDivElement | null>(null);
  const [dragState, setDragState] = useState<DragState | null>(null);

  const clamped = clampCropRect(cropRect, naturalWidth, naturalHeight);
  const leftPct = (clamped.x / naturalWidth) * 100;
  const topPct = (clamped.y / naturalHeight) * 100;
  const widthPct = (clamped.width / naturalWidth) * 100;
  const heightPct = (clamped.height / naturalHeight) * 100;

  const beginDrag = useCallback(
    (mode: "move" | "se", clientX: number, clientY: number) => {
      if (disabled || !stageRef.current) return;
      const box = stageRef.current.getBoundingClientRect();
      if (box.width <= 0 || box.height <= 0) return;
      setDragState({
        mode,
        startClientX: clientX,
        startClientY: clientY,
        startRect: clamped,
        stageW: box.width,
        stageH: box.height,
      });
    },
    [clamped, disabled],
  );

  useEffect(() => {
    if (!dragState) return;
    const active = dragState;

    function handleMove(event: PointerEvent) {
      const dxPx = ((event.clientX - active.startClientX) / active.stageW) * naturalWidth;
      const dyPx = ((event.clientY - active.startClientY) / active.stageH) * naturalHeight;
      const ratio =
        customAspectRatio && customAspectRatio > 0
          ? customAspectRatio
          : aspectRatioNumber(aspectPreset);

      if (active.mode === "move") {
        const nextX = Math.max(0, Math.min(naturalWidth - active.startRect.width, active.startRect.x + dxPx));
        const nextY = Math.max(
          0,
          Math.min(naturalHeight - active.startRect.height, active.startRect.y + dyPx),
        );
        onChangeCrop(
          clampCropRect(
            {
              x: nextX,
              y: nextY,
              width: active.startRect.width,
              height: active.startRect.height,
            },
            naturalWidth,
            naturalHeight,
          ),
        );
      } else {
        let nextW = Math.max(16, Math.min(naturalWidth - active.startRect.x, active.startRect.width + dxPx));
        let nextH = ratio
          ? Math.max(16, Math.round(nextW / ratio))
          : Math.max(16, Math.min(naturalHeight - active.startRect.y, active.startRect.height + dyPx));

        if (ratio && active.startRect.y + nextH > naturalHeight) {
          nextH = naturalHeight - active.startRect.y;
          nextW = Math.max(16, Math.round(nextH * ratio));
        }

        onChangeCrop(
          clampCropRect(
            {
              x: active.startRect.x,
              y: active.startRect.y,
              width: nextW,
              height: nextH,
            },
            naturalWidth,
            naturalHeight,
          ),
        );
      }
    }

    function handleUp() {
      setDragState(null);
    }

    window.addEventListener("pointermove", handleMove);
    window.addEventListener("pointerup", handleUp);
    window.addEventListener("pointercancel", handleUp);
    return () => {
      window.removeEventListener("pointermove", handleMove);
      window.removeEventListener("pointerup", handleUp);
      window.removeEventListener("pointercancel", handleUp);
    };
  }, [aspectPreset, customAspectRatio, dragState, naturalHeight, naturalWidth, onChangeCrop]);

  return (
    <div className="space-y-3">
      <div className="flex items-center justify-center rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-page)] p-3">
        <div
          ref={stageRef}
          className="relative inline-block max-h-[340px] max-w-full overflow-hidden rounded border border-[var(--border-subtle)] select-none"
          style={{ aspectRatio: `${naturalWidth} / ${naturalHeight}` }}
        >
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={imageUrl}
            alt="Crop workspace preview"
            draggable={false}
            className="block h-full w-full max-h-[340px] object-contain"
          />

          {/* Interactive crop selection box */}
          <div
            role="region"
            aria-label="Interactive crop selection"
            onPointerDown={(e) => {
              e.preventDefault();
              beginDrag("move", e.clientX, e.clientY);
            }}
            style={{
              left: `${leftPct}%`,
              top: `${topPct}%`,
              width: `${widthPct}%`,
              height: `${heightPct}%`,
            }}
            className="absolute touch-none cursor-move border-2 border-[var(--accent)] shadow-[0_0_0_9999px_rgba(15,17,31,0.48)]"
          >
            {/* Subtle rule-of-thirds guides */}
            <div className="pointer-events-none absolute inset-x-0 top-1/3 h-px bg-white/35" />
            <div className="pointer-events-none absolute inset-x-0 top-2/3 h-px bg-white/35" />
            <div className="pointer-events-none absolute inset-y-0 left-1/3 w-px bg-white/35" />
            <div className="pointer-events-none absolute inset-y-0 left-2/3 w-px bg-white/35" />

            {/* Bottom-right resize handle (44px accessible hit target) */}
            <button
              type="button"
              disabled={disabled}
              aria-label="Resize crop area"
              onPointerDown={(e) => {
                e.stopPropagation();
                e.preventDefault();
                beginDrag("se", e.clientX, e.clientY);
              }}
              className="absolute -right-2 -bottom-2 flex h-7 w-7 touch-none cursor-nwse-resize items-center justify-center rounded-full border-2 border-white bg-[var(--accent)] text-white shadow-sm"
            >
              <span className="h-2 w-2 rounded-full bg-white" aria-hidden="true" />
            </button>
          </div>
        </div>
      </div>

      {/* Numeric Pixel Inputs for precision & keyboard accessibility */}
      <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
        {(
          [
            { id: "crop-x", label: "X (px)", value: clamped.x, max: naturalWidth - 1, key: "x" },
            { id: "crop-y", label: "Y (px)", value: clamped.y, max: naturalHeight - 1, key: "y" },
            { id: "crop-w", label: "Width (px)", value: clamped.width, max: naturalWidth, key: "width" },
            { id: "crop-h", label: "Height (px)", value: clamped.height, max: naturalHeight, key: "height" },
          ] as const
        ).map((field) => (
          <div key={field.id}>
            <label htmlFor={field.id} className="block text-[11px] font-semibold text-[var(--ink-muted)]">
              {field.label}
            </label>
            <input
              id={field.id}
              type="number"
              min={field.key === "width" || field.key === "height" ? 1 : 0}
              max={field.max}
              disabled={disabled}
              value={field.value}
              onChange={(e) => {
                const parsed = Number(e.target.value);
                if (!Number.isFinite(parsed)) return;
                const nextRect = { ...clamped, [field.key]: parsed };
                const ratio =
                  customAspectRatio && customAspectRatio > 0
                    ? customAspectRatio
                    : aspectRatioNumber(aspectPreset);
                if (ratio && field.key === "width") {
                  nextRect.height = Math.max(1, Math.round(parsed / ratio));
                } else if (ratio && field.key === "height") {
                  nextRect.width = Math.max(1, Math.round(parsed * ratio));
                }
                onChangeCrop(clampCropRect(nextRect, naturalWidth, naturalHeight));
              }}
              className="mt-1 w-full rounded-md border border-[var(--border-strong)] bg-[var(--bg-surface)] px-2.5 py-1.5 font-mono text-xs text-[var(--ink-primary)] focus:border-[var(--accent)] focus:outline-none"
            />
          </div>
        ))}
      </div>
    </div>
  );
}
