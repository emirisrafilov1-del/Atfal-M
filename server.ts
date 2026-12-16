import express from 'express';
import path from 'path';
import { fileURLToPath } from 'url';
import { createServer as createViteServer } from 'vite';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const PORT = 3000;

function parseCsv(csvText: string): string[][] {
  const rows: string[][] = [];
  let currentRow: string[] = [];
  let currentField = '';
  let inQuotes = false;

  for (let i = 0; i < csvText.length; i++) {
    const ch = csvText[i];

    if (inQuotes) {
      if (ch === '"') {
        if (csvText[i + 1] === '"') {
          currentField += '"';
          i++;
        } else {
          inQuotes = false;
        }
      } else {
        currentField += ch;
      }
    } else {
      if (ch === '"') {
        inQuotes = true;
      } else if (ch === ',') {
        currentRow.push(currentField);
        currentField = '';
      } else if (ch === '\r') {
        if (csvText[i + 1] === '\n') {
          i++;
        }
        currentRow.push(currentField);
        rows.push(currentRow);
        currentRow = [];
        currentField = '';
      } else if (ch === '\n') {
        currentRow.push(currentField);
        rows.push(currentRow);
        currentRow = [];
        currentField = '';
      } else {
        currentField += ch;
      }
    }
  }

  if (currentField.length > 0 || currentRow.length > 0) {
    currentRow.push(currentField);
    rows.push(currentRow);
  }

  return rows;
}

function decodeHtmlEntities(input: string): string {
  return input
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>');
}

