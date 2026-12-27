import { chromium } from 'playwright';

export async function searchTamilMovie(query: string) {
    const browser = await chromium.launch({ headless: true });

    // Create a context that masks the bot via standard headers and user agent
    const context = await browser.newContext({
        userAgent: 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36',
        viewport: { width: 1920, height: 1080 },
    });

    const page = await context.newPage();

    try {
        // 1tamilmv URLs often change domain but .gripe is the current one you showed
        console.log(`Navigating to 1tamilmv to search for: ${query}`);

        // We navigate to the homepage or search page directly
        // Note: The site might have an interstitial Cloudflare challenge we need to wait for.
        await page.goto('https://www.1tamilmv.gripe/', { waitUntil: 'domcontentloaded', timeout: 30000 });

        // In Playwright, wait for the page to visually settle in case of bot checks
        await page.waitForTimeout(3000);

        // Searching the page for the movie link.
        // Based on your screenshot, the links are in `<a>` tags with the movie title string in the text.
        console.log(`Looking for links containing "${query}"...`);

        // Find all links on the home page (for Week Releases) that match our search query
        const results = await page.evaluate((searchQuery) => {
            const allLinks = Array.from(document.querySelectorAll('a'));

            return allLinks
                // Filter links that contain the movie name (case-insensitive)
                .filter(link => link.textContent && link.textContent.toLowerCase().includes(searchQuery.toLowerCase()))
                // Format the results
                .map(link => {
                    // Identify if it's a 1080p, 720p, etc. from the text node
                    const title = link.textContent?.trim() || "";

                    return {
                        title: title,
                        url: link.href,
                        source: '1tamilmv.gripe'
                    };
                })
                // Remove duplicates and empty links
                .filter((val, index, self) =>
                    val.url && val.title && self.findIndex(v => v.url === val.url) === index
                );
        }, query);

        console.log(`Found ${results.length} basic links for ${query}.`);

        // OPTIONAL ADVANCED: Visit the first matching topic index link to scrape the ACTUAL download links/magnets.
        if (results.length > 0) {
            for (let i = 0; i < Math.min(results.length, 3); i++) {
                console.log(`Extracting torrent/magnet info from: ${results[i].url}`);
                const topicPage = await context.newPage();
                await topicPage.goto(results[i].url, { waitUntil: 'domcontentloaded', timeout: 15000 });

                // Example: Grab magnet links on the topic page
                const magnets = await topicPage.evaluate(() => {
                    const magnetLinks = Array.from(document.querySelectorAll('a[href^="magnet:"]'));
                    return magnetLinks.map(m => m.href);
                });

                // Attach magnet to our result mapping if found
                (results[i] as any).magnets = magnets;
                await topicPage.close();
            }
        }

        return { status: "success", cache_hit: false, results };

    } catch (error: any) {
        console.error("Scraping failed:", error.message);
        return { status: "failed", error: error.message };
    } finally {
        await browser.close();
    }
}

// Example local testing usage:
if (require.main === module) {
    const query = process.argv[2] || "Partners";
    searchTamilMovie(query).then(console.log).catch(console.error);
}
