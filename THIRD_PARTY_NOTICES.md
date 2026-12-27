# Third-party notices

The application uses the packages listed in `package-lock.json`. License data below was read from that lockfile. Package licenses and notices remain with their respective authors.

## Non-MIT licenses in the dependency tree

- **Apache-2.0:** `baseline-browser-mapping`. See the package metadata and upstream license.
- **CC-BY-4.0:** `caniuse-lite`. Attribution: “caniuse-lite data is provided by the Can I Use project.” Source: [caniuse-lite](https://github.com/browserslist/caniuse-lite).
- **ISC:** `electron-to-chromium`, `lru-cache`, `picocolors`, `semver`, and `yallist`.
- **BSD-3-Clause:** `source-map-js`.

These packages are transitive dependencies. Their licenses are permissive or attribution-based; they are not relicensed by this project.

## ZIP library

The current app uses **fflate**, under MIT, for streaming raw DEFLATE data. **JSZip** was previously present and is dual-licensed `(MIT OR GPL-3.0-or-later)`; it was removed when the importer moved to streaming decompression. No JSZip code is shipped by the current project.
