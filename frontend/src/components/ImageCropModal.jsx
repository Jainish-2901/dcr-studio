import React, { useEffect, useRef, useState } from 'react';
import toast from 'react-hot-toast';
import { Crop, RotateCcw, Sparkles, ZoomIn } from 'lucide-react';
import Modal from './Modal';

// Output resolution for crisp 3:4 portrait quality (no quality compromise)
const OUTPUT_W = 900;
const OUTPUT_H = 1200; // exact 3:4 ratio
const PREVIEW_W = 270;
const PREVIEW_H = 360; // exact 3:4 preview box

// Downscale oversized camera photos before WASM BG removal -> 4x-8x faster with crisp 3:4 edges
async function downscaleForBgRemoval(file, maxSide = 1024) {
  return new Promise((resolve) => {
    const img = new Image();
    const url = URL.createObjectURL(file);
    img.onload = () => {
      URL.revokeObjectURL(url);
      const { naturalWidth: w, naturalHeight: h } = img;
      if (Math.max(w, h) <= maxSide) {
        resolve(file);
        return;
      }
      const scale = maxSide / Math.max(w, h);
      const c = document.createElement('canvas');
      c.width = Math.round(w * scale);
      c.height = Math.round(h * scale);
      const ctx = c.getContext('2d');
      ctx.imageSmoothingEnabled = true;
      ctx.imageSmoothingQuality = 'high';
      ctx.drawImage(img, 0, 0, c.width, c.height);
      c.toBlob(
        (blob) => {
          if (!blob) return resolve(file);
          resolve(new File([blob], 'scaled.png', { type: 'image/png' }));
        },
        'image/png'
      );
    };
    img.onerror = () => {
      URL.revokeObjectURL(url);
      resolve(file);
    };
    img.src = url;
  });
}

