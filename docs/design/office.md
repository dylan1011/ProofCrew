# Office

## Why an office

A log shows what happened, but few people read it. A room full of people shows at a glance who works and where it is stuck. The rule: **the floor shows only real events.** Somebody walks to a colleague only when a task or a bug was really passed on.

## Two views

| View | For |
|---|---|
| Office | Watching: rooms with work are bright, quiet rooms are darker |
| Board | Working: tasks, bugs and tickets in To do, Building, Testing and Done |

![A section of the office: the release gate with all checks](../website/images/gate.webp)

A panel beside both views answers five questions in this order: What happens now? What needs me? How much time and money is left? How does the product look? What happened last?

## How it is made

- The server sends one page and then the state as JSON. The page asks for it again while it is open.
- The floor is drawn on a canvas by `scene.js`. Each person also has a real button on top, so keyboard and screen reader can reach it.
- All text goes into the page as text, never as HTML, because names and bug titles come from an AI.
- The page loads nothing from the internet. Fonts are inside of it.

## Colors have a meaning

Green means proved or finished, yellow means active or chosen, and red means look here. Each color also has a word or a shape, so nobody must see the color. Light, dark and calm movement are supported.
