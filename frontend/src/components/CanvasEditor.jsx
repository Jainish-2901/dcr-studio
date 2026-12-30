import React, { useEffect, useRef, useState } from 'react';
import Konva from 'konva';
import {
  Circle,
  Group,
  Image as KonvaImage,
  Layer,
  Path,
  Rect,
  Stage,
  Text as KonvaText,
  Transformer,
} from 'react-konva';

// Ensure razor-sharp retina/HiDPI rendering in the interactive preview
if (typeof window !== 'undefined') {
  Konva.pixelRatio = Math.max(window.devicePixelRatio || 2, 2);
}
import useImage from 'use-image';
import toast from 'react-hot-toast';
import {
  AlignCenter,
  ArrowDown,
  ArrowUp,
  Download,
  Eye,
  EyeOff,
  ImagePlus,
  Lock,
  Plus,
  Save,
  Send,
  Trash2,
  Type,
  Unlock,
} from 'lucide-react';
import { uploadImageToCloudinary } from '../lib/api';
import RangeControl from './RangeControl';
import {
  createExtraImageLayer,
  createExtraTextLayer,
  FONT_OPTIONS,
  FONT_WEIGHT_OPTIONS,
} from '../lib/gujarati';

function darkenHex(hex, factor = 0.55) {
  const clean = String(hex || '#2A060B').replace('#', '').trim();
  const full = clean.length === 3 ? clean.split('').map((c) => c + c).join('') : clean;
  if (full.length !== 6) return '#120204';
  const r = Math.max(0, Math.round(parseInt(full.slice(0, 2), 16) * factor));
  const g = Math.max(0, Math.round(parseInt(full.slice(2, 4), 16) * factor));
  const b = Math.max(0, Math.round(parseInt(full.slice(4, 6), 16) * factor));
  return `#${r.toString(16).padStart(2, '0')}${g.toString(16).padStart(2, '0')}${b.toString(16).padStart(2, '0')}`;
}

function hexToRgba(hex, alpha = 0.5) {
  const clean = String(hex || '#FFE8A8').replace('#', '').trim();
  const full = clean.length === 3 ? clean.split('').map((c) => c + c).join('') : clean;
  if (full.length !== 6) return `rgba(255, 232, 168, ${alpha})`;
  const r = parseInt(full.slice(0, 2), 16);
  const g = parseInt(full.slice(2, 4), 16);
  const b = parseInt(full.slice(4, 6), 16);
  return `rgba(${r}, ${g}, ${b}, ${alpha})`;
}

const CANVAS_W = 1080;
const CANVAS_H = 1920;

function CanvasImageNode({ layer, isSelected, onSelect, onChange }) {
  const [img] = useImage(layer.src || '', 'anonymous');
  const shapeRef = useRef(null);
  const trRef = useRef(null);

  useEffect(() => {
    if (isSelected && trRef.current && shapeRef.current && !layer.locked) {
      trRef.current.nodes([shapeRef.current]);
      trRef.current.getLayer()?.batchDraw();
    }
  }, [isSelected, layer.locked, layer.width, layer.height]);

  if (!layer.visible) return null;

  const w = Number(layer.width || 300);
  const h = Number(layer.height || w);

  return (
    <>
      {img ? (
        <Group
          ref={shapeRef}
          x={Number(layer.x || 0)}
          y={Number(layer.y || 0)}
          rotation={Number(layer.rotation || 0)}
          draggable={!layer.locked}
          onClick={onSelect}
          onTap={onSelect}
          onDragEnd={(e) =>
            onChange({ ...layer, x: Math.round(e.target.x()), y: Math.round(e.target.y()) })
          }
          onTransformEnd={() => {
            const node = shapeRef.current;
            if (!node) return;
            const scaleX = node.scaleX();
            const scaleY = node.scaleY();
            node.scaleX(1);
            node.scaleY(1);
            onChange({
              ...layer,
              x: Math.round(node.x()),
              y: Math.round(node.y()),
              width: Math.max(40, Math.round(w * scaleX)),
              height: Math.max(40, Math.round(h * scaleY)),
              rotation: Math.round(node.rotation()),
            });
          }}
        >
          {/* Boxed mode: put outer glow & border BEHIND image so face stays 100% razor-sharp! */}
          {!layer.cutoutMode && (Number(layer.strokeWidth || 0) > 0 || Number(layer.shadowBlur || 0) > 0) && (
            <Rect
              width={w}
              height={h}
              cornerRadius={Number(layer.cornerRadius || 0)}
              fill="rgba(0,0,0,0.01)"
              stroke={layer.stroke || '#FFF8E1'}
              strokeWidth={Number(layer.strokeWidth || 0)}
              shadowColor={layer.shadowColor || '#F5C451'}
              shadowBlur={Number(layer.shadowBlur || 0)}
              shadowOpacity={
                Number(layer.shadowBlur || 0) > 0
                  ? Math.min(1, Number(layer.shadowOpacity ?? 90) / 100)
                  : 0
              }
            />
          )}
          {/* Cutout mode: stacked contour highlight pass for strong, vibrant person glow! */}
          {layer.cutoutMode && Number(layer.shadowBlur || 0) > 0 && (
            <KonvaImage
              image={img}
              width={w}
              height={h}
              opacity={0.85}
              shadowColor={layer.shadowColor || '#F5C451'}
              shadowBlur={Number(layer.shadowBlur || 0)}
              shadowOpacity={Math.min(1, Number(layer.shadowOpacity ?? 95) / 100)}
              listening={false}
            />
          )}
          <KonvaImage
            image={img}
            width={w}
            height={h}
            cornerRadius={layer.cutoutMode ? 0 : Number(layer.cornerRadius || 0)}
            shadowColor={layer.cutoutMode ? layer.shadowColor || '#F5C451' : undefined}
            shadowBlur={layer.cutoutMode ? Math.min(Number(layer.shadowBlur || 0) * 0.65, 65) : 0}
            shadowOpacity={
              layer.cutoutMode && Number(layer.shadowBlur || 0) > 0
                ? Math.min(1, Number(layer.shadowOpacity ?? 95) / 100)
                : 0
            }
          />
        </Group>
      ) : (
        <Group
          ref={shapeRef}
          x={Number(layer.x || 0)}
          y={Number(layer.y || 0)}
          rotation={Number(layer.rotation || 0)}
          draggable={!layer.locked}
          onClick={onSelect}
          onTap={onSelect}
          onDragEnd={(e) =>
            onChange({ ...layer, x: Math.round(e.target.x()), y: Math.round(e.target.y()) })
          }
        >
          <Rect
            width={w}
            height={h}
            cornerRadius={Number(layer.cornerRadius || 0)}
            fill="rgba(245,196,81,0.12)"
            stroke={layer.stroke || '#F5C451'}
            strokeWidth={Number(layer.strokeWidth || 4)}
            dash={[12, 8]}
          />
          <KonvaText
            width={w}
            height={h}
            text={layer.role === 'guest_photo' ? 'Guest Photo' : 'Image'}
            fontSize={32}
            fill="#FFE08A"
            align="center"
            verticalAlign="middle"
          />
        </Group>
      )}
      {isSelected && !layer.locked && (
        <Transformer
          ref={trRef}
          rotateEnabled
          boundBoxFunc={(oldBox, newBox) => (newBox.width < 40 || newBox.height < 40 ? oldBox : newBox)}
        />
      )}
    </>
  );
}

