const http = require('node:http');
const fs = require('node:fs');
const path = require('node:path');
const { routeApi } = require('./src/battleApi');

const DIST_DIR = path.join(__dirname, 'client', 'dist');
// The same addresses as in vercel.json.
const PAGES = { '/': '/index.html', '/privacy': '/privacy.html' };
const MAX_BODY_LENGTH = 1_000_000;
const MIME_TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.webmanifest': 'application/manifest+json',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.webp': 'image/webp',
  '.ico': 'image/x-icon',
  '.woff2': 'font/woff2',
};

async function readJsonBody(req) {
  const chunks = [];
  let length = 0;
  for await (const chunk of req.iterator({ destroyOnReturn: false })) {
    length += chunk.length;
    if (length > MAX_BODY_LENGTH) {
      req.resume();
      return { exceeded: true };
    }
    chunks.push(chunk);
  }
  return { body: length ? JSON.parse(Buffer.concat(chunks, length).toString('utf8')) : {} };
}

function sendJson(res, statusCode, payload) {
  res.writeHead(statusCode, {
    'Content-Type': MIME_TYPES['.json'],
    'Cache-Control': 'no-store',
  });
  res.end(JSON.stringify(payload));
}

async function serveStaticFile(res, pathname, hasBuild, headOnly) {
  const isIllustration = pathname.startsWith('/illustrations/');
  const root = hasBuild && !isIllustration ? DIST_DIR : __dirname;
  const filePath = path.resolve(root, '.' + (PAGES[pathname] ?? pathname));
  if (!filePath.startsWith(root + path.sep)) {
    sendJson(res, 403, { error: 'Forbidden' });
    return;
  }
  if (root === __dirname && pathname !== '/' && pathname !== '/index.html' && !isIllustration) {
    sendJson(res, 404, { error: 'Not found' });
    return;
  }

  try {
    const data = await fs.promises.readFile(filePath);
    const ext = path.extname(filePath);
    res.writeHead(200, { 'Content-Type': MIME_TYPES[ext] || 'application/octet-stream' });
    res.end(headOnly ? undefined : data);
  } catch {
    sendJson(res, 404, { error: 'Not found' });
  }
}

function createServer() {
  const hasBuild = fs.existsSync(path.join(DIST_DIR, 'index.html'));
  return http.createServer(async (req, res) => {
    try {
      const { pathname } = new URL(req.url, 'http://localhost');
      if (pathname.startsWith('/api/')) {
        const request = req.method === 'POST' ? await readJsonBody(req) : {};
        if (request.exceeded) {
          sendJson(res, 413, { error: 'Payload too large' });
          return;
        }
        const { statusCode, payload } = routeApi(req.method, pathname, request.body);
        sendJson(res, statusCode, payload);
      } else if (req.method === 'GET' || req.method === 'HEAD') {
        await serveStaticFile(res, pathname, hasBuild, req.method === 'HEAD');
      } else {
        sendJson(res, 405, { error: 'Method not allowed' });
      }
    } catch (error) {
      const statusCode = error instanceof SyntaxError ? 400 : 500;
      sendJson(res, statusCode, {
        error: statusCode === 400 ? 'Invalid JSON body' : 'Internal server error',
      });
    }
  });
}

function startServer(port = Number(process.env.PORT) || 3000) {
  const server = createServer();
  server.listen(port, () => {
    console.log(`Pokemon Custom Battle Simulator listening on http://localhost:${port}`);
  });
  return server;
}

if (require.main === module) {
  startServer();
}

module.exports = { createServer, startServer };
