const siteVerifyUrl = 'https://challenges.cloudflare.com/turnstile/v0/siteverify';

export async function verifyTurnstile(request, token, env) {
  if (!env.TURNSTILE_SECRET_KEY) {
    return { ok: false, status: 503, error: 'Bot protection is not configured.' };
  }

  if (typeof token !== 'string' || !token) {
    return { ok: false, status: 400, error: 'Please complete the security check and try again.' };
  }

  const formData = new URLSearchParams({
    secret: env.TURNSTILE_SECRET_KEY,
    response: token
  });
  const clientIp = request.headers.get('CF-Connecting-IP');
  if (clientIp) formData.set('remoteip', clientIp);

  let response;
  try {
    response = await fetch(siteVerifyUrl, {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: formData
    });
  } catch (error) {
    console.error('Turnstile verification request failed:', error);
    return { ok: false, status: 502, error: 'Security verification is unavailable. Please try again later.' };
  }

  if (!response.ok) {
    console.error('Turnstile verification returned HTTP status:', response.status);
    return { ok: false, status: 502, error: 'Security verification is unavailable. Please try again later.' };
  }

  let result;
  try {
    result = await response.json();
  } catch (error) {
    console.error('Turnstile returned an invalid response:', error);
    return { ok: false, status: 502, error: 'Security verification is unavailable. Please try again later.' };
  }

  const origin = request.headers.get('Origin');
  const expectedHostname = origin ? new URL(origin).hostname : null;
  if (
    !result.success ||
    (expectedHostname && result.hostname !== expectedHostname)
  ) {
    return { ok: false, status: 403, error: 'Security verification failed. Please try again.' };
  }

  return { ok: true };
}