function CanvasTextNode({ layer, isSelected, onSelect, onChange }) {
  const shapeRef = useRef(null);
  const trRef = useRef(null);

  useEffect(() => {
    if (isSelected && trRef.current && shapeRef.current && !layer.locked) {
      trRef.current.nodes([shapeRef.current]);
      trRef.current.getLayer()?.batchDraw();
    }
  }, [isSelected, layer.locked, layer.width, layer.fontSize, layer.text]);

  if (!layer.visible) return null;

  const weightVal = layer.fontWeight
    ? String(layer.fontWeight)
    : String(layer.fontStyle || '').toLowerCase().includes('bold')
    ? '700'
    : '500';
  const isItalic = String(layer.fontStyle || '').toLowerCase().includes('italic');
  const konvaFontStyle = isItalic ? `${weightVal} italic` : weightVal;
  const glowBlur = Number(layer.glowBlur || 0);
  const shadowBlur = Number(layer.shadowBlur || 0);

  return (
    <>
      <KonvaText
        ref={shapeRef}
        x={Number(layer.x || 0)}
        y={Number(layer.y || 0)}
        width={Number(layer.width || 600)}
        text={layer.text || ''}
        fontSize={Number(layer.fontSize || 42)}
        lineHeight={Number(layer.lineHeight || 1.35)}
        fontFamily={layer.role === 'badge_birthday' ? 'Lobster, Outfit, sans-serif' : layer.fontFamily || 'Noto Sans Gujarati'}
        fontStyle={konvaFontStyle}
        fill={layer.fill || '#FFFFFF'}
        stroke={Number(layer.strokeWidth || 0) > 0 ? layer.stroke || '#2A060B' : undefined}
        strokeWidth={Number(layer.strokeWidth || 0)}
        fillAfterStrokeEnabled
        shadowColor={glowBlur > 0 ? layer.glowColor || '#F5C451' : layer.shadowColor || 'rgba(0,0,0,0.7)'}
        shadowBlur={glowBlur > 0 ? glowBlur : shadowBlur}
        shadowOffset={glowBlur > 0 ? { x: 0, y: 0 } : { x: 0, y: 2 }}
        shadowOpacity={glowBlur > 0 || shadowBlur > 0 ? 0.92 : 0}
        align={layer.align || 'center'}
        wrap="word"
        rotation={Number(layer.rotation || 0)}
        draggable={!layer.locked}
        onClick={onSelect}
        onTap={onSelect}
        onDragEnd={(e) =>
          onChange({ ...layer, x: Math.round(e.target.x()), y: Math.round(e.target.y()) })
        }
        onTransformEnd={() => {
          const node = shapeRef.current;
          if (!node) return;
          const scaleX = node.scaleX();
          node.scaleX(1);
          node.scaleY(1);
          onChange({
            ...layer,
            x: Math.round(node.x()),
            y: Math.round(node.y()),
            width: Math.max(80, Math.round(node.width() * scaleX)),
            rotation: Math.round(node.rotation()),
          });
        }}
      />
      {isSelected && !layer.locked && (
        <Transformer
          ref={trRef}
          rotateEnabled
          enabledAnchors={['middle-left', 'middle-right']}
          boundBoxFunc={(oldBox, newBox) => (newBox.width < 80 ? oldBox : newBox)}
        />
      )}
    </>
  );
}

