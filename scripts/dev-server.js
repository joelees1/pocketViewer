const fs = require('node:fs');
const http = require('node:http');
const path = require('node:path');

const root = path.resolve(__dirname, '../data');
const port = Number(process.env.PORT || 8765);
const clients = new Set();
const mimeTypes = {
  '.css': 'text/css; charset=utf-8',
  '.html': 'text/html; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.png': 'image/png',
  '.svg': 'image/svg+xml',
  '.webp': 'image/webp',
  '.woff2': 'font/woff2',
};

const server = http.createServer((request, response) => {
  const url = new URL(request.url, `http://${request.headers.host}`);

  if (url.pathname === '/__events') {
    response.writeHead(200, {
      'Cache-Control': 'no-cache',
      Connection: 'keep-alive',
      'Content-Type': 'text/event-stream',
    });
    response.write(': connected\n\n');
    clients.add(response);
    request.on('close', () => clients.delete(response));
    return;
  }

  let relativePath;
  try {
    relativePath = decodeURIComponent(url.pathname === '/' ? '/index.html' : url.pathname);
  } catch {
    response.writeHead(400).end('Bad request');
    return;
  }

  const filePath = path.resolve(root, `.${relativePath}`);
  if (!filePath.startsWith(`${root}${path.sep}`)) {
    response.writeHead(403).end('Forbidden');
    return;
  }

  fs.readFile(filePath, (error, content) => {
    if (error) {
      response.writeHead(error.code === 'ENOENT' ? 404 : 500).end('Not found');
      return;
    }

    const type = mimeTypes[path.extname(filePath)] || 'application/octet-stream';
    if (path.extname(filePath) === '.html') {
      content = Buffer.from(
        content.toString('utf8').replace(
          '</body>',
          '<script>new EventSource("/__events").addEventListener("reload", () => location.reload());</script></body>',
        ),
      );
    }

    response.writeHead(200, { 'Content-Type': type });
    response.end(content);
  });
});

fs.watch(root, { recursive: true }, () => {
  for (const client of clients) client.write('event: reload\ndata: changed\n\n');
});

server.listen(port, '127.0.0.1', () => {
  console.log(`PocketStudio preview serving at http://127.0.0.1:${port}`);
});
