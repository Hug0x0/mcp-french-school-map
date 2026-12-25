# Publishing

Releases are automatic. To publish a new version:

1. In a pull request, run `npm version X.Y.Z --no-git-tag-version` and set the same version in `server.json` (a test checks it).
2. Merge it into `main`.

The `Publish` workflow then builds, tests, publishes to npm, updates the MCP Registry and creates the GitHub release. It can be run again safely: it skips what is already published.

It uses npm trusted publishing, so there is no npm token to store. The link between npm and `.github/workflows/publish.yml` is set in the package settings on npmjs.com; renaming that file breaks it.
