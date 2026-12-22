// Cloudflare Pages Function for background Webpushr notifications on atfal-m.pages.dev
// Configure WEBPUSHR_KEY and WEBPUSHR_AUTH_TOKEN in Cloudflare Pages -> Settings -> Environment variables.

interface PagesEnv {
  WEBPUSHR_KEY?: string;
  WEBPUSHR_AUTH_TOKEN?: string;
}

const OFFICIAL_TARGET_URL = 'https://atfal-m.pages.dev';

export const onRequestPost = async (context: {
  request: Request;
  env: PagesEnv;
}): Promise<Response> => {
  const { request, env } = context;

  if (request.headers.get('X-Requested-With') !== 'AtfalSchool') {
    return new Response(
      JSON.stringify({ ok: false, error: 'Invalid request origin header' }),
      { status: 403, headers: { 'Content-Type': 'application/json' } }
    );
  }

  const webpushrKey = env.WEBPUSHR_KEY?.trim();
  const webpushrAuthToken = env.WEBPUSHR_AUTH_TOKEN?.trim();
  if (!webpushrKey || !webpushrAuthToken) {
    return new Response(
      JSON.stringify({ ok: false, configured: false }),
      { status: 503, headers: { 'Content-Type': 'application/json' } }
    );
  }

  let body: { title?: unknown; message?: unknown; target_url?: unknown };
  try {
    body = (await request.json()) as {
      title?: unknown;
      message?: unknown;
      target_url?: unknown;
    };
  } catch {
    return new Response(
      JSON.stringify({ ok: false, error: 'Invalid JSON' }),
      { status: 400, headers: { 'Content-Type': 'application/json' } }
    );
  }

  const rawTitle = typeof body.title === 'string' ? body.title.trim() : '';
  const rawMessage = typeof body.message === 'string' ? body.message.trim() : '';
  const rawTargetUrl = typeof body.target_url === 'string' ? body.target_url.trim() : '';

  if (!rawMessage) {
    return new Response(
      JSON.stringify({ ok: false, error: 'Message is required' }),
      { status: 400, headers: { 'Content-Type': 'application/json' } }
    );
  }

  let safeTargetUrl = OFFICIAL_TARGET_URL;
  if (rawTargetUrl) {
    try {
      const parsed = new URL(rawTargetUrl);
      if (
        parsed.protocol === 'https:' &&
        (parsed.hostname === 'atfal-m.pages.dev' || parsed.hostname.endsWith('.atfal-m.pages.dev'))
      ) {
        safeTargetUrl = parsed.toString();
      }
    } catch {
      safeTargetUrl = OFFICIAL_TARGET_URL;
    }
  }

  try {
    const upstream = await fetch('https://api.webpushr.com/v1/notification/send/all', {
      method: 'POST',
      headers: {
        webpushrKey,
        webpushrAuthToken,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        title: (rawTitle || 'Новое сообщение в чате').slice(0, 100),
        message: rawMessage.slice(0, 240),
        target_url: safeTargetUrl,
      }),
    });

    if (!upstream.ok) {
      return new Response(
        JSON.stringify({ ok: false, status: upstream.status }),
        { status: 502, headers: { 'Content-Type': 'application/json' } }
      );
    }

    return new Response(
      JSON.stringify({ ok: true }),
      { status: 200, headers: { 'Content-Type': 'application/json' } }
    );
  } catch {
    return new Response(
      JSON.stringify({ ok: false, error: 'Upstream error' }),
      { status: 502, headers: { 'Content-Type': 'application/json' } }
    );
  }
};
