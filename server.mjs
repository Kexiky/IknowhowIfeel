import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { handleApiRequest, getDataDir, isTelegramMode } from './storage.mjs';
import { startTelegramBot } from './telegram-bot.mjs';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const DIST_DIR = path.join(__dirname, 'dist');
const PORT = Number(process.env.PORT || 3333);
const HOST = process.env.HOST || '127.0.0.1';

const MIME_TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.mjs': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.webp': 'image/webp',
  '.ico': 'image/x-icon',
  '.woff2': 'font/woff2',
  '.woff': 'font/woff',
};

function serveStatic(req, res) {
  const rawUrl = (req.url || '/').split('?')[0];
  let safePath = path.normalize(rawUrl).replace(/^(\.\.[/\\])+/, '');
  if (safePath === '/' || safePath === '\\') {
    safePath = 'index.html';
  }
  const relPath = safePath.startsWith(path.sep) ? safePath.slice(1) : safePath;
  let filePath = path.join(DIST_DIR, relPath);

  const resolvedDist = path.resolve(DIST_DIR);
  const resolvedFile = path.resolve(filePath);
  if (resolvedFile !== resolvedDist && !resolvedFile.startsWith(resolvedDist + path.sep)) {
    res.statusCode = 403;
    res.end('Forbidden');
    return;
  }

  if (!fs.existsSync(filePath) || fs.statSync(filePath).isDirectory()) {
    filePath = path.join(DIST_DIR, 'index.html');
  }

  if (!fs.existsSync(filePath)) {
    res.statusCode = 404;
    res.setHeader('Content-Type', 'text/plain; charset=utf-8');
    res.end('Сборка dist/ не найдена. Выполните npm run build.');
    return;
  }

  const ext = path.extname(filePath).toLowerCase();
  res.statusCode = 200;
  res.setHeader('Content-Type', MIME_TYPES[ext] || 'application/octet-stream');
  fs.createReadStream(filePath).pipe(res);
}

const server = http.createServer((req, res) => {
  res.setHeader('Referrer-Policy', 'no-referrer');
  res.setHeader('X-Content-Type-Options', 'nosniff');
  const pathname = (req.url || '/').split('?')[0];
  if (pathname === '/health' || pathname.startsWith('/api/')) {
    handleApiRequest(req, res);
    return;
  }
  serveStatic(req, res);
});

let botHandle = null;

server.on('error', (err) => {
  if (err && err.code === 'EADDRINUSE') {
    console.log(`Тетрадь уже запущена на http://${HOST}:${PORT}`);
    process.exit(0);
  }
  console.error('Ошибка сервера:', err);
  process.exit(1);
});

server.listen(PORT, HOST, async () => {
  console.log('');
  console.log('  Интерактивная рабочая тетрадь «Осознанное самосострадание»');
  console.log(`  Сервер слушает: http://${HOST}:${PORT} (режим: ${isTelegramMode() ? 'telegram' : 'local'})`);
  console.log(`  Данные хранятся в: ${getDataDir()}`);

  if (process.env.BOT_TOKEN && process.env.ENABLE_BOT_POLLING !== 'false') {
    try {
      botHandle = await startTelegramBot();
    } catch (err) {
      console.error('  [bot] Не удалось запустить Telegram-бота:', err);
    }
  }
  console.log('');
});

async function shutdown(signal) {
  console.log(`\nПолучен ${signal}, останавливаемся…`);
  if (botHandle) {
    await botHandle.stop();
  }
  server.close(() => {
    process.exit(0);
  });
  setTimeout(() => process.exit(0), 2500).unref();
}

process.on('SIGINT', () => void shutdown('SIGINT'));
process.on('SIGTERM', () => void shutdown('SIGTERM'));
