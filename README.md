<p align="center">
  <img src=".github/banner.svg">
</p>

**paste is a simple web app for writing & sharing code.** It's my own take on conventional pastebin sites like _pastebin.com_ or _hastebin_.

Anyone can use paste! The official/public instance can be accessed using the endpoints listed below, but you can also [host your own](#self-hosting) if you like!

> [!NOTE]
> Use of the official instance (https://pastes.dev) is subject to the [Terms of Service](src/content/tos.md) and [Privacy Policy](src/content/privacy.md).

##### 1) In a Web Browser
Just go to https://pastes.dev!

##### 2) From the Command Line
You can submit content most easily using [curl](https://curl.se/docs/manpage.html).

```shell
# Upload the contents of a file
> curl -T example.txt https://api.pastes.dev/post

# Upload the contents of a file and specify the language
> curl -T example.yml -H "Content-Type: text/yaml" https://api.pastes.dev/post

# Pipe in some output from any command
> echo "Hello world" | curl -T - https://api.pastes.dev/post
```

<details>
  <summary>If you don't want to do so much typing, you can create a shorter <b>alias</b>.</summary>
  
  ```bash
  # Add this to the end of `~/.bashrc` and run 'source ~/.bashrc'
  paste() {
    curl -T $1 https://api.pastes.dev/post
  }
  ```

  then...

  ```shell
  # Upload the contents of a file
  > paste example.txt

  # Pipe in some output from any command
  > echo "Hello!" | paste -
  ```
</details>

##### 3) From Code / Scripts
Please see the [API Documentation](/API.md). :)

___

### About
The frontend _(this repository)_ is written using the React framework. The backend data storage is handled by a separate web service called [bytebin](https://github.com/lucko/bytebin).

The user-interface is based on the [Monaco Editor](https://microsoft.github.io/monaco-editor/), the engine behind the popular Visual Studio Code text editor. It's quite simple; it supports syntax highlighting, automatic indentation, many supported languages, themes, zooming in/out, linking to specific lines or sections, and more!

___

### Self-hosting

The easiest way to self-host is using Docker (& Docker Compose). You can run the following commands to get started:

```bash
git clone https://github.com/lucko/paste
cd paste
docker compose up -d
```

You should then (hopefully!) be able to access the application at `http://localhost:8080/`.

### Branding your instance

You can rename and restyle your own instance without touching the code. Copy [`.env.example`](.env.example) to `.env.local`, fill in the `VITE_BRAND_*` values you want, and rebuild (`bun run build`, or `docker build .`, which picks up `.env.local`). The settings cover the name, about-panel logo text, tagline, accent colour, default theme, link-preview URL, and your own terms, privacy and abuse-report links.

To change the icons, point `VITE_BRAND_PUBLIC_DIR` at a folder with your own `favicon.ico`, `assets/logo256.png`, `assets/logo512.png` and any logo images (`VITE_BRAND_LOGO`).

A complete example is the **hostsrc** preset: [`.env.hostsrc`](.env.hostsrc) plus [`brands/hostsrc/public`](brands/hostsrc/public), with the `hostsrc` theme built from the hostsrc.com design tokens. Run it with `bun run dev:hostsrc` / `bun run build:hostsrc` (or `docker build --build-arg BUILD_MODE=hostsrc .`).

Branded instances always say in the about panel that they are based on [paste](https://github.com/lucko/paste), the app behind pastes.dev, and keep the upstream copyright notice that the MIT licence requires.

### Languages & auto-detection

Pastes are highlighted in 60 languages, including game-server formats: **Pawn** (AMX Mod X `.sma` / SourceMod `.sp`), GoldSrc/Source **`.cfg`** files, **nginx**, **TOML**, plus everything Monaco ships (PowerShell, Dart, Elixir, Terraform/HCL, Solidity...).

The language is detected automatically while you type or paste, and for pastes uploaded without a content type (e.g. `curl -T`). Drop a file onto the page to load it; its file name decides the language. Markdown opens rendered, and patches / diffs (`git diff`, `diff -u`, `git format-patch`) open in a **side-by-side diff view** with a tab per file, each highlighted in its own language (`[split]` / `[patch]` switches views; phones get the stacked view). Picking a language from the menu overrides detection; `auto` turns it back on. Detection is plain heuristics in [`src/util/detect.ts`](src/util/detect.ts), tested by `bun run test`.

### Storage, expiry & encryption (hostsrc deployment)

[`deploy/hostsrc`](deploy/hostsrc) runs the frontend with [our bytebin fork](https://github.com/alexevladgabriel/bytebin/tree/feat/per-paste-expiry) behind nginx:

- **S3 storage:** every paste is stored in an S3 bucket (AWS, Cloudflare R2, Hetzner, MinIO...). Fill in [`deploy/hostsrc/.env.example`](deploy/hostsrc/.env.example) as `.env`.
- **Auto-delete:** `BYTEBIN_CONTENT_EXPIRY` is the maximum lifetime (default 30 days). People can pick a shorter one per paste from the `[expires: ...]` menu (`VITE_EXPIRY_OPTIONS`). bytebin deletes expired pastes from the bucket every 5 minutes, using its index in the `db` volume, so keep that volume, and never serves a paste past its expiry. Don't add a bucket lifecycle rule that deletes old objects: it would also delete owner-key pastes that are meant to be kept.
- **Pastes that never expire:** put an owner key in `BYTEBIN_CONTENT_EXPIRY_KEYS`, then choose `[expires: ...] → set key...` in the browser. The key stays in that browser and unlocks `never` (and lifetimes beyond the maximum). A wrong key fails the save instead of silently expiring.
- **My pastes:** `[history]` lists everything saved from this browser (stored in the browser only), with when each one expires; export/import moves the list to another browser.
- **Encryption at rest:** AWS S3 and Cloudflare R2 encrypt stored objects by default; check your provider's settings otherwise.

**On hostsrc Apps:** see [`deploy/hostsrc-apps`](deploy/hostsrc-apps/README.md) for the two-service setup (bytebin private, paste public).

### End-to-end encrypted pastes

With `[encrypt:on]` the browser encrypts the paste (AES-256-GCM, with its language) before uploading it. The key goes only into the link after `#k=`, which browsers never send to the server, so bytebin and its storage hold an opaque blob (`application/vnd.paste.e2e`). Anyone with the full link can read the paste. Without the key, nobody can, including the instance's operators.

- `VITE_E2E=default` turns encryption on by default (the hostsrc preset does), `optional` makes it opt-in (the default), and `off` hides the toggle.
- Line links keep working: `#k=<key>&L12-20`.
- `[history]` stores each encrypted paste's key in this browser, so the list still opens them. Export it if you want a backup: lose both the link and the history, and the paste can't be recovered.
- Pastes sent with `curl` or the API aren't encrypted, and reading an encrypted paste through the API returns the encrypted blob.
- Abuse reports still work: whoever reports a paste sends the full link, key included.

### Development

The project uses [Bun](https://bun.sh) as its package manager: `bun install`, `bun run dev`, `bun run test`, `bun run lint`, `bun run build`.

