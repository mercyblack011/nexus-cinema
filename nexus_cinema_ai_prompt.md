# NexusCinema: Development Context & System Prompt

Use the following detailed prompt when continuing development on this project with an AI assistant. It provides the full technical context, architectural decisions, and specific scraping logic needed to maintain and expand the application.

---

## Project Overview
**NexusCinema** is a full-stack movie discovery application designed to aggregate download links from various Tamil movie forums and directory sites. It uses a **Model Context Protocol (MCP)** server as a backend proxy to perform real-time web scraping using Playwright.

## Technical Stack
- **Frontend**: React (TSX), Vite, TypeScript, Vanilla CSS (with custom design system variables), Lucide React (Icons).
- **Backend (MCP Server)**: Node.js, Express, Playwright (Chromium), Model Context Protocol SDK.
- **Communication**: REST API for the frontend proxy; SSE (Server-Sent Events) for the MCP tool interface.

## System Architecture
1. **Frontend**: A sleek, dark-themed UI with a central search bar that includes a source selector (1TamilMV vs. Moviesda).
2. **REST Proxy**: The MCP server hosts an Express endpoint (`POST /api/search`) that the React app calls to fetch data.
3. **Scraping Engine**:
   - **Source: 1TamilMV**: Direct scraping of `1tamilmv.gripe`. It navigates the forum, fills the search input, and parses topic links. It filters out standalone quality tags (1080p, 720p) to ensure only valid movie titles are returned.
   - **Source: Moviesda**: Scraping of `moviesda18.com`. Due to aggressive Cloudflare protections and a non-standard Google CSE search widget on their site, we use **Google Search Bypassing**. We query `site:moviesda18.com [query]` on Google and parse the result URLs (decoding `/url?q=` redirects) to find direct movie folder links.

## Core Files & Responsibilities
- `movie-app/src/App.tsx`: Main UI state management (query, site, results).
- `movie-app/src/api/mcp.ts`: Handles the fetch request to the backend proxy.
- `movie-app/src/components/SearchBar.tsx`: Integrated search input and site selector dropdown.
- `mcp-server/src/index.ts`: The heart of the application. Contains the MCP server definition, the tool handlers, and the Playwright scraping logic for all sources.

## Current Scraping Logic Details
### 1TamilMV
- Navigates to the home page.
- Finds `input[type="search"]`.
- Parses `<a>` tags containing `topic`.
- Normalizes titles to prioritize full movie names over isolated quality tags.

### Moviesda (Google Bypass)
- Navigates to `https://www.google.com/search?q=site:moviesda18.com+[query]`.
- Identifies result links.
- Uses regex `/\/url\?q=([^&]+)/` to extract the real destination URL.
- Cleans up the title text by removing "moviesda18.com" and "Moviesda" labels from the Google snippet.

## Guidelines for Further Updates
1. **Aesthetics**: Maintain the "Premium/Sleek" design. Use the existing CSS variables in `index.css` (e.g., `--primary`, `--bg-deep`).
2. **Error Handling**: Always handle "0 results" cases gracefully.
3. **Scraper Resilience**: If a site changes its DOM, use Playwright's `page.evaluate` to test multiple selector strategies.
4. **Source Expansion**: When adding a new site, add it to the `SearchBar` dropdown and create a corresponding `perform[Site]Scraping` function in `index.ts`.
5. **SEO & Accessibility**: Use semantic HTML (`<main>`, `<header>`, `<h1>`) and ensure interactive elements have unique IDs.

## Future Feature Ideas
- **Magnet Link Extraction**: Deep-scraping the 1TamilMV topics to find magnet/torrent links directly.
- **Movie Poster Fetching**: Integrating a secondary API (like TMDB) to fetch posters based on the scraped titles.
- **Streaming Previews**: Integrating third-party embed players if available for specific titles.
- **Categorization**: Auto-detecting year and quality from the title strings for better filtering.

---

**Instructions for AI**: "You are now acting as the lead developer for NexusCinema. Refer to the architecture above. When I ask to add a feature, ensure you update both the frontend state and the backend scraper logic in `mcp-server/src/index.ts`. Prioritize scraping reliability and a premium UI experience."
