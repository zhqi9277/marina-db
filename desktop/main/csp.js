const DEV_SOURCES = 'http://127.0.0.1:* ws://127.0.0.1:*';

function policyParts({ dev = false } = {}) {
  return [
    "default-src 'self'",
    `script-src 'self'${dev ? " 'unsafe-eval'" : ''}`,
    "style-src 'self' 'unsafe-inline'",
    "img-src 'self' data:",
    "font-src 'self' data:",
    `connect-src 'self'${dev ? ` ${DEV_SOURCES}` : ''}`,
    "object-src 'none'",
    "base-uri 'none'",
    "form-action 'none'",
  ];
}

/**
 * Policy injected into index.html as a <meta> tag. Chromium ignores
 * `frame-ancestors` there and logs a console error, so it is left out.
 */
export function contentSecurityPolicy(options) {
  return `${policyParts(options).join('; ')};`;
}

/** Policy for response headers, where `frame-ancestors` is enforced. */
export function contentSecurityPolicyHeader(options) {
  return `${[...policyParts(options), "frame-ancestors 'none'"].join('; ')};`;
}
