/** Storage is permitted only for a separate game host, never this application's host. */
export function externalGameFrame(url: string, origin: string) {
  try {
    const game = new URL(url);
    const site = new URL(origin);
    if (!['http:', 'https:'].includes(game.protocol) || game.username || game.password) return null;
    if (game.hostname.replace(/^www\./, '') === site.hostname.replace(/^www\./, '')) return null;
    const permissions = ['allow-scripts', 'allow-forms', 'allow-popups'];
    // The validated, separate origin keeps game storage isolated from member credentials.
    permissions.push('allow-same-origin');
    return { url: game.toString(), sandbox: permissions.join(' ') };
  } catch {
    return null;
  }
}