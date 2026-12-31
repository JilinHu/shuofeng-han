const fs = require('fs'),
  esbuild = require('esbuild');
fs.mkdirSync('../outputs', { recursive: true });
const js = esbuild.buildSync({
  entryPoints: ['game.js'],
  bundle: true,
  loader: { '.m4a': 'binary' },
  write: false,
  platform: 'browser',
  target: 'es2020',
  minify: true,
  legalComments: 'none',
  charset: 'utf8',
  define: { __TEST__: process.argv.includes('test') ? 'true' : 'false' },
}).outputFiles[0].text;
const doc = fs
  .readFileSync('index.html', 'utf8')
  .replace('/*bundle*/', () => js.replace(/<\/script/gi, '<\\/script'))
  .replace(
    '</body>',
    () => '<!-- THREE.JS\n' + fs.readFileSync('THREE-LICENSE.txt', 'utf8') + '-->\n</body>',
  );
if (process.argv.includes('test')) {
  fs.writeFileSync('test.html', doc);
} else {
  fs.writeFileSync('../index.html', doc);
  // Offline release checks use this local copy.
  fs.writeFileSync('../outputs/Shuofeng.html', doc);
}
console.log('Built', Buffer.byteLength(doc));
