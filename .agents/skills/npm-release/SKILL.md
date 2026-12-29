---
name: npm-release
description: |
    Releases and publishes the npm package joki-ui: the Kazix release pull request (`kazix.pkl` + `kazix-app`), the workflow `release-npm.yml`, trusted publishing and provenance, reserving the name, a failed npm release, and npm login from the shell of an agent. Use when you release, when a release fails, when you check the trusted publisher, or when you change `packages/joki-ui/build/publish.ts`, `kazix.pkl` or `release-npm.yml`.
---
# npm releases

The npm package is `joki-ui` (packages/joki-ui). Kazix (`kazix.pkl` + the hosted `kazix-app` GitHub App in webhook mode) maintains the release PR and creates tags/GitHub Releases on merge. The workflow `release-npm.yml` publishes each tag to npm with trusted publishing and provenance. It has no npm token, and needs none.

## Rules

- Only `release-npm.yml` publishes a version. Never publish a version from a computer: it has no provenance, and npm never accepts its version number again, also after an unpublish. The only publish from a computer is the empty `0.0.0` placeholder that reserves the name (below).
- Never put an npm token in CI. Trusted publishing replaces it.
- Never change a version or a `CHANGELOG.md` by hand. Kazix writes them.
- A release is done when the new version is on npm with provenance, and CI is green on main and in `release-npm.yml`.

## Release

1. On each push to `main`, `kazix-app` opens or updates the release pull request `chore(release): release joki-ui <version>` on branch `kazix-release/main`. Do not edit its branch by hand.
2. When its checks pass, merge it with a squash merge, and pull `main`.
3. `kazix-app` tags `joki-ui@<version>` and publishes the GitHub Release, so the tag push starts `release-npm.yml`. That workflow runs `moon run verify`, then `node packages/joki-ui/build/publish.ts --version <version>`.
4. Check:

   ```sh
   gh run list --workflow release-npm.yml --limit 1
   npm view joki-ui@<version> dist.attestations.provenance.predicateType   # https://slsa.dev/provenance/v1
   ```

`publish.ts` skips a version that is on npm already, and publishes nothing while the package is not on npm.

## Reserve the name and add the trusted publisher

npm accepts a trusted publisher only for a package that exists, so the name needs a placeholder before the first release. A trusted publisher that npm has not validated with a publish from CI expires after 48 hours, so do this less than 48 hours before the release. Log in first (below).

```sh
dir=$(mktemp -d)
cat > "$dir/package.json" <<'JSON'
{
  "name": "joki-ui",
  "version": "0.0.0",
  "description": "A placeholder that reserves the name. The release workflow of Hebilicious/joki-ui publishes the versions.",
  "license": "MIT",
  "repository": { "type": "git", "url": "git+https://github.com/Hebilicious/joki-ui.git" }
}
JSON
printf '# joki-ui\n\nThis version is a placeholder. Install a later version.\n' > "$dir/README.md"
npm publish "$dir" --access public
npm trust github joki-ui --repo Hebilicious/joki-ui --file release-npm.yml --allow-publish --yes
rm -rf "$dir"
```

Check it: `npm trust list joki-ui` (needs 2FA), or `https://www.npmjs.com/package/joki-ui/access` → Trusted Publisher: GitHub Actions, `Hebilicious/joki-ui`, workflow `release-npm.yml`, no environment.

## Fix a failed npm release

1. `gh run view <run id> --log-failed`.
2. `ENEEDAUTH`, or `404` on the publish: the package is not on npm, or its trusted publisher is missing or expired. Add it again with the `npm trust github` command above.
3. `gh run rerun <run id> --failed`: it skips a version that is on npm already. If the failure required a workflow or config fix on `main`, trigger a fresh publish for the missing version with `gh workflow run release-npm.yml --ref main -f version=<version>`.
4. Never publish the missing version from a computer.

## npm login from an agent's shell

npm asks the user to confirm in the browser, and the user cannot see a link that is only in a command's log. Open each npm page with `xdg-open <url>`.

```sh
npm login --auth-type=web </dev/null > .tmp/npm-login.log 2>&1   # in the background
grep -o 'https://www.npmjs.com/login[^ ]*' .tmp/npm-login.log      # then xdg-open this URL at once
```

The link expires after about 5 minutes. `npm whoami` gives the user name after the login.
