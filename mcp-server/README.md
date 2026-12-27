# NexusCinema MCP Server

This is the Model Context Protocol (MCP) server that powers the movie discovery aspect of NexusCinema. It uses Playwright to perform high-precision scraping on various movie sites.

## 🛠️ Features

### 📡 Multi-Site Adapters

#### 1️⃣ 1TamilMV (Direct Search)
- **Navigation**: Hits the homepage and attempts UI search interaction.
- **Fallback**: If UI search fails, it constructs a direct search query URL.
- **Extraction**: Scans all `<a>` tags containing `/topic/` paths.
- **Surgical Logic**: Implements multi-word validation to ensure high relevance and performs a deep cleanup to remove administrative footers and first-letter artifacts.

#### 2️⃣ Moviesda (Deep A-Z Crawl)
- **Entry Point**: Uses **Self-Healing** domain detection to start at the active mirror.
- **A-Z Directory**: Identifies the movie's first character and enters the specific alphabetical directory.
- **Deep Iteration**: Scans up to 20 pages sequentially to find the exact match.
- **Verification**: Visits each movie sub-page to extract the clean title from the `<h1>` tag.
- **Safety Net**: Fallback to a Bing site-search if the directory crawl yields no results.

#### 3️⃣ Isaidub (Dubbed Movie Scan)
- **Deep Scan**: targets `/tamil-atoz-dubbed-movies/[letter]`.
- **Intelligent Pagination**: Parses the total page count from the body text on the first load to optimize subsequent scanning.
- **Self-Healing**: Dynamically detects the current hostname to filter out recursive navigation links.
- **Optimization**: Uses polite delays and `domcontentloaded` waits for speed and reliability.

### 🛡️ Self-Healing Mechanism
The scrapers for Moviesda and Isaidub are designed to handle domain migrations automatically.
- It detects current hostnames using `window.location.hostname` after following redirects.
- It dynamically updates regex filters and title cleanup logic based on the active domain.

### 🧩 MCP Tools
Exposes the `search_tamil_movie` tool:
- `query`: The name of the movie.
- `site`: Which site to search (`1tamilmv`, `moviesda`, or `isaidub`).

---

## 🚀 Getting Started

### Installation
```bash
npm install
```

### Running the Server
```bash
npm start
```
The server runs on **Port 3000** by default and supports both SSE (for MCP clients) and a standard JSON API endpoint.

---

## 🧪 Testing Scrapers
Standalone test scripts are included to verify scraper integrity:
- `tsx src/index.ts` (Start the main server)
- Use `test-moviesda-dynamic.cjs` or `test-isaidub-dynamic.cjs` (standard testing procedures).

---

## 📚 Dependencies
- `@modelcontextprotocol/sdk`: MCP integration.
- `playwright`: Headless browser automation.
- `express`: Web server.
- `tsx`: TypeScript execution.
