# Oak Diagrams for Obsidian

Write a diagram as text and see it drawn, and moving, in your notes.

![The visits of a shop go up, its database gives out, the person on call gets the alarm and moves the traffic to the replica](docs/examples/black-friday.svg)

It is all text: [see how it is written](docs/examples/black-friday.oak). The meters, the alarm and the packets are part of the language.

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

## Help while you write

In the text of an `.oak` file and in the `oak` blocks of your notes:

- **Colors** for the language, taken from your theme.
- **Suggestions** as you write: technologies, properties, colors and the names of your diagram. Enter takes one. In an `.oak` file, Tab does too, and Ctrl+Space opens the list.
- **Problems** underlined on the exact word, with a button that puts them right.

![A note with an oak block in colors, and the list of technologies open](screenshots/code.png)

The rest of your note stays as it is.

The language: https://openarchkit.dev/docs/

## What you can draw

Each picture is one `.oak` file. Copy its text into an `oak` block, or put the file in your vault.

### Data that changes

An order arrives: the message opens, the table gets a row, and the charts and the counter follow. Below, how long each call takes. [Text](docs/examples/live-order.oak)

![An order enters the API and is saved, and the table, two charts and a counter change](docs/examples/live-order.svg)

### Scenarios to play

Each case gets its own button: a normal order, a card without funds, no stock, a database that is down. [Text](docs/examples/checkout.oak)

![A note with the buttons of four scenarios, while one of them plays](screenshots/desktop-3.png)

### Conversations, with what each message carries

Open a message to read its JSON, its SQL or its XML. [Text](docs/examples/payment.oak)

![A sequence diagram in which an order, a charge and a receipt travel between a client, an API, a database and a bank](docs/examples/payment.svg)

### Events and their readers

A topic with three partitions, and a group that stops, stays behind and catches up. [Text](docs/examples/events.oak)

![Events enter three partitions while two groups read them](docs/examples/events.svg)

### Where things go, and where it hurts

The money of a shop as a Sankey diagram ([text](docs/examples/money.oak)), and a map coloured by the latency of each service ([text](docs/examples/slow.oak)).

![Money flows from ads, search and mail to paid, pending and refused](docs/examples/money.svg)

![An architecture in which the slowest services have the strongest colour](docs/examples/slow.svg)

There is also flow, class, state, entity relationship, Gantt, mind map, Git graph, chart and wireframe.

## Make it move

Add an `animate` block, and the diagram gets a play button:

````markdown
```oak
architecture right format 3
packet order "Order" [shape: pill, size: 18]
shop "Web shop" [tech: nextjs]
api "Orders API" [tech: nestjs, meter: latency, meterAs: dial, value: 40, warn: 300, crit: 800, unit: ms]
db "Orders" [tech: postgres, meter: cpu, value: 20, warn: 70, crit: 85, unit: "%"]
shop -> api
api -> db

animate scene loop
  step : "The sale starts" hold 3s
    send order shop -> api -> db [count: 6, every: 300ms]
    set api [latency: 620, over: 3s]
    set db [cpu: 92, over: 3s]
```
````

Learn more: [Animation](https://openarchkit.dev/docs/animation/), [Scenes](https://openarchkit.dev/docs/scenes/), [Interaction](https://openarchkit.dev/docs/interaction/).

## Network use

The first time, the plugin downloads its icons in the background: about 5 MB from [jsDelivr](https://www.jsdelivr.com), a public network that serves the npm package `oak-format`. It keeps them in your computer, outside of the vault, and from then on it works offline.

- jsDelivr sees your IP address, like any site that you visit. Your notes and your diagrams never leave your computer.
- Each file is checked with its SHA-256 and is read as data, never as code.
- Without a connection the diagrams are drawn too, with a generic icon until the icons come.

## Build

```sh
npm install
npm run build -- "path/of/your/vault"
npm run check
```

Without a path, the plugin is only in `dist/`. The tests that open Obsidian need `OBSIDIAN_PATH`, the path of its program; they use a profile and a vault of their own.

## Licence

Apache-2.0: see `LICENSE`. The parts made by other people keep their own: see `THIRD_PARTY.md` in each release.