function HeaderAssetsPreview({ assets, theme, accent, onAssetsChange }) {
  const [logoImg] = useImage(assets?.logo_url || '/assets/dcr-logo.png', 'anonymous');
  const [murtiImg] = useImage(assets?.murti_url || '/assets/murti-2026.png', 'anonymous');

  const logoX = Number(assets?.logo_x ?? 44);
  const logoY = Number(assets?.logo_y ?? 36);
  const logoSize = Number(assets?.logo_size ?? 175);
  const headerY = Number(assets?.header_y ?? 48);
  const titleSize = Number(assets?.title_size ?? 72);

  const murtiScale = Number(assets?.murti_scale ?? 1);
  const murtiOffsetX = Number(assets?.murti_offset_x ?? 0);
  const murtiOffsetY = Number(assets?.murti_offset_y ?? 0);
  const glowColor = theme?.murti_glow_color || '#FFE8A8';
  const glowIntensity = Number(theme?.murti_glow_intensity ?? 55) / 100;
  const glowRadius = Number(theme?.murti_glow_radius ?? 460);

  // Independent Roshni Rays controls behind Ganpati Dada
  const raysEnabled = theme?.rays_enabled !== false;
  const raysColor = theme?.rays_color || glowColor;
  const raysIntensity = Number(theme?.rays_intensity ?? Math.round(glowIntensity * 100)) / 100;
  const raysCount = Math.max(4, Math.min(60, Number(theme?.rays_count ?? 24)));
  const raysLength = Number(theme?.rays_length ?? Math.round(glowRadius * 1.3));
  const raysWidth = Number(theme?.rays_width ?? 28);
  const raysRotation = Number(theme?.rays_rotation ?? 0);

  // Larger centered hero Ganpati Murti (top: 248, box height: 820, maxW: 880)
  let murtiW = 610 * murtiScale;
  let murtiH = 810 * murtiScale;
  if (murtiImg && murtiImg.width && murtiImg.height) {
    const ratio = murtiImg.width / murtiImg.height;
    murtiH = 805 * murtiScale;
    murtiW = murtiH * ratio;
    if (murtiW > 880 * murtiScale) {
      murtiW = 880 * murtiScale;
      murtiH = murtiW / ratio;
    }
  }
  const murtiX = (CANVAS_W - murtiW) / 2 + murtiOffsetX;
  const murtiY = 248 + (820 - murtiH) + murtiOffsetY;

  return (
    <Group>
      {/* Draggable Official Logo when onAssetsChange is available */}
      {logoImg ? (
        <KonvaImage
          image={logoImg}
          x={logoX}
          y={logoY}
          width={logoSize}
          height={logoSize}
          cornerRadius={Number(assets?.logo_radius ?? 0)}
          stroke={Number(assets?.logo_border_width ?? 0) > 0 ? assets?.logo_border_color || '#F5C451' : undefined}
          strokeWidth={Number(assets?.logo_border_width ?? 0)}
          shadowColor={assets?.logo_glow_color || '#F5C451'}
          shadowBlur={Number(assets?.logo_glow_blur ?? 14)}
          shadowOpacity={Number(assets?.logo_glow_blur ?? 14) > 0 ? 0.85 : 0}
          draggable={Boolean(onAssetsChange)}
          onDragEnd={(e) => {
            if (onAssetsChange) {
              onAssetsChange({
                ...assets,
                logo_x: Math.round(e.target.x()),
                logo_y: Math.round(e.target.y()),
              });
            }
          }}
        />
      ) : (
        <Group x={logoX} y={logoY}>
          <Rect width={logoSize} height={logoSize} cornerRadius={logoSize / 2} fill="rgba(0,0,0,0.28)" stroke={accent} strokeWidth={4} />
          <KonvaText width={logoSize} height={logoSize} text="ॐ" fontSize={68} fill={accent} align="center" verticalAlign="middle" />
        </Group>
      )}

      <Group y={headerY} listening={false}>
        <KonvaText
          x={235}
          y={0}
          width={795}
          text={assets?.title || 'ડબગરવાડ ચા રાજા'}
          fontSize={titleSize}
          fontStyle="bold"
          fontFamily="Anek Gujarati"
          fill="#FFF8E7"
          stroke="#2A060B"
          strokeWidth={2.5}
          fillAfterStrokeEnabled
          shadowColor="rgba(0,0,0,0.75)"
          shadowBlur={6}
          shadowOffset={{ x: 0, y: 3 }}
          align="center"
        />
        <KonvaText
          x={235}
          y={titleSize + 12}
          width={795}
          text={assets?.subtitle || 'શ્રી ડબગર યુવક મિત્ર મંડળ સાર્વજનિક ગણેશમહોત્સવ'}
          fontSize={25}
          fontStyle="bold"
          fontFamily="Noto Sans Gujarati"
          fill="#FFF8E7"
          align="center"
        />
        <KonvaText
          x={235}
          y={titleSize + 48}
          width={795}
          text={assets?.city || 'અમદાવાદ'}
          fontSize={34}
          fontStyle="bold"
          fontFamily="Anek Gujarati"
          fill="#FFF8E7"
          align="center"
        />
        {assets?.show_year_row !== false && (
          <KonvaText
            x={235}
            y={titleSize + 92}
            width={795}
            text={`સન: ${assets?.festival_year || '૨૦૨૬'}     વર્ષ: ${assets?.year_count || '૧૯ મું'}`}
            fontSize={36}
            fontStyle="bold"
            fontFamily="Anek Gujarati"
            fill="#FFF3D1"
            stroke="#1A0205"
            strokeWidth={2}
            fillAfterStrokeEnabled
            align="center"
          />
        )}
      </Group>

      {/* Radiant Halo + Independently Controllable Golden Roshni Rays — LOCKED to Ganpati Dada's center! */}
      {(glowIntensity > 0 || (raysEnabled && raysIntensity > 0)) && (
        <Group x={murtiX + murtiW / 2} y={murtiY + murtiH * 0.48} listening={false}>
          {glowIntensity > 0 && (
            <Circle
              x={0}
              y={0}
              radius={glowRadius * 1.22 * murtiScale}
              fillRadialGradientStartPoint={{ x: 0, y: 0 }}
              fillRadialGradientEndPoint={{ x: 0, y: 0 }}
              fillRadialGradientStartRadius={12}
              fillRadialGradientEndRadius={glowRadius * 1.22 * murtiScale}
              fillRadialGradientColorStops={[
                0,
                hexToRgba(glowColor, Math.min(1, glowIntensity * 1.35)),
                0.38,
                hexToRgba(glowColor, Math.min(0.68, glowIntensity * 0.78)),
                0.7,
                hexToRgba(glowColor, Math.min(0.28, glowIntensity * 0.34)),
                1,
                'rgba(0, 0, 0, 0)',
              ]}
            />
          )}
          {raysEnabled && raysIntensity > 0 && (
            <Group rotation={raysRotation}>
              {Array.from({ length: raysCount }).map((_, i) => {
                const angle = i * (360 / raysCount);
                const len = (i % 2 === 0 ? raysLength : raysLength * 0.78) * murtiScale;
                const halfW = (i % 2 === 0 ? raysWidth : Math.max(4, raysWidth * 0.58)) * murtiScale;
                return (
                  <Path
                    key={i}
                    data={`M0,0 L${len},-${halfW} L${len},${halfW} Z`}
                    rotation={angle}
                    fillLinearGradientStartPoint={{ x: 0, y: 0 }}
                    fillLinearGradientEndPoint={{ x: len, y: 0 }}
                    fillLinearGradientColorStops={[
                      0,
                      hexToRgba(raysColor, Math.min(1, raysIntensity * 0.95)),
                      0.52,
                      hexToRgba(raysColor, Math.min(0.6, raysIntensity * 0.48)),
                      1,
                      'rgba(0, 0, 0, 0)',
                    ]}
                  />
                );
              })}
            </Group>
          )}
        </Group>
      )}

      {/* Large Centered Hero Ganpati Dada Murti */}
      {murtiImg && (
        <KonvaImage
          image={murtiImg}
          x={murtiX}
          y={murtiY}
          width={murtiW}
          height={murtiH}
          shadowColor="#000000"
          shadowBlur={26}
        />
      )}
    </Group>
  );
}

