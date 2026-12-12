/**
 * The headers `public/_headers` gives every page (`/*`), for the local preview: the end-to-end
 * tests then run under the site's real policy, so a blocked script, style or connection fails a
 * test. `upgrade-insecure-requests` and HSTS are left out there: the preview is plain HTTP.
 */
export function previewHeaders(file: string): Record<string, string> {
  const headers: Record<string, string> = {};
  let inAll = false;
  for (const line of file.split('\n')) {
    if (line.trim() === '' || line.trimStart().startsWith('#')) continue;
    if (!/^\s/.test(line)) {
      inAll = line.trim() === '/*';
      continue;
    }
    if (!inAll) continue;
    const at = line.indexOf(':');
    if (at < 0) continue;
    headers[line.slice(0, at).trim()] = line.slice(at + 1).trim();
  }
  delete headers['Strict-Transport-Security'];
  const csp = headers['Content-Security-Policy'];
  if (csp) {
    headers['Content-Security-Policy'] = csp
      .split(';')
      .map((part) => part.trim())
      .filter((part) => part && part !== 'upgrade-insecure-requests')
      .join('; ');
  }
  return headers;
}
