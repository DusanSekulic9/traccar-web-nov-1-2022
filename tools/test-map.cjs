const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');

const classes = {};
const context = vm.createContext({
    console, URL, TextDecoder, TextEncoder, setTimeout, clearTimeout,
    Ext: {
        define(name, value, ready) {
            classes[name] = value;
            if (ready) ready();
        }
    }
});
context.window = context;
context.self = context;
for (const file of [
    'lib/ol/ol.js', 'lib/ol-layerswitcher/ol-layerswitcher.js', 'lib/proj4/proj4.js',
    'app/view/map/BaseMap.js', 'app/GeofenceConverter.js', 'app/DeviceImages.js'
]) {
    vm.runInContext(fs.readFileSync('web/' + file, 'utf8'), context, { filename: file });
}

const { ol } = context;
assert.equal(typeof ol.control.LayerSwitcher, 'function');
const center = [20.4, 44.8];
const projected = ol.proj.transform(center, 'EPSG:4326', 'EPSG:3395');
const result = ol.proj.transform(projected, 'EPSG:3395', 'EPSG:4326');
assert.ok(Math.abs(result[1] - center[1]) < 1e-7 && Math.abs(result[0] - center[0]) < 1e-7);

const converter = classes['Traccar.GeofenceConverter'];
const view = new ol.View({ center: ol.proj.fromLonLat(center), zoom: 10 });
const marker = new ol.Feature(new ol.geom.Point(view.getCenter()));
const images = classes['Traccar.DeviceImages'];
images.getImageSvg = (color, zoom) => ({
    documentElement: { getAttribute: () => zoom ? '48' : '32' }
});
images.formatSrc = () => 'images/car.svg';
for (const zoom of [true, false]) {
    const icon = images.getImageIcon('#00ff00', zoom, 90, 'car');
    assert.deepEqual(Array.from(icon.getSize()), zoom ? [48, 48] : [32, 32]);
}
for (const wkt of [
    'CIRCLE (44.8 20.4, 250)', 'LINESTRING (44.8 20.4, 45 21)',
    'POLYGON((44.8 20.4, 45 21, 44 21, 44.8 20.4))'
]) {
    const shape = converter.wktToGeometry(view, wkt);
    assert.ok(shape.getClosestPoint(marker.getGeometry().getCoordinates()).every(Number.isFinite));
    const saved = converter.geometryToWkt(view.getProjection(), shape.clone());
    assert.ok(saved.startsWith(shape.getType().toUpperCase()));
    if (shape.getType() === 'Circle') assert.match(saved, /, 250\.0\)$/);
}
console.log('Map projection, layer switcher, marker and geofences OK');
