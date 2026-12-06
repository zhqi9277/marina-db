const DEV_SOURCES = 'http://127.0.0.1:* ws://127.0.0.1:*';

export function contentSecurityPolicy({ dev = false } = {}) {
  const parts = [
    "default-src 'self'",
    `script-src 'self'${dev ? " 'unsafe-eval'" : ''}`,
    "style-src 'self' 'unsafe-inline'",
    "img-src 'self' data:",
    "font-src 'self' data:",
    `connect-src 'self'${dev ? ` ${DEV_SOURCES}` : ''}`,
    "object-src 'none'",
    "base-uri 'none'",
    "form-action 'none'",
    "frame-ancestors 'none'",
  ];
  return `${parts.join('; ')};`;
}
