const fs = require('node:fs');
const path = require('node:path');

process.chdir(path.resolve(__dirname, '..'));
function copy(source, target) {
  const destination = path.join('web/lib', target);
  fs.mkdirSync(path.dirname(destination), { recursive: true });
  fs.cpSync(path.join('node_modules', source), destination, { recursive: true });
}

async function prepareWeb() {
  await require('./prepare-ext.cjs')();
  for (const ext of ['css', 'js']) {
    copy(ext === 'js' ? 'ol/dist/ol.js' : 'ol/ol.css', 'ol/ol.' + ext);
    copy('ol-layerswitcher/dist/ol-layerswitcher.' + ext, 'ol-layerswitcher/ol-layerswitcher.' + ext);
  }
  copy('proj4/dist/proj4.js', 'proj4/proj4.js');
  for (const file of ['ext-all.js', 'classic/locale', 'classic/theme-triton', 'packages/charts/classic']) {
    copy('ext-7.0.0/build/' + file, 'extjs/' + file);
  }
  copy('ext-7.0.0/license.txt', 'extjs/license.txt');
  copy('ext-7.0.0/licenses', 'extjs/licenses');
  fs.writeFileSync('web/lib/.ready', '7.0.0');
}

prepareWeb().catch(error => {
  console.error(error);
  process.exitCode = 1;
});
