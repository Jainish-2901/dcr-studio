/**
 * Return a direct-download Cloudinary URL (fl_attachment) so browsers download
 * the full HD 1080x1920 PNG instead of just previewing it in a tab.
 */
export function getCloudinaryDownloadUrl(url) {
  if (!url || typeof url !== 'string') return url || '';
  if (!url.includes('res.cloudinary.com') || !url.includes('/upload/')) return url;
  if (url.includes('/upload/fl_attachment')) return url;
  return url.replace('/upload/', '/upload/fl_attachment/');
}

/**
 * Inject lightweight Cloudinary CDN delivery transforms (f_auto,q_auto:good,w_<width>)
 * for list thumbnails to save bandwidth & credits while preserving full HD originals on download/click.
 */
export function optimizeCloudinaryUrl(url, width = 320) {
  if (!url || typeof url !== 'string') return url || '';
  if (!url.includes('res.cloudinary.com') || !url.includes('/upload/')) return url;
  // Avoid double-transforming if already present
  if (url.includes('/upload/f_auto')) return url;
  return url.replace('/upload/', `/upload/f_auto,q_auto:good,c_limit,w_${width}/`);
}
