// ============================================================
//  SECURITY helpers — OWASP A03 (Injection / XSS) protection
//  Never put untrusted text into innerHTML. Always escape it.
// ============================================================

/**
 * Escape text so it is safe to place inside HTML markup.
 * Turns < > & " ' into entities — an attacker can no longer
 * inject tags, attributes or event handlers.
 */
function escapeHtml(value) {
  return String(value == null ? '' : value)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

/**
 * Escape text for use inside a CSS/code context (used for the
 * admin "look at HTML" pane where we set textContent anyway).
 * Provided for completeness if markup is ever needed.
 */
function escapeAttr(value) {
  return escapeHtml(value).replace(/`/g, '&#96;');
}

/**
 * Validate a game display name on the client before sending.
 * Rules mirror the server: printable text, reasonable length,
 * no control characters. HTML is escaped for display, but we
 * also refuse obviously hostile payloads early.
 */
function validateGameName(raw) {
  const name = String(raw || '').trim();
  if (name.length < 1) return { ok: false, error: 'Give your game a name first!' };
  if (name.length > 40) return { ok: false, error: 'Game name is too long (max 40)' };
  // eslint-disable-next-line no-control-regex
  if (/[\u0000-\u001f\u007f]/.test(name)) {
    return { ok: false, error: 'Game name contains invalid characters' };
  }
  // A03: refuse markup in names (they are escaped anyway, but this keeps
  // the moderation queue readable and matches the server rule)
  if (name.includes('<') || name.includes('>')) {
    return { ok: false, error: 'Game name cannot contain < or >' };
  }
  return { ok: true, name };
}
