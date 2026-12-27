# Oak Diagrams for Obsidian

Shows `.oak` diagrams in Obsidian. The engine, the icons and the layout are inside the plugin, so it works offline and sends nothing.

## Use it

Write a block marked `oak` in a note:

````markdown
```oak
flow right
order "Order"
paid "Paid"
order -> paid
```
````

Or show a file of your vault. `page` is optional:

````markdown
```oak
file: maps/shop.oak
page: plan
```
````

- An `.oak` file opens as a diagram. The `<>` button shows its text beside it, and the drawing changes while you write.
- The command “Create a diagram” makes a new file.
- Ctrl or Cmd with the wheel zooms; drag to move.
- `![[shop.oak]]` does not draw: Obsidian has no public way for a plugin to do it. Use a block with `file:`.

The language: https://openarchkit.dev/docs/

## Build

```sh
npm install
npm run build -- "path/of/your/vault"
npm run check
```

Without a path, the plugin is only in `dist/`. The tests that open Obsidian need `OBSIDIAN_PATH`, the path of its program; they use a profile and a vault of their own.

## Licence

Apache-2.0: see `LICENSE`. The parts made by other people keep their own: see `THIRD_PARTY.md` in each release.
