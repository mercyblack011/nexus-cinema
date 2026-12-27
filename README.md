# 🎬 NexusCinema Discover

NexusCinema Discover is a high-performance, full-stack movie discovery platform. It features a sophisticated multi-site scraper and a premium, modern user interface. The platform is designed to browse and find movies across major Tamil and dubbed movie providers with "Self-Healing" capabilities.

## 🏗️ Architecture

The project is split into two main components:

1.  **Frontend (`/movie-app`)**: A high-fidelity React 19 application built with Vite and Tailwind CSS 4.
2.  **MCP Server (`/mcp-server`)**: A Node.js backend using the Model Context Protocol (MCP) to provide scraping tools via Playwright.

---

## ✨ Features

### 🔍 Smart Discovery
- **Deep Extraction Engine**: Unlike standard scrapers, NexusCinema performs a **Deep Scan** by navigating through A-Z alphabetical directories.
- **1TamilMV**: Uses direct UI-based search with surgical word-matching and automated title cleanup.
- **Moviesda & Isaidub**: Use a sequential A-Z directory crawler that scans up to 20 pages per letter to find specific movies.
- **Self-Healing Domains**: Both Moviesda and Isaidub scrapers automatically detect domain migrations and adapt their logic in real-time.
- **Surgical Matching**: Advanced algorithms that filter out redundant metadata (quality tags, administrative info) to present clean movie titles.

### 🛡️ Self-Healing Scrapers
One of the most advanced features of the MCP server is its ability to adapt to domain changes:
- **Dynamic Domain Detection**: The scrapers for Moviesda and Isaidub automatically detect redirections and update their filtering logic in real-time.
- **Future-Proof**: As long as the entry point domain (e.g., `moviesda18.com`) redirects to a new site, the scraper will continue to function without any code changes.

### 🎨 Premium UI
- **Modern Aesthetics**: Built with Tailwind CSS 4 for state-of-the-art styling.
- **Glassmorphism & Depth**: Uses layered shadows and blurred surfaces for a premium feel.
- **Responsive Design**: Fully optimized for various screen sizes.

---

## 🚀 Getting Started

### Prerequisites
- [Node.js](https://nodejs.org/) (v18 or higher recommended)
- [npm](https://www.npmjs.com/)

### Installation

1. **Clone the repository**:
   ```bash
   git clone <repository-url>
   cd "movie download"
   ```

2. **Install dependencies for both projects**:
   ```bash
   # Install MCP Server dependencies
   cd mcp-server
   npm install

   # Install Movie App dependencies
   cd ../movie-app
   npm install
   ```

### Running the Application

To run the full suite, you need to start both the server and the app:

**1. Start the MCP Server** (Port 3000):
```bash
cd mcp-server
npm start
```

**2. Start the Frontend App** (Vite Dev Server):
```bash
cd movie-app
npm run dev
```

The application will be available at `http://localhost:5173` (or the port specified by Vite).

### OTT Releases server (`/ott-server`)

The OTT Releases page reads from a small Node server (no dependencies, Node 22+) on port 3100.
In dev, Vite forwards `/api/ott` to it.

```bash
cd ott-server
cp .env.example .env   # then set TMDB_TOKEN and MOTN_KEY
npm start              # first build takes about a minute
npm test
```

- **Tamil** on the page means Tamil originals **and** titles from any industry with a Tamil audio track
  (Telugu, Malayalam, Hindi, Kannada, Hollywood, Korean, anime).
- Candidates come from TMDB: titles with an Indian streaming provider, or an Indian digital release date
  (so films TMDB hasn't linked to a provider yet still appear).
- Audio tracks come from the Streaming Availability API, whose key allows 1,000 requests a month.
  Each title is looked up once and cached in `ott-server/data/audio-cache.json`; the list rebuilds every
  3 hours and only new titles cost a request. `GET /api/ott/health` shows quota use.
- Sun NXT and aha have no audio data; titles there with a Tamil release title are marked "Tamil dub?".
- In production, route `/api/ott` to the server in nginx, or build the app with `VITE_OTT_API=https://your-server`.

---

## 🛠️ Tech Stack

### Frontend
- **Framework**: [React 19](https://react.dev/)
- **Build Tool**: [Vite 8](https://vitejs.dev/)
- **Styling**: [Tailwind CSS 4](https://tailwindcss.com/)
- **Icons**: [Lucide React](https://lucide.dev/)

### Backend (MCP Server)
- **Runtime**: [Node.js](https://nodejs.org/)
- **Scraping Engine**: [Playwright](https://playwright.dev/)
- **Protocol**: [Model Context Protocol (MCP)](https://modelcontextprotocol.io/)
- **Server**: Express.js

---

## 📝 Developer Notes

- The MCP server exposes a `search_tamil_movie` tool that can be used directly with AI models supporting the Model Context Protocol.
- Title cleaning logic for 1TamilMV uses a surgical approach to remove letter artifacts (e.g., "B Bhooth" -> "Bhooth") and administrative metadata footers.

---

## ⚖️ License
ISC
