// Converts the icon SVG sources (docs/superpowers/specs/telas/icone/) into 1024 px PNGs in assets/.
import { mkdir } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import sharp from 'sharp';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const sourceDir = path.join(root, 'docs/superpowers/specs/telas/icone');
const targetDir = path.join(root, 'assets');
const size = 1024;

const icons = [
  ['icone.svg', 'icon.png'],
  ['icone-frente.svg', 'adaptive-foreground.png'],
  ['icone-uma-cor.svg', 'adaptive-monochrome.png'],
];

await mkdir(targetDir, { recursive: true });

await Promise.all(
  icons.map(async ([source, target]) => {
    await sharp(path.join(sourceDir, source), { density: 384 })
      .resize(size, size)
      .png()
      .toFile(path.join(targetDir, target));
    console.log(`assets/${target}`);
  }),
);