export default function ImageCropModal({ open, file, onCancel, onConfirm }) {
  const [imgSrc, setImgSrc] = useState('');
  const [imgEl, setImgEl] = useState(null);
  const [activeFile, setActiveFile] = useState(null);
  const [bgRemoved, setBgRemoved] = useState(false);
  const [removingBg, setRemovingBg] = useState(false);
  const [bgProgress, setBgProgress] = useState(0);
  const [zoom, setZoom] = useState(1);
  const [offset, setOffset] = useState({ x: 0, y: 0 });
  const [busy, setBusy] = useState(false);

  const dragRef = useRef({ active: false, startX: 0, startY: 0, origX: 0, origY: 0 });
  const objectUrlRef = useRef('');

  const loadSourceFile = (sourceFile, isCutout = false) => {
    if (objectUrlRef.current) URL.revokeObjectURL(objectUrlRef.current);
    const url = URL.createObjectURL(sourceFile);
    objectUrlRef.current = url;
    setActiveFile(sourceFile);
    setBgRemoved(isCutout);
    setImgSrc(url);
    setZoom(1);
    setOffset({ x: 0, y: 0 });

    const img = new Image();
    img.onload = () => setImgEl(img);
    img.src = url;
  };

  useEffect(() => {
    if (!file || !open) {
      if (objectUrlRef.current) {
        URL.revokeObjectURL(objectUrlRef.current);
        objectUrlRef.current = '';
      }
      setImgSrc('');
      setImgEl(null);
      setActiveFile(null);
      setBgRemoved(false);
      setBgProgress(0);
      return;
    }
    loadSourceFile(file, false);
    // Warm up lazy BG-removal module in background while user positions crop
    import('@imgly/background-removal').catch(() => {});

    return () => {
      if (objectUrlRef.current) {
        URL.revokeObjectURL(objectUrlRef.current);
        objectUrlRef.current = '';
      }
    };
  }, [file, open]);

  // Client-side browser AI background removal -> clean transparent PNG Blob (zero server RAM!)
  const handleRemoveBackground = async () => {
    if (!activeFile) return;
    setRemovingBg(true);
    setBgProgress(5);
    try {
      const [{ removeBackground }, preparedFile] = await Promise.all([
        import('@imgly/background-removal'),
        downscaleForBgRemoval(activeFile, 1024),
      ]);
      const resultBlob = await removeBackground(preparedFile, {
        // isnet_quint8: quantized 8-bit model — ~3x smaller & ~2x faster than fp16
        model: 'isnet_quint8',
        output: {
          format: 'image/png',
          quality: 1.0,
        },
        progress: (_key, current, total) => {
          if (total > 0) {
            setBgProgress(Math.min(99, Math.round((current / total) * 100)));
          }
        },
      });
      const pngFile = new File([resultBlob], `guest-cutout-${Date.now()}.png`, {
        type: 'image/png',
      });
      loadSourceFile(pngFile, true);
      toast.success('Background removed! Clean transparent PNG ready.');
    } catch (err) {
      toast.error(err?.message || 'Background removal failed. Please try another photo.');
    } finally {
      setRemovingBg(false);
      setBgProgress(0);
    }
  };

  // Compute base cover scale so image always fills 3:4 frame cleanly
  const getBaseScale = () => {
    if (!imgEl) return 1;
    if (bgRemoved) {
      // Fit cutout cleanly so head/shoulders are never cropped
      return Math.min(PREVIEW_W / imgEl.naturalWidth, PREVIEW_H / imgEl.naturalHeight);
    }
    return Math.max(PREVIEW_W / imgEl.naturalWidth, PREVIEW_H / imgEl.naturalHeight);
  };

  const clampOffset = (nextX, nextY, nextZoom) => {
    if (!imgEl) return { x: 0, y: 0 };
    if (bgRemoved) {
      return {
        x: Math.max(-140, Math.min(140, nextX)),
        y: Math.max(-140, Math.min(140, nextY)),
      };
    }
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
    if (!imgEl || !activeFile) return;
    setBusy(true);
    try {
      const canvas = document.createElement('canvas');
      canvas.width = OUTPUT_W;
      canvas.height = OUTPUT_H;
      const ctx = canvas.getContext('2d');
      ctx.imageSmoothingEnabled = true;
      ctx.imageSmoothingQuality = 'high';

      const ratio = OUTPUT_W / PREVIEW_W;
      const totalScale = getBaseScale() * zoom * ratio;
      const drawW = imgEl.naturalWidth * totalScale;
      const drawH = imgEl.naturalHeight * totalScale;
      const drawX = (OUTPUT_W - drawW) / 2 + offset.x * ratio;
      const drawY = (OUTPUT_H - drawH) / 2 + offset.y * ratio;

      const isPng =
        bgRemoved ||
        activeFile.type === 'image/png' ||
        activeFile.name.toLowerCase().endsWith('.png');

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

      const croppedFile = new File([blob], `guest-3x4-${Date.now()}.${ext}`, { type: mime });
      await onConfirm(croppedFile);
    } finally {
      setBusy(false);
    }
  };

  const baseScale = getBaseScale();
  const displayW = imgEl ? imgEl.naturalWidth * baseScale * zoom : PREVIEW_W;
  const displayH = imgEl ? imgEl.naturalHeight * baseScale * zoom : PREVIEW_H;

  return (
    <Modal open={open} title="Crop & Remove BG (3:4 PNG)" onClose={onCancel} maxWidth="max-w-md">
      <div className="space-y-4 flex flex-col items-center">
        <p className="text-xs text-amber-100/70 text-center">
          Click <strong>Remove BG (PNG)</strong> to cut out the person right in your browser (Blob → crisp transparent PNG).
        </p>

        {/* Remove Background Action Bar */}
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={handleRemoveBackground}
            disabled={removingBg || busy || !activeFile}
            className="btn-gold text-xs py-2 px-3.5"
          >
            <Sparkles className={`w-3.5 h-3.5 ${removingBg ? 'animate-spin' : ''}`} />
            {removingBg ? `Removing BG... ${bgProgress}%` : bgRemoved ? 'Re-run Remove BG' : 'Remove BG (PNG)'}
          </button>
          {bgRemoved && file && (
            <button
              type="button"
              onClick={() => loadSourceFile(file, false)}
              className="btn-outline text-xs py-2 px-3"
            >
              Original
            </button>
          )}
        </div>

        {/* 3:4 Crop Viewport with checkerboard background for transparent PNG preview */}
        <div
          onPointerDown={handlePointerDown}
          onPointerMove={handlePointerMove}
          onPointerUp={handlePointerUp}
          onPointerCancel={handlePointerUp}
          className="relative overflow-hidden rounded-xl border-2 border-gold-400/70 shadow-2xl cursor-grab active:cursor-grabbing select-none touch-none"
          style={{
            width: PREVIEW_W,
            height: PREVIEW_H,
            backgroundColor: '#1a0509',
            backgroundImage:
              'linear-gradient(45deg, rgba(255,255,255,0.08) 25%, transparent 25%), linear-gradient(-45deg, rgba(255,255,255,0.08) 25%, transparent 25%), linear-gradient(45deg, transparent 75%, rgba(255,255,255,0.08) 75%), linear-gradient(-45deg, transparent 75%, rgba(255,255,255,0.08) 75%)',
            backgroundSize: '20px 20px',
            backgroundPosition: '0 0, 0 10px, 10px -10px, -10px 0px',
          }}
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
        </div>

        {/* Zoom Slider */}
        <div className="w-full max-w-[270px] flex items-center gap-3">
          <ZoomIn className="w-4 h-4 text-gold-300 shrink-0" />
          <input
            type="range"
            min={bgRemoved ? 0.6 : 1}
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
          <button
            type="button"
            onClick={handleApplyCrop}
            disabled={busy || removingBg || !imgEl}
            className="btn-gold text-xs"
          >
            <Crop className="w-3.5 h-3.5" />
            {busy ? 'Uploading HD...' : bgRemoved ? 'Upload Transparent PNG' : 'Crop & Upload 3:4'}
          </button>
        </div>
      </div>
    </Modal>
  );
}
