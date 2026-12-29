const GUJARATI_DIGITS = ['૦', '૧', '૨', '૩', '૪', '૫', '૬', '૭', '૮', '૯'];

export function toGujaratiDigits(value) {
  return String(value ?? '').replace(/[0-9]/g, (d) => GUJARATI_DIGITS[Number(d)]);
}

export function formatDateGujarati(isoDate) {
  if (!isoDate) return '';
  const parts = String(isoDate).slice(0, 10).split('-');
  if (parts.length !== 3) return toGujaratiDigits(isoDate);
  const [y, m, d] = parts;
  return toGujaratiDigits(`${d}/${m}/${y}`);
}

export function formatDobGujarati(isoDate) {
  if (!isoDate) return '';
  const parts = String(isoDate).slice(0, 10).split('-');
  if (parts.length !== 3) return toGujaratiDigits(isoDate);
  const [, m, d] = parts;
  return toGujaratiDigits(`${d}-${m}`);
}

export function formatTimeGujarati(timeStr) {
  if (!timeStr || !timeStr.includes(':')) return toGujaratiDigits(timeStr || '');
  const [hh, mm] = timeStr.split(':');
  const hour = Number(hh);
  const minute = String(mm || '00').slice(0, 2).padStart(2, '0');
  let period = 'રાત્રે';
  if (hour >= 4 && hour < 12) period = 'સવારે';
  else if (hour >= 12 && hour < 16) period = 'બપોરે';
  else if (hour >= 16 && hour < 20) period = 'સાંજે';
  const displayHour = hour % 12 || 12;
  return `${period} ${toGujaratiDigits(displayHour)}:${toGujaratiDigits(minute)}`;
}

export const THEME_PRESETS = [
  {
    id: 'dark_maroon',
    label: 'Dark Maroon',
    mode: 'radial',
    primary_color: '#2A060B',
    glow_color: '#7F1422',
    accent_color: '#F5C451',
  },
  {
    id: 'royal_blue',
    label: 'Royal Blue',
    mode: 'radial',
    primary_color: '#07142B',
    glow_color: '#133C7A',
    accent_color: '#F5C451',
  },
  {
    id: 'saffron_orange',
    label: 'Saffron Orange',
    mode: 'radial',
    primary_color: '#3B1103',
    glow_color: '#A63A0B',
    accent_color: '#FFE08A',
  },
  {
    id: 'deep_green',
    label: 'Deep Green',
    mode: 'radial',
    primary_color: '#062118',
    glow_color: '#125B40',
    accent_color: '#F5C451',
    murti_glow_color: '#FFE8A8',
    murti_glow_intensity: 55,
    murti_glow_radius: 460,
  },
  {
    id: 'midnight_purple',
    label: 'Royal Purple',
    mode: 'radial',
    primary_color: '#1B072E',
    glow_color: '#5B1A8C',
    accent_color: '#FFE08A',
    murti_glow_color: '#FFE4A3',
    murti_glow_intensity: 60,
    murti_glow_radius: 460,
  },
];

export const DEFAULT_ASSETS = {
  logo_url: '/assets/dcr-logo.png',
  murti_url: '/assets/murti-2026.png',
  title: 'ડબગરવાડ ચા રાજા',
  subtitle: 'શ્રી ડબગર યુવક મિત્ર મંડળ સાર્વજનિક ગણેશમહોત્સવ',
  city: 'અમદાવાદ',
  festival_year: '૨૦૨૬',
  year_count: '૧૯ મું',
  show_year_row: true,
};

export const DEFAULT_FOOTER = {
  show_bhakt_line: true,
  bhakt_line_text: 'ભક્તો માટે ડબગરવાડના રાજાના દર્શન\nમંડળના સત્તાવાર સોશિયલ મીડિયા પર ઉપલબ્ધ છે.',
  show_live_badge: true,
  show_youtube: true,
  show_instagram: true,
  show_facebook: true,
  social_handle: '@dabgarwadchaaraajaahmedabad',
  show_website: false,
  website_url: 'www.dabgarwadchaaraajaahmedabad.com',
};

export const FONT_OPTIONS = [
  'Noto Sans Gujarati',
  'Anek Gujarati',
  'Hind Vadodara',
  'Poppins',
  'Montserrat',
  'Oswald',
  'Outfit',
  'Lobster',
  'Pacifico',
];

export const FONT_WEIGHT_OPTIONS = [
  { value: 400, label: 'Regular (400)' },
  { value: 500, label: 'Medium (500)' },
  { value: 600, label: 'SemiBold (600)' },
  { value: 700, label: 'Bold (700)' },
  { value: 800, label: 'ExtraBold (800)' },
  { value: 900, label: 'Black (900)' },
];

export const AARTI_SLOTS = [
  'મંગળા આરતી',
  'સવારની આરતી',
  'બપોરની આરતી',
  'સંધ્યા આરતી',
  'મહાઆરતી',
  'શયન આરતી',
];

export function createExtraTextLayer(index = 1) {
  return {
    id: `extra_text_${Date.now()}_${index}`,
    type: 'text',
    text: 'નવું લખાણ',
    x: 240,
    y: 1460,
    width: 600,
    fontSize: 40,
    lineHeight: 1.3,
    fontFamily: 'Noto Sans Gujarati',
    fontStyle: 'bold',
    fill: '#FFE08A',
    stroke: '#2A060B',
    strokeWidth: 4,
    shadowColor: '#F5C451',
    shadowBlur: 12,
    align: 'center',
    rotation: 0,
    visible: true,
    locked: false,
    zIndex: 40 + index,
  };
}

export function createExtraImageLayer(src = '', index = 1) {
  return {
    id: `extra_img_${Date.now()}_${index}`,
    type: 'image',
    role: 'extra',
    src,
    x: 420,
    y: 1420,
    width: 240,
    height: 160,
    cornerRadius: 16,
    stroke: '#F5C451',
    strokeWidth: 2,
    shadowColor: '#000000',
    shadowBlur: 10,
    rotation: 0,
    visible: true,
    locked: false,
    zIndex: 45 + index,
  };
}

export function mergeVisitLayers(baseLayers = [], guest = {}, visit = {}) {
  const layers = JSON.parse(JSON.stringify(baseLayers));
  const dateGu = formatDateGujarati(visit.visit_date);
  const timeGu = formatTimeGujarati(visit.visit_time);
  const aarti = visit.aarti_slot || 'સંધ્યા આરતી';

  return layers.map((layer) => {
    if (layer.role === 'guest_photo') return { ...layer, src: guest.photo_url || '' };
    if (layer.role === 'guest_name') return { ...layer, text: guest.name_gujarati || '' };
    if (layer.role === 'guest_role') return { ...layer, text: guest.role_gujarati || 'અતિથિ વિશેષ' };
    if (layer.role === 'visit_meta')
      return { ...layer, text: `તા. ${dateGu} ${aarti}નાં\nઅતિથિ વિશેષ\nસમય : ${timeGu} કલાકે` };
    return layer;
  });
}

export function mergeBirthdayLayers(baseLayers = [], guest = {}, wishText = '') {
  const layers = JSON.parse(JSON.stringify(baseLayers));
  return layers.map((layer) => {
    if (layer.role === 'guest_photo') return { ...layer, src: guest.photo_url || '' };
    if (layer.role === 'guest_name') return { ...layer, text: guest.name_gujarati || '' };
    if (layer.role === 'guest_role') return { ...layer, text: guest.role_gujarati || 'સુપ્રસિદ્ધ કલાકાર' };
    if (layer.role === 'wish_text' && wishText) return { ...layer, text: wishText };
    return layer;
  });
}
