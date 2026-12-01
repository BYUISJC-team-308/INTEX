#!/usr/bin/env node
/**
 * Image optimization helper for Solomon Rise & Care Association public photography.
 *
 * Resizes source images placed in `client/public/assets/images/originals/` into
 * mobile-first responsive widths (480px, 800px, 1200px) in both WebP and JPEG
 * formats inside `client/public/assets/images/`.
 *
 * Target budgets (per slow-3G Solomon Islands requirement):
 *   - Hero image: <= 120 KB
 *   - Pillar / story images: <= 60 KB
 *
 * Usage (requires `sharp` installed in a separate local tool or `npx`):
 *   node client/features/public/optimize-images.mjs
 *
 * Note: Kept in `client/features/public/` rather than root `scripts/` to avoid
 * altering the Team 308 AI-merge trust boundary in `scripts/`.
 */

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const currentDir = path.dirname(fileURLToPath(import.meta.url));
const repoRoot = path.resolve(currentDir, '../../..');
const inputDir = path.join(repoRoot, 'client/public/assets/images/originals');
const outputDir = path.join(repoRoot, 'client/public/assets/images');
const WIDTHS = [480, 800, 1200];

async function run() {
  let sharp;
  try {
    ({ default: sharp } = await import('sharp'));
  } catch {
    console.error(
      'Optional dependency "sharp" is not installed. Run with sharp available locally (without editing package.json) or use Squoosh/cwebp to export 480/800/1200px WebP + JPEG files.'
    );
    process.exitCode = 1;
    return;
  }

  if (!fs.existsSync(inputDir)) {
    fs.mkdirSync(inputDir, { recursive: true });
    console.log(`Created ${inputDir}. Drop original approved photos there and re-run.`);
    return;
  }

  fs.mkdirSync(outputDir, { recursive: true });
  const files = fs
    .readdirSync(inputDir)
    .filter((file) => /\.(jpe?g|png|webp|tiff?)$/i.test(file));

  if (files.length === 0) {
    console.log(`No source images found in ${inputDir}.`);
    return;
  }

  for (const file of files) {
    const baseName = path.parse(file).name;
    const sourcePath = path.join(inputDir, file);
    for (const width of WIDTHS) {
      const webpOut = path.join(outputDir, `${baseName}-${width}.webp`);
      const jpgOut = path.join(outputDir, `${baseName}-${width}.jpg`);

      await sharp(sourcePath)
        .rotate()
        .resize({ width, withoutEnlargement: true })
        .webp({ quality: 76 })
        .toFile(webpOut);

      await sharp(sourcePath)
        .rotate()
        .resize({ width, withoutEnlargement: true })
        .jpeg({ quality: 78, progressive: true, mozjpeg: true })
        .toFile(jpgOut);
    }
    console.log(`Optimized ${file} -> 480, 800, 1200px (WebP + JPEG)`);
  }
}

run();
