# Development upkeep

How the repository checks itself and how its dependencies are kept current: the CI workflow, the coverage floors,
Dependabot and the manual engine bump.

## Continuous integration

`.github/workflows/ci.yml` runs on every pull request into `develop` or `main`, and by hand from the Actions tab
(Run workflow). It never runs on push or on a schedule. A newer push to the same pull request cancels the older run.

The job installs Node from `.nvmrc`, runs `npm ci`, then `npm run typecheck`, `npm run test:coverage`,
`npm run build` and the three portal builds (`build:itch`, `build:crazygames`, `build:poki`). Actions are pinned to
commit SHAs (the version is in a comment next to each) and the workflow token is read-only.

The engine repository is private, so `npm ci` needs a token. Owner step, once:

1. Create a fine-grained personal access token with **Contents: read** on `utku-games/utku-engine` only.
2. Add it to this repository as the Actions secret `ENGINE_READ_TOKEN`, and also as a Dependabot secret of the same
   name, so CI on Dependabot's pull requests can install the engine.

The token is passed to `npm ci` only, through per-step git settings that send every GitHub URL over HTTPS with it;
pull requests from forks get no secrets and fail at that step.

## Coverage

`npm run test:coverage` runs the tests with v8 coverage over every module in `src` and `scripts` (tests excluded)
and fails if statements, branches, functions or lines fall below the floors in `vite.config.ts`
(`COVERAGE_THRESHOLDS`). The floors sit just below the totals measured when they were set; raise them as tests
are added, never lower them to get a pass.

## Dependency updates

`.github/dependabot.yml` opens pull requests into `develop`: npm packages weekly (minor and patch updates grouped
into one pull request, majors one by one; `three` and `@types/three` included), and the workflow's actions monthly.
Dependabot cannot follow the engine's `github:` tag pin, so the engine is ignored there.

## Bumping the engine

1. `npm run engine:check` prints how many engine releases the pin is behind and which (it runs
   `git ls-remote --tags` against the engine repository, so it needs read access to it).
2. Read the engine's `CHANGELOG.md` between the pinned and the target tag.
3. `npm install "@utku/engine@github:utku-games/utku-engine#vX.Y.Z"` updates `package.json` and the lockfile
   together. Editing the tag in `package.json` and running `npm install` alone leaves the old commit in the lockfile.
4. Run `npm run typecheck`, `npm run test:coverage`, `npm run build` and the portal builds, then play a match with
   sound on.
5. Record the bump under `## [Unreleased]` in `CHANGELOG.md`, and anything the new engine makes possible in
   `techdebt.md`.
