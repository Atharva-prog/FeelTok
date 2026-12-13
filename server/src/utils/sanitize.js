/**
 * Strips HTML tags and angle-bracket payloads from user-generated strings
 * to prevent stored XSS in captions, bios, comments, and reports.
 */
export function stripHtml(input) {
  if (typeof input !== 'string') return '';
  return input
    .replace(/<[^>]*>?/gm, '')
    .replace(/javascript:/gi, '')
    .trim();
}

export function createHttpError(status, message, code = 'ERROR') {
  const err = new Error(message);
  err.status = status;
  err.code = code;
  return err;
}
