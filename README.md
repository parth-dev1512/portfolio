# Parth Agarwal – Portfolio

Source for my personal site: a visiting-card landing page and a portfolio of my creative and technical work.

**Live:** [parthagarwal.runs-on.dev](https://parthagarwal.runs-on.dev)

## What's here

- **Landing page** (`index.html`) – who I am, how to reach me, and my résumé
- **Works** (`portfolio/`) – films, designs, photos and code, with a tunable "mode" control that re-renders the page's type, colour and layout to match each kind of work
- **Work with me** (`freelance/`) – freelance page (in progress)

## Tech

Hand-written HTML, CSS and JavaScript – no framework or build step.

## Running locally

```bash
npx serve .
```

## Editing content (Notion CMS)

Projects, current projects, experience, certificates, contact links, ventures, community and the creative media lists live in the **Portfolio CMS** page in Notion (one database each). Add a row to add an item, untick **Published** to hide it, use **Order** to sort. The first two Experience entries are shown large and highlighted.

`.github/workflows/sync-notion.yml` runs `scripts/sync-notion.mjs` every 15 minutes (or on demand from the Actions tab), writes `portfolio/content.json` and commits it when it changed. The site loads that file at runtime; the data in the `portfolio/index.html` script is only a fallback. The sync also writes the same content into `portfolio/index.html` as plain HTML (`scripts/build-static.mjs`) for search engines and AI crawlers that don't run JavaScript.

One-time setup:
1. Create an internal integration at notion.so/profile/integrations and copy its secret.
2. On the Portfolio CMS page: ••• → Connections → add the integration.
3. In the GitHub repo: Settings → Secrets → Actions → add `NOTION_TOKEN`.

## Media

Images and videos are served from Cloudinary with on-the-fly resizing (`f_auto,q_auto,w_…`); tile videos load a poster frame and only start streaming when scrolled into view. Paste plain Cloudinary URLs into Notion – the site adds the transformations.
