# Brickmoat for WooCommerce: JavaScript source

The files in the plugin's `build/` folder are compiled from the sources in this folder. Nothing
in `build/` is written by hand, and nothing is obfuscated: it is ordinary minified output.

This folder is not used when the plugin runs. It is here so that every line in `build/` can be
read and rebuilt.

| Compiled file | Made from | What it is |
| --- | --- | --- |
| `build/admin.js`, `build/admin.css` | `admin/` | The plugin's screens in wp-admin (React, from WordPress's own `wp-element`) |
| `build/storefront.js` | `storefront/` | The small script on product, cart, checkout and account pages that issues the browser token and shows the "I'm human" check |
| `build/checkout-blocks.js` | `storefront/checkout-blocks.js` | Adds the browser token to the Checkout block's requests |
| `build/fonts/` | `@fontsource-variable/inter` | The Inter font used by the admin screens (SIL Open Font License 1.1, see `build/fonts/OFL.txt`) |

The admin screens also use two small packages from the same project, included here so every
line that ends up in `build/` can be read:

- `packages/ui/` – the design system (buttons, cards, charts) built on Tailwind CSS, Radix UI
  and Recharts.
- `packages/shared/` – TypeScript types describing the plugin's own REST API and the Brickmoat
  service's API.

## Building

The build uses [`@wordpress/scripts`](https://www.npmjs.com/package/@wordpress/scripts) (webpack),
configured in `webpack.config.js`, with Tailwind CSS (`tailwind.config.js`, `tailwind-preset.js`,
`postcss.config.js`). `package.json` points `@brickmoat/ui` and `@brickmoat/shared` at the two
folders above. With Node.js 20 or newer, from this folder (`src`):

```
npm install
npm run build
```

The compiled files are written to the plugin's `build/` folder, replacing the ones there. The
bundled libraries are installed at the newest versions their ranges in `package.json` allow, so
`build/admin.js` can differ in size from the released file when a library has had an update since.

React and ReactDOM come from WordPress itself (`wp-element`) and are not bundled. The libraries
that are bundled into `build/admin.js` are all under GPL-compatible licences: MIT (Radix UI,
Recharts, tailwind-merge, clsx and most of their dependencies), ISC (lucide-react, d3 modules),
BSD-3-Clause (d3-ease), 0BSD (tslib) and Apache-2.0 (class-variance-authority).