async function startServer() {
  const app = express();
  app.use(express.json());

  app.get('/api/sheet', async (req, res) => {
    const target = String(req.query.url || '').trim();
    if (!target) {
      res.status(400).json({ error: 'Не указан параметр url.' });
      return;
    }

    let parsedTarget: URL;
    try {
      parsedTarget = new URL(target);
    } catch {
      res.status(400).json({ error: 'Некорректный адрес запроса.' });
      return;
    }

    const allowedHosts = new Set([
      'docs.google.com',
      'google.com',
      'www.google.com',
    ]);
    if (
      parsedTarget.protocol !== 'https:' ||
      !allowedHosts.has(parsedTarget.hostname.toLowerCase())
    ) {
      res.status(403).json({ error: 'Разрешены только адреса Google.' });
      return;
    }

    try {
      const upstream = await fetch(parsedTarget.toString(), {
        redirect: 'follow',
        headers: {
          'User-Agent': 'Mozilla/5.0 (compatible; AtfalSchoolViewer/1.0)',
        },
      });
      const contentType =
        upstream.headers.get('content-type') || 'text/plain; charset=utf-8';
      const buffer = Buffer.from(await upstream.arrayBuffer());
      res.status(upstream.status);
      res.setHeader('Content-Type', contentType);
      res.setHeader('Cache-Control', 'no-store');
      res.send(buffer);
    } catch {
      res.status(502).json({ error: 'Ошибка прокси при обращении к Google.' });
    }
  });

  // Public read-only Google Sheets proxy (no OAuth required for link-shared sheets)
  app.get('/api/public-sheet/meta', async (req, res) => {
    const spreadsheetId = String(req.query.spreadsheetId || '').trim();
    if (!/^[a-zA-Z0-9-_]{10,100}$/.test(spreadsheetId)) {
      res.status(400).json({ error: 'Некорректный идентификатор таблицы.' });
      return;
    }

    try {
      const url = `https://docs.google.com/spreadsheets/d/${encodeURIComponent(
        spreadsheetId
      )}/htmlview`;
      const response = await fetch(url, {
        headers: {
          'User-Agent': 'Mozilla/5.0 (compatible; AtfalSchoolViewer/1.0)',
        },
      });

      if (!response.ok) {
        res.status(response.status).json({
          error:
            response.status === 401 || response.status === 403
              ? 'Таблица закрыта для просмотра по ссылке. Попросите учителя включить доступ «Все, у кого есть ссылка» или войдите как редактор.'
              : `Не удалось загрузить таблицу (HTTP ${response.status}).`,
        });
        return;
      }

      const html = await response.text();
      if (
        html.includes('accounts.google.com/ServiceLogin') ||
        html.includes('Request access')
      ) {
        res.status(403).json({
          error:
            'У этой таблицы отключён просмотр по ссылке. Войдите через Google как участник с доступом.',
        });
        return;
      }

      const titleMatch = html.match(/<title>([^<]+)<\/title>/i);
      const rawTitle = titleMatch ? decodeHtmlEntities(titleMatch[1]) : 'Журнал';
      const title = rawTitle
        .replace(/\s*-\s*Google\s*(Sheets|Spreadsheets|Таблицы).*$/i, '')
        .trim();

      const seenGids = new Set<number>();
      const sheets: Array<{ sheetId: number; title: string }> = [];

      const tabRegex =
        /items\.push\(\{name:\s*"([^"]+)",\s*pageUrl:\s*"[^"]*",\s*gid:\s*"(\d+)"/g;
      let match: RegExpExecArray | null;
      while ((match = tabRegex.exec(html)) !== null) {
        const sheetName = decodeHtmlEntities(match[1]);
        const gid = Number(match[2]);
        if (!seenGids.has(gid)) {
          seenGids.add(gid);
          sheets.push({ sheetId: gid, title: sheetName });
        }
      }

      res.json({
        spreadsheetId,
        title: title || 'Школьный журнал',
        sheets,
      });
    } catch (err) {
      console.error('Error fetching public spreadsheet metadata:', err);
      res.status(500).json({ error: 'Ошибка соединения с Google Таблицами.' });
    }
  });

  app.get('/api/public-sheet/values', async (req, res) => {
    const spreadsheetId = String(req.query.spreadsheetId || '').trim();
    const gid = String(req.query.gid ?? '0').trim();

    if (!/^[a-zA-Z0-9-_]{10,100}$/.test(spreadsheetId)) {
      res.status(400).json({ error: 'Некорректный идентификатор таблицы.' });
      return;
    }
    if (!/^\d+$/.test(gid)) {
      res.status(400).json({ error: 'Некорректный идентификатор листа (gid).' });
      return;
    }

    try {
      const csvUrl = `https://docs.google.com/spreadsheets/d/${encodeURIComponent(
        spreadsheetId
      )}/export?format=csv&gid=${encodeURIComponent(gid)}`;
      const response = await fetch(csvUrl, {
        headers: {
          'User-Agent': 'Mozilla/5.0 (compatible; AtfalSchoolViewer/1.0)',
        },
      });

      if (!response.ok) {
        res.status(response.status).json({
          error:
            response.status === 401 || response.status === 403
              ? 'Нет доступа к просмотру листа по ссылке.'
              : `Не удалось загрузить лист (HTTP ${response.status}).`,
        });
        return;
      }

      const contentType = response.headers.get('content-type') || '';
      const bodyText = await response.text();
      if (
        contentType.includes('text/html') &&
        bodyText.includes('ServiceLogin')
      ) {
        res.status(403).json({
          error: 'Таблица требует входа в Google-аккаунт.',
        });
        return;
      }

      const values = parseCsv(bodyText);
      res.json({ values });
    } catch (err) {
      console.error('Error fetching public sheet CSV:', err);
      res.status(500).json({ error: 'Не удалось прочитать данные таблицы.' });
    }
  });

  const isProd = process.env.NODE_ENV === 'production';
  if (isProd) {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  } else {
    const vite = await createViteServer({
      server: { middlewareMode: true, hmr: false, ws: false },
      appType: 'spa',
      plugins: [
        {
          name: 'disable-vite-client-websocket',
          enforce: 'post',
          transform(code, id) {
            if (id.includes('/vite/dist/client/client.mjs')) {
              return code
                .replace(
                  /const transport = normalizeModuleRunnerTransport\([\s\S]*?let willUnload = false;/,
                  'const transport = { async connect() {}, async disconnect() {}, async send() {}, async invoke() { return undefined; } };\nlet willUnload = false;'
                )
                .replace(
                  'transport.connect(createHMRHandler(handleMessage));',
                  'void 0;'
                )
                .replace(
                  'setupForwardConsoleHandler(transport, forwardConsole);',
                  'void 0;'
                );
            }
          },
        },
      ],
    });
    app.use(vite.middlewares);
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Server listening on http://localhost:${PORT}`);
  });
}

startServer();
