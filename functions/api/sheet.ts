export async function onRequest(context: { request: Request }) {
  const url = new URL(context.request.url);
  const target = url.searchParams.get('url');
  if (!target || !target.startsWith('https://google.com')) {
    return new Response('Invalid URL', { status: 400 });
  }
  const res = await fetch(target, {
    headers: { 'User-Agent': 'Mozilla/5.0' },
  });
  const text = await res.text();
  return new Response(text, {
    status: res.status,
    headers: { 'Content-Type': 'text/plain; charset=utf-8' },
  });
}
