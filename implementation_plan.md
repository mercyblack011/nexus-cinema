# Refine Moviesda18 Integration & Standardize API

Following your detailed project prompt, I will refine the existing Moviesda18 implementation to include the specific title-derivation logic and standardize the API function names.

## Proposed Changes

### Backend (MCP Server)

#### [MODIFY] [index.ts](file:///d:/my%20projects/movie%20download/mcp-server/src/index.ts)
- Update `performMoviesdaScraping` to:
    - Include a title fallback mechanism: if the scraped title is too short (<= 3 chars), derive it from the URL path.
    - Specifically replace hyphens with spaces and capitalize words for derived titles.
    - Ensure strict URL deduplication before returning.

---

### Frontend (Movie App)

#### [MODIFY] [SearchBar.tsx](file:///d:/my%20projects/movie%20download/movie-app/src/components/SearchBar.tsx)
- Change the Moviesda option text from "Moviesda" to "Moviesda18" for better brand alignment.

#### [MODIFY] [mcp.ts](file:///d:/my%20projects/movie%20download/movie-app/src/api/mcp.ts)
- Rename `fetchMoviesFromMCP` to `searchMovies` as per the core project guidelines.
- Ensure the signature is strictly `searchMovies(query: string, site: string)`.

#### [MODIFY] [App.tsx](file:///d:/my%20projects/movie%20download/movie-app/src/App.tsx)
- Update the call site from `fetchMoviesFromMCP(query, site)` to `searchMovies(query, site)`.

## Open Questions

- Should the derived title from URL also strip common suffixes like `.html` or `-movie`? I will assume yes for better UI presentation.

## Verification Plan

### Automated/Manual Testing
- Run `npm run dev` to verify the UI dropdown name change.
- Perform a search for "Sarkar" and "Kadhal Reset Repeat" on Moviesda18 to verify:
    - Google bypass is active.
    - Redirect URL decoding is working.
    - Title derivation fallback triggers if the snippet is empty/truncated.
- Verify 1TamilMV functionality remains intact (no regression).
