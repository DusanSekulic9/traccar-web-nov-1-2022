const fs = require('node:fs');
const path = require('node:path');

process.chdir(path.resolve(__dirname, '..'));
if (!fs.existsSync('node_modules/extjs-gpl/build/ext-all.js')) {
  throw new Error('Run npm.cmd ci --ignore-scripts in ' + process.cwd());
}

// Windows equivalent of the legacy package.json Bash postinstall.
function copy(source, target) {
  const destination = path.join('web/lib', target);
  fs.mkdirSync(path.dirname(destination), { recursive: true });
  fs.cpSync(path.join('node_modules', source), destination, { recursive: true });
}
for (const ext of ['css', 'js']) {
  copy(ext === 'js' ? 'ol/dist/ol.js' : 'ol/ol.css', 'ol/ol.' + ext);
  copy('ol-layerswitcher/dist/ol-layerswitcher.' + ext, 'ol-layerswitcher/ol-layerswitcher.' + ext);
}
copy('proj4/dist/proj4.js', 'proj4/proj4.js');
for (const file of ['ext-all.js', 'classic/locale', 'classic/theme-triton', 'packages/charts/classic']) {
  copy('extjs-gpl/build/' + file, 'extjs/' + file);
}
fs.writeFileSync('web/lib/.ready', '');
