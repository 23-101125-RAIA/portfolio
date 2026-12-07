// Usage: node scripts/optimize-assets.js
// Converts any NEW .png/.jpg in src/assets/imgs to .webp (keeps transparency),
// deletes the original, and fixes the references inside src/.
const fs = require('fs');
const path = require('path');
const sharp = require('sharp');

const IMG_DIR = path.join(__dirname, '..', 'src', 'assets', 'imgs');
const SRC_DIR = path.join(__dirname, '..', 'src');
const MAX = 2560;

const walk = (d) =>
  fs.readdirSync(d, { withFileTypes: true }).flatMap((e) =>
    e.isDirectory() ? walk(path.join(d, e.name)) : [path.join(d, e.name)]);

(async () => {
  const files = fs.readdirSync(IMG_DIR).filter((f) => /\.(png|jpe?g)$/i.test(f));
  const renamed = [];
  for (const f of files) {
    const from = path.join(IMG_DIR, f);
    const out = from.replace(/\.(png|jpe?g)$/i, '.webp');
    await sharp(from)
      .resize({ width: MAX, height: MAX, fit: 'inside', withoutEnlargement: true })
      .webp({ quality: 80, effort: 5 })
      .toFile(out);
    console.log(f, (fs.statSync(from).size / 1e3) | 0, 'KB ->', (fs.statSync(out).size / 1e3) | 0, 'KB');
    fs.unlinkSync(from);
    renamed.push(f);
  }
  const code = walk(SRC_DIR).filter((f) => /\.(jsx?|css)$/.test(f));
  for (const file of code) {
    let s = fs.readFileSync(file, 'utf8');
    const o = s;
    for (const f of renamed) s = s.split(f).join(f.replace(/\.(png|jpe?g)$/i, '.webp'));
    if (s !== o) fs.writeFileSync(file, s);
  }
  console.log('Done:', renamed.length, 'images converted');
})();
