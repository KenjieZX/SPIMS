import { httpError } from '../utils/httpError.js';

const baseUrl = () => process.env.AI_SERVICE_URL || 'http://localhost:8000';

/**
 * Sends photos (multer memory files) to the Python YOLO service and returns
 * its JSON: per-photo counts, boxes and annotated previews.
 */
const callAi = async (path, files, conf, timeoutMs) => {
  const form = new FormData();
  for (const f of files) {
    form.append('files', new Blob([f.buffer], { type: f.mimetype }), f.originalname);
  }

  const url = new URL(path, baseUrl());
  if (conf) url.searchParams.set('conf', String(conf));

  let res;
  try {
    res = await fetch(url, { method: 'POST', body: form, signal: AbortSignal.timeout(timeoutMs) });
  } catch (err) {
    if (err.name === 'TimeoutError') throw httpError(504, 'The AI service took too long to respond. Try fewer or smaller photos.');
    throw httpError(503, 'The AI counting service is not reachable. Start it (see ai-service/README.md) and try again.');
  }

  const body = await res.json().catch(() => ({}));
  if (!res.ok) {
    const clientFault = res.status === 400 || res.status === 413 || res.status === 422;
    throw httpError(clientFault ? 400 : 502, typeof body.detail === 'string' ? body.detail : 'The AI service returned an error');
  }
  return body;
};

// Old piece counter (kept for compatibility)
export const countImages = (files, conf) => callAi('/count', files, conf, 90_000);

// Per-sack reading: finds each label and reads size / kg / ekor from it.
// Slower than counting because a vision model reads every label.
export const readSacks = (files, conf) => callAi('/read', files, conf, 240_000);
