// Errors carry a short code only. URLs are never logged because some providers put the key in the URL.
export class SourceError extends Error { constructor(code) { super(code); this.code = code; } }
export async function getJson(url, headers = {}) {
  let r;
  try { r = await fetch(url, { headers, signal: AbortSignal.timeout(15000) }); } catch { throw new SourceError('unreachable'); }
  if (r.status === 429) throw new SourceError('quota');
  if (r.status === 401 || r.status === 403) throw new SourceError('rejected');
  if (!r.ok) throw new SourceError('http_' + r.status);
  try { return { body: await r.json(), headers: r.headers }; } catch { throw new SourceError('bad_response'); }
}
