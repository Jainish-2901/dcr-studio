import React, { useEffect, useRef, useState } from 'react';
import { Crop, RotateCcw, ZoomIn } from 'lucide-react';
import Modal from './Modal';

// Output resolution for crisp 3:4 portrait quality (no quality compromise)
const OUTPUT_W = 900;
const OUTPUT_H = 1200; // exact 3:4 ratio
const PREVIEW_W = 270;
const PREVIEW_H = 360; // exact 3:4 preview box

export default function ImageCropModal({ open, file, onCancel, onConfirm }) {
  const [imgSrc, setImgSrc] = useState('');
  const [imgEl, setImgEl] = useState(null);
  const [zoom, setZoom] = useState(1);
  const [offset, setOffset] = useState({ x: 0, y: 0 });
  const [busy, setBusy] = useState(false);

  const dragRef = useRef({ active: false, startX: 0, startY: 0, origX: 0, origY: 0 });

  useEffect(() => {
    if (!file || !open) {
      setImgSrc('');
      setImgEl(null);
      return;
    }
    const url = URL.createObjectURL(file);
    setImgSrc(url);
    setZoom(1);
    setOffset({ x: 0, y: 0 });

    const img = new Image();
    img.onload = () => setImgEl(img);
    img.src = url;

    return () => URL.revokeObjectURL(url);
  }, [file, open]);

  // Compute base cover scale so image always fills 3:4 frame completely
  const getBaseScale = () => {
    if (!imgEl) return 1;
    return Math.max(PREVIEW_W / imgEl.naturalWidth, PREVIEW_H / imgEl.naturalHeight);
  };

  const clampOffset = (nextX, nextY, nextZoom) => {
    if (!imgEl) return { x: 0, y: 0 };
    const totalScale = getBaseScale() * nextZoom;
    const dispW = imgEl.naturalWidth * totalScale;
    const dispH = imgEl.naturalHeight * totalScale;
    const maxX = Math.max(0, (dispW - PREVIEW_W) / 2);
    const maxY = Math.max(0, (dispH - PREVIEW_H) / 2);
    return {
      x: Math.max(-maxX, Math.min(maxX, nextX)),
      y: Math.max(-maxY, Math.min(maxY, nextY)),
    };
  };

  const handlePointerDown = (e) => {
    e.currentTarget.setPointerCapture?.(e.pointerId);
    dragRef.current = {
      active: true,
      startX: e.clientX,
      startY: e.clientY,
      origX: offset.x,
      origY: offset.y,
    };
  };

  const handlePointerMove = (e) => {
    if (!dragRef.current.active) return;
    const dx = e.clientX - dragRef.current.startX;
    const dy = e.clientY - dragRef.current.startY;
    setOffset(clampOffset(dragRef.current.origX + dx, dragRef.current.origY + dy, zoom));
  };

  const handlePointerUp = () => {
    dragRef.current.active = false;
  };

  const handleZoomChange = (val) => {
    const nextZoom = Number(val);
    setZoom(nextZoom);
    setOffset((prev) => clampOffset(prev.x, prev.y, nextZoom));
  };

  const handleApplyCrop = async () => {
    if (!imgEl || !file) return;
    setBusy(true);
    try {
      const canvas = document.createElement('canvas');
      canvas.width = OUTPUT_W;
      canvas.height = OUTPUT_H;
      const ctx = canvas.getContext('2d');
      ctx.imageSmoothingEnabled = true;
      ctx.imageSmoothingQuality = 'high';

      // Map preview coordinates to high-resolution 900x1200 output canvas
      const ratio = OUTPUT_W / PREVIEW_W;
      const totalScale = getBaseScale() * zoom * ratio;
      const drawW = imgEl.naturalWidth * totalScale;
      const drawH = imgEl.naturalHeight * totalScale;
      const drawX = (OUTPUT_W - drawW) / 2 + offset.x * ratio;
      const drawY = (OUTPUT_H - drawH) / 2 + offset.y * ratio;

      const isPng = file.type === 'image/png' || file.name.toLowerCase().endsWith('.png');
      if (isPng) {
        ctx.clearRect(0, 0, OUTPUT_W, OUTPUT_H);
      } else {
        ctx.fillStyle = '#140306';
        ctx.fillRect(0, 0, OUTPUT_W, OUTPUT_H);
      }
      ctx.drawImage(imgEl, drawX, drawY, drawW, drawH);

      const mime = isPng ? 'image/png' : 'image/jpeg';
      const ext = isPng ? 'png' : 'jpg';
      const quality = isPng ? undefined : 0.95;

      const blob = await new Promise((resolve) => canvas.toBlob(resolve, mime, quality));
      if (!blob) throw new Error('Could not export cropped image.');

      const croppedFile = new File(
        [blob],
        `guest-3x4-${Date.now()}.${ext}`,
        { type: mime }
      );
      await onConfirm(croppedFile);
    } finally {
      setBusy(false);
    }
  };

  const baseScale = getBaseScale();
  const displayW = imgEl ? imgEl.naturalWidth * baseScale * zoom : PREVIEW_W;
  const displayH = imgEl ? imgEl.naturalHeight * baseScale * zoom : PREVIEW_H;

  return (
    <Modal open={open} title="Crop Photo (3:4 Portrait HD)" onClose={onCancel} maxWidth="max-w-md">
      <div className="space-y-4 flex flex-col items-center">
        <p className="text-xs text-amber-100/70 text-center">
          Drag to adjust position and zoom. Exported in crisp <strong>900×1200 (3:4)</strong> HD quality.
        </p>

        {/* 3:4 Crop Viewport */}
        <div
          onPointerDown={handlePointerDown}
          onPointerMove={handlePointerMove}
          onPointerUp={handlePointerUp}
          onPointerCancel={handlePointerUp}
          className="relative overflow-hidden rounded-xl border-2 border-gold-400/70 bg-black/70 shadow-2xl cursor-grab active:cursor-grabbing select-none touch-none"
          style={{ width: PREVIEW_W, height: PREVIEW_H }}
        >
          {imgSrc && (
            <img
              src={imgSrc}
              alt="Crop preview"
              draggable={false}
              className="pointer-events-none max-w-none absolute left-1/2 top-1/2"
              style={{
                width: `${displayW}px`,
                height: `${displayH}px`,
                transform: `translate(calc(-50% + ${offset.x}px), calc(-50% + ${offset.y}px))`,
              }}
            />
          )}
          {/* Subtle rule-of-thirds grid */}
          <div className="pointer-events-none absolute inset-0 border border-white/25">
            <div className="absolute left-1/3 top-0 bottom-0 w-px bg-white/15" />
            <div className="absolute left-2/3 top-0 bottom-0 w-px bg-white/15" />
            <div className="absolute top-1/3 left-0 right-0 h-px bg-white/15" />
            <div className="absolute top-2/3 left-0 right-0 h-px bg-white/15" />
          </div>
        </div>

        {/* Zoom Slider */}
        <div className="w-full max-w-[270px] flex items-center gap-3">
          <ZoomIn className="w-4 h-4 text-gold-300 shrink-0" />
          <input
            type="range"
            min={1}
            max={3}
            step={0.02}
            value={zoom}
            onChange={(e) => handleZoomChange(e.target.value)}
            className="w-full accent-gold-400"
          />
          <button
            type="button"
            onClick={() => {
              setZoom(1);
              setOffset({ x: 0, y: 0 });
            }}
            title="Reset crop"
            className="p-1.5 rounded-lg text-gold-200 hover:bg-white/10"
          >
            <RotateCcw className="w-3.5 h-3.5" />
          </button>
        </div>

        <div className="flex w-full justify-end gap-2 pt-2 border-t border-gold-400/15">
          <button type="button" onClick={onCancel} className="btn-outline text-xs">
            Cancel
          </button>
          <button type="button" onClick={handleApplyCrop} disabled={busy || !imgEl} className="btn-gold text-xs">
            <Crop className="w-3.5 h-3.5" />
            {busy ? 'Uploading HD...' : 'Crop & Upload 3:4'}
          </button>
        </div>
      </div>
    </Modal>
  );
}
