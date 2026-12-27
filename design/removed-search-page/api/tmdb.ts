// TMDB API integration for fetching movie posters
// Proxied through backend server to avoid CORS issues and keep API key secure
const TMDB_IMAGE_BASE = 'https://image.tmdb.org/t/p/w500';
const BACKEND_URL = 'https://api-cine.nihap.io';

/**
 * Clean movie title for TMDB search:
 * - Remove year in parentheses
 * - Remove quality tags (1080p, 720p, 480p, etc.)
 * - Remove language tags (Tamil, dubbed, etc.)
 * - Remove file sizes and other metadata
 * - Trim whitespace
 */
function cleanMovieTitle(title: string): string {
    return title
        // Remove anything in brackets or parentheses with file sizes
        .replace(/\s*\[\s*[\d.]+\s*[KMGT]B\s*.*?\]\s*/gi, ' ')
        // Remove year in parentheses
        .replace(/\s*\(\d{4}\)\s*/g, ' ')
        // Remove quality tags
        .replace(/\s*(480p|720p|1080p|2160p|4k|uhd|hd|sd|web-?dl|webrip|hdtv|dvdrip|camrip|bluray)\s*/gi, ' ')
        // Remove language/format tags
        .replace(/\s*(tamil|english|hindi|telugu|kannada|malayalam|dubbed|sub|subtitle|atmos|dolby|hevc|avc|x264|x265|mkv|mp4)\s*/gi, ' ')
        // Remove special characters and symbols like &, +, -, etc.
        .replace(/[\s&+\-–—|,;:\/\\]+/g, ' ')
        // Remove extra whitespace
        .replace(/\s+/g, ' ')
        .trim();
}

/**
 * Search TMDB for a movie and return the poster path
 * Returns the full image URL or null if not found
 */
export async function fetchTmdbPoster(movieTitle: string): Promise<string | null> {
    if (!movieTitle.trim()) return null;

    try {
        const cleanedTitle = cleanMovieTitle(movieTitle);
        if (!cleanedTitle) return null; // After cleaning, if empty, skip

        console.log(`🔍 Searching TMDB for: "${cleanedTitle}"`);

        // Use backend proxy to avoid CORS issues
        const response = await fetch(
            `${BACKEND_URL}/api/tmdb/search?query=${encodeURIComponent(cleanedTitle)}`
        );

        if (!response.ok) {
            console.warn(`⚠️ TMDB backend error: ${response.status}`);
            return null;
        }

        const data = await response.json();

        if (data.results && data.results.length > 0) {
            const movieWithPoster = data.results.find(
                (m: any) => m.poster_path && m.title
            );

            if (movieWithPoster?.poster_path) {
                const posterUrl = `${TMDB_IMAGE_BASE}${movieWithPoster.poster_path}`;
                console.log(`✅ Found TMDB poster for "${movieTitle}"`);
                return posterUrl;
            }
        }

        console.log(`❌ No poster found on TMDB for: "${movieTitle}"`);
        return null;
    } catch (error) {
        console.error(`⚠️ TMDB fetch error for "${movieTitle}":`, error);
        return null;
    }
}

/**
 * Fetch TMDB posters for multiple movies in parallel
 * Returns a map of movie IDs to poster URLs
 */
export async function fetchTmdbPostersForMovies(
    movies: Array<{ id: string; title: string }>
): Promise<Map<string, string>> {
    const results = new Map<string, string>();

    try {
        // Limit concurrent requests to 3 to avoid overwhelming TMDB
        const batchSize = 3;
        for (let i = 0; i < movies.length; i += batchSize) {
            const batch = movies.slice(i, i + batchSize);
            const posterPromises = batch.map(async (movie) => {
                const posterUrl = await fetchTmdbPoster(movie.title);
                return { movieId: movie.id, posterUrl };
            });

            const posterResults = await Promise.all(posterPromises);

            posterResults.forEach(({ movieId, posterUrl }) => {
                if (posterUrl) {
                    results.set(movieId, posterUrl);
                }
            });

            // Small delay between batches to avoid rate limiting
            if (i + batchSize < movies.length) {
                await new Promise(resolve => setTimeout(resolve, 500));
            }
        }
    } catch (error) {
        console.error('Error fetching TMDB posters:', error);
    }

    return results;
}
