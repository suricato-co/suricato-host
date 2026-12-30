const createHelpText = ({ colors, version }) => `${colors.bold('suricato-host')} ${version}
Run your mini app against its host app, from the mini app repository alone.

${colors.bold('Usage')}
  suricato-host <command> [flags]

${colors.bold('Commands')}
  android         Sync the host, start both dev servers and run the app on Android
  ios             Same as android, on the iOS simulator (macOS only)
  start           Sync the host and start both dev servers, without touching a device
  sync            Clone or update the host and install its dependencies
  debug           Open React Native DevTools for the host that is already running
  reload          Reload the apps connected to the host that is already running
  doctor [os]     Check your environment (os: android or ios)
  clean           Remove the cached host clone for the current ref

${colors.bold('Keys, once both servers are ready')}
  r               Reload the connected apps
  j               Open React Native DevTools
  Ctrl+C          Stop both servers

${colors.bold('Flags')}
  --config <path>     Use another config file
  --ref <ref>         Override host.ref for this run (branch, tag or commit)
  --host-path <dir>   Use a local copy of the host instead of the cached clone
  --offline           Do not fetch; use the cached clone as it is
  --no-install        Skip installing host dependencies
  --rebuild           Force the native build (android and ios)
  --device <id>       adb serial or simulator UDID (android and ios)
  --all               With clean: remove the whole cache
  --verbose           Print every command and how long each step took
  -h, --help          Show this help
  -v, --version       Show the version

${colors.bold('Config')}
  suricato-host.config.mjs (or .js, .cjs) in the mini app root.
  Docs: https://github.com/suricato-co/suricato-host#readme
`

export { createHelpText }
