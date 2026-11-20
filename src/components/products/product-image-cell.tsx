"use client";

import React from "react";
import {
  Image as ImageIcon,
  Camera,
  Crop,
  Trash2,
  ZoomIn,
  Loader2,
} from "lucide-react";

interface ProductImageCellProps {
  imageUrl: string | null;
  alt: string;
  size?: "md" | "sm"; // md = 58px (Products tab), sm = 50px (Inventory tab)
  canEdit: boolean;
  isBusy: boolean;
  onImageError?: () => void;
  onUploadFile: (file: File) => void;
  onOpenView: () => void;
  onOpenEdit: () => void;
  onDeleteImage: () => void;
}

export function ProductImageCell({
  imageUrl,
  alt,
  size = "md",
  canEdit,
  isBusy,
  onImageError,
  onUploadFile,
  onOpenView,
  onOpenEdit,
  onDeleteImage,
}: ProductImageCellProps) {
  const boxSizeClass = size === "md" ? "w-[58px] h-[58px]" : "w-[50px] h-[50px]";
  const actionBarHeight = size === "md" ? "h-[24px]" : "h-[22px]";
  const actionIconClass = size === "md" ? "w-3.5 h-3.5" : "w-3 h-3";

  // STATE 1: Image exists -> click upper area to zoom view, hover bottom dock for Edit & Trash
  if (imageUrl) {
    return (
      <div
        onClick={(e) => {
          e.stopPropagation();
          if (!isBusy) onOpenView();
        }}
        className={`relative group/img shrink-0 ${boxSizeClass} rounded-lg overflow-hidden isolate border border-slate-200 dark:border-neutral-700 shadow-sm bg-white dark:bg-[#202024] ring-0 hover:ring-2 hover:ring-indigo-500/70 transition-all cursor-zoom-in`}
        title="Click để phóng to xem ảnh"
      >
        <img
          src={imageUrl}
          alt={alt}
          onError={onImageError}
          className="w-full h-full object-cover"
        />

        {/* Busy / Uploading / Deleting overlay */}
        {isBusy ? (
          <div
            onClick={(e) => e.stopPropagation()}
            className="absolute inset-0 rounded-[7px] bg-slate-950/55 backdrop-blur-[1px] flex flex-col items-center justify-center text-white"
          >
            <Loader2 className="w-4 h-4 animate-spin text-indigo-300" />
          </div>
        ) : canEdit ? (
          <>
            {/* Top subtle zoom affordance on hover */}
            <div
              className={`absolute inset-x-0 top-0 ${
                size === "md" ? "bottom-[24px]" : "bottom-[22px]"
              } bg-gradient-to-b from-slate-950/25 to-transparent opacity-0 group-hover/img:opacity-100 transition-opacity duration-150 flex items-center justify-center pointer-events-none`}
            >
              <ZoomIn className="w-3.5 h-3.5 text-white drop-shadow-[0_1px_2px_rgba(0,0,0,0.6)]" />
            </div>

            {/* Bottom sleek ApexFlow-styled 50% translucent action dock: Edit/Crop & Trash */}
            <div
              onClick={(e) => e.stopPropagation()}
              className={`absolute inset-x-0 bottom-0 ${actionBarHeight} rounded-b-[7px] overflow-hidden bg-slate-900/50 dark:bg-black/50 backdrop-blur-[2px] border-t border-white/20 flex items-center divide-x divide-white/20 opacity-0 group-hover/img:opacity-100 transition-opacity duration-150`}
            >
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  onOpenEdit();
                }}
                className="flex-1 h-full rounded-bl-[7px] flex items-center justify-center text-white hover:bg-indigo-600/75 transition-colors cursor-pointer"
                title="Chỉnh sửa, phóng to & cắt xén ảnh"
                aria-label="Chỉnh sửa ảnh sản phẩm"
              >
                <Crop className={`${actionIconClass} drop-shadow-[0_1px_2px_rgba(0,0,0,0.65)]`} />
              </button>
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  onDeleteImage();
                }}
                className="flex-1 h-full rounded-br-[7px] flex items-center justify-center text-white hover:bg-rose-600/75 transition-colors cursor-pointer"
                title="Xóa ảnh để thêm ảnh khác"
                aria-label="Xóa ảnh sản phẩm"
              >
                <Trash2 className={`${actionIconClass} drop-shadow-[0_1px_2px_rgba(0,0,0,0.65)]`} />
              </button>
            </div>
          </>
        ) : (
          /* Read-only viewer hover zoom overlay */
          <div className="absolute inset-0 rounded-[7px] bg-slate-950/35 opacity-0 group-hover/img:opacity-100 transition-opacity duration-150 flex items-center justify-center pointer-events-none">
            <ZoomIn className="w-4 h-4 text-white drop-shadow" />
          </div>
        )}
      </div>
    );
  }

  // STATE 2: Empty image box -> click directly to choose & upload an image
  return (
    <div className={`relative group/img shrink-0 ${boxSizeClass}`}>
      <div
        className={`w-full h-full rounded-lg border border-dashed border-slate-300 dark:border-neutral-700 bg-slate-50 dark:bg-[#202024] flex flex-col items-center justify-center text-slate-400 dark:text-neutral-500 gap-0.5 transition-colors ${
          canEdit
            ? "group-hover/img:border-indigo-400 dark:group-hover/img:border-indigo-500 group-hover/img:bg-indigo-50/50 dark:group-hover/img:bg-indigo-950/30"
            : ""
        }`}
      >
        <ImageIcon className={size === "md" ? "h-5 w-5" : "h-4 w-4"} />
        <span className={size === "md" ? "text-[9px] font-bold uppercase" : "text-[8px] font-bold uppercase"}>
          Ảnh
        </span>
      </div>

      {canEdit && (
        <label
          onClick={(e) => e.stopPropagation()}
          className={`absolute inset-0 rounded-lg flex flex-col items-center justify-center cursor-pointer text-white transition-opacity duration-150 ${
            isBusy
              ? "opacity-100 bg-slate-950/60"
              : "opacity-0 group-hover/img:opacity-100 bg-indigo-600/85 dark:bg-indigo-600/85"
          }`}
          title="Click để thêm ảnh sản phẩm"
        >
          {isBusy ? (
            <Loader2 className="h-4 w-4 animate-spin" />
          ) : (
            <>
              <Camera className={size === "md" ? "h-4 w-4" : "h-3.5 w-3.5"} />
              <span className={size === "md" ? "text-[9px] font-semibold mt-0.5" : "text-[8px] font-semibold mt-0.5"}>
                Thêm ảnh
              </span>
            </>
          )}
          <input
            type="file"
            accept="image/*"
            disabled={isBusy}
            className="hidden"
            onChange={(e) => {
              const file = e.target.files?.[0];
              if (file) {
                onUploadFile(file);
              }
              e.target.value = "";
            }}
          />
        </label>
      )}
    </div>
  );
}
