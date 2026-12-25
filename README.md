# mcp-french-school-map

MCP server for French education data: school directory, geocoded establishments, IPS, Parcoursup and exam dataset discovery.

## What you can ask

- "Which lycées are near 1 rue de la Gare in Annecy, and how do they compare?"
- "Find public primary schools within 1 km of this address."

## Tools

| Tool | What it does |
|---|---|
| `french_school_map_find_schools_nearby` | Schools around an address, nearest first, with social index, brevet and baccalaureate results |
| `french_school_map_compare_schools` | 2 to 8 schools side by side |
| `french_school_map_search_schools` | Search the national directory by name, commune or type |
| `french_school_map_get_school_profile` | One school with its results |
| `french_school_map_search_education_datasets`, `french_school_map_school_context` | Find other education datasets |

No API key is needed. Pass rates alone favour schools with privileged pupils: look at the added value too. Catchment areas are not included.

## Install

Requires Node.js 20+.

```bash
claude mcp add french-school-map -- npx -y mcp-french-school-map
```

From source:

```bash
npm install
npm run build
npm test
npm run dev
```

## Claude Desktop

```json
{
  "mcpServers": {
    "french-school-map": {
      "command": "npx",
      "args": ["-y", "mcp-french-school-map"]
    }
  }
}
```

## Sources

- data.education.gouv.fr: https://data.education.gouv.fr/
- Annuaire de l’éducation dataset: https://www.data.gouv.fr/datasets/annuaire-de-leducation
- Education open-data API listing: https://www.data.gouv.fr/dataservices/api-donnees-ouvertes-de-leducation-nationale
- data.gouv.fr API: https://doc.data.gouv.fr/api/reference/
- Géoplateforme geocoding: https://data.geopf.fr/geocodage/

## Publishing

See [docs/publishing.md](docs/publishing.md).

## Glama / Docker

The repo includes `Dockerfile` and `glama.json`.

Build steps:

```json
["npm install", "npm run build"]
```

CMD arguments:

```json
["node", "dist/index.js"]
```

## Safety

This MCP helps agents discover and summarize public sources. It is not an official authority. Verify decisions against the competent public service or original data producer.

## License

MIT
