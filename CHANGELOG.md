# Changelog

All notable changes to Oak Diagrams for Obsidian. Earlier versions are described in the [releases](https://github.com/CTroncoso11/oak-obsidian/releases).

## [0.3.6] - 2027-01-02

### Fixes

- The card with the data of a packet can go a little farther from it, over or under, to leave the boxes free. Before, it could hide the name of a box.

### Internal

- Built on oak-format 0.13.3.

## [0.3.5] - 2027-01-02

### Internal

- The logos of the suggestions are compared with `instanceof`. Obsidian 1.16.0 marks its own `instanceOf` as deprecated. Nothing changes in how the plugin works.

## [0.3.4] - 2027-01-02

### Highlights

- **New layout engine.** oak-format 0.13.2 places the boxes and the lines with its own engine, written in Rust, and ELK is not used anymore. In the tests of oak-format, drawings have half the line crossings, and a flow of 50 boxes is ready about 6 times sooner.
- **Boxes stay in place while you write.** When the text of an open `.oak` file changes, its boxes stay as near as they can to where they were.

### Fixes

- A walkthrough with some brand icons, like the one of Amazon CloudFront, no longer shows an error in place of the drawing.
- The moving lines of a sankey show when you point at its bands.

### Upgrading

- **Your drawings will look different.** The boxes of flow, architecture, ER, class and state diagrams can be in other places, and some drawings are larger. Your `.oak` files need no changes.

### Internal

- Built on oak-format 0.13.2. The plugin starts one worker, and not two.

## [0.3.3] - 2026-12-31

### Highlights

- **Format 5 and format 6 diagrams work.** With `format 5` you change how everything looks: the page, the zones, the boxes, the lines and each piece. With `format 6` you design your own boxes, with parts and ports. Before, both were told as errors.

### Fixes

- A plan with a duration of more than 9999 days or weeks is now told as an error, and not drawn.

### Performance

- A diagram in a note is drawn once when it appears, not twice.
- When you write in a note, the `oak` blocks that did not change are not checked again.
- A `.oak` file with one diagram is no longer read a second time to look for pages while you write.

### Internal

- Built on oak-format 0.10.0.
- New tests cover the text that is asked or analyzed again.

### Upgrading

- Update from **Settings → Community plugins**. No changes to your notes or `.oak` files are needed.
- A diagram with many lines that cross can take longer to draw than before: up to about half a second in our test with 30 to 150 boxes.
- `main.js` grows from 4.3 MB to 4.4 MB.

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

[0.3.6]: https://github.com/CTroncoso11/oak-obsidian/compare/0.3.5...0.3.6
[0.3.5]: https://github.com/CTroncoso11/oak-obsidian/compare/0.3.4...0.3.5
[0.3.4]: https://github.com/CTroncoso11/oak-obsidian/compare/0.3.3...0.3.4
[0.3.3]: https://github.com/CTroncoso11/oak-obsidian/compare/0.3.2...0.3.3
[0.3.2]: https://github.com/CTroncoso11/oak-obsidian/compare/0.3.1...0.3.2
