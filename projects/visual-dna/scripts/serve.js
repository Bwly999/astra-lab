'use strict';
// This local-only server exposes the app's public assets, never the project root.
const { createServer } = require('node:http');
const { readFile } = require('node:fs/promises');
const path = require('node:path');

const types = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.woff2': 'font/woff2',
};
function localServer() {
  return createServer(async (request, response) => {
    const uri = request.url.split('?')[0];
    const filename = uri === '/' ? '/index.html' : uri;
    const allowed = /^\/(?:index\.html|src\/[a-z]+\.(?:css|js)|assets\/(?:mark\.svg|inter-latin\.woff2))$/.test(
      filename
    );
    if (!allowed || !['GET', 'HEAD'].includes(request.method)) {
      response.writeHead(404);
      response.end('Not found');
      return;
    }
    try {
      const bytes = await readFile(path.join(__dirname, '..', filename));
      response.writeHead(200, {
        'Content-Type': types[path.extname(filename)],
        'Cache-Control': 'no-store',
        'Content-Length': bytes.length,
        'X-Content-Type-Options': 'nosniff',
        'Referrer-Policy': 'no-referrer',
      });
      response.end(request.method === 'HEAD' ? undefined : bytes);
    } catch {
      response.writeHead(404);
      response.end('Not found');
    }
  });
}
if (require.main === module) {
  const server = localServer();
  const port = Number(process.argv[2] || 4173);
  server.listen(port, '127.0.0.1', () =>
    console.log('Visual DNA running at http://127.0.0.1:' + server.address().port)
  );
}
module.exports = { localServer };
