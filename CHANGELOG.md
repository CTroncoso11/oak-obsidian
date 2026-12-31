# Changelog

All notable changes to Oak Diagrams for Obsidian. Earlier versions are described in the [releases](https://github.com/CTroncoso11/oak-obsidian/releases).

## [0.3.2] - 2026-12-31

### Highlights

- **Valid icons are no longer reported as errors.** Brand logos (`si:github`), cloud products (`cloud:gcp-vpc`) and library icons (`aws4:iot-core`) were underlined as unknown while you edited a diagram, even though the engine could draw them.

### Fixes

- The editor now checks icon names against the full list of icons bundled with the engine. Names that do not exist, such as `si:nope`, are still reported.

### Internal

- New tests cover known and unknown icons, both on their own and inside Obsidian.
- The undo step of the app tests now uses the right shortcut on macOS.

### Upgrading

- Update from **Settings → Community plugins**. No changes to your notes or `.oak` files are needed.
- `main.js` grows from 4.2 MB to 4.3 MB, because it now carries the list of icon names.

[0.3.2]: https://github.com/CTroncoso11/oak-obsidian/compare/0.3.1...0.3.2
