# Design kit

`kit.css` holds every color, size and part of the screens. `example.html` is a finished screen made with it. Look at both before you build a screen, and use the same quality.

**Rules**
1. Load `kit.css` on every page. Do not change it. Put your own CSS into another file.
2. Use only its values: `var(--accent)`, `var(--space-4)`, `var(--text-s)`. No own colors, no own text sizes, no `style="..."`.
3. One `.button.primary` on a screen, for the main job.
4. Every list has an empty state (`.empty`), every wrong input an `.error` next to its field, and every deletion a way back.
5. Arrange the screen for its own job. Do not copy the layout of the example when another one fits better.

**Parts**

| For | Classes |
|---|---|
| Page | `topbar` `brand` `nav` `page` `page-narrow` `page-head` `split` `split start` `columns` `stack` `row` `push` `skip` |
| Surface | `panel` with `panel-head` `panel-body` `panel-foot`, `stats` with `stat` and `stat main` |
| Buttons | `button` plus `primary` `danger` `quiet` `small` `icon`, `segment` for a choice |
| Forms | `form` `fields` `field` `hint` `error` `choice` `toolbar` `search` |
| Data | `table-wrap` `table` (`cards` on a phone) `num` `actions` `list` `item` `tag` (`good` `warn` `bad` `accent`) `bars` with `bar`, set `--value` from 0 to 100 |
| States | `empty` `message` (`good` `warn` `bad`) `toast` `skeleton`, and the element `dialog` |
| Text | `muted` `small` `visually-hidden` |

**Values:** colors `--page --surface --soft --hover --line --line-strong --text --muted --link --accent --accent-strong --on-accent --accent-soft --good --warn --bad` (each of the last three also with `-soft`). Space `--space-1` to `--space-8`. Text `--text-s --text-m --text-l --text-xl --text-xxl --text-xxxl`. Corners `--radius-s --radius --radius-l`.
