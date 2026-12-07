// Makes Supabase Storage images lighter.
//
// Option A (Supabase Pro plan): set REACT_APP_SUPABASE_TRANSFORM=true in .env
//   -> Supabase resizes + serves WebP on the fly (/render/image/ endpoint).
// Option B (free plan): run `node scripts/optimize-supabase.js` once.
//   -> your stored files are replaced by light WebP versions; leave the flag off.
//
// Either way, URLs that are not Supabase storage URLs are returned unchanged.
const TRANSFORM = process.env.REACT_APP_SUPABASE_TRANSFORM === 'true';
const OBJECT = '/storage/v1/object/public/';
const RENDER = '/storage/v1/render/image/public/';

export const sbImg = (url, width = 1200, quality = 75) => {
  if (!url || !TRANSFORM || typeof url !== 'string' || !url.includes(OBJECT)) return url;
  if (/\.(svg|gif|mp4|webm|mov)(\?|$)/i.test(url)) return url;
  const base = url.replace(OBJECT, RENDER).split('?')[0];
  return `${base}?width=${width}&quality=${quality}&resize=contain`;
};
