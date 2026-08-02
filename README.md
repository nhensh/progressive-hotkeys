# progressive-hotkeys

A keyboard shortcut library for React built on progressive enhancement. Shortcuts are declared with `data-hotkey` attributes on real, focusable DOM elements, so the page is still accessible and actionable without JavaScript. When JavaScript hydrates, a single global `keydown` listener upgrades those same attributes into keyboard shortcuts.

It works in plain HTML, React Server Components and any framework that can render `data-*` attributes.

## Install

```bash
yarn add progressive-hotkeys
```

## React quick start

Add the client initialiser once near the root of your app.

```tsx
// app/layout.tsx or similar
import { HotkeysInit } from "progressive-hotkeys";

export default function RootLayout({ children }) {
  return (
    <html lang="en">
      <body>
        {children}
        <HotkeysInit />
      </body>
    </html>
  );
}
```

Use the server-safe wrappers in React Server Components.

```tsx
import { HotkeyButton, HotkeyAction } from "progressive-hotkeys";

export default function DocumentEditor() {
  return (
    <div>
      <form action="/api/save" method="POST">
        <input type="text" name="content" defaultValue="Hello World" />
        <HotkeyButton
          hotkey="mac:cmd+s, win:ctrl+s, linux:ctrl+s"
          type="submit"
          allowInInput
        >
          Save Document (⌘S / Ctrl+S)
        </HotkeyButton>
      </form>

      <HotkeyAction hotkey="g+h" hint="g h">
        <a href="/home">Go Home (G then H)</a>
      </HotkeyAction>
    </div>
  );
}
```

`cmd+s` or `ctrl+s` will click the submit button and submit the form. `g` then `h` will click the link and navigate.

## Plain HTML quick start

```html
<!doctype html>
<html lang="en">
  <head>
    <script type="module">
      import { initHotkeys } from "./node_modules/progressive-hotkeys/dist/index.js";
      initHotkeys();
    </script>
  </head>
  <body>
    <form action="/save" method="POST">
      <input type="text" name="content" value="Hello World" />
      <button data-hotkey="cmd+s, ctrl+s" type="submit">Save</button>
    </form>

    <a data-hotkey="g+h" href="/home">Go Home</a>
  </body>
</html>
```

## Core API

You can use the framework-agnostic core directly in any project.

```ts
import { initHotkeys } from "progressive-hotkeys";

const hotkeys = initHotkeys();

// Later
hotkeys.destroy();
```

`initHotkeys()` returns `undefined` on the server and a `{ destroy }` object in the browser. When a match is found, the library clicks the first actionable descendant or focuses the target if it is not actionable.

## React wrapper props

`HotkeyButton` and `HotkeyAction` render the `data-hotkey` attribute and the declarative `data-hotkey-*` attributes. Both are server-safe.

```tsx
<HotkeyButton
  hotkey="cmd+s, ctrl+s"
  type="submit"
  allowInInput
  allowRepeat
  once
  scope="modal"
  target="save-button"
  capture
  hint="save"
>
  Save
</HotkeyButton>
```

| Prop           | Attribute                           | Description                                 |
| -------------- | ----------------------------------- | ------------------------------------------- |
| `hotkey`       | `data-hotkey`                       | Required. The keybinding(s).                |
| `scope`        | `data-hotkey-scope`                 | Scope name the shortcut belongs to.         |
| `active`       | `data-hotkey-active`                | Marks a scope container as active.          |
| `target`       | `data-hotkey-target`                | `id` or selector to redirect the action to. |
| `allowRepeat`  | `data-hotkey-allow-repeat="true"`   | Fire repeatedly while the key is held.      |
| `once`         | `data-hotkey-once="true"`           | Remove the shortcut after first use.        |
| `capture`      | `data-hotkey-capture`               | Fire during the capture phase.              |
| `allowInInput` | `data-hotkey-allow-in-input="true"` | Allow firing while an input is focused.     |
| `hint`         | `data-hotkey-hint`                  | Hint text for styling or assistive tech.    |

`HotkeyButton` also forwards all standard `button` attributes, and `HotkeyAction` forwards standard `span` attributes.

## Hotkey syntax

- **Multiple bindings:** `cmd+s, ctrl+s` — bind several chords/sequences to the same element with a comma.
- **OS-specific bindings:** `mac:cmd+s, win:ctrl+s, linux:ctrl+s` — the client uses `navigator.platform` and `navigator.userAgent` to pick the binding for the current OS.
- **Chords:** `cmd+s`, `ctrl+shift+k`, `alt+?` — one or more modifiers plus a key, separated by `+`.
- **Sequences:** `g+h`, `g h` — two or more keys typed in order within the 1 second timeout.

### Modifier aliases

`cmd` and `command`, `meta`, `win` all map to the `cmd` modifier. `ctrl` and `control` map to `ctrl`. `alt` and `option` map to `alt`. `shift` is `shift`.

### Key aliases

`esc` is normalised to `escape` and a literal space is normalised to `space`. Use the `event.key` value, in lower case, for other keys (`enter`, `arrowup`, `a`, `1`, etc.).

## `data-hotkey-*` attributes reference

All of these can be set directly on HTML or via the React wrapper props.

- **`data-hotkey="..."`** — One or more bindings, separated by commas. See syntax above.
- **`data-hotkey-scope="..."` + `data-hotkey-active`** — Only shortcuts inside the currently active scope fire. Add `data-hotkey-active` to the scope container and `data-hotkey-scope="<same-name>"` to the shortcut.
- **`data-hotkey-target="..."`** — Redirect the action to another element by `id` (`#foo` or `foo`) or a CSS selector. If the target is actionable it is clicked, otherwise it is focused.
- **`data-hotkey-allow-repeat="true"`** — Let a chord fire repeatedly while a key is held. Only useful for chords, not sequences.
- **`data-hotkey-once="true"`** — Remove the `data-hotkey` attribute after the first successful trigger.
- **`data-hotkey-capture`** — Fire the shortcut in the capture phase, before child `keydown` handlers get a chance to stop propagation.
- **`data-hotkey-allow-in-input="true"`** — Allow the shortcut to fire while the focus is in an `input`, `textarea`, `select` or `contenteditable` element. Modifier-only chords are always allowed in inputs.
- **`data-hotkey-hint="..."`** — A hint string exposed in the DOM for CSS styling or screen readers. The library does not consume this value.
- **`data-hotkey-disabled`** / `disabled` / `aria-disabled="true"` — Prevent the shortcut from firing. `aria-disabled` and the `disabled` attribute also disable the action target.

## How matching works

1. The global `keydown` listener builds a chord string from the current modifiers and key, or collects a sequence of non-modifier keys.
2. It searches the document for elements with a matching `data-hotkey` attribute.
3. A match is ignored if the element is disabled, in an inactive scope, in the wrong event phase, in an editable input without `allow-in-input`, or the wrong OS.
4. For a successful match, the library resolves the `data-hotkey-target` or uses the first actionable descendant.
5. It `click()`s a link, button or submit input, or `focus()`es anything else that is focusable.

## Architecture

- Single global `keydown` listener in both capture and bubble phases.
- Source of truth is the DOM `data-hotkey` attribute.
- No client-side state or React hooks are required for the shortcuts themselves.
- Works in SSR and React Server Components.
- Native forms, links and buttons keep working when JavaScript is unavailable.

## Demo

A Next.js demo project is available at [`nhensh/progressive-hotkeys-demo`](https://github.com/nhensh/progressive-hotkeys-demo). It shows input, form, volume, link, modal and OS-specific examples.
