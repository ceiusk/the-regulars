import { copyFile, mkdir } from 'node:fs/promises';
import path from 'node:path';
import sharp from 'sharp';

const ROOT = process.cwd();
const UPLOAD_DIR = path.join(ROOT, 'assets-upload');
const ASSETS_DIR = path.join(ROOT, 'public', 'assets');
const PANELS_DIR = path.join(ASSETS_DIR, 'panels');
const ICONS_DIR = path.join(ROOT, 'public', 'icons');

const IDLE_SHEET = path.join(UPLOAD_DIR, 'idle_sheet.jpg');
const PICKED_SHEET = path.join(UPLOAD_DIR, 'picked_sheet.jpg');
const PICKED_GEMINI_SHEET = path.join(UPLOAD_DIR, 'picked_gemini_sheet.jpg');
const PANORAMA_SRC = path.join(UPLOAD_DIR, 'cafe_panorama.webp');

const PAPER_BG = { r: 238, g: 240, b: 242, alpha: 1 }; // #eef0f2

// Exact crop regions in percentages: [xStart, xEnd, yStart, yEnd]
const PANEL_SPECS = [
  { id: 'intern', x0: 0.8, x1: 32.8, y0: 0.8, y1: 33.6, pickedSource: PICKED_SHEET },
  { id: 'gremlin', x0: 33.7, x1: 66.0, y0: 0.8, y1: 33.6, pickedSource: PICKED_SHEET },
  { id: 'accountant', x0: 66.9, x1: 99.2, y0: 0.8, y1: 33.6, pickedSource: PICKED_GEMINI_SHEET },
  { id: 'monk', x0: 0.8, x1: 34.8, y0: 35.3, y1: 67.2, pickedSource: PICKED_SHEET },
  { id: 'sumo', x0: 35.7, x1: 99.2, y0: 35.3, y1: 67.2, pickedSource: PICKED_SHEET },
  { id: 'queen', x0: 0.8, x1: 63.2, y0: 68.9, y1: 99.2, pickedSource: PICKED_GEMINI_SHEET },
  { id: 'mirror', x0: 64.1, x1: 99.2, y0: 68.9, y1: 99.2, pickedSource: PICKED_SHEET },
];

async function trimOuterFrame(filePath, region) {
  const { data, info } = await sharp(filePath)
    .extract(region)
    .grayscale()
    .raw()
    .toBuffer({ resolveWithObject: true });

  const { width, height } = info;
  const colMean = (x) => {
    let sum = 0;
    const step = Math.max(1, Math.floor(height / 80));
    let count = 0;
    for (let y = 0; y < height; y += step) {
      sum += data[y * width + x];
      count += 1;
    }
    return sum / count;
  };
  const rowMean = (y) => {
    let sum = 0;
    const step = Math.max(1, Math.floor(width / 80));
    let count = 0;
    for (let x = 0; x < width; x += step) {
      sum += data[y * width + x];
      count += 1;
    }
    return sum / count;
  };

  // Scan up to 14px inward from an edge to skip any outer sheet black border + white gutter (including 1px anti-aliased transition).
  const findEdgeTrim = (getVal) => {
    const vals = [];
    for (let i = 0; i < 14; i += 1) vals.push(getVal(i));
    let trim = 0;
    // If there is a pure white gutter (mean > 230) in the outer 12px, jump past it and its adjacent dark border line.
    let lastWhite = -1;
    for (let i = 0; i < 12; i += 1) {
      if (vals[i] > 230) lastWhite = i;
    }
    if (lastWhite >= 0) {
      trim = lastWhite + 1;
      while (trim < 14 && vals[trim] > 170) trim += 1;
      while (trim < 14 && vals[trim] < 75) trim += 1;
      return trim;
    }
    // Otherwise skip only leading dark border line (plus a single anti-aliased edge pixel before it).
    if (vals[0] < 75 || (vals[1] < 45 && vals[2] < 45)) {
      trim = 0;
      if (vals[0] >= 75) trim = 1;
      while (trim < 10 && vals[trim] < 75) trim += 1;
      return trim;
    }
    return 0;
  };

  const trimLeft = findEdgeTrim(colMean);
  const trimRight = findEdgeTrim((i) => colMean(width - 1 - i));
  const trimTop = findEdgeTrim(rowMean);
  const trimBottom = findEdgeTrim((i) => rowMean(height - 1 - i));

  return {
    left: region.left + trimLeft,
    top: region.top + trimTop,
    width: Math.max(1, region.width - trimLeft - trimRight),
    height: Math.max(1, region.height - trimTop - trimBottom),
  };
}

