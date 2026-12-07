// One-time script: shrinks every image already stored in your Supabase bucket.
//
// 1) Supabase dashboard -> Project Settings -> API -> copy the "service_role" key.
//    NEVER put that key in your website code. Use it only here, in the terminal.
// 2) Run (Windows PowerShell):
//      $env:SUPABASE_SERVICE_KEY="your_service_role_key"; node scripts/optimize-supabase.js projects
//    Mac/Linux:
//      SUPABASE_SERVICE_KEY=your_service_role_key node scripts/optimize-supabase.js projects
//    ("projects" is the bucket name; run it again for each bucket that holds images.)
//
// Each image is downloaded, resized (max 2000px), converted to WebP and uploaded
// back to the SAME path. Your database values and links stay valid, nothing to edit.
// Add DRY=1 before the command to only preview the savings.
const sharp = require('sharp');
const { createClient } = require('@supabase/supabase-js');

const URL_ = 'https://hbyphetuguypmlltudhp.supabase.co';
const KEY = process.env.SUPABASE_SERVICE_KEY;
const BUCKET = process.argv[2] || 'projects';
const DRY = !!process.env.DRY;
if (!KEY) { console.error('Set SUPABASE_SERVICE_KEY first (see top of file).'); process.exit(1); }

const sb = createClient(URL_, KEY);

async function list(prefix = '') {
  const out = [];
  const { data, error } = await sb.storage.from(BUCKET).list(prefix, { limit: 1000 });
  if (error) throw error;
  for (const e of data) {
    const p = prefix ? `${prefix}/${e.name}` : e.name;
    if (e.id === null) out.push(...(await list(p)));   // folder
    else out.push(p);
  }
  return out;
}

(async () => {
  const files = (await list()).filter((p) => /\.(png|jpe?g|webp)$/i.test(p));
  let before = 0, after = 0;
  for (const p of files) {
    const { data: blob, error } = await sb.storage.from(BUCKET).download(p);
    if (error) { console.log('skip', p, error.message); continue; }
    const input = Buffer.from(await blob.arrayBuffer());
    const output = await sharp(input)
      .resize({ width: 2000, height: 2000, fit: 'inside', withoutEnlargement: true })
      .webp({ quality: 80 })
      .toBuffer();
    if (output.length >= input.length * 0.9) { console.log('keep', p); continue; }
    before += input.length; after += output.length;
    console.log(p, (input.length / 1e3) | 0, 'KB ->', (output.length / 1e3) | 0, 'KB');
    if (DRY) continue;
    const { error: upErr } = await sb.storage.from(BUCKET).upload(p, output, {
      upsert: true, contentType: 'image/webp', cacheControl: '31536000',
    });
    if (upErr) console.log('FAILED', p, upErr.message);
  }
  console.log(`Total: ${(before / 1e6).toFixed(1)} MB -> ${(after / 1e6).toFixed(1)} MB`);
})();
