# Publishing

Before publishing:

```bash
npm run build
npm test
npm run test:smoke
npm pack --dry-run
```

Publish to npm:

```bash
npm publish --access public
```

Keep the version identical in `package.json` and `server.json`; a test checks it. Once the version is visible on npm, create the `vX.Y.Z` GitHub release: its tag starts the workflow that updates the MCP Registry entry.
