// Rebuild bundled artwork from the vector master with the backend's canvas dependency.
const fs = require('node:fs');
const path = require('node:path');
const { createCanvas, loadImage } = require('../backend/node_modules/canvas');
const root = path.resolve(__dirname, '..');
const svg = fs.readFileSync(path.join(__dirname, 'arionschool.svg'), 'utf8');
function write(name, bytes) {
  fs.mkdirSync(path.dirname(path.join(root, name)), { recursive: true });
  fs.writeFileSync(path.join(root, name), bytes);
}
async function raster(size, source = svg) {
  const image = await loadImage(Buffer.from(source.replace('width="128" height="128"', 'width="' + size + '" height="' + size + '"')));
  const canvas = createCanvas(size, size);
  canvas.getContext('2d').drawImage(image, 0, 0, size, size);
  return canvas.toBuffer('image/png');
}
function ico(frames) {
  const header = Buffer.alloc(6 + 16 * frames.length);
  header.writeUInt16LE(1, 2);
  header.writeUInt16LE(frames.length, 4);
  let offset = header.length;
  frames.forEach(([size, png], i) => {
    const pos = 6 + 16 * i;
    header[pos] = header[pos + 1] = size;
    header.writeUInt16LE(1, pos + 4);
    header.writeUInt16LE(32, pos + 6);
    header.writeUInt32LE(png.length, pos + 8);
    header.writeUInt32LE(offset, pos + 12);
    offset += png.length;
  });
  return Buffer.concat([header, ...frames.map(([, png]) => png)]);
}

async function build() {
  const frames = await Promise.all([16, 32, 48].map(async size => [size, await raster(size)]));
  const logo = await raster(512);
  for (const site of ['frontend', 'backend', 'website', 'landing', 'platform-admin']) {
    const dir = site + '/public/';
    write(dir + 'favicon.ico', ico(frames));
    write(dir + 'arionschool.svg', svg);
    if (site === 'frontend' || site === 'backend') {
      write(dir + 'favicon.svg', svg);
      write(dir + 'arionschool-logo.png', logo);
      write(dir + 'favicon.png', await raster(64));
      write(dir + 'apple-touch-icon.png', await raster(180));
      for (const [size, png] of frames) write(dir + 'favicon-' + size + 'x' + size + '.png', png);
      for (const size of [192, 512]) write(dir + 'android-chrome-' + size + 'x' + size + '.png', await raster(size));
    }
  }
  write('backend/assets/logo.png', logo);
  const solid = svg.replace('rx="30"', 'rx="0"');
  const foreground = svg.replace(/<rect [^>]+\/>/, '').replace('id="mark"', 'id="mark" transform="translate(15 15) scale(.765625)"');
  const adaptive = await raster(1024, foreground);
  const mobile = 'mobile/assets/';
  write(mobile + 'icon.png', await raster(1024, solid));
  write(mobile + 'adaptive-icon.png', adaptive);
  write(mobile + 'android-icon-foreground.png', adaptive);
  write(mobile + 'android-icon-monochrome.png', await raster(1024, foreground.replaceAll('#58ecd5', '#fff')));
  write(mobile + 'android-icon-background.png', await raster(1024, solid.replace(/<g id="mark">[\s\S]+?<\/g>/, '')));
  write(mobile + 'favicon.png', await raster(48));
  for (const name of ['logo', 'logo-icon', 'splash-icon']) write(mobile + name + '.png', logo);

  // The renderer adds school-specific text at print time. These frames have no baked-in issuer or endorsements.
  for (const [type, w, h] of [['marksheet', 1414, 2000], ['student-certificate', 1024, 723]]) {
    const canvas = createCanvas(w, h);
    const ctx = canvas.getContext('2d');
    ctx.fillStyle = '#fff';
    ctx.fillRect(0, 0, w, h);
    for (const [inset, color, line] of [[11, '#173873', 5], [21, '#27a5a5', 1.5]]) {
      ctx.strokeStyle = color;
      ctx.lineWidth = line;
      ctx.strokeRect(inset, inset, w - inset * 2, h - inset * 2);
    }
    for (const branch of ['branch-', 'main-branch-']) {
      const name = branch + type + '.jpg';
      const bytes = canvas.toBuffer('image/jpeg', { quality: .97 });
      write('backend/assets/' + name, bytes);
      if (type === 'marksheet') write('frontend/public/marksheets/' + name, bytes);
    }
  }
}
build().catch(error => { console.error(error); process.exitCode = 1; });