async function getExtractRegion(filePath, spec) {
  const meta = await sharp(filePath).metadata();
  if (!meta.width || !meta.height) {
    throw new Error(`Could not read dimensions of ${filePath}`);
  }
  const left = Math.round((spec.x0 / 100) * meta.width);
  const right = Math.round((spec.x1 / 100) * meta.width);
  const top = Math.round((spec.y0 / 100) * meta.height);
  const bottom = Math.round((spec.y1 / 100) * meta.height);
  const baseRegion = {
    left,
    top,
    width: Math.max(1, right - left),
    height: Math.max(1, bottom - top),
  };
  return trimOuterFrame(filePath, baseRegion);
}

async function generateIconsFromQueen() {
  const queenPath = path.join(PANELS_DIR, 'queen-idle.jpg');
  const meta = await sharp(queenPath).metadata();
  if (!meta.width || !meta.height) {
    throw new Error('Could not read dimensions of queen-idle.jpg');
  }

  // Crop a centered square focusing slightly toward the upper portion (Queen's face).
  const size = Math.min(meta.width, meta.height);
  const left = Math.round((meta.width - size) * 0.42);
  const top = 0;

  const queenSquareBuffer = await sharp(queenPath)
    .extract({ left, top, width: size, height: size })
    .toBuffer();

  await sharp(queenSquareBuffer)
    .resize(192, 192, { fit: 'cover' })
    .png()
    .toFile(path.join(ICONS_DIR, 'icon-192.png'));

  await sharp(queenSquareBuffer)
    .resize(512, 512, { fit: 'cover' })
    .png()
    .toFile(path.join(ICONS_DIR, 'icon-512.png'));

  await sharp(queenSquareBuffer)
    .resize(180, 180, { fit: 'cover' })
    .png()
    .toFile(path.join(ICONS_DIR, 'apple-touch-icon.png'));

  // Maskable icon with safe padding zone on cool paper background (#eef0f2).
  const innerSize = Math.round(512 * 0.72);
  const innerBuffer = await sharp(queenSquareBuffer)
    .resize(innerSize, innerSize, { fit: 'cover' })
    .png()
    .toBuffer();

  await sharp({
    create: {
      width: 512,
      height: 512,
      channels: 4,
      background: PAPER_BG,
    },
  })
    .composite([{ input: innerBuffer, gravity: 'center' }])
    .png()
    .toFile(path.join(ICONS_DIR, 'icon-512-maskable.png'));

  console.log('Generated temporary PWA icons from queen-idle.jpg in public/icons/');
}

async function main() {
  await mkdir(PANELS_DIR, { recursive: true });
  await mkdir(ICONS_DIR, { recursive: true });

  await copyFile(PANORAMA_SRC, path.join(ASSETS_DIR, 'cafe_panorama.webp'));
  console.log('Copied cafe_panorama.webp -> public/assets/cafe_panorama.webp');

  for (const spec of PANEL_SPECS) {
    const idleRegion = await getExtractRegion(IDLE_SHEET, spec);
    const idleOut = path.join(PANELS_DIR, `${spec.id}-idle.jpg`);
    await sharp(IDLE_SHEET)
      .extract(idleRegion)
      .jpeg({ quality: 92, mozjpeg: true })
      .toFile(idleOut);

    const pickedRegion = await getExtractRegion(spec.pickedSource, spec);
    const pickedOut = path.join(PANELS_DIR, `${spec.id}-picked.jpg`);
    await sharp(spec.pickedSource)
      .extract(pickedRegion)
      .jpeg({ quality: 92, mozjpeg: true })
      .toFile(pickedOut);

    console.log(
      `Cropped ${spec.id}: idle(${idleRegion.width}x${idleRegion.height}), picked(${pickedRegion.width}x${pickedRegion.height}) from ${path.basename(spec.pickedSource)}`,
    );
  }

  await generateIconsFromQueen();
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
