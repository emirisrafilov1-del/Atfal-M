const ALLOWED_HOSTS = new Set([
  'docs.google.com',
  'google.com',
  'www.google.com',
  'docs.googleusercontent.com',
]);

export async function onRequestGet(context: {
  request: Request;
}): Promise<Response> {
  const reqUrl = new URL(context.request.url);
  const target = (reqUrl.searchParams.get('url') || '').trim();

  if (!target) {
    return new Response(
      JSON.stringify({ error: 'Не указан параметр url.' }),
      {
        status: 400,
        headers: { 'Content-Type': 'application/json; charset=utf-8' },
      }
    );
  }

  let parsedTarget: URL;
  try {
    parsedTarget = new URL(target);
  } catch {
    return new Response(
      JSON.stringify({ error: 'Некорректный адрес запроса.' }),
      {
        status: 400,
        headers: { 'Content-Type': 'application/json; charset=utf-8' },
      }
    );
  }

  if (
    parsedTarget.protocol !== 'https:' ||
    !ALLOWED_HOSTS.has(parsedTarget.hostname.toLowerCase())
  ) {
    return new Response(
      JSON.stringify({ error: 'Разрешены только адреса Google.' }),
      {
        status: 403,
        headers: { 'Content-Type': 'application/json; charset=utf-8' },
      }
    );
  }

  try {
    const upstream = await fetch(parsedTarget.toString(), {
      method: 'GET',
      redirect: 'follow',
      headers: {
        'User-Agent': 'Mozilla/5.0 (compatible; AtfalSchoolViewer/1.0)',
      },
    });

    const body = await upstream.arrayBuffer();
    const contentType =
      upstream.headers.get('content-type') || 'text/plain; charset=utf-8';

    return new Response(body, {
      status: upstream.status,
      headers: {
        'Content-Type': contentType,
        'Cache-Control': 'no-store',
      },
    });
  } catch {
    return new Response(
      JSON.stringify({ error: 'Ошибка прокси при обращении к Google.' }),
      {
        status: 502,
        headers: { 'Content-Type': 'application/json; charset=utf-8' },
      }
    );
  }
}
