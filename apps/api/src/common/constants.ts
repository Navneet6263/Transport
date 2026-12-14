export const AUTH_COOKIE = 'srl_session';

export const MAX_UPLOAD_BYTES = 10 * 1024 * 1024; // 10 MB

export const ALLOWED_UPLOAD_MIME = new Set([
  'application/pdf',
  'image/jpeg',
  'image/png',
  'image/webp',
]);

export const ALLOWED_IMAGE_MIME = new Set(['image/jpeg', 'image/png']);

export const DEFAULT_LOAD_TYPES = ['Trailer', 'Taurus', '20 Feet', '22 Feet'];
