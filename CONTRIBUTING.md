# Contributing

Thanks for helping. This is a small tool with a strict, simple style. Following it keeps reviews short.

## Setup

```bash
pnpm install
pnpm lint
pnpm test
```

Node 22 or newer, pnpm 11. The tests create temporary git repositories and start real local servers, so they need `git` in your PATH. The device steps are tested with a fake `adb`; you do not need an emulator to run the suite.

## Rules

- **JavaScript only.** ESM, `.js` files. No TypeScript, no `.d.ts`, no JSDoc.
- **No runtime dependencies.** Use Node built-ins (`node:child_process`, `node:fs`, `node:net`, `node:crypto`, `node:util`). Dev dependencies are pinned to exact versions.
- **No comments** in code, configs or workflows. If something needs explaining, it goes into a `.md` file, or into a better name.
- **Functions are `const` arrow functions**, never `function` declarations. Named exports at the end of the file: `export { syncHost }`.
- **Sorted keys** in objects and in destructuring, alphabetically.
- **One blank line between statements**, none right after an opening brace.
- **No semicolons, single quotes, no trailing commas, 2 spaces.**
- **Imports:** Node modules and packages first, then relative files, with a blank line between the groups.
- **English names** for everything: identifiers, files, values and messages.
- **File and folder names in kebab-case**: `validate-config.js`, `package-manager/`. Inside the code, functions keep camelCase (`validateConfig`).
- **No `console`.** Output goes through the `logger` (it writes to the streams it receives), which keeps the code testable.
- **Side effects at the edges.** Anything that runs `git`, `adb`, `xcrun` or a package manager receives an `exec` function, so the decision logic can be tested with a fake one.

`pnpm lint` enforces most of this. Run `pnpm lint:fix` before pushing.

## Tests

- Every test sits next to the file it tests, with the same name plus `.test.js`: `src/config/validate-config.js` is tested by `src/config/validate-config.test.js`. There are no `__tests__` folders.
- The end-to-end test of the command is `bin/suricato-host.test.js`. It builds a fake host as a bare git repository and a fake mini app (helpers in `bin/suricato-host.fixtures.js`), then runs the real CLI as a child process.
- Test files (`*.test.js`, `*.fixtures.js`) are left out of the published package.
- Every bug fix comes with a test that fails without it.

## Commits and branches

- Commit messages: `type: description in english`, lowercase, imperative, no scope. For example `fix: free the ports when the host server crashes`.
- Branches: `type/short-description-in-english`, for example `feat/ios-device-flag`.
- Types: `feat`, `fix`, `docs`, `style`, `refactor`, `perf`, `test`, `build`, `ci`, `chore`, `revert`.

## Releasing (maintainers)

1. Bump `version` in `package.json` and commit.
2. Tag it: `git tag v<version>` and push the tag.
3. The `publish.yml` workflow lints, tests and publishes to npmjs (with provenance) and to GitHub Packages, then creates the GitHub release.

npmjs trusts this workflow through [trusted publishing](https://docs.npmjs.com/trusted-publishers): the job gets a short-lived token by OIDC, so there is no npm token in the repository secrets. The trust is tied to the repository `suricato-co/suricato-host` and the file `.github/workflows/publish.yml`; renaming the file or moving the repository breaks publishing until it is registered again. `npm trust list @suricato-co/suricato-host` shows it, and a maintainer registers it with:

```bash
npm trust github @suricato-co/suricato-host --file publish.yml --repository suricato-co/suricato-host --allow-publish --yes
```

If the version is already on npmjs, the workflow skips npmjs and still publishes to GitHub Packages, so a failed run can be re-run safely.
