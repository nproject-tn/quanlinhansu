"use client";

import React, { useState, useRef, useEffect, useCallback } from "react";
import {
  X,
  ZoomIn,
  ZoomOut,
  RotateCw,
  FlipHorizontal2,
  FlipVertical2,
  RotateCcw,
  Crop,
  Maximize2,
  Upload,
  Loader2,
  Check,
  Move,
  Image as ImageIcon,
  Undo2,
  Redo2,
} from "lucide-react";
import { Button } from "@/components/ui/button";

export type ImageEditorMode = "view" | "edit";
type AspectPreset = "1:1" | "free" | "4:3" | "3:4";
type HandleType = "move" | "pan" | "nw" | "n" | "ne" | "e" | "se" | "s" | "sw" | "w";

interface CropRect {
  x: number;
  y: number;
  w: number;
  h: number;
}

interface EditorSnapshot {
  activeSrc: string;
  zoom: number;
  pan: { x: number; y: number };
  rotation: number;
  flipH: boolean;
  flipV: boolean;
  aspectPreset: AspectPreset;
  crop: CropRect;
}

const MAX_HISTORY = 50;

function snapshotsEqual(a: EditorSnapshot, b: EditorSnapshot): boolean {
  return (
    a.activeSrc === b.activeSrc &&
    a.zoom === b.zoom &&
    Math.round(a.pan.x * 10) === Math.round(b.pan.x * 10) &&
    Math.round(a.pan.y * 10) === Math.round(b.pan.y * 10) &&
    a.rotation === b.rotation &&
    a.flipH === b.flipH &&
    a.flipV === b.flipV &&
    a.aspectPreset === b.aspectPreset &&
    Math.round(a.crop.x * 10) === Math.round(b.crop.x * 10) &&
    Math.round(a.crop.y * 10) === Math.round(b.crop.y * 10) &&
    Math.round(a.crop.w * 10) === Math.round(b.crop.w * 10) &&
    Math.round(a.crop.h * 10) === Math.round(b.crop.h * 10)
  );
}

interface ProductImageEditorModalProps {
  isOpen: boolean;
  initialMode: ImageEditorMode;
  imageUrl: string;
  productTitle: string;
  canEdit: boolean;
  onClose: () => void;
  onSaveFile: (file: File) => Promise<void>;
}

const MIN_CROP = 48;

function getPresetRatio(preset: AspectPreset): number | null {
  switch (preset) {
    case "1:1":
      return 1;
    case "4:3":
      return 4 / 3;
    case "3:4":
      return 3 / 4;
    case "free":
    default:
      return null;
  }
}

