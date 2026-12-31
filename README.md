<div align="center">

# suricato-host

**English** · [Português (Brasil)](README.pt-BR.md)

**Run your mini app against the real host app, from the mini app repository alone.**

One command clones the host, installs it, starts both dev servers, wires the ports to your device and launches the app.<br>
Built for super apps and micro frontends in separate repositories (React Native + Re.Pack, Module Federation, or anything that starts with a command and listens on a port).

[![npm](https://img.shields.io/npm/v/@suricato-co/suricato-host?color=cb3837&logo=npm)](https://www.npmjs.com/package/@suricato-co/suricato-host)
![node](https://img.shields.io/badge/node-%E2%89%A522-339933?logo=node.js&logoColor=white)
![dependencies](https://img.shields.io/badge/runtime%20dependencies-0-brightgreen)
![license](https://img.shields.io/badge/license-MIT-blue)

</div>

```bash
npm install --save-dev @suricato-co/suricato-host
npx suricato-host android
```

```
suricato-host 0.1.3
[1/7] Syncing host superapp-host@main
  already at 3f9c2a1
[2/7] Installing host dependencies
  up to date
[3/7] Starting dev servers
[cart] ℹ Server listening at http://127.0.0.1:9001
[host] ℹ Server listening at http://127.0.0.1:8081
[4/7] Waiting for ports 9001 and 8081
[5/7] Reversing ports on emulator-5554: 8081, 9001
[6/7] Warming up the host bundle (http://localhost:8081/index.bundle?platform=android&dev=true)
  ready in 2.5s (7.6 MB)
[7/7] Native code unchanged, opening com.acme.superapp

✔ Ready. Press r to reload, j to open DevTools, Ctrl+C to stop.
```

---

## Table of contents

- [Why](#why)
- [How it works](#how-it-works)
- [Quick start](#quick-start)
- [Configuration](#configuration)
- [Commands](#commands)
- [Flags and environment variables](#flags-and-environment-variables)
- [What happens on each run](#what-happens-on-each-run)
- [Recipes](#recipes)
- [Under the hood](#under-the-hood)
- [Troubleshooting](#troubleshooting)
- [FAQ](#faq)
- [Contributing](#contributing)

## Why

Splitting a super app into mini apps, one repository each, gives every team its own code, CI and deploys. But to *run* a mini app, the team still needs the host, and that usually means a wiki page like this:

1. Clone the host repository (and keep it up to date).
2. Install its dependencies with the right package manager.
3. Start the host dev server on port 8081 with `SOME_FLAG=my-mini-app`.
4. Start your mini app dev server on port 9001.
5. `adb reverse` both ports.
6. Build and install the host on the emulator (only when its native code changed... or was it always?).

`suricato-host` turns that page into a config file and one command. The host team keeps owning the host; the mini app team never has to learn how it boots.

## How it works

```
 your mini app repo                       ~/.suricato-host (cache)
┌─────────────────────────┐   git clone   ┌──────────────────────────────┐
│ suricato-host.config.mjs│──────────────▶│ github.com/acme/host/main    │
│ npm start  → :9001      │   (at a ref)  │ install → start → :8081      │
└───────────┬─────────────┘               └──────────────┬───────────────┘
            │                                            │
            └───────────────┬────────────────────────────┘
                            ▼
                 adb reverse 8081, 9001
                            ▼
              📱 host app on the emulator
         (loads your mini app from localhost:9001)
```

- The host is cloned **once per ref** into a cache outside your project, as a partial clone (fast, and it works with any branch, tag or commit).
- Dependencies are installed **only when the host lockfile changes**.
- The host bundle is **warmed up before the app opens**, so the app never asks for a bundle that is still compiling (that is what usually ends in a blank screen or "Unable to load script").
- The native app is built **only when the host's native code changes** (or the app is not on the device). Otherwise the tool just opens it.
- Both dev servers run side by side with prefixed logs, and **Ctrl+C stops everything**, including grandchild processes, so no port is left busy.
- Zero runtime dependencies. Only Node built-ins.

## Quick start

**1. Install it in your mini app:**

```bash
npm install --save-dev @suricato-co/suricato-host
# or: pnpm add -D @suricato-co/suricato-host
# or: yarn add -D @suricato-co/suricato-host
```

**2. Create `suricato-host.config.mjs` in the mini app root:**

```js
import { defineConfig } from '@suricato-co/suricato-host'

export default defineConfig({
  host: {
    android: {
      applicationId: 'com.acme.superapp',
      run: 'npm run android'
    },
    env: { LOCAL_REMOTES: 'cart' },
    port: 8081,
    ref: 'main',
    repository: 'git@github.com:acme/superapp-host.git',
    start: 'npm start'
  },
  miniApp: {
    name: 'cart',
    port: 9001,
    start: 'npm start'
  }
})
```

Read it top to bottom, it is exactly what happens:

| Line | Meaning |
|---|---|
| `host.repository`, `host.ref` | Clone this repository at this branch, tag or commit. |
| `host.start`, `host.port` | Run `npm start` in the host folder and wait for port 8081. |
| `host.env` | Start the host with `LOCAL_REMOTES=cart`, so it loads the cart mini app from your machine ([why](#telling-the-host-to-load-your-mini-app-env)). |
| `host.android.run` | Build and install the app with `npm run android`. |
| `host.android.applicationId` | The app to open, and to check whether it is already installed. |
| `miniApp.start`, `miniApp.port` | Run `npm start` in your mini app folder and wait for port 9001. |
| `miniApp.name` | The label of your mini app's logs. |

Only `repository`, `ref` and the two ports are required; the other fields have defaults ([Configuration](#configuration)). Writing them anyway keeps the config obvious for the next person.

**3. Add scripts, so nobody has to remember the command:**

```json
{
  "scripts": {
    "host:android": "suricato-host android",
    "host:ios": "suricato-host ios"
  }
}
```

**4. Check your machine, then run:**

```bash
npx suricato-host doctor android
npm run host:android
```

The first run clones, installs and builds the native app, so it takes a while. Every run after that starts in seconds.

## Configuration

The file is looked up in the mini app root, in this order: `suricato-host.config.mjs`, `suricato-host.config.js`, `suricato-host.config.cjs`. Prefer `.mjs`: it works in any project, with or without `"type": "module"`. Use `--config <path>` to point somewhere else.

`defineConfig` only returns what you give it. It is there for readability. The CLI validates the config when it loads it and tells you exactly which field is wrong (and suggests the right name when you make a typo).

### A complete example

```js
import { defineConfig } from '@suricato-co/suricato-host'

export default defineConfig({
  host: {
    android: {
      applicationId: 'com.acme.superapp',
      extraPorts: [],
      run: 'pnpm android'
    },
    env: { LOCAL_REMOTES: 'cart' },
    envFile: '.env.host',
    install: 'pnpm install',
    ios: {
      bundleId: 'com.acme.superapp',
      run: 'pnpm ios'
    },
    nativePaths: ['packages/host/android', 'packages/host/ios', 'pnpm-lock.yaml'],
    packageManager: 'pnpm',
    port: 8081,
    ref: 'v3.2.0',
    repository: 'git@github.com:acme/superapp.git',
    start: 'pnpm dev'
  },
  miniApp: {
    env: {},
    name: 'cart',
    port: 9001,
    start: 'pnpm start'
  }
})
```

### `host`

| Field | Required | Default | What it does |
|---|:---:|---|---|
| `repository` | ✅ | | Git URL of the host (`git@…`, `https://…`, `ssh://…` or a local path). Your own git credentials are used. |
| `ref` | ✅ | | Branch, tag or commit SHA. A **tag** is the safest choice for big teams: the host only changes when you bump it. |
| `port` | ✅ | | Port of the host dev server. |
| `packageManager` | | detected ([how](#defaults-what-suricato-host-fills-in)) | `npm`, `pnpm`, `yarn` or `bun`. |
| `install` | | depends on the package manager ([list](#defaults-what-suricato-host-fills-in)) | Installs the host dependencies. |
| `start` | | `npm run start`, with the host's package manager ([how](#defaults-what-suricato-host-fills-in)) | Starts the host dev server. |
| `env` | | `{}` | Variables the host starts with, for example `{ LOCAL_REMOTES: 'cart' }` (see [below](#telling-the-host-to-load-your-mini-app-env)). Also used by the native `run`. |
| `envFile` | | | Path, relative to the mini app root, of a `.env` file with variables that only the host gets, for example `'.env.host'` (see [below](#giving-the-host-its-own-env-file-envfile)). Used by `install`, `start` and the native `run`. |
| `nativePaths` | | `android`, `ios` and `package.json`, if they exist ([how](#defaults-what-suricato-host-fills-in)) | Paths, relative to the host root, whose content decides when a native rebuild is needed. |
| `startTimeout` | | `120000` | Milliseconds to wait for `port` to accept connections (also the limit for the warm-up). |
| `warmup` | | the React Native bundle ([details](#the-warm-up)) | Path requested on the host dev server before the app opens, so the first bundle is already compiled. `false` skips it. |
| `android.applicationId` | | | Android package name. **Set it**: without it the tool cannot tell whether the app is installed, so it runs the build every time. |
| `android.run` | | `npm run android`, with the host's package manager ([how](#defaults-what-suricato-host-fills-in)) | Builds and installs the host. It must not start a second bundler: with React Native use `react-native run-android --no-packager`. |
| `android.extraPorts` | | `[]` | More ports to `adb reverse` (for example, another local mini app). |
| `ios.bundleId` | | | iOS bundle id. Same role as `applicationId`. |
| `ios.run` | | `npm run ios`, with the host's package manager ([how](#defaults-what-suricato-host-fills-in)) | Builds and installs on the simulator. With React Native: `react-native run-ios --no-packager`. |

### `miniApp`

| Field | Required | Default | What it does |
|---|:---:|---|---|
| `port` | ✅ | | Port of your mini app dev server. |
| `name` | | from your `package.json` ([how](#defaults-what-suricato-host-fills-in)) | Used in the log prefix. |
| `start` | | `npm run start`, with your package manager ([how](#defaults-what-suricato-host-fills-in)) | Starts your mini app dev server (run in the current directory). |
| `env` | | `{}` | Variables your mini app dev server starts with. |
| `liveReload` | | `false` | Reloads the whole app each time your mini app recompiles. Only for Re.Pack, and only when Fast Refresh does not work ([when to use it](#live-reload)). |
| `startTimeout` | | `120000` | Milliseconds to wait for `port`. |

### Live reload

With Re.Pack, saving a file of your mini app already updates the app: Re.Pack puts a Fast Refresh client inside your mini app container, connected to `miniApp.port`. It swaps the component and keeps the screen and its state. Leave `liveReload` off.

If Fast Refresh does not work in your project, [find out why first](#a-saved-file-does-not-reach-the-app). While it is not fixed, turn live reload on:

```js
miniApp: {
  liveReload: true,
  port: 9001
}
```

suricato-host then listens to the compilations of your mini app dev server and asks the host to reload, the same as pressing `r`. Know the limits:

- It reloads the whole app, so you lose the current screen and its state.
- The first compilation does not reload: it is the app loading your mini app.
- A syntax error also reloads, because Re.Pack reports that compilation as done too.
- It needs a Re.Pack dev server on `miniApp.port`. With another bundler, suricato-host shows a warning and goes on without it.

### Telling the host to load your mini app (`env`)

In a Module Federation setup the **host** decides where each mini app comes from: a CDN in production, your machine while you work on one mini app. Most hosts make that switch with an env variable that their bundler config reads, for example in the host's `rspack.config.mjs`:

```js
const localRemotes = (process.env.LOCAL_REMOTES ?? '').split(',')

const getRemoteUrl = ({ name, port }) => (localRemotes.includes(name)
  ? `http://localhost:${port}/android/mf-manifest.json`
  : `https://cdn.acme.com/${name}/android/mf-manifest.json`)
```

So you tell suricato-host to start the host with that variable:

```js
host: {
  env: { LOCAL_REMOTES: 'cart' }
}
```

That's all: the host dev server (and the native build) start with `LOCAL_REMOTES=cart`.

- `LOCAL_REMOTES` is only an example name: use whatever your host reads.
- If your host has no switch like this yet, add one there once. It is a host change, not something suricato-host can do for you.
- If your host already loads every remote from localhost in development, you don't need `env`.
- `miniApp.env` works the same way, for your mini app dev server.

### Giving the host its own env file (`envFile`)

The host is another project, with variables of its own: API URLs, keys, a registry token. They are not in its repository, so a fresh clone does not have them, and they should not be written in your config, which is committed. Put them in a file next to your config:

```bash
# .env.host
API_URL=https://staging.acme.com
API_KEY=your-key
```

```js
host: {
  env: { LOCAL_REMOTES: 'cart' },
  envFile: '.env.host'
}
```

The host's `install`, `start` and native `run` get these variables. Your mini app never sees them, and your mini app's own `.env` is not touched.

- **Add the file to your `.gitignore`.** A `.env` line there does not cover `.env.host`. Commit a `.env.host.example` with the names and no values, so your team knows what to fill in.
- The path is relative to the mini app root (`../shared/.env.host` and absolute paths work too).
- If the file does not exist, suricato-host stops before cloning and says so. `suricato-host doctor` checks it too.
- If a variable is in both, `env` wins over `envFile`.
- Only the number of variables is printed, never their names or values.
- The format is the usual `NAME=value`, with quotes, `#` comments and `export` accepted. `${OTHER}` is not expanded.
- Changing the file does not trigger a native rebuild. If your native code bakes a variable into the app, run once with `--rebuild`.

suricato-host passes the values as environment variables; it does not write a file into the clone. That is enough for anything that reads `process.env`. If your host reads the `.env` **file** itself (`react-native-config` does), copy it in the start command:

```js
host: {
  start: 'cp "$SURICATO_MINI_APP_DIR/.env.host" .env && npm start'
}
```

With `--host-path`, that command replaces the `.env` of your own copy of the host.

Need a value suricato-host already knows, like the device it picked? See [Variables suricato-host gives your commands](#variables-suricato-host-gives-your-commands).

## Commands

| Command | What it does |
|---|---|
| `suricato-host android` | Sync the host, start both servers, reverse the ports and build or open the app on Android. |
| `suricato-host ios` | The same on the iOS simulator (macOS with Xcode). |
| `suricato-host start` | Sync the host and start both servers, without touching a device. Handy when the app is already open. |
| `suricato-host sync` | Only clone or update the host and install its dependencies. Good for preparing a machine ahead of time. |
| `suricato-host debug` | Open React Native DevTools for the host that is already running, from another terminal or a script. Same as pressing `j`. |
| `suricato-host reload` | Reload the apps connected to the host that is already running. Same as pressing `r`. |
| `suricato-host doctor [android\|ios]` | Check Node, git, package managers, access to the host repository, ports and devices, with a fix for every problem. |
| `suricato-host clean` | Remove the cached clone of the current ref. `--all` removes the whole cache. |

### Keys while the servers run

| Key | What it does |
|---|---|
| `r` | Reload every app connected to the host. |
| `j` | Open React Native DevTools for the host. The mini app runs in the same JavaScript runtime, so its code is there too. |
| `Ctrl+C` | Stop both servers. |

The keys work once `Ready` shows up, and only in an interactive terminal: in CI, or with `< /dev/null`, stdin is left alone. While they are on, `Ctrl+Z` does not suspend the process.

`j` and `suricato-host debug` call `POST /open-debugger` on `host.port`, an endpoint of the React Native dev server, so the host has to be a React Native app running a debug build. With more than one app connected, DevTools opens for the last one.

`r` and `suricato-host reload` call `POST /reload` on the same port. The dev server accepts it even when no app is connected, so `Reload sent` does not prove that an app reloaded: with Re.Pack, the host log warns when nobody was listening.

## Flags and environment variables

| Flag | Commands | Effect |
|---|---|---|
| `--config <path>` | all | Use another config file. |
| `--ref <ref>` | android, ios, start, sync, clean | Use another branch, tag or commit for this run only. |
| `--host-path <dir>` | android, ios, start, sync | Use your own copy of the host instead of the cache. No fetch, no checkout: your files are left alone. |
| `--offline` | android, ios, start, sync | Do not fetch. Uses the cached clone as it is. |
| `--no-install` | android, ios, start, sync | Skip installing host dependencies. |
| `--rebuild` | android, ios | Build the native app even if nothing changed. |
| `--device <id>` | android, ios | adb serial or simulator UDID. Required when more than one is connected. |
| `--all` | clean | Remove the whole cache. |
| `--verbose` | all | Print every command and how long each step took. |

| Variable | Effect |
|---|---|
| `SURICATO_HOST_HOME` | Where the cache lives. Default: `~/.suricato-host`. |
| `NO_COLOR` | Turn colors off. |

Exit codes: `0` ok (Ctrl+C included), `1` config or arguments, `2` environment (missing tool, no device, port in use, no app for `debug`, no host for `debug` or `reload`), `3` git, `4` a command failed or a dev server died, `5` timeout waiting for a port.

## What happens on each run

| Step | First run | Next runs |
|---|---|---|
| Sync | Partial clone into `~/.suricato-host/<host>/<owner>/<repo>/<ref>` | Branch: fetch and move to the latest commit. Tag or SHA: stays put. |
| Install | Runs `install` | Only if the lockfile changed or `node_modules` is gone |
| Dev servers | Starts both, waits for both ports | Same |
| Device | `adb reverse` (Android) | Same |
| Warm-up | Requests the host bundle and waits until it is compiled | Same (seconds, the dev server caches it) |
| Native app | Builds and installs | Only if a file under `nativePaths` changed, or the app is missing. Otherwise it just opens it. The build state is kept per device: emulators by AVD name (their serial changes on every boot), real devices by serial, simulators by UDID. |
| Local network (Android 17+) | Grants `android.permission.ACCESS_LOCAL_NETWORK` if the app asks for it and does not have it, then restarts the app ([details](#the-local-network-permission-android-17)) | Only when the permission is missing |

The cached clone is disposable. If someone edits it by hand, the tool refuses to touch it and asks you to run `suricato-host clean`. To work on the host and the mini app at the same time, use `--host-path ../my-host`.

## Recipes

### React Native + Re.Pack (Module Federation)

The host reads `LOCAL_REMOTES` to know which remotes come from localhost (the host side is in [Telling the host to load your mini app](#telling-the-host-to-load-your-mini-app-env)):

```js
export default defineConfig({
  host: {
    android: { applicationId: 'com.acme.superapp', run: 'npx react-native run-android --no-packager' },
    env: { LOCAL_REMOTES: 'cart' },
    port: 8081,
    ref: 'main',
    repository: 'git@github.com:acme/superapp-host.git',
    start: 'npx react-native start --port 8081'
  },
  miniApp: {
    port: 9001,
    start: 'npx react-native start --port 9001'
  }
})
```

### Host in a monorepo

Point the commands and `nativePaths` at the package that holds the native app:

```js
host: {
  android: { applicationId: 'com.acme.superapp', run: 'pnpm --filter @acme/host android' },
  nativePaths: ['packages/host/android', 'packages/host/package.json', 'pnpm-lock.yaml'],
  start: 'pnpm --filter @acme/host start'
}
```

### Pin the host to a release

```js
host: { ref: 'v3.2.0' }
```

Bump the tag when you want the new host. To try something else for one run: `npx suricato-host android --ref main`.

### A web host (Vite, Rspack, Webpack Module Federation)

There is no device step for the web, so use `start`:

```bash
npx suricato-host start
```

Both dev servers come up with prefixed logs, and Ctrl+C stops both.

### More than one device connected

Tell suricato-host which device to use:

```bash
npx suricato-host android --device emulator-5554
```

The React Native CLI, however, opens the app on **every** connected device unless you tell it which one. Write the same device in your build command:

```js
android: { applicationId: 'com.acme.superapp', run: 'npx react-native run-android --no-packager --deviceId emulator-5554' }
```

To avoid writing the device twice, see [Variables suricato-host gives your commands](#variables-suricato-host-gives-your-commands).

## Under the hood

The examples above only use values you write yourself. This section explains what suricato-host figures out or adds on its own. You never need it to get started, but it is good to know it exists.

### Defaults: what suricato-host fills in

When you leave a field out, suricato-host fills it in. Write the field to see and control the exact value. `--verbose` prints every command it runs.

| Field you left out | What it uses | Where that comes from |
|---|---|---|
| `host.packageManager` | `npm`, `pnpm`, `yarn` or `bun` | 1. The `packageManager` field of the host `package.json` (`"pnpm@11.22.0"` means pnpm). 2. The host lockfile: `pnpm-lock.yaml`, `yarn.lock`, `bun.lock` or `package-lock.json`. 3. `npm`. Your mini app's package manager is found the same way, in your folder. |
| `host.install` | `npm ci`, `pnpm install --frozen-lockfile`, `yarn install --frozen-lockfile` (Yarn 1), `yarn install --immutable` (Yarn 2+), `bun install --frozen-lockfile` | The host's package manager. The frozen versions never rewrite the host lockfile. |
| `host.start`, `miniApp.start` | `<package manager> run start`, for example `pnpm run start` | Each side's own package manager. |
| `host.android.run`, `host.ios.run` | `<package manager> run android` / `run ios` | The host's package manager. |
| `miniApp.name` | your `package.json` `name` without the scope | `"@acme/cart"` becomes `cart`. Without a `name`, the folder name. |
| `host.nativePaths` | `android`, `ios` and `package.json` | Only the ones that exist at the host root. |
| `host.startTimeout`, `miniApp.startTimeout` | `120000` | Two minutes. |
| `miniApp.liveReload` | `false` | Off: Re.Pack's own Fast Refresh updates the app. |
| `host.warmup` | `/index.bundle?platform={platform}&dev=true` | See [The warm-up](#the-warm-up). |

### The warm-up

Before opening the app, suricato-host downloads the app bundle from the host dev server once and waits until it is ready. The dev server compiles it on that first request and keeps it in memory, so when the app asks for it a moment later, it is instant.

Without this, the app can ask for the bundle while it is still compiling and get stuck on "Bundling…", a blank screen or "Unable to load script".

- The default path, `/index.bundle?platform={platform}&dev=true`, is the React Native one (Metro and Re.Pack).
- `{platform}` is the only placeholder: it becomes `android` on `suricato-host android` and `ios` on `suricato-host ios`. So on Android the request is `http://localhost:8081/index.bundle?platform=android&dev=true`.
- If your entry has another name, write its path: `warmup: '/main.bundle?platform={platform}&dev=true'`.
- `warmup: false` turns it off. If the warm-up fails, suricato-host prints a warning and goes on.

### The local network permission (Android 17+)

From Android 17 (API 37), an app needs the `android.permission.ACCESS_LOCAL_NETWORK` runtime permission to talk to the dev servers, even through `adb reverse`. Without it, a debug build shows "Unable to load script". React Native declares it in the manifest of its debug builds, so the app can ask for it, but someone has to accept the prompt.

suricato-host grants it for you on `suricato-host android`, so nobody has to tap the prompt or remember an `adb` command:

1. It reads the device's API level (`adb shell getprop ro.build.version.sdk`). Below 37, it does nothing.
2. It checks the app with `adb shell dumpsys package <applicationId>`. If the app does not ask for the permission, or already has it, it does nothing.
3. Otherwise it runs `adb shell pm grant <applicationId> android.permission.ACCESS_LOCAL_NETWORK` and prints `Granted android.permission.ACCESS_LOCAL_NETWORK (Android API 37)`.
4. It restarts the app (`adb shell am force-stop`, then opens it again), because an app that was already open does not retry the dev server by itself.

This runs after a build and before opening the app. If the grant fails, suricato-host prints a warning and goes on: accept the prompt on the device instead. The permission only exists in the debug build that the app declares; suricato-host never adds it to your manifest.

### Variables suricato-host gives your commands

Both `start` commands (yours and the host's) and the host's native `run` get a few extra environment variables. You can use them inside your own commands. The host's `install` does not get them: from your config, it only receives `host.envFile`.

| Variable | Value |
|---|---|
| `SURICATO_HOST` | Always `1`, so a script can tell it runs under suricato-host. |
| `SURICATO_HOST_DIR` | The host folder (the cached clone, or your `--host-path`). |
| `SURICATO_HOST_DEVICE` | The device the tool picked: an adb serial or a simulator UDID. Only in the native `run`. |
| `SURICATO_MINI_APP_DIR` | Your mini app folder. |
| `SURICATO_MINI_APP_NAME` | `miniApp.name`. |
| `SURICATO_MINI_APP_PORT` | `miniApp.port`. |
| `FORCE_COLOR` | `1`, so the logs keep their colors (unless you set `NO_COLOR`). |

For example, with more than one device, this build command always targets the device you passed to `--device`, without writing it twice:

```js
android: { applicationId: 'com.acme.superapp', run: 'npx react-native run-android --no-packager --deviceId "$SURICATO_HOST_DEVICE"' }
```

When the same variable exists in more than one place, the last one wins: your shell, then these variables, then `host.envFile`, then your `env`.

### What the host does not inherit

When you run suricato-host through your package manager (`npm run host`, `yarn host`), that package manager adds variables meant for **your** project: `npm_*`, `INIT_CWD`, your `node_modules/.bin` in `PATH` and, with Yarn Plug'n'Play, its loader in `NODE_OPTIONS`. If the host saw them, it could run your mini app's tools or crash (a Yarn PnP loader from another project breaks module resolution).

So the host's `install`, `start` and `run` get your environment **without** those entries. Your mini app's own `start` keeps them, since they belong to it.

## Troubleshooting

<details>
<summary><b>Port 8081 is already in use</b></summary>

Another bundler is still running (maybe from a terminal you forgot). `lsof -i :8081` shows it. Stop it and run again. `suricato-host` itself always frees its ports on Ctrl+C.
</details>

<details>
<summary><b>The app opens to a blank screen, "Bundling… 9%" forever, or "Unable to load script"</b></summary>

The app asked for the bundle while the dev server was still compiling it for the first time. The warm-up step prevents this. Check that `host.warmup` points to your entry bundle (the default is the React Native one: `/index.bundle?platform={platform}&dev=true`). If the warm-up prints a warning, fix the path. Reload with `R` `R` to recover a session that is already stuck.

On Android 17 (API 37) or newer, "Unable to load script" can also mean the app does not have the local network permission. suricato-host grants it when the app asks for it ([details](#the-local-network-permission-android-17)); if it printed a warning instead, accept the prompt on the device.
</details>

<details>
<summary><b>The cached host clone has local changes</b></summary>

Someone edited files inside `~/.suricato-host`. The clone is disposable: run `npx suricato-host clean`. If you want to change the host, clone it yourself and use `--host-path`.
</details>

<details>
<summary><b>It rebuilds the native app every time</b></summary>

Set `host.android.applicationId` (or `host.ios.bundleId`). Without it the tool cannot check whether the app is installed, so it always runs the build.
</details>

<details>
<summary><b>It did not rebuild after a native change</b></summary>

The changed file is outside `host.nativePaths`. Add its folder, or run once with `--rebuild`.
</details>

<details>
<summary><b>INSTALL_FAILED_UPDATE_INCOMPATIBLE on Android</b></summary>

The device has a build of the app signed with another key (for example, the store version). Uninstall it (`adb uninstall <applicationId>`) or use another emulator.
</details>

<details>
<summary><b>Permission denied (publickey) when cloning</b></summary>

The host repository is private and your git cannot read it. Check with `git ls-remote <repository>`. Ask for read access, or set up SSH keys or `gh auth setup-git`.
</details>

<a id="a-saved-file-does-not-reach-the-app"></a>
<details>
<summary><b>I saved a file of my mini app and the app did not change</b></summary>

This is about Re.Pack. The mini app container has its own Fast Refresh client, connected to `miniApp.port`, not to the host port. Look for it in the app logs: press `j` and show the Verbose level in the console, or run `adb logcat -s ReactNativeJS`. With everything right there are two connections:

```
[HMRClient] Connecting... { url: 'ws://localhost:8081/__hmr' }
[HMRClient] Connecting... { url: 'ws://localhost:9001/__hmr' }
```

**Neither shows up, or they closed.** The app was already open when you started suricato-host again, and it still runs the old JavaScript. Press `r`.

**Only the host port shows up.** The client did not get into your container. In the mini app `rspack.config.mjs`, check that:

- `new Repack.RepackPlugin()` is in `plugins`;
- the federation plugin is directly in `plugins`, has `exposes`, and its class name starts with `ModuleFederationPlugin`, like `Repack.plugins.ModuleFederationPluginV2`;
- `devServer.hot` is not `false`, and `mode` is not fixed as `production`;
- Re.Pack is recent enough. Version 5.4.6 is the one we checked.

Also check that the host loads your container from localhost, and not a published one ([how](#telling-the-host-to-load-your-mini-app-env)).

**The mini app connection has the wrong port.** The client uses the port of the dev server config. Pass it in the start script (`react-native start --port 9001`) or in `devServer.port`.

**The mini app connection fails.** The device does not reach the port. On Android, run `adb reverse tcp:9001 tcp:9001`.

**Both connect, but the screen does not change.** Compare `output.uniqueName` in the host and in the mini app. They must be different: React Refresh and the hot updates use that name to tell one bundle from the other.

**The whole app reloads every time.** The file exports something that is not a component. That is how Fast Refresh works.

If you cannot fix it now, turn on [live reload](#live-reload).
</details>

<details>
<summary><b>The dev server keyboard shortcuts do not work</b></summary>

The servers run in the background with their output piped, so their own keyboard shortcuts are off. suricato-host answers to `r` (reload), `j` (React Native DevTools) and `Ctrl+C`. For the rest, use the dev menu on the device.
</details>

<details>
<summary><b>No compatible app is connected to the host</b></summary>

React Native DevTools needs an app connected to the host dev server. Open a debug build of the app and check that it reaches the host port (on Android, `adb reverse tcp:8081 tcp:8081`), then press `j` again. A host that is not a React Native dev server gives the same answer, because it does not have the endpoint.
</details>

## FAQ

**Does it work without React Native?**
Yes. It only needs a command that starts a server on a port. Device steps are for Android and iOS; `start` works for anything.

**Where is the cache, and how big does it get?**
`~/.suricato-host` (or `SURICATO_HOST_HOME`). Each ref has its own clone and `node_modules`. `suricato-host doctor` shows the size and `suricato-host clean --all` removes everything.

**Does it send anything anywhere?**
No. It only runs `git`, your package manager, `adb` and `xcrun`. There is no telemetry.

**pnpm 11 says the version is too new, or adds it to `minimumReleaseAgeExclude`?**
pnpm 11 waits a day before installing a freshly published version (`minimumReleaseAge`). Right after a release it either refuses the install or, when you add the package by hand, writes an exception to `pnpm-workspace.yaml`. Both are pnpm protecting you, not a problem with the package: wait a day, or keep the exception if your team allows it.

**Which package managers are tested?**
npm, pnpm, Yarn 1 and Yarn 4 (Plug'n'Play included), as the mini app and as the host, in every direction. The host always runs with a clean environment: the variables your mini app's package manager sets for its own scripts (`npm_*`, the Yarn PnP loader in `NODE_OPTIONS`, your `node_modules/.bin` in `PATH`) never reach the host. Bun should work the same way but is not tested yet.

**Windows?**
It should work, but only Linux runs the full test suite in CI for now (macOS is tested locally before each release).

**Several mini apps at once?**
Not yet. Run the one you are working on; the host loads the others the way it normally does. Extra ports can still be reversed with `android.extraPorts`.

## Contributing

Issues and pull requests are welcome. Read [CONTRIBUTING.md](CONTRIBUTING.md) first: the code style is strict and short.

```bash
pnpm install
pnpm lint
pnpm test
```

## License

[MIT](LICENSE) © Suricato
