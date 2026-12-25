# [Traccar Web Interface](https://www.traccar.org)

## Overview

Traccar is open source server for various GPS tracking devices. This repository contains web interface for the Traccar platform. For back-end checkout [main Traccar repository](https://github.com/tananaev/traccar).

## Modern web app

New web app for Traccar. It uses modern technologies like React, Material UI etc. For more information on how to build it please check the [modern app documentation](https://www.traccar.org/build-web-app/).

## Legacy web app

The legacy app in `web/` uses Ext JS Classic 7.0.0 GPL. Use Node 24, JDK 17 and Sencha Cmd 8.1.0 on PATH.

Run `npm ci` from the repository root. The postinstall script fetches the [Sencha GPL archive](https://cdn.sencha.com/ext/gpl/ext-7.0.0-gpl.zip), verifies its SHA-256 and prepares the local files under `web/lib`. For an offline copy, set `EXTJS_GPL_ZIP` to the full path of the original ZIP before installation. The same checksum is required.

Run `npm run lint`, `npm test` and `npm run build` to validate the map libraries and generate `web/app.min.js`. Serve `web/` through the Traccar backend. Use `debug.html` during development and `release.html` for the compiled app.

## Team

- Anton Tananaev ([anton@traccar.org](mailto:anton@traccar.org))
- Andrey Kunitsyn ([andrey@traccar.org](mailto:andrey@traccar.org))

## License

Modern app uses Apache License, Version 2.0 license.

Legacy app uses The GNU General Public License v3.0 license.