export default function CanvasEditor({
  theme = {},
  assets = {},
  footer = {},
  layers = [],
  onLayersChange,
  onAssetsChange,
  onSave,
  onRenderAndSend,
  sideControls = null,
  saving = false,
  rendering = false,
  showSendTelegram = false,
  saveLabel = 'Save Layout',
}) {
  const stageRef = useRef(null);
  const containerRef = useRef(null);
  const [selectedId, setSelectedId] = useState(null);
  const [scale, setScale] = useState(0.32);
  const [uploadingImg, setUploadingImg] = useState(false);
  const [mobileDragEnabled, setMobileDragEnabled] = useState(false);

  const sortedLayers = [...layers].sort((a, b) => Number(a.zIndex || 0) - Number(b.zIndex || 0));
  const selectedLayer = layers.find((l) => l.id === selectedId) || null;
  const accent = theme.accent_color || '#F5C451';

  useEffect(() => {
    const updateScale = () => {
      if (!containerRef.current) return;
      const availW = containerRef.current.clientWidth - 24;
      const maxH = Math.min(window.innerHeight * 0.72, 680);
      const next = Math.min(availW / CANVAS_W, maxH / CANVAS_H, 0.42);
      setScale(Math.max(0.2, next));
    };
    updateScale();
    window.addEventListener('resize', updateScale);
    return () => window.removeEventListener('resize', updateScale);
  }, []);

  const updateLayer = (updated) => {
    onLayersChange(layers.map((l) => (l.id === updated.id ? updated : l)));
  };

  const addExtraText = () => {
    const layer = createExtraTextLayer(layers.length + 1);
    onLayersChange([...layers, layer]);
    setSelectedId(layer.id);
    toast.success('Added extra text layer');
  };

  const handleAddExtraImage = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploadingImg(true);
    try {
      const res = await uploadImageToCloudinary(file, 'templates');
      const layer = createExtraImageLayer(res.url, layers.length + 1);
      onLayersChange([...layers, layer]);
      setSelectedId(layer.id);
      toast.success('Extra image uploaded & added!');
    } catch (err) {
      toast.error(err.message || 'Image upload failed');
    } finally {
      setUploadingImg(false);
      e.target.value = '';
    }
  };

  const moveLayer = (id, dir) => {
    const ordered = [...layers].sort((a, b) => Number(a.zIndex || 0) - Number(b.zIndex || 0));
    const idx = ordered.findIndex((l) => l.id === id);
    if (idx === -1) return;
    const swapIdx = dir === 'up' ? idx + 1 : idx - 1;
    if (swapIdx < 0 || swapIdx >= ordered.length) return;
    [ordered[idx], ordered[swapIdx]] = [ordered[swapIdx], ordered[idx]];
    const reindexed = ordered.map((l, i) => ({ ...l, zIndex: (i + 1) * 5 }));
    onLayersChange(reindexed);
  };

  const deleteLayer = (id) => {
    onLayersChange(layers.filter((l) => l.id !== id));
    if (selectedId === id) setSelectedId(null);
  };

  const centerHorizontal = () => {
    if (!selectedLayer) return;
    const w = Number(selectedLayer.width || 300);
    updateLayer({ ...selectedLayer, x: Math.round((CANVAS_W - w) / 2) });
  };

  const captureExactPngDataUrl = () =>
    new Promise((resolve) => {
      const prevSelected = selectedId;
      setSelectedId(null);
      setTimeout(() => {
        try {
          if (!stageRef.current) {
            resolve(null);
            return;
          }
          const uri = stageRef.current.toDataURL({ pixelRatio: 1 / scale, mimeType: 'image/png' });
          resolve(uri);
        } catch {
          resolve(null);
        } finally {
          setSelectedId(prevSelected);
        }
      }, 90);
    });

  const handleDownloadPng = async () => {
    const uri = await captureExactPngDataUrl();
    if (!uri) {
      toast.error('Export failed (check CORS on external images).');
      return;
    }
    const link = document.createElement('a');
    link.download = `dcr-story-${Date.now()}.png`;
    link.href = uri;
    link.click();
    toast.success('Downloaded 1080×1920 PNG!');
  };

  const handleRenderClick = async () => {
    if (!onRenderAndSend) return;
    const exactDataUrl = await captureExactPngDataUrl();
    onRenderAndSend(exactDataUrl);
  };

  const socials = [];
  if (footer.show_youtube) socials.push('▶ YouTube');
  if (footer.show_instagram) socials.push('◎ Instagram');
  if (footer.show_facebook) socials.push('f Facebook');

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
      {/* Live 1080x1920 Canvas Stage — FIRST on Mobile, STICKY LEFT on Laptop */}
      <div className="lg:col-span-6 lg:sticky lg:top-6 flex flex-col items-center gap-3 w-full" ref={containerRef}>
        <div className="flex flex-wrap items-center justify-center gap-2 w-full">
          <button type="button" onClick={addExtraText} className="btn-outline text-xs py-2">
            <Type className="w-3.5 h-3.5" /> + Add Extra Text
          </button>
          <label className="btn-outline text-xs py-2 cursor-pointer">
            <ImagePlus className="w-3.5 h-3.5" />
            {uploadingImg ? 'Uploading...' : '+ Add Extra Image/Logo'}
            <input
              type="file"
              accept="image/jpeg,image/png,image/webp"
              className="hidden"
              onChange={handleAddExtraImage}
              disabled={uploadingImg}
            />
          </label>
          <button type="button" onClick={handleDownloadPng} className="btn-outline text-xs py-2">
            <Download className="w-3.5 h-3.5" /> Download PNG
          </button>
          <button
            type="button"
            onClick={() => setMobileDragEnabled((v) => !v)}
            className={`lg:hidden text-xs py-2 px-3 rounded-xl border font-semibold transition-all ${
              mobileDragEnabled
                ? 'bg-gold-400/25 border-gold-400 text-gold-200'
                : 'bg-black/35 border-gold-400/25 text-amber-100/80'
            }`}
          >
            {mobileDragEnabled ? '✋ Drag ON (Lock Scroll)' : '↕ Scroll Safe (Tap Layer)'}
          </button>
        </div>

        <div
          className={`rounded-2xl overflow-hidden border border-gold-400/35 shadow-2xl shadow-black/60 bg-black/50 ${
            mobileDragEnabled ? '' : 'konva-scroll-safe'
          }`}
          style={{ width: CANVAS_W * scale, height: CANVAS_H * scale }}
        >
          <Stage
            ref={stageRef}
            width={CANVAS_W * scale}
            height={CANVAS_H * scale}
            scaleX={scale}
            scaleY={scale}
            preventDefault={false}
            onMouseDown={(e) => {
              if (e.target === e.target.getStage()) setSelectedId(null);
            }}
            onTouchStart={(e) => {
              if (e.target === e.target.getStage()) setSelectedId(null);
            }}
          >
            {/* Background & Frame */}
            <Layer>
              {theme.mode === 'solid' ? (
                <Rect listening={false} width={CANVAS_W} height={CANVAS_H} fill={theme.primary_color || '#2A060B'} />
              ) : (
                <Rect
                  listening={false}
                  width={CANVAS_W}
                  height={CANVAS_H}
                  fillRadialGradientStartPoint={{ x: CANVAS_W / 2, y: CANVAS_H * 0.34 }}
                  fillRadialGradientEndPoint={{ x: CANVAS_W / 2, y: CANVAS_H * 0.34 }}
                  fillRadialGradientStartRadius={30}
                  fillRadialGradientEndRadius={1280}
                  fillRadialGradientColorStops={[
                    0,
                    theme.glow_color || '#7F1422',
                    0.55,
                    theme.primary_color || '#2A060B',
                    1,
                    darkenHex(theme.primary_color || '#2A060B', 0.48),
                  ]}
                />
              )}

              <HeaderAssetsPreview assets={assets} theme={theme} accent={accent} onAssetsChange={onAssetsChange} />

              {/* Auto-Positioned Footer (anchored snugly to bottom edge) */}
              {(() => {
                const showWebsite = Boolean(footer.show_website && footer.website_url?.trim());
                const showBhakt = Boolean(footer.show_bhakt_line && footer.bhakt_line_text?.trim());
                const iconItems = [];
                if (footer.show_live_badge) iconItems.push('live');
                if (footer.show_youtube) iconItems.push('yt');
                if (footer.show_instagram) iconItems.push('ig');
                if (footer.show_facebook) iconItems.push('fb');
                const hasIcons = iconItems.length > 0;
                const showHandle = Boolean(hasIcons && footer.social_handle?.trim());

                let cursorY = 1886 + Number(footer.footer_offset_y ?? 0);
                const bhaktSize = Number(footer.bhakt_font_size ?? 26);
                const handleSize = Number(footer.handle_font_size ?? 28);
                const websiteY = showWebsite ? (cursorY -= 32) : null;
                if (showWebsite) cursorY -= 12;

                const handleY = showHandle ? (cursorY -= 34) : null;
                if (showHandle) cursorY -= 14;

                const iconY = hasIcons ? (cursorY -= 44) : null;
                const dividerY = hasIcons ? (cursorY -= 16) : null;
                if (hasIcons) cursorY -= 18;

                const bhaktLines = showBhakt ? footer.bhakt_line_text.split('\n').length : 0;
                const bhaktY = showBhakt ? (cursorY -= bhaktLines * 36) : null;

                const gap = 86;
                const liveExtra = footer.show_live_badge ? 56 : 0;
                const totalW = hasIcons ? (iconItems.length - 1) * gap + 48 + liveExtra : 0;
                let cursorX = (CANVAS_W - totalW) / 2;

                return (
                  <>
                    {showBhakt && (
                      <KonvaText
                        x={60}
                        y={bhaktY}
                        width={960}
                        text={footer.bhakt_line_text}
                        fontSize={bhaktSize}
                        fontStyle="bold"
                        lineHeight={1.35}
                        fontFamily="Noto Sans Gujarati"
                        fill="#FFF3CD"
                        align="center"
                      />
                    )}
                    {hasIcons && (
                      <>
                        <Rect x={90} y={dividerY} width={900} height={2} fill={`${accent}aa`} />
                        {iconItems.map((kind, idx) => {
                          const x = cursorX;
                          const isLive = kind === 'live';
                          const stepW = isLive ? 124 : 52;
                          cursorX += stepW + 34;

                          return (
                            <Group key={kind} x={x} y={iconY}>
                              {kind === 'live' && (
                                <>
                                  <KonvaText x={0} y={6} text="LIVE" fontSize={30} fontStyle="bold" fontFamily="Outfit" fill="#FFFFFF" />
                                  <Circle x={94} y={21} radius={11} fill="#FF1E1E" shadowColor="#FF1E1E" shadowBlur={8} />
                                </>
                              )}
                              {kind === 'yt' && (
                                <>
                                  <Rect x={0} y={2} width={54} height={38} cornerRadius={10} fill="#FF0000" />
                                  <Path x={21} y={11} data="M0,0 L16,10 L0,20 Z" fill="#FFFFFF" />
                                </>
                              )}
                              {kind === 'ig' && (
                                <>
                                  <Rect
                                    x={2}
                                    y={0}
                                    width={42}
                                    height={42}
                                    cornerRadius={11}
                                    fillLinearGradientStartPoint={{ x: 0, y: 42 }}
                                    fillLinearGradientEndPoint={{ x: 42, y: 0 }}
                                    fillLinearGradientColorStops={[0, '#FEDA75', 0.45, '#D62976', 1, '#4F5BD5']}
                                  />
                                  <Circle x={23} y={21} radius={10} stroke="#FFFFFF" strokeWidth={3.5} />
                                  <Circle x={34} y={10} radius={2.6} fill="#FFFFFF" />
                                </>
                              )}
                              {kind === 'fb' && (
                                <>
                                  <Circle x={22} y={21} radius={21} fill="#1877F2" />
                                  <KonvaText x={2} y={3} width={40} height={38} text="f" fontSize={38} fontStyle="bold" fontFamily="Outfit" fill="#FFFFFF" align="center" />
                                </>
                              )}
                              {idx < iconItems.length - 1 && (
                                <Rect x={stepW + 16} y={4} width={2} height={34} fill="rgba(255,248,225,0.65)" />
                              )}
                            </Group>
                          );
                        })}
                      </>
                    )}
                    {showHandle && (
                      <KonvaText
                        x={60}
                        y={handleY}
                        width={960}
                        text={footer.social_handle}
                        fontSize={handleSize}
                        fontStyle="bold"
                        fontFamily="Outfit"
                        fill="#FFFFFF"
                        align="center"
                      />
                    )}
                    {showWebsite && (
                      <KonvaText
                        x={60}
                        y={websiteY}
                        width={960}
                        text={footer.website_url}
                        fontSize={25}
                        fontStyle="bold"
                        fontFamily="Outfit"
                        fill="#FFF8E1"
                        align="center"
                      />
                    )}
                  </>
                );
              })()}
            </Layer>

            {/* Editable Layers */}
            <Layer>
              {sortedLayers.map((layer) =>
                layer.type === 'text' ? (
                  <CanvasTextNode
                    key={layer.id}
                    layer={layer}
                    isSelected={layer.id === selectedId}
                    onSelect={() => setSelectedId(layer.id)}
                    onChange={updateLayer}
                  />
                ) : (
                  <CanvasImageNode
                    key={layer.id}
                    layer={layer}
                    isSelected={layer.id === selectedId}
                    onSelect={() => setSelectedId(layer.id)}
                    onChange={updateLayer}
                  />
                )
              )}
            </Layer>
          </Stage>
        </div>

        {/* Save / Render Actions */}
        <div className="flex flex-wrap items-center justify-center gap-2.5 w-full mt-1">
          {onSave && (
            <button type="button" onClick={onSave} disabled={saving} className="btn-outline">
              <Save className="w-4 h-4" />
              {saving ? 'Saving...' : saveLabel}
            </button>
          )}
          {onRenderAndSend && (
            <button type="button" onClick={handleRenderClick} disabled={rendering} className="btn-gold">
              {showSendTelegram ? <Send className="w-4 h-4" /> : <Plus className="w-4 h-4" />}
              {rendering
                ? 'Rendering HD PNG...'
                : showSendTelegram
                ? 'Generate & Send HD PNG'
                : 'Save & Generate HD PNG'}
            </button>
          )}
        </div>
      </div>

      {/* Right Column on Laptop / Directly Below Poster on Mobile */}
      <div className="lg:col-span-6 space-y-4 w-full">
        {sideControls}
        {/* Properties Inspector */}
        <div className="glass-panel p-4 space-y-3">
          <div className="flex items-center justify-between">
            <h3 className="font-display font-bold text-sm text-gold-200">
              {selectedLayer ? `Edit Layer (${selectedLayer.type})` : 'Select a Layer on Canvas'}
            </h3>
            {selectedLayer && (
              <button
                type="button"
                onClick={centerHorizontal}
                className="text-xs text-gold-300 hover:underline flex items-center gap-1"
              >
                <AlignCenter className="w-3.5 h-3.5" /> Center
              </button>
            )}
          </div>

          {selectedLayer?.type === 'text' && (
            <div className="space-y-3">
              <div>
                <label className="label-text">Gujarati Text</label>
                <textarea
                  rows={3}
                  value={selectedLayer.text || ''}
                  onChange={(e) => updateLayer({ ...selectedLayer, text: e.target.value })}
                  className="input-field text-sm"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="label-text">Font Family</label>
                  <select
                    value={selectedLayer.fontFamily || 'Noto Sans Gujarati'}
                    onChange={(e) => updateLayer({ ...selectedLayer, fontFamily: e.target.value })}
                    className="input-field text-xs"
                  >
                    {FONT_OPTIONS.map((f) => (
                      <option key={f} value={f} className="bg-maroon-900">
                        {f}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="label-text">Thickness (Weight)</label>
                  <select
                    value={selectedLayer.fontWeight || 700}
                    onChange={(e) => updateLayer({ ...selectedLayer, fontWeight: Number(e.target.value) })}
                    className="input-field text-xs"
                  >
                    {FONT_WEIGHT_OPTIONS.map((opt) => (
                      <option key={opt.value} value={opt.value} className="bg-maroon-900">
                        {opt.label}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                <div>
                  <label className="label-text">Align</label>
                  <select
                    value={selectedLayer.align || 'center'}
                    onChange={(e) => updateLayer({ ...selectedLayer, align: e.target.value })}
                    className="input-field text-xs"
                  >
                    <option value="left" className="bg-maroon-900">Left</option>
                    <option value="center" className="bg-maroon-900">Center</option>
                    <option value="right" className="bg-maroon-900">Right</option>
                  </select>
                </div>
                <div>
                  <label className="label-text">Size</label>
                  <input
                    type="number"
                    min={14}
                    max={160}
                    value={selectedLayer.fontSize || 42}
                    onChange={(e) => updateLayer({ ...selectedLayer, fontSize: Number(e.target.value) })}
                    className="input-field text-xs"
                  />
                </div>
                <div>
                  <label className="label-text">Line H</label>
                  <input
                    type="number"
                    step={0.05}
                    min={0.9}
                    max={2.4}
                    value={selectedLayer.lineHeight || 1.35}
                    onChange={(e) => updateLayer({ ...selectedLayer, lineHeight: Number(e.target.value) })}
                    className="input-field text-xs"
                  />
                </div>
                <div>
                  <label className="label-text">Border W</label>
                  <input
                    type="number"
                    min={0}
                    max={20}
                    value={selectedLayer.strokeWidth || 0}
                    onChange={(e) => updateLayer({ ...selectedLayer, strokeWidth: Number(e.target.value) })}
                    className="input-field text-xs"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                <div>
                  <label className="label-text">Fill</label>
                  <input
                    type="color"
                    value={selectedLayer.fill || '#FFFFFF'}
                    onChange={(e) => updateLayer({ ...selectedLayer, fill: e.target.value })}
                    className="w-full h-9 rounded-lg bg-transparent border border-gold-400/25 cursor-pointer"
                  />
                </div>
                <div>
                  <label className="label-text">Border</label>
                  <input
                    type="color"
                    value={selectedLayer.stroke || '#2A060B'}
                    onChange={(e) => updateLayer({ ...selectedLayer, stroke: e.target.value })}
                    className="w-full h-9 rounded-lg bg-transparent border border-gold-400/25 cursor-pointer"
                  />
                </div>
                <div>
                  <label className="label-text">Shadow</label>
                  <input
                    type="color"
                    value={selectedLayer.shadowColor || '#000000'}
                    onChange={(e) => updateLayer({ ...selectedLayer, shadowColor: e.target.value })}
                    className="w-full h-9 rounded-lg bg-transparent border border-gold-400/25 cursor-pointer"
                  />
                </div>
                <div>
                  <label className="label-text">Glow Color</label>
                  <input
                    type="color"
                    value={selectedLayer.glowColor || '#F5C451'}
                    onChange={(e) => updateLayer({ ...selectedLayer, glowColor: e.target.value })}
                    className="w-full h-9 rounded-lg bg-transparent border border-gold-400/25 cursor-pointer"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="label-text">Shadow Blur ({selectedLayer.shadowBlur || 0}px)</label>
                  <input
                    type="range"
                    min={0}
                    max={30}
                    value={selectedLayer.shadowBlur || 0}
                    onChange={(e) => updateLayer({ ...selectedLayer, shadowBlur: Number(e.target.value) })}
                    className="w-full accent-gold-400"
                  />
                </div>
                <div>
                  <label className="label-text">Glow Blur ({selectedLayer.glowBlur || 0}px)</label>
                  <input
                    type="range"
                    min={0}
                    max={45}
                    value={selectedLayer.glowBlur || 0}
                    onChange={(e) => updateLayer({ ...selectedLayer, glowBlur: Number(e.target.value) })}
                    className="w-full accent-gold-400"
                  />
                </div>
              </div>
            </div>
          )}

          {selectedLayer?.type === 'image' && (
            <div className="space-y-3">
              <div>
                <label className="label-text">Image URL</label>
                <input
                  type="text"
                  value={selectedLayer.src || ''}
                  onChange={(e) => updateLayer({ ...selectedLayer, src: e.target.value })}
                  className="input-field text-xs"
                  placeholder="https://..."
                />
              </div>
              <label className="flex items-center gap-2 text-xs text-amber-100/90 cursor-pointer">
                <input
                  type="checkbox"
                  checked={Boolean(selectedLayer.cutoutMode)}
                  onChange={(e) => updateLayer({ ...selectedLayer, cutoutMode: e.target.checked })}
                  className="rounded accent-gold-400 w-4 h-4"
                />
                <span>Transparent PNG Cutout Outline Glow (no box border)</span>
              </label>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                <div>
                  <label className="label-text">Radius</label>
                  <input
                    type="number"
                    min={0}
                    max={400}
                    value={selectedLayer.cornerRadius || 0}
                    onChange={(e) => updateLayer({ ...selectedLayer, cornerRadius: Number(e.target.value) })}
                    className="input-field text-xs"
                  />
                </div>
                <div>
                  <label className="label-text">Border W</label>
                  <input
                    type="number"
                    min={0}
                    max={30}
                    value={selectedLayer.strokeWidth || 0}
                    onChange={(e) => updateLayer({ ...selectedLayer, strokeWidth: Number(e.target.value) })}
                    className="input-field text-xs"
                  />
                </div>
                <div>
                  <label className="label-text">Border</label>
                  <input
                    type="color"
                    value={selectedLayer.stroke || '#F5C451'}
                    onChange={(e) => updateLayer({ ...selectedLayer, stroke: e.target.value })}
                    className="w-full h-9 rounded-lg bg-transparent border border-gold-400/25 cursor-pointer"
                  />
                </div>
                <div>
                  <label className="label-text">Glow Color</label>
                  <input
                    type="color"
                    value={selectedLayer.shadowColor || '#F5C451'}
                    onChange={(e) => updateLayer({ ...selectedLayer, shadowColor: e.target.value })}
                    className="w-full h-9 rounded-lg bg-transparent border border-gold-400/25 cursor-pointer"
                  />
                </div>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <RangeControl
                  label={`Highlight Glow Blur (${selectedLayer.shadowBlur || 0}px)`}
                  value={selectedLayer.shadowBlur || 0}
                  min={0}
                  max={120}
                  step={2}
                  onChange={(val) => updateLayer({ ...selectedLayer, shadowBlur: val })}
                />
                <RangeControl
                  label={`Highlight Strength (${selectedLayer.shadowOpacity ?? 95}%)`}
                  value={selectedLayer.shadowOpacity ?? 95}
                  min={0}
                  max={100}
                  step={2}
                  onChange={(val) => updateLayer({ ...selectedLayer, shadowOpacity: val })}
                />
              </div>
            </div>
          )}

          {!selectedLayer && (
            <p className="text-xs text-amber-100/60">
              Tap or click any element on the canvas or in the Layers Panel below to drag, resize, rotate, or restyle it.
            </p>
          )}
        </div>

        {/* Layers Panel */}
        <div className="glass-panel p-4 space-y-2">
          <h3 className="font-display font-bold text-sm text-gold-200 mb-2">
            Layers Panel ({layers.length})
          </h3>
          <div className="space-y-1.5 max-h-72 overflow-y-auto pr-1">
            {[...sortedLayers].reverse().map((layer) => {
              const isActive = layer.id === selectedId;
              const label =
                layer.type === 'text'
                  ? (layer.text || 'Text').slice(0, 26)
                  : layer.role === 'guest_photo'
                  ? 'Guest Photo'
                  : 'Extra Image';
              return (
                <div
                  key={layer.id}
                  onClick={() => setSelectedId(layer.id)}
                  className={`flex items-center justify-between gap-2 px-3 py-2 rounded-xl border text-xs cursor-pointer transition-all ${
                    isActive
                      ? 'bg-gold-400/15 border-gold-400/50 text-gold-200'
                      : 'bg-black/25 border-gold-400/10 text-amber-100/80 hover:border-gold-400/30'
                  }`}
                >
                  <span className="truncate flex-1 font-medium">
                    {layer.type === 'text' ? 'T ' : '🖼 '}
                    {label}
                  </span>
                  <div className="flex items-center gap-1 shrink-0" onClick={(e) => e.stopPropagation()}>
                    <button
                      type="button"
                      onClick={() => moveLayer(layer.id, 'up')}
                      title="Bring Forward"
                      className="p-1 rounded hover:bg-white/10"
                    >
                      <ArrowUp className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => moveLayer(layer.id, 'down')}
                      title="Send Backward"
                      className="p-1 rounded hover:bg-white/10"
                    >
                      <ArrowDown className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => updateLayer({ ...layer, visible: !layer.visible })}
                      title={layer.visible ? 'Hide' : 'Show'}
                      className="p-1 rounded hover:bg-white/10"
                    >
                      {layer.visible ? <Eye className="w-3.5 h-3.5" /> : <EyeOff className="w-3.5 h-3.5 opacity-50" />}
                    </button>
                    <button
                      type="button"
                      onClick={() => updateLayer({ ...layer, locked: !layer.locked })}
                      title={layer.locked ? 'Unlock' : 'Lock'}
                      className="p-1 rounded hover:bg-white/10"
                    >
                      {layer.locked ? <Lock className="w-3.5 h-3.5 text-gold-300" /> : <Unlock className="w-3.5 h-3.5" />}
                    </button>
                    <button
                      type="button"
                      onClick={() => deleteLayer(layer.id)}
                      title="Delete Layer"
                      className="p-1 rounded text-red-300 hover:bg-red-500/20"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
}
