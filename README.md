# Oak Diagrams for Obsidian

Write a diagram as text and see it drawn, and moving, in your notes.

![An order travels from the shop to the API and to the database, and the shop gets its answer](docs/order.svg)

## Network use

The first time, the plugin downloads its icons in the background: about 5 MB from [jsDelivr](https://www.jsdelivr.com), a public network that serves the npm package `oak-format`. It keeps them in your computer, outside of the vault, and from then on it works offline.

- jsDelivr sees your IP address, like any site that you visit. Your notes and your diagrams never leave your computer.
- Each file is checked with its SHA-256 and is read as data, never as code.
- Without a connection the diagrams are drawn too, with a generic icon until the icons come.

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

## Animations

Add an `animate` block, and the diagram gets a play button. This one is the picture above:

````markdown
```oak
architecture right format 3
packet order "Order" [shape: pill, size: 20]
packet ok "Paid" [color: green, shape: pill, size: 20]
shop "Web shop" [tech: react]
api "Orders API" [tech: nestjs]
db "Orders" [tech: postgres]
shop -> api
api -> db

animate scene
  step : "The client buys" hold 3s
    send order shop -> api [over: 1500ms]
  step : "The API saves the order" hold 3s
    send order api -> db [over: 1500ms]
      set db [fill: green, over: 500ms]
  step : "The shop says that it is paid" hold 3s
    send ok api -> shop [over: 1500ms]
```
````

`animate build` and `animate walkthrough` show the pieces one by one, without writing each step. More in [Animation](https://openarchkit.dev/docs/animation/) and [Scenes](https://openarchkit.dev/docs/scenes/).

## Scenarios

A scenario is a case that a person can play: what happens when all is well, and what happens when something fails. Each one gets its own button:

````markdown
```oak
architecture right format 3
packet order "POST /orders" [shape: pill, size: 20]
packet ok "201" [color: green]
packet down "503" [color: red]
client "Client" [tech: react]
api "API" [tech: nestjs]
client -> api

scenario normal "Normal order" [expect: 201]
  step : "The API takes the order"
    send order client -> api
      send ok api -> client

scenario outage "Database is down" [expect: 503]
  step : "The API answers with an error"
    send order client -> api
      send down api -> client
```
````

![A note with the buttons of its scenarios, while one of them plays](screenshots/desktop-4.png)

A piece can also answer to a touch, and an arrow can open the message that it carries: see [Interaction](https://openarchkit.dev/docs/interaction/).

## Build

```sh
npm install
npm run build -- "path/of/your/vault"
npm run check
```

Without a path, the plugin is only in `dist/`. The tests that open Obsidian need `OBSIDIAN_PATH`, the path of its program; they use a profile and a vault of their own.

## Licence

Apache-2.0: see `LICENSE`. The parts made by other people keep their own: see `THIRD_PARTY.md` in each release.
