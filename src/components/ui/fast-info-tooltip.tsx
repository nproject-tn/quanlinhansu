"use client";

import React, { useState, useRef, useEffect, useCallback, useId } from "react";
import { createPortal } from "react-dom";
import { AlertCircle } from "lucide-react";
import { cn } from "@/lib/utils";

interface FastInfoTooltipProps {
  content: React.ReactNode;
  children?: React.ReactNode;
  className?: string;
  side?: "top" | "bottom";
  align?: "left" | "center" | "right";
  /** Optional custom max width, e.g. "max-w-sm" */
  maxWidthClass?: string;
}

export function FastInfoTooltip({
  content,
  children,
  className,
  side = "top",
  align = "center",
  maxWidthClass,
}: FastInfoTooltipProps) {
  const [open, setOpen] = useState(false);
  const [coords, setCoords] = useState<{ top: number; left: number } | null>(null);
  const [mounted, setMounted] = useState(false);
  const triggerRef = useRef<HTMLSpanElement | null>(null);
  const tooltipRef = useRef<HTMLDivElement | null>(null);
  const tooltipId = useId();

  useEffect(() => {
    setMounted(true);
  }, []);

  const updatePosition = useCallback(() => {
    if (!triggerRef.current) return;
    const triggerRect = triggerRef.current.getBoundingClientRect();

    // If trigger element is completely off-screen, hide
    if (
      triggerRect.bottom < 0 ||
      triggerRect.top > window.innerHeight ||
      triggerRect.right < 0 ||
      triggerRect.left > window.innerWidth
    ) {
      setCoords(null);
      return;
    }

    const tooltipEl = tooltipRef.current;
    const tooltipWidth = tooltipEl ? tooltipEl.offsetWidth : 300;
    const tooltipHeight = tooltipEl ? tooltipEl.offsetHeight : 54;
    const gap = 6;
    const padding = 12;
    const vw = window.innerWidth;
    const vh = window.innerHeight;

    // Vertical position with smart flipping
    let top = 0;
    if (side === "top") {
      if (triggerRect.top - tooltipHeight - gap < padding && triggerRect.bottom + tooltipHeight + gap < vh - padding) {
        // Not enough space above, flip to bottom
        top = triggerRect.bottom + gap;
      } else {
        top = Math.max(padding, triggerRect.top - tooltipHeight - gap);
      }
    } else {
      if (triggerRect.bottom + tooltipHeight + gap > vh - padding && triggerRect.top - tooltipHeight - gap > padding) {
        // Not enough space below, flip to top
        top = triggerRect.top - tooltipHeight - gap;
      } else {
        top = triggerRect.bottom + gap;
      }
    }

    // Horizontal position based on align preference
    let left = 0;
    if (align === "left") {
      left = triggerRect.left;
    } else if (align === "right") {
      left = triggerRect.right - tooltipWidth;
    } else {
      left = triggerRect.left + triggerRect.width / 2 - tooltipWidth / 2;
    }

    // Viewport bounds clamping - guarantee it NEVER overflows or clips off-screen
    if (left + tooltipWidth > vw - padding) {
      left = Math.max(padding, vw - tooltipWidth - padding);
    }
    if (left < padding) {
      left = padding;
    }

    setCoords({ top, left });
  }, [side, align]);

  useEffect(() => {
    if (!open) {
      setCoords(null);
      return;
    }

    updatePosition();
    // Two frames to ensure accurate bounding dimensions after layout
    const raf1 = requestAnimationFrame(() => {
      updatePosition();
      const raf2 = requestAnimationFrame(updatePosition);
      return () => cancelAnimationFrame(raf2);
    });

    const handleScrollOrResize = () => updatePosition();
    window.addEventListener("scroll", handleScrollOrResize, true);
    window.addEventListener("resize", handleScrollOrResize);

    return () => {
      cancelAnimationFrame(raf1);
      window.removeEventListener("scroll", handleScrollOrResize, true);
      window.removeEventListener("resize", handleScrollOrResize);
    };
  }, [open, updatePosition]);

  return (
    <span
      ref={triggerRef}
      className={cn("relative inline-flex items-center cursor-pointer select-none", className)}
      onMouseEnter={() => setOpen(true)}
      onMouseLeave={() => setOpen(false)}
      onClick={(e) => {
        e.stopPropagation();
        setOpen((v) => !v);
      }}
      aria-describedby={open ? tooltipId : undefined}
    >
      {children || (
        <span className="p-0.5 text-neutral-400 hover:text-neutral-200 transition-colors inline-flex items-center">
          <AlertCircle className="h-3.5 w-3.5" />
        </span>
      )}

      {mounted &&
        open &&
        createPortal(
          <div
            id={tooltipId}
            ref={tooltipRef}
            role="tooltip"
            style={{
              position: "fixed",
              top: coords ? `${coords.top}px` : "-9999px",
              left: coords ? `${coords.left}px` : "-9999px",
              opacity: coords ? 1 : 0,
              visibility: coords ? "visible" : "hidden",
            }}
            className={cn(
              "z-[99999] pointer-events-none transition-opacity duration-100 ease-out",
              "w-auto max-w-[min(340px,calc(100vw-32px))] sm:max-w-[400px]",
              maxWidthClass
            )}
          >
            <div className="p-2.5 rounded-xl bg-neutral-900/95 dark:bg-[#18181B]/95 text-neutral-100 text-[11px] leading-relaxed shadow-2xl border border-neutral-700/80 backdrop-blur-md font-sans font-normal text-left normal-case tracking-normal whitespace-normal break-words">
              {content}
            </div>
          </div>,
          document.body
        )}
    </span>
  );
}
