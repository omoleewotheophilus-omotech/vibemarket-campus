"use client";
export async function api<T = any>(path: string, options: RequestInit = {}): Promise<T> {
  const res = await fetch(path, { ...options, headers: { "Content-Type": "application/json", ...(options.headers || {}) } });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.error || "Something went wrong. Please try again.");
  return data as T;
}

/** Compress/resize an image file to a JPEG data URL (max dimension, quality). */
export function compressImage(file: File, maxDim = 1000, quality = 0.82): Promise<string> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    const url = URL.createObjectURL(file);
    img.onload = () => {
      URL.revokeObjectURL(url);
      const scale = Math.min(1, maxDim / Math.max(img.width, img.height));
      const canvas = document.createElement("canvas");
      canvas.width = Math.round(img.width * scale);
      canvas.height = Math.round(img.height * scale);
      canvas.getContext("2d")!.drawImage(img, 0, 0, canvas.width, canvas.height);
      resolve(canvas.toDataURL("image/jpeg", quality));
    };
    img.onerror = () => { URL.revokeObjectURL(url); reject(new Error("Could not read that image.")); };
    img.src = url;
  });
}
export const inputCls = "h-11 w-full rounded-md border border-[#c5c6c9] bg-white px-3 text-base sm:text-[15px] text-ink placeholder:text-muted outline-none transition focus:border-brand-600 focus:ring-2 focus:ring-brand-100";
export const labelCls = "mb-1.5 block text-sm font-semibold text-ink";
export const btnPrimary = "inline-flex min-h-[44px] items-center justify-center gap-2 rounded-md bg-brand-600 px-5 py-2.5 text-[15px] font-semibold text-white transition hover:bg-brand-700 disabled:opacity-50";
export const btnGhost = "inline-flex min-h-[44px] items-center justify-center gap-2 rounded-md border border-[#c5c6c9] bg-white px-5 py-2.5 text-[15px] font-semibold text-ink transition hover:border-ink disabled:opacity-50";
