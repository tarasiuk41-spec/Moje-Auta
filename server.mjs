import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { spawn } from 'node:child_process';

const port = 8765;
const address = 'http://127.0.0.1:' + port + '/';
const files = new Map([
  ['/', ['index.html','text/html']],
  ['/index.html', ['index.html','text/html']],
  ['/garage-ui.css', ['garage-ui.css','text/css']],
  ['/garage-main.js', ['garage-main.js','text/javascript']],
  ['/garage-ocr.mjs', ['garage-ocr.mjs','text/javascript']],
  ['/weekly-client.mjs', ['weekly-client.mjs','text/javascript']],
  ['/weekly-check.mjs', ['weekly-check.mjs','text/javascript']],
  ['/sw.js', ['sw.js','text/javascript']],
  ['/manifest.webmanifest', ['manifest.webmanifest','application/manifest+json']],
  ['/icon-192.png', ['icon-192.png','image/png']],
  ['/icon-512.png', ['icon-512.png','image/png']],
  ['/kokpit-samochod.png', ['kokpit-samochod.png','image/png']],
  ['/kokpit-mazda.png', ['kokpit-mazda.png','image/png']]
]);

const server = createServer(async (request,response) => {
  const file = files.get((request.url || '/').split('?')[0]);
  if (!file || !['GET','HEAD'].includes(request.method)) {
    response.writeHead(404).end();
    return;
  }
  try {
    const [name,mime] = file;
    const body = await readFile(new URL(name,import.meta.url));
    response.writeHead(200,{
      'Content-Type':mime.startsWith('image/') ? mime : mime + '; charset=utf-8',
      'Content-Length':body.length,
      'Cache-Control':'no-cache',
      'X-Content-Type-Options':'nosniff'
    });
    response.end(request.method === 'HEAD' ? undefined : body);
  } catch {
    response.writeHead(500).end();
  }
});

server.once('error',error => {
  console.error(error.code === 'EADDRINUSE' ? 'Port jest zajety. Jesli Moje Auta juz dziala, otworz ' + address : error.message);
  process.exitCode = 1;
});

server.listen(port,'127.0.0.1',() => {
  console.log('Moje Auta: ' + address + '\nCtrl+C zatrzymuje lokalny serwer.');
  if (process.argv.includes('--open') && process.platform === 'win32') {
    const browser = spawn('rundll32.exe',['url.dll,FileProtocolHandler',address],{detached:true,stdio:'ignore',windowsHide:true});
    browser.on('error',() => console.log('Otworz w przegladarce ' + address));
    browser.unref();
  }
});