export function ProductImageEditorModal({
  isOpen,
  initialMode,
  imageUrl,
  productTitle,
  canEdit,
  onClose,
  onSaveFile,
}: ProductImageEditorModalProps) {
  const [mode, setMode] = useState<ImageEditorMode>(initialMode);
  const [activeSrc, setActiveSrc] = useState<string>(imageUrl);
  const [loadedImg, setLoadedImg] = useState<HTMLImageElement | null>(null);
  const [imgError, setImgError] = useState<string | null>(null);
  const [isSaving, setIsSaving] = useState(false);

  // Stage responsive size
  const [stageSize, setStageSize] = useState<number>(400);
  const stageSizeRef = useRef<number>(400);

  // Image transform state (shared cleanly between stage, preview, and export)
  const [zoom, setZoom] = useState<number>(1);
  const [pan, setPan] = useState<{ x: number; y: number }>({ x: 0, y: 0 });
  const [rotation, setRotation] = useState<number>(0); // 0, 90, 180, 270
  const [flipH, setFlipH] = useState<boolean>(false);
  const [flipV, setFlipV] = useState<boolean>(false);

  // Crop state in stage coordinates
  const [aspectPreset, setAspectPreset] = useState<AspectPreset>("1:1");
  const [crop, setCrop] = useState<CropRect>({ x: 0, y: 0, w: 400, h: 400 });

  // Undo / Redo history state
  const historyRef = useRef<{ stack: EditorSnapshot[]; index: number }>({
    stack: [],
    index: -1,
  });
  const [historyMeta, setHistoryMeta] = useState<{ canUndo: boolean; canRedo: boolean }>({
    canUndo: false,
    canRedo: false,
  });
  const commitTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  // Always-fresh mirror of live editor state (avoids stale closures in window listeners)
  const latestStateRef = useRef<EditorSnapshot>({
    activeSrc: imageUrl,
    zoom: 1,
    pan: { x: 0, y: 0 },
    rotation: 0,
    flipH: false,
    flipV: false,
    aspectPreset: "1:1",
    crop: { x: 0, y: 0, w: 400, h: 400 },
  });
  latestStateRef.current = {
    activeSrc,
    zoom,
    pan,
    rotation,
    flipH,
    flipV,
    aspectPreset,
    crop,
  };

  const syncHistoryMeta = useCallback(() => {
    const { stack, index } = historyRef.current;
    setHistoryMeta({
      canUndo: index > 0,
      canRedo: index >= 0 && index < stack.length - 1,
    });
  }, []);

  const applySnapshot = useCallback((snap: EditorSnapshot) => {
    setActiveSrc(snap.activeSrc);
    setZoom(snap.zoom);
    setPan({ ...snap.pan });
    setRotation(snap.rotation);
    setFlipH(snap.flipH);
    setFlipV(snap.flipV);
    setAspectPreset(snap.aspectPreset);
    setCrop({ ...snap.crop });
    latestStateRef.current = {
      ...snap,
      pan: { ...snap.pan },
      crop: { ...snap.crop },
    };
  }, []);

  const clearCommitTimer = useCallback(() => {
    if (commitTimerRef.current) {
      clearTimeout(commitTimerRef.current);
      commitTimerRef.current = null;
    }
  }, []);

  const pushHistory = useCallback(
    (snap: EditorSnapshot) => {
      clearCommitTimer();
      const { stack, index } = historyRef.current;
      const current = index >= 0 ? stack[index] : null;
      if (current && snapshotsEqual(current, snap)) return;

      const cloned: EditorSnapshot = {
        ...snap,
        pan: { ...snap.pan },
        crop: { ...snap.crop },
      };
      const nextStack = stack.slice(0, index + 1);
      nextStack.push(cloned);
      if (nextStack.length > MAX_HISTORY) {
        nextStack.shift();
      }
      historyRef.current = {
        stack: nextStack,
        index: nextStack.length - 1,
      };
      syncHistoryMeta();
    },
    [clearCommitTimer, syncHistoryMeta]
  );

  const scheduleHistoryCommit = useCallback(() => {
    clearCommitTimer();
    commitTimerRef.current = setTimeout(() => {
      commitTimerRef.current = null;
      pushHistory(latestStateRef.current);
    }, 320);
  }, [clearCommitTimer, pushHistory]);

  const flushHistoryCommit = useCallback(() => {
    clearCommitTimer();
    pushHistory(latestStateRef.current);
  }, [clearCommitTimer, pushHistory]);

  const handleUndo = useCallback(() => {
    clearCommitTimer();
    let { stack, index } = historyRef.current;
    if (index < 0 || stack.length === 0) return;

    // If there is an uncommitted live change (e.g. mid-wheel-zoom), record it first so Redo can restore it
    const live = latestStateRef.current;
    if (!snapshotsEqual(stack[index], live)) {
      const nextStack = stack.slice(0, index + 1);
      nextStack.push({ ...live, pan: { ...live.pan }, crop: { ...live.crop } });
      if (nextStack.length > MAX_HISTORY) nextStack.shift();
      stack = nextStack;
      index = nextStack.length - 1;
      historyRef.current = { stack, index };
    }

    if (index <= 0) {
      syncHistoryMeta();
      return;
    }

    const targetIndex = index - 1;
    historyRef.current = { stack, index: targetIndex };
    applySnapshot(stack[targetIndex]);
    syncHistoryMeta();
  }, [applySnapshot, clearCommitTimer, syncHistoryMeta]);

  const handleRedo = useCallback(() => {
    clearCommitTimer();
    const { stack, index } = historyRef.current;
    if (index < 0 || index >= stack.length - 1) return;

    const targetIndex = index + 1;
    historyRef.current = { stack, index: targetIndex };
    applySnapshot(stack[targetIndex]);
    syncHistoryMeta();
  }, [applySnapshot, clearCommitTimer, syncHistoryMeta]);

  // View-only lightbox zoom & pan
  const [viewZoom, setViewZoom] = useState<number>(1);
  const [viewPan, setViewPan] = useState<{ x: number; y: number }>({ x: 0, y: 0 });
  const viewDragRef = useRef<{ startX: number; startY: number; origX: number; origY: number } | null>(null);

  // Drag state for editor stage
  const dragRef = useRef<{
    type: HandleType;
    startClientX: number;
    startClientY: number;
    startCrop: CropRect;
    startPan: { x: number; y: number };
  } | null>(null);

  const stageCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const previewCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const miniPreviewCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const fileReplaceInputRef = useRef<HTMLInputElement | null>(null);

  // Measure responsive stage size
  useEffect(() => {
    const updateSize = () => {
      if (typeof window === "undefined") return;
      const maxW = Math.min(400, window.innerWidth - 88);
      const maxH = Math.min(400, window.innerHeight - 320);
      const sz = Math.max(240, Math.min(maxW, maxH));
      stageSizeRef.current = sz;
      setStageSize(sz);
    };
    updateSize();
    window.addEventListener("resize", updateSize);
    return () => window.removeEventListener("resize", updateSize);
  }, []);

  // Sync props when modal opens (does NOT reset on window resize)
  useEffect(() => {
    if (!isOpen) {
      clearCommitTimer();
      return;
    }
    const sz = stageSizeRef.current;
    const initialSnap: EditorSnapshot = {
      activeSrc: imageUrl,
      zoom: 1,
      pan: { x: 0, y: 0 },
      rotation: 0,
      flipH: false,
      flipV: false,
      aspectPreset: "1:1",
      crop: { x: 0, y: 0, w: sz, h: sz },
    };
    setMode(canEdit ? initialMode : "view");
    applySnapshot(initialSnap);
    historyRef.current = { stack: [initialSnap], index: 0 };
    syncHistoryMeta();
    setViewZoom(1);
    setViewPan({ x: 0, y: 0 });
    setImgError(null);
  }, [isOpen, initialMode, imageUrl, canEdit, applySnapshot, clearCommitTimer, syncHistoryMeta]);

  // Keep crop clamped when stageSize resizes
  useEffect(() => {
    setCrop((prev) => {
      const w = Math.min(prev.w, stageSize);
      const h = Math.min(prev.h, stageSize);
      const x = Math.max(0, Math.min(prev.x, stageSize - w));
      const y = Math.max(0, Math.min(prev.y, stageSize - h));
      return { x, y, w: Math.max(MIN_CROP, w), h: Math.max(MIN_CROP, h) };
    });
  }, [stageSize]);

  // Load image into HTMLImageElement (with crossOrigin for canvas export)
  useEffect(() => {
    if (!isOpen || !activeSrc) {
      setLoadedImg(null);
      return;
    }
    let cancelled = false;
    setImgError(null);

    const img = new Image();
    img.crossOrigin = "anonymous";
    img.onload = () => {
      if (!cancelled) {
        setLoadedImg(img);
      }
    };
    img.onerror = () => {
      // Fallback without crossOrigin if remote server lacks CORS headers (still allows viewing)
      const fallbackImg = new Image();
      fallbackImg.onload = () => {
        if (!cancelled) {
          setLoadedImg(fallbackImg);
        }
      };
      fallbackImg.onerror = () => {
        if (!cancelled) {
          setLoadedImg(null);
          setImgError("Không thể tải hình ảnh này. Vui lòng kiểm tra lại hoặc chọn ảnh mới.");
        }
      };
      fallbackImg.src = activeSrc;
    };
    img.src = activeSrc;

    return () => {
      cancelled = true;
    };
  }, [isOpen, activeSrc]);

  // Keyboard shortcuts:
  // - View mode: Escape closes lightbox
  // - Edit mode: Cmd/Ctrl+Z (Undo), Cmd/Ctrl+Shift+Z & Ctrl+Y (Redo); Escape does NOT close edit mode
  useEffect(() => {
    if (!isOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (isSaving) return;

      if (mode === "view") {
        if (e.key === "Escape") {
          onClose();
        }
        return;
      }

      // Edit mode shortcuts
      const hasModifier = e.metaKey || e.ctrlKey;
      if (!hasModifier) return;

      const isZ = e.code === "KeyZ" || e.key.toLowerCase() === "z";
      const isY = e.code === "KeyY" || e.key.toLowerCase() === "y";

      if (isZ && e.shiftKey) {
        e.preventDefault();
        handleRedo();
      } else if (isZ && !e.shiftKey) {
        e.preventDefault();
        handleUndo();
      } else if (isY && e.ctrlKey && !e.metaKey && !e.shiftKey) {
        e.preventDefault();
        handleRedo();
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [isOpen, mode, isSaving, onClose, handleUndo, handleRedo]);

  // Clean up any pending debounce timer on unmount
  useEffect(() => {
    return () => clearCommitTimer();
  }, [clearCommitTimer]);

  // Shared transform drawing helper: guarantees 100% 1:1 match across stage, preview, and export
  const drawTransformedImage = useCallback(
    (ctx: CanvasRenderingContext2D, img: HTMLImageElement, sSize: number) => {
      const natW = img.naturalWidth || img.width;
      const natH = img.naturalHeight || img.height;
      if (!natW || !natH) return;

      const isRotated90 = rotation % 180 !== 0;
      const effW = isRotated90 ? natH : natW;
      const effH = isRotated90 ? natW : natH;
      const baseScale = Math.min(sSize / effW, sSize / effH);
      const totalScale = baseScale * zoom;

      const cx = sSize / 2;
      const cy = sSize / 2;

      ctx.translate(cx + pan.x, cy + pan.y);
      ctx.rotate((rotation * Math.PI) / 180);
      ctx.scale(flipH ? -totalScale : totalScale, flipV ? -totalScale : totalScale);
      ctx.drawImage(img, -natW / 2, -natH / 2, natW, natH);
    },
    [zoom, pan.x, pan.y, rotation, flipH, flipV]
  );

  // Render stage & live preview canvases whenever transform or crop changes
  useEffect(() => {
    if (!isOpen || mode !== "edit" || !loadedImg) return;
    const dpr = typeof window !== "undefined" ? Math.min(window.devicePixelRatio || 1, 2) : 1;

    // 1. Stage Canvas
    const stageCanvas = stageCanvasRef.current;
    if (stageCanvas) {
      stageCanvas.width = Math.round(stageSize * dpr);
      stageCanvas.height = Math.round(stageSize * dpr);
      const ctx = stageCanvas.getContext("2d");
      if (ctx) {
        ctx.save();
        ctx.scale(dpr, dpr);
        ctx.clearRect(0, 0, stageSize, stageSize);
        ctx.fillStyle = "#ffffff";
        ctx.fillRect(0, 0, stageSize, stageSize);
        drawTransformedImage(ctx, loadedImg, stageSize);
        ctx.restore();
      }
    }

    // Helper to render cropped preview into any canvas
    const renderPreview = (canvas: HTMLCanvasElement | null, boxSize: number) => {
      if (!canvas || crop.w <= 0 || crop.h <= 0) return;
      const aspect = crop.w / crop.h;
      const drawW = aspect >= 1 ? boxSize : Math.round(boxSize * aspect);
      const drawH = aspect >= 1 ? Math.round(boxSize / aspect) : boxSize;

      canvas.width = Math.round(drawW * dpr);
      canvas.height = Math.round(drawH * dpr);
      canvas.style.width = `${drawW}px`;
      canvas.style.height = `${drawH}px`;

      const ctx = canvas.getContext("2d");
      if (!ctx) return;
      const scaleRatio = drawW / crop.w;

      ctx.save();
      ctx.scale(dpr, dpr);
      ctx.fillStyle = "#ffffff";
      ctx.fillRect(0, 0, drawW, drawH);
      ctx.scale(scaleRatio, scaleRatio);
      ctx.translate(-crop.x, -crop.y);
      drawTransformedImage(ctx, loadedImg, stageSize);
      ctx.restore();
    };

    // 2. Main Preview Canvas (148px)
    renderPreview(previewCanvasRef.current, 148);
    // 3. Mini Table Thumbnail Preview Canvas (58px)
    renderPreview(miniPreviewCanvasRef.current, 58);
  }, [isOpen, mode, loadedImg, stageSize, crop, drawTransformedImage]);

  // Apply aspect ratio preset to current crop box
  const handleSelectAspectPreset = (preset: AspectPreset) => {
    const prev = latestStateRef.current;
    const ratio = getPresetRatio(preset);
    let nextCrop = prev.crop;

    if (ratio) {
      const centerX = prev.crop.x + prev.crop.w / 2;
      const centerY = prev.crop.y + prev.crop.h / 2;
      let newW = prev.crop.w;
      let newH = newW / ratio;
      if (newH > stageSize) {
        newH = stageSize;
        newW = newH * ratio;
      }
      if (newW > stageSize) {
        newW = stageSize;
        newH = newW / ratio;
      }
      newW = Math.max(MIN_CROP, newW);
      newH = Math.max(MIN_CROP, newH);
      const x = Math.max(0, Math.min(stageSize - newW, centerX - newW / 2));
      const y = Math.max(0, Math.min(stageSize - newH, centerY - newH / 2));
      nextCrop = { x, y, w: newW, h: newH };
    }

    setAspectPreset(preset);
    setCrop(nextCrop);
    pushHistory({ ...prev, aspectPreset: preset, crop: nextCrop });
  };

  // Reset all transforms & crop box
  const handleReset = () => {
    const prev = latestStateRef.current;
    const ratio = getPresetRatio(prev.aspectPreset);
    let nextCrop: CropRect;
    if (!ratio || ratio === 1) {
      nextCrop = { x: 0, y: 0, w: stageSize, h: stageSize };
    } else if (ratio > 1) {
      const w = stageSize;
      const h = w / ratio;
      nextCrop = { x: 0, y: (stageSize - h) / 2, w, h };
    } else {
      const h = stageSize;
      const w = h * ratio;
      nextCrop = { x: (stageSize - w) / 2, y: 0, w, h };
    }

    const resetSnap: EditorSnapshot = {
      activeSrc: prev.activeSrc,
      zoom: 1,
      pan: { x: 0, y: 0 },
      rotation: 0,
      flipH: false,
      flipV: false,
      aspectPreset: prev.aspectPreset,
      crop: nextCrop,
    };
    applySnapshot(resetSnap);
    pushHistory(resetSnap);
  };

  // Pointer drag start on crop handles, crop interior, or background
  const startDrag = (e: React.PointerEvent, type: HandleType) => {
    e.preventDefault();
    e.stopPropagation();

    // If user drags inside a full-stage crop box, pan the image seamlessly!
    let effectiveType = type;
    if (
      type === "move" &&
      crop.w >= stageSize - 2 &&
      crop.h >= stageSize - 2
    ) {
      effectiveType = "pan";
    }

    dragRef.current = {
      type: effectiveType,
      startClientX: e.clientX,
      startClientY: e.clientY,
      startCrop: { ...crop },
      startPan: { ...pan },
    };
  };

  // Global pointer move / up listeners for ultra-smooth dragging
  useEffect(() => {
    if (!isOpen || mode !== "edit") return;

    const handlePointerMove = (e: PointerEvent) => {
      const drag = dragRef.current;
      if (!drag) return;

      const dx = e.clientX - drag.startClientX;
      const dy = e.clientY - drag.startClientY;

      if (drag.type === "pan") {
        setPan({
          x: drag.startPan.x + dx,
          y: drag.startPan.y + dy,
        });
        return;
      }

      const s = drag.startCrop;
      if (drag.type === "move") {
        const nextX = Math.max(0, Math.min(stageSize - s.w, s.x + dx));
        const nextY = Math.max(0, Math.min(stageSize - s.h, s.y + dy));
        setCrop({ ...s, x: nextX, y: nextY });
        return;
      }

      const ratio = getPresetRatio(aspectPreset);

      if (!ratio) {
        // Free-form resize
        let left = s.x;
        let top = s.y;
        let right = s.x + s.w;
        let bottom = s.y + s.h;

        if (drag.type.includes("w")) {
          left = Math.max(0, Math.min(right - MIN_CROP, s.x + dx));
        }
        if (drag.type.includes("e")) {
          right = Math.min(stageSize, Math.max(left + MIN_CROP, s.x + s.w + dx));
        }
        if (drag.type.includes("n")) {
          top = Math.max(0, Math.min(bottom - MIN_CROP, s.y + dy));
        }
        if (drag.type.includes("s")) {
          bottom = Math.min(stageSize, Math.max(top + MIN_CROP, s.y + s.h + dy));
        }

        setCrop({ x: left, y: top, w: right - left, h: bottom - top });
        return;
      }

      // Locked aspect ratio resize
      const minW = ratio >= 1 ? MIN_CROP * ratio : MIN_CROP;
      const minH = ratio >= 1 ? MIN_CROP : MIN_CROP / ratio;

      if (drag.type === "se") {
        const anchorX = s.x;
        const anchorY = s.y;
        const maxW = Math.min(stageSize - anchorX, (stageSize - anchorY) * ratio);
        const proposedW = Math.abs(dx) >= Math.abs(dy) ? s.w + dx : (s.h + dy) * ratio;
        const w = Math.max(minW, Math.min(maxW, proposedW));
        const h = w / ratio;
        setCrop({ x: anchorX, y: anchorY, w, h });
      } else if (drag.type === "nw") {
        const anchorX = s.x + s.w;
        const anchorY = s.y + s.h;
        const maxW = Math.min(anchorX, anchorY * ratio);
        const proposedW = Math.abs(dx) >= Math.abs(dy) ? s.w - dx : (s.h - dy) * ratio;
        const w = Math.max(minW, Math.min(maxW, proposedW));
        const h = w / ratio;
        setCrop({ x: anchorX - w, y: anchorY - h, w, h });
      } else if (drag.type === "ne") {
        const anchorX = s.x;
        const anchorY = s.y + s.h;
        const maxW = Math.min(stageSize - anchorX, anchorY * ratio);
        const proposedW = Math.abs(dx) >= Math.abs(dy) ? s.w + dx : (s.h - dy) * ratio;
        const w = Math.max(minW, Math.min(maxW, proposedW));
        const h = w / ratio;
        setCrop({ x: anchorX, y: anchorY - h, w, h });
      } else if (drag.type === "sw") {
        const anchorX = s.x + s.w;
        const anchorY = s.y;
        const maxW = Math.min(anchorX, (stageSize - anchorY) * ratio);
        const proposedW = Math.abs(dx) >= Math.abs(dy) ? s.w - dx : (s.h + dy) * ratio;
        const w = Math.max(minW, Math.min(maxW, proposedW));
        const h = w / ratio;
        setCrop({ x: anchorX - w, y: anchorY, w, h });
      } else if (drag.type === "e" || drag.type === "w") {
        const midY = s.y + s.h / 2;
        const anchorX = drag.type === "e" ? s.x : s.x + s.w;
        const availW = drag.type === "e" ? stageSize - anchorX : anchorX;
        const maxHByY = Math.min(midY, stageSize - midY) * 2;
        const maxW = Math.min(availW, maxHByY * ratio);
        const proposedW = drag.type === "e" ? s.w + dx : s.w - dx;
        const w = Math.max(minW, Math.min(maxW, proposedW));
        const h = w / ratio;
        const x = drag.type === "e" ? anchorX : anchorX - w;
        const y = midY - h / 2;
        setCrop({ x, y, w, h });
      } else if (drag.type === "s" || drag.type === "n") {
        const midX = s.x + s.w / 2;
        const anchorY = drag.type === "s" ? s.y : s.y + s.h;
        const availH = drag.type === "s" ? stageSize - anchorY : anchorY;
        const maxWByX = Math.min(midX, stageSize - midX) * 2;
        const maxH = Math.min(availH, maxWByX / ratio);
        const proposedH = drag.type === "s" ? s.h + dy : s.h - dy;
        const h = Math.max(minH, Math.min(maxH, proposedH));
        const w = h * ratio;
        const y = drag.type === "s" ? anchorY : anchorY - h;
        const x = midX - w / 2;
        setCrop({ x, y, w, h });
      }
    };

    const handlePointerUp = () => {
      if (dragRef.current) {
        dragRef.current = null;
        pushHistory(latestStateRef.current);
      }
    };

    window.addEventListener("pointermove", handlePointerMove);
    window.addEventListener("pointerup", handlePointerUp);
    return () => {
      window.removeEventListener("pointermove", handlePointerMove);
      window.removeEventListener("pointerup", handlePointerUp);
    };
  }, [isOpen, mode, stageSize, aspectPreset, pushHistory]);

  // Mouse wheel zoom on stage
  const handleStageWheel = (e: React.WheelEvent) => {
    e.preventDefault();
    const delta = e.deltaY < 0 ? 0.1 : -0.1;
    setZoom((prev) => {
      const next = Math.max(0.5, Math.min(3, Math.round((prev + delta) * 100) / 100));
      latestStateRef.current = { ...latestStateRef.current, zoom: next };
      return next;
    });
    scheduleHistoryCommit();
  };

  // Replace image file directly from inside editor
  const handlePickReplacementFile = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = (ev) => {
      if (typeof ev.target?.result === "string") {
        const nextSnap: EditorSnapshot = {
          activeSrc: ev.target.result,
          zoom: 1,
          pan: { x: 0, y: 0 },
          rotation: 0,
          flipH: false,
          flipV: false,
          aspectPreset: latestStateRef.current.aspectPreset,
          crop: { x: 0, y: 0, w: stageSize, h: stageSize },
        };
        applySnapshot(nextSnap);
        pushHistory(nextSnap);
      }
    };
    reader.readAsDataURL(file);
    e.target.value = "";
  };

  // Export crisp cropped image & save
  const handleSave = async () => {
    if (!loadedImg || isSaving) return;
    setIsSaving(true);
    try {
      const outMax = 800;
      const aspect = crop.w / crop.h;
      const outW = aspect >= 1 ? outMax : Math.round(outMax * aspect);
      const outH = aspect >= 1 ? Math.round(outMax / aspect) : outMax;

      const exportCanvas = document.createElement("canvas");
      exportCanvas.width = outW;
      exportCanvas.height = outH;
      const ctx = exportCanvas.getContext("2d");
      if (!ctx) throw new Error("Trình duyệt không hỗ trợ xử lý ảnh Canvas");

      const r = outW / crop.w;
      ctx.save();
      ctx.fillStyle = "#ffffff";
      ctx.fillRect(0, 0, outW, outH);
      ctx.scale(r, r);
      ctx.translate(-crop.x, -crop.y);
      drawTransformedImage(ctx, loadedImg, stageSize);
      ctx.restore();

      const blob = await new Promise<Blob | null>((resolve) =>
        exportCanvas.toBlob((b) => resolve(b), "image/webp", 0.92)
      );
      if (!blob) {
        throw new Error("Không thể xuất ảnh đã chỉnh sửa (có thể do giới hạn CORS của ảnh nguồn).");
      }

      const safeName = productTitle
        .normalize("NFD")
        .replace(/[\u0300-\u036f]/g, "")
        .replace(/[^a-zA-Z0-9]+/g, "-")
        .toLowerCase()
        .slice(0, 32) || "product-image";

      const croppedFile = new File([blob], `${safeName}-cropped.webp`, {
        type: "image/webp",
      });

      await onSaveFile(croppedFile);
      onClose();
    } catch (err: any) {
      setImgError(err?.message || "Lỗi khi xuất và lưu ảnh sản phẩm.");
    } finally {
      setIsSaving(false);
    }
  };

  if (!isOpen) return null;

  const isFullFrame = crop.w >= stageSize - 2 && crop.h >= stageSize - 2;

  return (
    <div
      className="fixed inset-0 z-[120] flex items-center justify-center bg-slate-950/75 backdrop-blur-sm p-3 sm:p-5 animate-in fade-in duration-150"
      onClick={() => {
        if (mode === "view" && !isSaving) onClose();
      }}
    >
      {/* ================================================================= */}
      {/* MODE 1: VIEW / ZOOM LIGHTBOX (PHÓNG TO XEM ẢNH)                   */}
      {/* ================================================================= */}
      {mode === "view" ? (
        <div
          className="relative bg-white dark:bg-[#18181B] border border-slate-200 dark:border-neutral-800 rounded-2xl shadow-2xl w-full max-w-3xl overflow-hidden flex flex-col max-h-[92vh]"
          onClick={(e) => e.stopPropagation()}
        >
          {/* Header */}
          <div className="px-5 py-3.5 border-b border-slate-200 dark:border-neutral-800 flex items-center justify-between gap-3 bg-slate-50/70 dark:bg-[#202025]">
            <div className="min-w-0">
              <h3 className="text-sm sm:text-base font-bold text-slate-900 dark:text-white truncate">
                Xem ảnh sản phẩm
              </h3>
              <p className="text-xs text-slate-500 dark:text-neutral-400 truncate">
                {productTitle}
              </p>
            </div>
            <div className="flex items-center gap-2 shrink-0">
              {canEdit && (
                <Button
                  type="button"
                  size="sm"
                  onClick={() => setMode("edit")}
                  className="bg-indigo-600 hover:bg-indigo-700 text-white rounded-xl h-8 px-3 text-xs font-semibold flex items-center gap-1.5"
                >
                  <Crop className="w-3.5 h-3.5" />
                  Chỉnh sửa & cắt ảnh
                </Button>
              )}
              <button
                type="button"
                onClick={onClose}
                className="p-1.5 rounded-xl text-slate-400 hover:text-slate-700 dark:hover:text-white hover:bg-slate-200/70 dark:hover:bg-neutral-800 transition-colors"
                title="Đóng (Esc)"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
          </div>

          {/* Enlarged Image Stage */}
          <div
            className="relative flex-1 min-h-[360px] sm:min-h-[480px] bg-slate-100 dark:bg-[#111114] overflow-hidden flex items-center justify-center select-none"
            style={{
              backgroundImage:
                "radial-gradient(circle, rgba(148,163,184,0.22) 1px, transparent 1px)",
              backgroundSize: "16px 16px",
              cursor: viewZoom > 1 ? "grab" : "zoom-in",
            }}
            onWheel={(e) => {
              e.preventDefault();
              const delta = e.deltaY < 0 ? 0.2 : -0.2;
              setViewZoom((z) => {
                const next = Math.max(0.5, Math.min(4, Math.round((z + delta) * 100) / 100));
                if (next <= 1) setViewPan({ x: 0, y: 0 });
                return next;
              });
            }}
            onDoubleClick={() => {
              if (viewZoom <= 1) {
                setViewZoom(2);
              } else {
                setViewZoom(1);
                setViewPan({ x: 0, y: 0 });
              }
            }}
            onPointerDown={(e) => {
              if (viewZoom <= 1) return;
              e.preventDefault();
              viewDragRef.current = {
                startX: e.clientX,
                startY: e.clientY,
                origX: viewPan.x,
                origY: viewPan.y,
              };
            }}
            onPointerMove={(e) => {
              if (!viewDragRef.current) return;
              setViewPan({
                x: viewDragRef.current.origX + (e.clientX - viewDragRef.current.startX),
                y: viewDragRef.current.origY + (e.clientY - viewDragRef.current.startY),
              });
            }}
            onPointerUp={() => {
              viewDragRef.current = null;
            }}
            onPointerLeave={() => {
              viewDragRef.current = null;
            }}
          >
            {activeSrc ? (
              <img
                src={activeSrc}
                alt={productTitle}
                draggable={false}
                style={{
                  transform: `translate(${viewPan.x}px, ${viewPan.y}px) scale(${viewZoom})`,
                  transition: viewDragRef.current ? "none" : "transform 120ms ease-out",
                }}
                className="max-w-[88%] max-h-[70vh] object-contain rounded-xl shadow-lg bg-white"
              />
            ) : (
              <div className="text-slate-400 flex flex-col items-center gap-2">
                <ImageIcon className="w-10 h-10 opacity-40" />
                <span className="text-xs">Không có hình ảnh</span>
              </div>
            )}
          </div>

          {/* Bottom Lightbox Zoom Bar */}
          <div className="px-5 py-3 border-t border-slate-200 dark:border-neutral-800 bg-white dark:bg-[#18181B] flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2">
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() =>
                  setViewZoom((z) => {
                    const next = Math.max(0.5, Math.round((z - 0.25) * 100) / 100);
                    if (next <= 1) setViewPan({ x: 0, y: 0 });
                    return next;
                  })
                }
                className="h-8 w-8 p-0 rounded-lg"
                title="Thu nhỏ"
              >
                <ZoomOut className="w-4 h-4" />
              </Button>
              <span className="text-xs font-mono font-semibold text-slate-700 dark:text-neutral-200 w-12 text-center">
                {Math.round(viewZoom * 100)}%
              </span>
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => setViewZoom((z) => Math.min(4, Math.round((z + 0.25) * 100) / 100))}
                className="h-8 w-8 p-0 rounded-lg"
                title="Phóng to"
              >
                <ZoomIn className="w-4 h-4" />
              </Button>
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => {
                  setViewZoom(1);
                  setViewPan({ x: 0, y: 0 });
                }}
                className="h-8 px-2.5 text-xs rounded-lg ml-1"
              >
                100%
              </Button>
            </div>

            <div className="flex items-center gap-2">
              <span className="text-[11px] text-slate-400 hidden sm:inline">
                Cuộn chuột để phóng to • Kéo để di chuyển ảnh
              </span>
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={onClose}
                className="h-8 px-4 rounded-xl text-xs font-semibold"
              >
                Đóng
              </Button>
            </div>
          </div>
        </div>
      ) : (
        /* ================================================================= */
        /* MODE 2: EDIT / CROP / ALIGN MODAL (CHỈNH SỬA HÌNH ẢNH SẢN PHẨM)   */
        /* ================================================================= */
        <div
          className="relative bg-white dark:bg-[#18181B] border border-slate-200 dark:border-neutral-800 rounded-2xl shadow-2xl w-full max-w-[732px] overflow-hidden flex flex-col max-h-[94vh]"
          onClick={(e) => e.stopPropagation()}
        >
          {/* Header */}
          <div className="px-5 py-3.5 border-b border-slate-200 dark:border-neutral-800 flex items-center justify-between gap-3 bg-slate-50/70 dark:bg-[#202025]">
            <div className="min-w-0">
              <h3 className="text-base font-bold text-slate-900 dark:text-white flex items-center gap-2">
                <Crop className="w-4 h-4 text-indigo-600 dark:text-indigo-400 shrink-0" />
                Chỉnh sửa hình ảnh sản phẩm
              </h3>
              <p className="text-xs text-slate-500 dark:text-neutral-400 truncate mt-0.5">
                {productTitle}
              </p>
            </div>

            <div className="flex items-center gap-1.5 shrink-0">
              {/* Undo / Redo Buttons */}
              <div className="flex items-center gap-0.5 bg-slate-100 dark:bg-[#2A2A30] p-0.5 rounded-xl border border-slate-200 dark:border-neutral-700 mr-0.5">
                <button
                  type="button"
                  disabled={!historyMeta.canUndo || isSaving}
                  onClick={handleUndo}
                  className="p-1.5 rounded-lg text-slate-600 dark:text-neutral-300 hover:bg-white dark:hover:bg-neutral-700 hover:text-slate-900 dark:hover:text-white disabled:opacity-35 disabled:hover:bg-transparent transition-colors cursor-pointer disabled:cursor-not-allowed"
                  title="Hoàn tác (⌘Z / Ctrl+Z)"
                  aria-label="Hoàn tác"
                >
                  <Undo2 className="w-3.5 h-3.5" />
                </button>
                <button
                  type="button"
                  disabled={!historyMeta.canRedo || isSaving}
                  onClick={handleRedo}
                  className="p-1.5 rounded-lg text-slate-600 dark:text-neutral-300 hover:bg-white dark:hover:bg-neutral-700 hover:text-slate-900 dark:hover:text-white disabled:opacity-35 disabled:hover:bg-transparent transition-colors cursor-pointer disabled:cursor-not-allowed"
                  title="Làm lại (⌘⇧Z / Ctrl+Shift+Z)"
                  aria-label="Làm lại"
                >
                  <Redo2 className="w-3.5 h-3.5" />
                </button>
              </div>
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => setMode("view")}
                className="h-8 px-2.5 rounded-xl text-xs font-medium flex items-center gap-1.5 border-slate-200 dark:border-neutral-700"
                title="Phóng to xem toàn ảnh"
              >
                <Maximize2 className="w-3.5 h-3.5" />
                <span className="hidden sm:inline">Phóng to</span>
              </Button>
              <button
                type="button"
                disabled={isSaving}
                onClick={onClose}
                className="p-1.5 rounded-xl text-slate-400 hover:text-slate-700 dark:hover:text-white hover:bg-slate-200/70 dark:hover:bg-neutral-800 transition-colors disabled:opacity-50"
                title="Đóng"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
          </div>

          {/* Body */}
          <div className="p-5 overflow-y-auto flex-1 space-y-4">
            {imgError && (
              <div className="p-3 rounded-xl bg-rose-50 dark:bg-rose-950/50 border border-rose-200 dark:border-rose-800 text-xs text-rose-700 dark:text-rose-300 font-medium">
                {imgError}
              </div>
            )}

            <div className="flex flex-col md:flex-row gap-5 items-center md:items-start justify-center">
              {/* LEFT: INTERACTIVE CROP STAGE */}
              <div className="flex flex-col items-center gap-3">
                {/* Padded outer workspace mat so border & 8 drag handles are NEVER clipped */}
                <div className="p-3 rounded-2xl bg-slate-100/90 dark:bg-[#111114] border border-slate-200 dark:border-neutral-800 shadow-inner">
                  <div
                    className="relative select-none touch-none"
                    style={{ width: stageSize, height: stageSize }}
                    onWheel={handleStageWheel}
                  >
                    {/* Clipped Canvas + Dimmed Mask Layer */}
                    <div className="absolute inset-0 overflow-hidden rounded-[2px] bg-white ring-1 ring-slate-200 dark:ring-neutral-700">
                      {/* Base Transformed Image Canvas */}
                      <canvas
                        ref={stageCanvasRef}
                        style={{ width: stageSize, height: stageSize }}
                        className="block"
                      />

                      {/* Loading state before image loads */}
                      {!loadedImg && !imgError && (
                        <div className="absolute inset-0 flex flex-col items-center justify-center bg-slate-100/90 dark:bg-neutral-900/90 text-slate-500 gap-2">
                          <Loader2 className="w-6 h-6 animate-spin text-indigo-500" />
                          <span className="text-xs font-medium">Đang tải ảnh...</span>
                        </div>
                      )}

                      {/* Dimmed Mask Outside Crop Box (dragging outside pans image) */}
                      {loadedImg && (
                        <svg
                          width={stageSize}
                          height={stageSize}
                          className="absolute inset-0 cursor-grab active:cursor-grabbing"
                          onPointerDown={(e) => startDrag(e, "pan")}
                        >
                          <path
                            fill="rgba(15, 23, 42, 0.52)"
                            fillRule="evenodd"
                            d={`M0 0 H${stageSize} V${stageSize} H0 Z M${crop.x} ${crop.y} H${
                              crop.x + crop.w
                            } V${crop.y + crop.h} H${crop.x} Z`}
                          />
                        </svg>
                      )}
                    </div>

                    {/* Unclipped Interactive Crop Frame + Rule-of-Thirds Grid + 8 Handles */}
                    {loadedImg && (
                      <div
                        onPointerDown={(e) => startDrag(e, "move")}
                        style={{
                          left: crop.x,
                          top: crop.y,
                          width: crop.w,
                          height: crop.h,
                        }}
                        className={`absolute box-border border-2 border-indigo-500 shadow-[0_0_0_1px_rgba(255,255,255,0.65)] ${
                          isFullFrame ? "cursor-grab active:cursor-grabbing" : "cursor-move"
                        }`}
                      >
                        {/* 3x3 Dashed Rule-of-Thirds Grid (dual-contrast for white & dark photos) */}
                        <div className="absolute inset-0 pointer-events-none">
                          <div className="absolute top-1/3 inset-x-0 border-t border-dashed border-slate-400/50 drop-shadow-[0_0_1px_rgba(255,255,255,0.9)]" />
                          <div className="absolute top-2/3 inset-x-0 border-t border-dashed border-slate-400/50 drop-shadow-[0_0_1px_rgba(255,255,255,0.9)]" />
                          <div className="absolute left-1/3 inset-y-0 border-l border-dashed border-slate-400/50 drop-shadow-[0_0_1px_rgba(255,255,255,0.9)]" />
                          <div className="absolute left-2/3 inset-y-0 border-l border-dashed border-slate-400/50 drop-shadow-[0_0_1px_rgba(255,255,255,0.9)]" />
                          {/* Center Crosshair (+) */}
                          <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-4 h-4 flex items-center justify-center">
                            <div className="absolute w-3.5 h-[2px] bg-indigo-500/80 rounded-full ring-1 ring-white/80" />
                            <div className="absolute h-3.5 w-[2px] bg-indigo-500/80 rounded-full ring-1 ring-white/80" />
                          </div>
                        </div>

                        {/* 4 Corner Handles (crisp rounded squares, fully visible) */}
                        {(
                          [
                            { id: "nw", pos: "-top-[7px] -left-[7px]", cursor: "cursor-nwse-resize" },
                            { id: "ne", pos: "-top-[7px] -right-[7px]", cursor: "cursor-nesw-resize" },
                            { id: "se", pos: "-bottom-[7px] -right-[7px]", cursor: "cursor-nwse-resize" },
                            { id: "sw", pos: "-bottom-[7px] -left-[7px]", cursor: "cursor-nesw-resize" },
                          ] as const
                        ).map((h) => (
                          <div
                            key={h.id}
                            onPointerDown={(e) => startDrag(e, h.id)}
                            className={`absolute ${h.pos} ${h.cursor} w-3.5 h-3.5 rounded-[4px] bg-indigo-600 border-2 border-white shadow-[0_1px_4px_rgba(15,23,42,0.35)] hover:scale-125 transition-transform z-10`}
                          />
                        ))}

                        {/* 4 Edge Midpoint Handles (sleek pills, easy to grab) */}
                        {(
                          [
                            { id: "n", pos: "-top-[5px] left-1/2 -translate-x-1/2 w-6 h-2", cursor: "cursor-ns-resize" },
                            { id: "s", pos: "-bottom-[5px] left-1/2 -translate-x-1/2 w-6 h-2", cursor: "cursor-ns-resize" },
                            { id: "e", pos: "top-1/2 -right-[5px] -translate-y-1/2 w-2 h-6", cursor: "cursor-ew-resize" },
                            { id: "w", pos: "top-1/2 -left-[5px] -translate-y-1/2 w-2 h-6", cursor: "cursor-ew-resize" },
                          ] as const
                        ).map((h) => (
                          <div
                            key={h.id}
                            onPointerDown={(e) => startDrag(e, h.id)}
                            className={`absolute ${h.pos} ${h.cursor} rounded-full bg-indigo-600 border-2 border-white shadow-[0_1px_4px_rgba(15,23,42,0.35)] hover:scale-110 transition-transform z-10`}
                          />
                        ))}
                      </div>
                    )}
                  </div>
                </div>

                {/* Bottom Toolbar under Stage (Matching Image 2 controls in ApexFlow style) */}
                <div
                  className="w-full flex flex-wrap items-center justify-between gap-2 pt-1"
                  style={{ maxWidth: stageSize + 24 }}
                >
                  {/* Zoom Group */}
                  <div className="flex items-center gap-1 bg-slate-100 dark:bg-[#242428] p-1 rounded-xl border border-slate-200 dark:border-neutral-700">
                    <button
                      type="button"
                      onClick={() => {
                        const prev = latestStateRef.current;
                        const nextZoom = Math.max(0.5, Math.round((prev.zoom - 0.15) * 100) / 100);
                        setZoom(nextZoom);
                        pushHistory({ ...prev, zoom: nextZoom });
                      }}
                      className="p-1.5 rounded-lg text-slate-700 dark:text-neutral-200 hover:bg-white dark:hover:bg-neutral-700 transition-colors"
                      title="Thu nhỏ ảnh"
                    >
                      <ZoomOut className="w-4 h-4" />
                    </button>
                    <input
                      type="range"
                      min={50}
                      max={300}
                      step={5}
                      value={Math.round(zoom * 100)}
                      onChange={(e) => {
                        const nextZoom = Number(e.target.value) / 100;
                        setZoom(nextZoom);
                        latestStateRef.current = { ...latestStateRef.current, zoom: nextZoom };
                        scheduleHistoryCommit();
                      }}
                      onPointerUp={flushHistoryCommit}
                      onKeyUp={flushHistoryCommit}
                      className="w-16 sm:w-20 accent-indigo-600 cursor-pointer"
                      aria-label="Mức phóng to ảnh"
                    />
                    <button
                      type="button"
                      onClick={() => {
                        const prev = latestStateRef.current;
                        const nextZoom = Math.min(3, Math.round((prev.zoom + 0.15) * 100) / 100);
                        setZoom(nextZoom);
                        pushHistory({ ...prev, zoom: nextZoom });
                      }}
                      className="p-1.5 rounded-lg text-slate-700 dark:text-neutral-200 hover:bg-white dark:hover:bg-neutral-700 transition-colors"
                      title="Phóng to ảnh"
                    >
                      <ZoomIn className="w-4 h-4" />
                    </button>
                  </div>

                  {/* Rotate & Flip Group */}
                  <div className="flex items-center gap-1 bg-slate-100 dark:bg-[#242428] p-1 rounded-xl border border-slate-200 dark:border-neutral-700">
                    <button
                      type="button"
                      onClick={() => {
                        const prev = latestStateRef.current;
                        const nextRotation = (prev.rotation + 90) % 360;
                        setRotation(nextRotation);
                        pushHistory({ ...prev, rotation: nextRotation });
                      }}
                      className="p-1.5 rounded-lg text-slate-700 dark:text-neutral-200 hover:bg-white dark:hover:bg-neutral-700 transition-colors"
                      title="Xoay 90° theo chiều kim đồng hồ"
                    >
                      <RotateCw className="w-4 h-4" />
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        const prev = latestStateRef.current;
                        const nextFlipH = !prev.flipH;
                        setFlipH(nextFlipH);
                        pushHistory({ ...prev, flipH: nextFlipH });
                      }}
                      className={`p-1.5 rounded-lg transition-colors ${
                        flipH
                          ? "bg-indigo-600 text-white"
                          : "text-slate-700 dark:text-neutral-200 hover:bg-white dark:hover:bg-neutral-700"
                      }`}
                      title="Lật ngang"
                    >
                      <FlipHorizontal2 className="w-4 h-4" />
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        const prev = latestStateRef.current;
                        const nextFlipV = !prev.flipV;
                        setFlipV(nextFlipV);
                        pushHistory({ ...prev, flipV: nextFlipV });
                      }}
                      className={`p-1.5 rounded-lg transition-colors ${
                        flipV
                          ? "bg-indigo-600 text-white"
                          : "text-slate-700 dark:text-neutral-200 hover:bg-white dark:hover:bg-neutral-700"
                      }`}
                      title="Lật dọc"
                    >
                      <FlipVertical2 className="w-4 h-4" />
                    </button>
                  </div>

                  {/* Reset Button */}
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={handleReset}
                    className="h-9 px-3 rounded-xl text-xs font-semibold border-slate-200 dark:border-neutral-700 flex items-center gap-1.5"
                  >
                    <RotateCcw className="w-3.5 h-3.5" />
                    Đặt lại
                  </Button>
                </div>
              </div>

              {/* RIGHT: LIVE PREVIEW & PRESETS PANEL */}
              <div className="w-full md:w-[196px] shrink-0 flex flex-col gap-4">
                {/* Main Preview Card (Matching Image 2 "Xem trước") */}
                <div className="p-3.5 rounded-2xl bg-slate-50 dark:bg-[#202025] border border-slate-200 dark:border-neutral-800 flex flex-col items-center gap-2.5">
                  <span className="text-xs font-bold text-slate-700 dark:text-neutral-200">
                    Xem trước
                  </span>
                  <div className="w-[152px] h-[152px] rounded-xl border border-slate-200 dark:border-neutral-700 bg-white flex items-center justify-center overflow-hidden shadow-sm">
                    <canvas ref={previewCanvasRef} className="block" />
                  </div>
                  <div className="flex items-center justify-between w-full text-[11px] text-slate-500 dark:text-neutral-400 pt-1 border-t border-slate-200/70 dark:border-neutral-700/70">
                    <span>Thu phóng: {Math.round(zoom * 100)}%</span>
                    <span>Xoay: {rotation}°</span>
                  </div>
                </div>

                {/* Mini Table Thumbnail Preview */}
                <div className="p-3 rounded-2xl bg-slate-50 dark:bg-[#202025] border border-slate-200 dark:border-neutral-800 flex items-center gap-3">
                  <div className="w-[58px] h-[58px] rounded-xl border border-slate-200 dark:border-neutral-700 bg-white overflow-hidden flex items-center justify-center shrink-0 shadow-sm">
                    <canvas ref={miniPreviewCanvasRef} className="block" />
                  </div>
                  <div className="min-w-0">
                    <div className="text-[11px] font-bold text-slate-800 dark:text-neutral-200">
                      Hiển thị bảng
                    </div>
                    <div className="text-[10px] text-slate-500 dark:text-neutral-400 leading-tight mt-0.5">
                      Ảnh thực tế trong danh sách sản phẩm
                    </div>
                  </div>
                </div>

                {/* Aspect Ratio Presets */}
                <div className="space-y-1.5">
                  <span className="text-[11px] font-semibold text-slate-600 dark:text-neutral-400 block">
                    Tỷ lệ khung cắt
                  </span>
                  <div className="grid grid-cols-2 gap-1.5">
                    {(
                      [
                        { key: "1:1", label: "1:1 Vuông" },
                        { key: "free", label: "Tự do" },
                        { key: "4:3", label: "4:3 Ngang" },
                        { key: "3:4", label: "3:4 Dọc" },
                      ] as const
                    ).map((opt) => (
                      <button
                        key={opt.key}
                        type="button"
                        onClick={() => handleSelectAspectPreset(opt.key)}
                        className={`px-2 py-1.5 rounded-lg text-[11px] font-semibold border transition-all ${
                          aspectPreset === opt.key
                            ? "bg-indigo-600 text-white border-indigo-600 shadow-sm"
                            : "bg-white dark:bg-[#242428] text-slate-600 dark:text-neutral-300 border-slate-200 dark:border-neutral-700 hover:border-indigo-400"
                        }`}
                      >
                        {opt.label}
                      </button>
                    ))}
                  </div>
                </div>

                {/* Quick Swap Photo from Device */}
                <div>
                  <input
                    ref={fileReplaceInputRef}
                    type="file"
                    accept="image/*"
                    className="hidden"
                    onChange={handlePickReplacementFile}
                  />
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={() => fileReplaceInputRef.current?.click()}
                    className="w-full h-8 rounded-xl text-[11px] font-semibold border-dashed border-slate-300 dark:border-neutral-700 flex items-center justify-center gap-1.5"
                  >
                    <Upload className="w-3.5 h-3.5" />
                    Chọn ảnh khác từ máy
                  </Button>
                </div>
              </div>
            </div>
          </div>

          {/* Footer */}
          <div className="px-5 py-3.5 border-t border-slate-200 dark:border-neutral-800 bg-slate-50/70 dark:bg-[#202025] flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-1.5 text-[11px] text-slate-500 dark:text-neutral-400">
              <Move className="w-3.5 h-3.5 text-indigo-500 shrink-0" />
              <span>
                {isFullFrame
                  ? "Kéo ảnh để căn chỉnh • Kéo góc xanh để cắt • Cuộn chuột để zoom"
                  : "Kéo khung xanh để chọn vùng • Kéo vùng tối để dịch ảnh"}
              </span>
            </div>

            <div className="flex items-center gap-2 ml-auto">
              <Button
                type="button"
                variant="outline"
                size="sm"
                disabled={isSaving}
                onClick={onClose}
                className="rounded-xl h-9 px-4 text-xs font-semibold"
              >
                Đóng
              </Button>
              <Button
                type="button"
                size="sm"
                disabled={isSaving || !loadedImg}
                onClick={handleSave}
                className="bg-indigo-600 hover:bg-indigo-700 text-white rounded-xl h-9 px-5 text-xs font-bold shadow-sm shadow-indigo-500/25 flex items-center gap-1.5"
              >
                {isSaving ? (
                  <>
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                    Đang lưu...
                  </>
                ) : (
                  <>
                    <Check className="w-3.5 h-3.5" />
                    Lưu ảnh
                  </>
                )}
              </Button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
