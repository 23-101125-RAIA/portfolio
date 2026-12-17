// One-time script: makes the images stored in your Supabase bucket lighter.
// - Keeps high quality (92), fixes photo rotation, skips animated images.
// - SAVES A BACKUP of every original image in the folder "supabase-backup" before replacing it.
//
// PowerShell, preview only (changes nothing):
//   $env:DRY="1"; $env:SUPABASE_SERVICE_KEY="YOUR_KEY"; node scripts/optimize-supabase.js projects
// Real run:
//   Remove-Item Env:DRY; $env:SUPABASE_SERVICE_KEY="YOUR_KEY"; node scripts/optimize-supabase.js projects
const fs = require('fs');
const path = require('path');
const sharp = require('sharp');
const { createClient } = require('@supabase/supabase-js');

const URL_ = 'https://hbyphetuguypmlltudhp.supabase.co';
const KEY = process.env.SUPABASE_SERVICE_KEY;
const BUCKET = process.argv[2] || 'projects';
const DRY = !!process.env.DRY;
const QUALITY = 92;
if (!KEY) { console.error('Set SUPABASE_SERVICE_KEY first (see top of file).'); process.exit(1); }

const sb = createClient(URL_, KEY);

async function list(prefix = '') {
  const out = [];
  for (let offset = 0; ; offset += 1000) {
    const { data, error } = await sb.storage.from(BUCKET).list(prefix, { limit: 1000, offset });
    if (error) throw error;
    for (const e of data) {
      const p = prefix ? `${prefix}/${e.name}` : e.name;
      if (e.id === null) out.push(...(await list(p)));   // folder
      else out.push(p);
    }
    if (data.length < 1000) break;
  }
  return out;
}

(async () => {
  const files = (await list()).filter((p) => /\.(png|jpe?g|jfif|webp)$/i.test(p));
  console.log(`${files.length} images found in bucket "${BUCKET}"${DRY ? ' (PREVIEW, nothing is changed)' : ''}`);
  let before = 0, after = 0;
  for (const p of files) {
    const { data: blob, error } = await sb.storage.from(BUCKET).download(p);
    if (error) { console.log('skip', p, error.message); continue; }
    const input = Buffer.from(await blob.arrayBuffer());
    const meta = await sharp(input).metadata();
    if ((meta.pages || 1) > 1) { console.log('skip (animated)', p); continue; }
    const output = await sharp(input)
      .rotate()                                   // keep photos upright
      .resize({ width: 2000, height: 2000, fit: 'inside', withoutEnlargement: true })
      .webp({ quality: QUALITY })
      .toBuffer();
    if (output.length >= input.length * 0.9) { console.log('keep', p); continue; }
    before += input.length; after += output.length;
    console.log(p, (input.length / 1e3) | 0, 'KB ->', (output.length / 1e3) | 0, 'KB');
    if (DRY) continue;
    const backupPath = path.join('supabase-backup', BUCKET, p);
    fs.mkdirSync(path.dirname(backupPath), { recursive: true });
    fs.writeFileSync(backupPath, input);          // original saved on your computer
    const { error: upErr } = await sb.storage.from(BUCKET).upload(p, output, {
      upsert: true, contentType: 'image/webp', cacheControl: '3600',
    });
    if (upErr) console.log('FAILED', p, upErr.message);
  }
  console.log(`Total: ${(before / 1e6).toFixed(1)} MB -> ${(after / 1e6).toFixed(1)} MB`);
})();

