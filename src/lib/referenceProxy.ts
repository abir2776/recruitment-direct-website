/** Token-bound HTML compatibility routes and JSON API for the RD React forms. */
const TOKEN = /^[A-Za-z0-9_-]{32}$/;
const MAX_BODY_BYTES = 65536;
const PRIVATE_HEADERS = {
  'Cache-Control': 'private, no-store, max-age=0',
  'Referrer-Policy': 'no-referrer',
  'X-Robots-Tag': 'noindex, nofollow',
  'X-Content-Type-Options': 'nosniff',
};

export function referenceError(status: number, message: string) {
  return new Response(`<!doctype html><html lang="en-GB"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>Reference request</title></head><body style="font-family:Arial,sans-serif;max-width:640px;margin:60px auto;padding:24px;line-height:1.6"><h1>Reference request</h1><p>${message}</p><p>Need help? Call <a href="tel:01324613198">01324 613198</a>.</p></body></html>`, {
    status, headers: { ...PRIVATE_HEADERS, 'Content-Type': 'text/html; charset=utf-8' },
  });
}

function backendBase() {
  const url = new URL(process.env.CALLPILOT_REFERENCE_BASE_URL || 'https://api.callpilot.pro');
  if (url.protocol !== 'https:' || url.username || url.password || url.search || url.hash || url.pathname !== '/') {
    throw new Error('Configure the HTTPS CallPilot origin without a path.');
  }
  return url.origin;
}

export async function proxyReference(request: Request, parts: string[]) {
  const form = parts.length >= 2 && ['r', 'q'].includes(parts[0]) && TOKEN.test(parts[1]) &&
    (parts.length === 2 || (parts.length === 3 && parts[0] === 'q' && parts[2] === 'requirements'));
  const asset = parts.length >= 2 && parts[0] === 'static' && parts.slice(1).every(
    part => /^[A-Za-z0-9_-][A-Za-z0-9_.-]*$/.test(part) && !part.includes('..'));
  if (!form && !asset) return referenceError(404, 'This reference link is invalid. Please use the link in your email.');
  if (!['GET', 'POST'].includes(request.method) || (asset && request.method !== 'GET')) {
    return referenceError(405, 'This request method is not supported.');
  }
  return forwardReference(request, parts.join('/'), referenceError);
}

async function forwardReference(request: Request, path: string, failure: typeof referenceError) {
  const headers: Record<string, string> = {};
  let body: Uint8Array | undefined;
  if (request.method === 'POST') {
    const contentType = request.headers.get('Content-Type') || '';
    if (!contentType.toLowerCase().startsWith('application/x-www-form-urlencoded')) {
      return failure(415, 'Please submit the reference form using its Submit button.');
    }
    if (Number(request.headers.get('Content-Length') || 0) > MAX_BODY_BYTES) {
      return failure(413, 'The form submission is too large. Please shorten your answers.');
    }
    const reader = request.body?.getReader();
    const chunks: Uint8Array[] = [];
    let size = 0;
    if (reader) {
      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        size += value.byteLength;
        if (size > MAX_BODY_BYTES) {
          await reader.cancel();
          return failure(413, 'The form submission is too large. Please shorten your answers.');
        }
        chunks.push(value);
      }
    }
    body = new Uint8Array(size);
    let offset = 0;
    for (const chunk of chunks) { body.set(chunk, offset); offset += chunk.byteLength; }
    headers['Content-Type'] = contentType;
  }
  try {
    const response = await fetch(`${backendBase()}/reference/${path}`, {
      method: request.method, headers, body: body as BodyInit | undefined,
      cache: 'no-store', redirect: 'manual', signal: AbortSignal.timeout(30000),
    });
    // These forms have no redirects. Never send the browser to an upstream Location.
    if (response.status >= 300 && response.status < 400) {
      await response.body?.cancel();
      return failure(502, 'The reference form is temporarily unavailable. Please try again shortly.');
    }
    return new Response(response.body, { status: response.status, headers: {
      ...PRIVATE_HEADERS, 'Content-Type': response.headers.get('Content-Type') || 'text/html; charset=utf-8',
    } });
  } catch {
    // A timed-out POST may already have been received. Do not replay it automatically.
    return failure(503, 'We could not confirm the response. Please reopen your email link to check before submitting again.');
  }
}

export async function openReference(request: Request, kind: 'r' | 'q') {
  const tokens = new URL(request.url).searchParams.getAll('d');
  if (tokens.length !== 1 || !TOKEN.test(tokens[0])) {
    return referenceError(404, 'Please open the personal reference link in your email. Contact your consultant if you need a replacement link.');
  }
  return proxyReference(request, [kind, tokens[0]]);
}


function referenceDataError(status: number, message: string) {
  return Response.json({ error: message }, { status, headers: PRIVATE_HEADERS });
}

export async function proxyReferenceData(request: Request, kind: string, token: string) {
  if (!['r', 'q'].includes(kind) || !TOKEN.test(token)) {
    return referenceDataError(404, 'This reference link is invalid. Please use the personal link in your email.');
  }
  if (!['GET', 'POST'].includes(request.method)) return referenceDataError(405, 'This request method is not supported.');
  const response = await forwardReference(request, `forms/${kind}/${token}`, referenceDataError);
  if (!(response.headers.get('Content-Type') || '').includes('application/json')) {
    await response.body?.cancel();
    return referenceDataError(502, 'The reference service could not confirm the result. Your entries are kept here. Check submission status before trying again.');
  }
  return response;
}
