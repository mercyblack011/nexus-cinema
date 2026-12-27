// Ensure this matches where your custom MCP server starts (configured on port 3000)
const REST_SERVER_URL = 'https://api-cine.nihap.io';

export async function searchMovies(query: string, site: string): Promise<any> {
    // If query is empty, we still pass it to fetch ALL movies on the homepage
    try {
        console.log(`Calling searchMovies on the MCP server with query: ${query} on site: ${site}...`);

        // Set a long timeout (300 seconds = 5 minutes) since isaidub can take ~80 seconds
        const controller = new AbortController();
        const timeoutId = setTimeout(() => controller.abort(), 300000); // 5 minutes timeout

        const response = await fetch(`${REST_SERVER_URL}/api/search`, {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
                'Connection': 'keep-alive',
            },
            body: JSON.stringify({ query, site }),
            signal: controller.signal
        });

        clearTimeout(timeoutId);

        if (!response.ok) {
            throw new Error(`Server returned status: ${response.status}`);
        }

        const parsedData = await response.json();
        if (parsedData.error) {
            throw new Error(parsedData.error);
        }

        return parsedData;
    } catch (error: any) {
        console.error("Backend Fetch Error:", error);
        
        // Distinguish between timeout and other errors
        if (error.name === 'AbortError') {
            throw new Error("Request timeout - backend took too long to respond");
        }
        
        throw new Error("Movie not found or server busy: " + error.message);
    }
}
