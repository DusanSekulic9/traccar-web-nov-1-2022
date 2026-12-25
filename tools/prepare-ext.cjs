const fs = require('node:fs');
const path = require('node:path');
const { createHash } = require('node:crypto');
const { unzipSync } = require('fflate');

const root = 'ext-7.0.0/';
const url = 'https://cdn.sencha.com/ext/gpl/ext-7.0.0-gpl.zip';
const sha256 = '4afa3328474486173eb7cdd04f67d1ad241c4972b50cd7e0656bc1fbb4df757c';
const destination = 'node_modules/ext-7.0.0';
const required = [
  'build/classic/locale/', 'build/classic/theme-triton/', 'build/packages/charts/classic/',
  'packages/core/src/', 'packages/core/overrides/', 'classic/classic/src/', 'classic/classic/overrides/',
  'licenses/'
];

module.exports = async function prepareExt() {
  const marker = path.join(destination, '.sha256');
  if (fs.existsSync(marker) && fs.readFileSync(marker, 'utf8') === sha256 &&
      fs.existsSync(path.join(destination, 'build/ext-all.js'))) {
    return;
  }

  let archive;
  if (process.env.EXTJS_GPL_ZIP) {
    archive = fs.readFileSync(process.env.EXTJS_GPL_ZIP);
  } else {
    console.log('Downloading Ext JS Classic from ' + url);
    const response = await fetch(url);
    if (!response.ok) throw new Error('Ext JS download failed: ' + response.status);
    archive = new Uint8Array(await response.arrayBuffer());
  }
  if (createHash('sha256').update(archive).digest('hex') !== sha256) {
    throw new Error('Invalid Ext JS archive SHA-256');
  }
  const files = unzipSync(archive, {
    filter({ name }) {
      if (!name.startsWith(root) || name.endsWith('/')) return false;
      const file = name.slice(root.length);
      return ['build/ext-all.js', 'license.txt', 'license-include.txt'].includes(file) ||
        required.some(prefix => file.startsWith(prefix));
    }
  });
  for (const [name, contents] of Object.entries(files)) {
    const file = name.slice(root.length);
    if (file.includes('\\') || file.split('/').includes('..')) throw new Error('Invalid Ext JS path');
    const target = path.join(destination, file);
    fs.mkdirSync(path.dirname(target), { recursive: true });
    fs.writeFileSync(target, contents);
  }
  fs.writeFileSync(marker, sha256);
};
