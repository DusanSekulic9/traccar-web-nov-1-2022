const assert = require('node:assert/strict');
const fs = require('node:fs');

const loader = fs.readFileSync('web/load.js', 'utf8');
for (const [, path] of loader.matchAll(/add(?:Style|Script)File\('(lib\/[^']+)'\)/g)) {
    assert.ok(fs.existsSync('web/' + path), path);
}
for (const [, code] of loader.matchAll(/code: '([^']+)'/g)) {
    assert.ok(fs.existsSync('web/lib/extjs/classic/locale/locale-' + code + '.js'), code);
}
console.log('Legacy libraries and locales OK');
