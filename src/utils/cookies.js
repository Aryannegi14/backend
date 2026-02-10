function cookieOptions() {
  const secure = process.env.NODE_ENV === 'production';
  const maxAge = 7 * 24 * 60 * 60 * 1000; // 7 days
  const opts = {
    httpOnly: true,
    secure,
    sameSite: 'lax',
    maxAge
  };
  if (process.env.COOKIE_DOMAIN) opts.domain = process.env.COOKIE_DOMAIN;
  return opts;
}

module.exports = { cookieOptions };
