/**
 * Reliable clipboard copy helper that works on desktop, iOS Safari, Android WebView,
 * and inside sandboxed iframes where navigator.clipboard may reject.
 */
export async function copyTextSafely(text: string): Promise<boolean> {
  if (!text) return false;

  try {
    if (navigator.clipboard && typeof navigator.clipboard.writeText === 'function') {
      await navigator.clipboard.writeText(text);
      return true;
    }
  } catch {
    // Fallback below
  }

  try {
    const textarea = document.createElement('textarea');
    textarea.value = text;
    textarea.setAttribute('readonly', '');
    textarea.style.position = 'fixed';
    textarea.style.top = '-9999px';
    textarea.style.left = '-9999px';
    textarea.style.opacity = '0';
    textarea.style.fontSize = '16px';
    document.body.appendChild(textarea);

    textarea.focus();
    textarea.select();
    textarea.setSelectionRange(0, text.length);

    const ok = document.execCommand('copy');
    document.body.removeChild(textarea);
    return ok;
  } catch {
    return false;
  }
}

export function formatQuoteBlock(text: string, author?: string): string {
  const clean = text.trim();
  if (!clean) return '';
  if (author && author.trim()) {
    return `❝ Цитата: «${clean}» — ${author.trim()}`;
  }
  return `❝ Цитата: «${clean}»`;
}

export function formatPlainQuote(text: string, author?: string, dateLabel?: string): string {
  const clean = text.trim();
  if (!clean) return '';
  const meta = [author?.trim(), dateLabel?.trim()].filter(Boolean).join(', ');
  return meta ? `«${clean}» — ${meta}` : `«${clean}»`;
}
