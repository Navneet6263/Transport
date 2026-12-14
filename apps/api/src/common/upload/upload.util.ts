import { BadRequestException } from '@nestjs/common';
import type { MulterOptions } from '@nestjs/platform-express/multer/interfaces/multer-options.interface';
import { randomUUID } from 'crypto';
import { mkdirSync } from 'fs';
import { diskStorage } from 'multer';
import { extname, join, resolve } from 'path';
import { MAX_UPLOAD_BYTES } from '../constants';

export function uploadRoot(): string {
  return resolve(process.env.UPLOAD_DIR ?? './uploads');
}

/** Absolute path for a stored file; rejects anything that tries to escape the folder. */
export function storedFilePath(folder: string, storedName: string): string {
  const base = resolve(uploadRoot(), folder);
  const full = resolve(base, storedName);
  if (!full.startsWith(base)) throw new BadRequestException('Invalid file path');
  return full;
}

/** Multer options that store files under UPLOAD_DIR/<folder> with random names. */
export function diskUpload(folder: string, allowedMime: Set<string>): MulterOptions {
  return {
    storage: diskStorage({
      destination: (_req, _file, cb) => {
        const dir = join(uploadRoot(), folder);
        mkdirSync(dir, { recursive: true });
        cb(null, dir);
      },
      filename: (_req, file, cb) => cb(null, `${randomUUID()}${extname(file.originalname).toLowerCase()}`),
    }),
    limits: { fileSize: MAX_UPLOAD_BYTES, files: 1 },
    fileFilter: (_req, file, cb) => {
      if (allowedMime.has(file.mimetype)) return cb(null, true);
      const allowed = [...allowedMime].map((m) => m.split('/')[1].toUpperCase()).join(', ');
      cb(new BadRequestException(`Only these file types are allowed: ${allowed}`), false);
    },
  };
}
