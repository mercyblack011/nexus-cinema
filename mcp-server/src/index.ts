import express from 'express';
import cors from 'cors';
import { Server } from '@modelcontextprotocol/sdk/server/index.js';
import { SSEServerTransport } from '@modelcontextprotocol/sdk/server/sse.js';
import {
    CallToolRequestSchema,
    ListToolsRequestSchema,
} from '@modelcontextprotocol/sdk/types.js';
import { chromium } from 'playwright';

const app = express();

// Set permissive CORS headers FIRST, before any other middleware
app.use((req, res, next) => {
    // Allow any origin
    res.set('Access-Control-Allow-Origin', '*');
    res.set('Access-Control-Allow-Methods', 'GET, POST, PUT, DELETE, OPTIONS, PATCH');
    res.set('Access-Control-Allow-Headers', 'Origin, X-Requested-With, Content-Type, Accept, Authorization');
    res.set('Access-Control-Max-Age', '86400');
    res.set('Content-Type', 'application/json');
    
    // Handle preflight requests
    if (req.method === 'OPTIONS') {
        return res.sendStatus(200);
    }
    
    next();
});

// Parse JSON request bodies
app.use(express.json());

// Intercept all responses to ensure CORS headers
app.use((req, res, next) => {
    const originalJson = res.json;
    res.json = function(data: any) {
        res.set('Access-Control-Allow-Origin', '*');
        res.set('Access-Control-Allow-Methods', 'GET, POST, PUT, DELETE, OPTIONS, PATCH');
        res.set('Access-Control-Allow-Headers', 'Origin, X-Requested-With, Content-Type, Accept, Authorization');
        return originalJson.call(this, data);
    };
    next();
});

// Legacy cors() for additional compatibility
app.use(cors({ origin: '*', credentials: false }));

// Initialize the MCP server
const server = new Server(
    {
        name: "movie-scraper-mcp",
        version: "1.0.0",
    },
    {
        capabilities: {
            tools: {},
        },
    }
);

let mcpTransport: SSEServerTransport | null = null;

// Tool definition handler
server.setRequestHandler(ListToolsRequestSchema, async () => {
    return {
        tools: [
            {
                name: "search_tamil_movie",
                description: "Scrape movie sites like 1tamilmv.gripe or moviesda19.com to fetch movie download options.",
                inputSchema: {
                    type: "object",
                    properties: {
                        query: {
                            type: "string",
                            description: "The name of the movie to search for (e.g., 'Partners')"
                        },
                        site: {
                            type: "string",
                            description: "The site to search on, can be '1tamilmv' or 'moviesda'",
                            default: "1tamilmv"
                        }
                    },
                    required: ["query"]
                }
            }
        ]
    };
});

// Tool execution handler
server.setRequestHandler(CallToolRequestSchema, async (request) => {
    if (request.params.name === "search_tamil_movie") {
        const query = (request.params.arguments?.query as string) || "";
        const site = (request.params.arguments?.site as string) || "1tamilmv";

        if (!query) {
            throw new Error("Query is required");
        }

        try {
            const results = site === "moviesda" 
                ? await performMoviesdaScraping(query)
                : await performScraping(query);
            return {
                content: [
                    {
                        type: "text",
                        text: JSON.stringify(results, null, 2)
                    }
                ]
            };
        } catch (error: any) {
            return {
                content: [
                    {
                        type: "text",
                        text: JSON.stringify({ error: error.message })
                    }
                ],
                isError: true
            };
        }
    }

    throw new Error("Unknown tool");
});

/**
 * 1TamilMV Scraper - High-Precision Multi-Word Discovery
 */
async function performScraping(query: string) {
    console.log(`[1TamilMV] Starting surgical discovery for: "${query}"`);
    const browser = await chromium.launch({ headless: true });
    const context = await browser.newContext({
        userAgent: 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36',
    });
    const page = await context.newPage();

    try {
        // Strategy: Navigate to home then bridge to search results
        await page.goto('https://www.1tamilmv.gripe/', { waitUntil: 'domcontentloaded', timeout: 30000 });
        await page.waitForTimeout(2000); 

        // Targeted search input handling as requested
        await page.waitForSelector('input[type="search"]', { timeout: 10000 });
        await page.fill('input[type="search"]', query);
        await page.keyboard.press('Enter');

        // Wait for results with fallback strategy
        await page.waitForLoadState('networkidle', { timeout: 10000 }).catch(() => {
            console.log('[1TamilMV] Networkidle timeout, using standard wait...');
        });
        await page.waitForTimeout(4000);

        // Check if we are still on home (failed search). If so, use direct URL fallback.
        if (page.url().endsWith('.gripe/') || page.url().endsWith('.gripe')) {
            const searchUrl = `https://www.1tamilmv.gripe/index.php?/search/&q=${encodeURIComponent(query)}`;
            console.log('[1TamilMV] UI search failed to navigate, using direct URL fallback...');
            await page.goto(searchUrl, { waitUntil: 'domcontentloaded', timeout: 30000 });
            await page.waitForTimeout(4000);
        }

        const links = await page.evaluate((searchStr) => {
            const allLinks = Array.from(document.querySelectorAll('a'));
            const resultsMap: Record<string, any> = {};
            
            const normalizedSearch = searchStr.toLowerCase().replace(/\s+/g, ' ').trim();
            const searchWords = normalizedSearch.split(' ').filter(w => w.length > 2);

            allLinks.forEach(link => {
                const text = link.textContent?.trim() || "";
                if (!link.href.includes('topic') || text.length <= 4) return;
                
                const normalizedText = text.toLowerCase().replace(/\s+/g, ' ');

                // Highly precise matching for multi-word queries
                const exactMatch = normalizedText.includes(normalizedSearch);
                const partialMatch = searchWords.length > 0 && searchWords.every(word => normalizedText.includes(word));

                if (exactMatch || partialMatch) {
                    if (!resultsMap[link.href]) {
                        // Clean up title: Remove first letter artifact and metadata footer
                        let cleanTitle = text.replace(/\s+/g, ' ').trim();
                        
                        // Remove "Letter Space Letter" artifact (e.g., "B Bhooth" -> "Bhooth")
                        if (cleanTitle.length > 2 && cleanTitle[1] === ' ' && cleanTitle[0].toLowerCase() === cleanTitle[2].toLowerCase()) {
                            cleanTitle = cleanTitle.substring(2).trim();
                        }

                        // Remove metadata footer starting with " By "
                        const footerIdx = cleanTitle.indexOf(' By ');
                        if (footerIdx !== -1) {
                            cleanTitle = cleanTitle.substring(0, footerIdx);
                        }

                        resultsMap[link.href] = { title: cleanTitle.trim(), url: link.href, source: '1tamilmv' };
                    }
                }
            });
            return Object.values(resultsMap);
        }, query);

        return { status: "success", query, results: links };
    } catch (err) {
        console.error('[1TamilMV] FATAL ERROR:', err);
        return { status: "error", query, results: [], error: err instanceof Error ? err.message : String(err) };
    } finally {
        await browser.close();
    }
}

// REST/SSE Endpoints
app.get('/sse', async (req, res) => {
    mcpTransport = new SSEServerTransport('/messages', res);
    await server.connect(mcpTransport);
    console.log("New SSE client connected!");
});

app.post('/messages', async (req, res) => {
    if (mcpTransport) {
        await mcpTransport.handlePostMessage(req, res);
    } else {
        res.status(400).send("SSE connection not established");
    }
});

app.post('/api/search', async (req, res) => {
    try {
        const { query, site } = req.body;
        console.log(`[Route] Search request received - Site: ${site}, Query: "${query}"`);
        
        // Configure socket for long-running requests
        res.socket?.setKeepAlive(true, 60000); // Keep-alive every 60 seconds
        req.socket?.setKeepAlive(true, 60000);
        
        // Set headers to prevent timeouts
        res.setHeader('Connection', 'keep-alive');
        res.setHeader('Cache-Control', 'no-cache');
        
        let results;
        if (site === 'moviesda') {
            results = await performMoviesdaScraping(query);
        } else if (site === 'isaidub') {
            results = await performIsaidubScraping(query);
        } else {
            results = await performScraping(query);
        }
        
        res.json(results);
    } catch (error: any) {
        console.error('[Route] FATAL ERROR:', error);
        res.status(500).json({ error: error.message });
    }
});

// TMDB Proxy Endpoint - Fetch movie posters without CORS issues
app.get('/api/tmdb/search', async (req, res) => {
    try {
        const { query } = req.query;
        if (!query || typeof query !== 'string') {
            return res.status(400).json({ error: 'Query parameter required' });
        }

        const TMDB_API_KEY = process.env.TMDB_API_KEY || 'e78a7350e74b96b5dfe85a8cf8e45e18';
        const response = await fetch(
            `https://api.themoviedb.org/3/search/movie?query=${encodeURIComponent(query)}&api_key=${TMDB_API_KEY}`,
            {
                headers: {
                    'Accept': 'application/json',
                }
            }
        );

        if (!response.ok) {
            console.error(`[TMDB] API error for query "${query}": ${response.status}`);
            return res.status(response.status).json({ error: `TMDB API error: ${response.status}` });
        }

        const data = await response.json();
        res.json(data);
    } catch (error: any) {
        console.error('[TMDB] Proxy error:', error);
        res.status(500).json({ error: error.message });
    }
});

// Global error handler - ensures CORS headers are sent even on errors
app.use((err: any, req: any, res: any, next: any) => {
    console.error('[Error Handler]', err);
    
    // Ensure CORS headers are still sent
    res.set('Access-Control-Allow-Origin', '*');
    res.set('Access-Control-Allow-Methods', 'GET, POST, PUT, DELETE, OPTIONS, PATCH');
    res.set('Access-Control-Allow-Headers', 'Origin, X-Requested-With, Content-Type, Accept, Authorization');
    
    res.status(500).json({ error: err.message || 'Internal server error' });
});

// 404 handler with CORS headers
app.use((req: any, res: any) => {
    res.set('Access-Control-Allow-Origin', '*');
    res.set('Access-Control-Allow-Methods', 'GET, POST, PUT, DELETE, OPTIONS, PATCH');
    res.set('Access-Control-Allow-Headers', 'Origin, X-Requested-With, Content-Type, Accept, Authorization');
    
    res.status(404).json({ error: 'Not found' });
});

const PORT = 3000;
app.listen(PORT, () => {
    console.log(`🚀 MCP SSE Server running on port ${PORT}`);
});

/**
 * Moviesda Scraper - A-Z Alphabetical Directory Search
 * Targets specific letter folders for high-precision movie discovery.
 */
async function performMoviesdaScraping(query: string) {
    const startTime = Date.now();
    const normalizedQuery = query.trim().toLowerCase();
    if (!normalizedQuery) return { status: "success", query, results: [] };

    console.log(`[Moviesda] Starting A-Z Precision Search for: "${query}"`);
    
    const browser = await chromium.launch({ headless: true });
    const context = await browser.newContext({
        userAgent: 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36',
    });

    try {
        const resultsMap: Record<string, any> = {};
        
        // 1. Determine first letter directory
        let firstChar = normalizedQuery.charAt(0);
        let letter = /^[a-z]$/i.test(firstChar) ? firstChar.toLowerCase() : "0-9";
        const baseUrl = `https://moviesda19.com/tamil-movies/${letter}/`;

        // 2. Sequential Crawler for the specific Letter directory
        let currentPageNum = 1;
        let hasMorePages = true;

        while (hasMorePages && currentPageNum <= 20) { // Safety cap at 20 pages per letter
            const pageUrl = currentPageNum === 1 ? baseUrl : `${baseUrl}?page=${currentPageNum}`;
            console.log(`[Moviesda] Scanning Directory "${letter.toUpperCase()}", Page ${currentPageNum}...`);
            
            const p = await context.newPage();
            try {
                await p.goto(pageUrl, { waitUntil: 'domcontentloaded', timeout: 15000 });
                
                // Dynamic Domain Detection: Capture the actual domain after redirection
                const currentDomain = new URL(p.url()).hostname;
                if (currentDomain.includes('moviesda')) {
                    console.log(`[Moviesda] Detected active domain: ${currentDomain}`);
                }

                // Extract all candidate links and Check for "Next Page"
                const pageData = await p.evaluate(({ q, detectedDomain }) => {
                    const links = Array.from(document.querySelectorAll('a'))
                        .map(a => ({ text: a.textContent?.trim() || "", url: (a as HTMLAnchorElement).href }))
                        .filter(l => {
                            const href = l.url.toLowerCase();
                            const text = l.text.toLowerCase();
                            // Exclude directory noise
                            if (href.includes('/page/') || href.includes('/category/') || href.includes('/tag/') || href.includes('/tamil-movies/')) return false;
                            
                            // Use detected domain for filtering if available, otherwise fallback to any moviesda domain pattern
                            const domainPattern = detectedDomain || 'moviesda';
                            if (!href.includes(domainPattern)) return false;
                            
                            // Match query
                            return href.includes(q) || text.includes(q);
                        });
                    
                    const nextExists = !!document.querySelector('a.next, a[rel="next"], .nav-previous a, .older-posts');
                    return { links, nextExists };
                }, { q: normalizedQuery, detectedDomain: currentDomain });

                // Visit and verify H1 for each found match on this page
                for (const candidate of pageData.links) {
                    if (resultsMap[candidate.url]) continue;
                    
                    const moviePage = await context.newPage();
                    try {
                        await moviePage.goto(candidate.url, { waitUntil: 'domcontentloaded', timeout: 10000 });
                        // Re-verify domain from current page if needed, but candidate.url is already matched
                        const h1 = await moviePage.evaluate(() => document.querySelector('h1')?.textContent?.trim());
                        
                        if (h1) {
                            // Professional clean-up using dynamic domain name
                            let yearFound = "";
                            const yearMatch = h1.match(/20\d\d/) || candidate.url.match(/20\d\d/);
                            if (yearMatch) yearFound = ` (${yearMatch[0]})`;

                            // Remove current domain and common keywords
                            const domainCleanRegex = new RegExp(currentDomain.replace('.', '\\.'), 'gi');
                            let cleanTitle = h1.replace(domainCleanRegex, '').replace(/Moviesda/gi, '').replace(/isaimini/gi, '')
                                        .replace(/Download|Movies|Tamil|Movie|HD|Full|720p|1080p|Sample/gi, '')
                                        .replace(/\(\d{4}\)/g, '')
                                        .replace(/^[-| ]+|[-| ]+$/g, '').trim();
                            
                            cleanTitle = cleanTitle.split(/\s+/).filter(w => w.length > 0).map(w => w.charAt(0).toUpperCase() + w.slice(1).toLowerCase()).join(' ');
                            
                            resultsMap[candidate.url] = { title: `${cleanTitle}${yearFound}`, url: candidate.url, source: 'moviesda' };
                        }
                    } catch (e) {
                        console.warn(`[Moviesda] Failed to verify: ${candidate.url}`);
                    } finally {
                        await moviePage.close();
                    }
                }

                hasMorePages = pageData.nextExists;
                currentPageNum++;

            } catch (e) {
                console.warn(`[Moviesda] Failed to load directory page: ${pageUrl}`);
                hasMorePages = false;
            } finally {
                await p.close();
            }

            // Stop if we found a good amount of matches for a specific query
            if (Object.keys(resultsMap).length >= 10) break;
        }

        // 3. Fallback: Bing Search (strictly as a safety net)
        if (Object.keys(resultsMap).length === 0) {
            console.log(`[Moviesda] A-Z directory yielded 0. Final fallback to Bing...`);
            const p = await context.newPage();
            try {
                // Use detected domain if we found one, otherwise fallback to index 19
                const searchDomain = new URL(p.url()).hostname.includes('moviesda') ? new URL(p.url()).hostname : 'moviesda19.com';
                await p.goto(`https://www.bing.com/search?q=${searchDomain}+${encodeURIComponent(query)}`, { waitUntil: 'domcontentloaded', timeout: 12000 });
                const bingLinks = await p.evaluate(() => {
                    return Array.from(document.querySelectorAll('li.b_algo h2 a')).map(a => ({
                        text: a.textContent || "",
                        url: (a as HTMLAnchorElement).href || ""
                    }));
                });
                for (const l of bingLinks) {
                    if (l.url.includes('moviesda') && !l.url.includes('page/')) {
                        resultsMap[l.url] = { title: l.text, url: l.url, source: 'moviesda' };
                    }
                }
            } catch (e) {} finally { await p.close(); }
        }

        const results = Object.values(resultsMap);
        const duration = ((Date.now() - startTime) / 1000).toFixed(2);
        console.log(`[Moviesda] A-Z discovery completed in ${duration}s. Found ${results.length} links.`);

        return { status: "success", query, results };

    } finally {
        await browser.close();
    }
}

/**
 * Isaidub Scraper - A-Z Alphabetical Directory Search
 * URLs: https://isaidub.love/tamil-atoz-dubbed-movies/[letter]
 * Page 2+: https://isaidub.love/tamil-atoz-dubbed-movies/[letter]/2
 */
async function performIsaidubScraping(query: string) {
    const startTime = Date.now();
    const normalizedQuery = query.trim().toLowerCase();
    if (!normalizedQuery) return { status: "success", query, results: [] };

    console.log(`[Isaidub] Starting A-Z Precision Search for: "${query}"`);

    const browser = await chromium.launch({ headless: true });
    const context = await browser.newContext({
        userAgent: 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36',
        viewport: { width: 1280, height: 800 },
        extraHTTPHeaders: { 'Accept-Language': 'en-US,en;q=0.9' },
    });

    // Helper: extract candidates + totalPages from a loaded page
    const extractPageData = async (p: any, qNorm: string, words: string[]) => {
        return await p.evaluate(({ q, ws }: { q: string; ws: string[] }) => {
            const bodyText = document.body?.innerText || '';
            const pageMatch = bodyText.match(/showing\s+page\s+(\d+)\s+of\s+(\d+)/i);
            const totalPages = pageMatch ? parseInt(pageMatch[2]) : 1;
            const currentHostname = window.location.hostname;

            const allLinks = Array.from(document.querySelectorAll('a'));
            const candidates: { text: string; url: string }[] = [];

            const NAV_SKIP = [
                new RegExp(`^https?://${currentHostname}/?$`),
                /\/tamil-atoz-dubbed-movies/,
                /isaidub\.baby/,
            ];

            allLinks.forEach((a: any) => {
                const href = a.href || '';
                const text = (a.textContent || '').trim();
                if (!href.includes('/movie/')) return;
                
                // Flexible domain check
                if (!href.includes(currentHostname) && !href.includes('isaidub')) return;

                if (NAV_SKIP.some((rx: RegExp) => rx.test(href))) return;
                if (text.length < 3) return;

                const lt = text.toLowerCase();
                const lh = href.toLowerCase();
                const exactMatch = lt.includes(q) || lh.includes(q.replace(/\s+/g, '-'));
                const wordMatch = ws.length > 0 && ws.every((w: string) => lt.includes(w) || lh.includes(w));

                if (exactMatch || wordMatch) {
                    candidates.push({ text, url: href });
                }
            });

            const movieCount = allLinks.filter((a: any) => a.href.includes('/movie/')).length;
            return { totalPages, candidates, movieCount };
        }, { q: qNorm, ws: words });
    };

    try {
        const resultsMap: Record<string, any> = {};

        const firstChar = normalizedQuery.charAt(0);
        const letter = /^[a-z]$/i.test(firstChar) ? firstChar.toLowerCase() : '0';
        const baseUrl = `https://isaidub.love/tamil-atoz-dubbed-movies/${letter}`;
        const searchWords = normalizedQuery.split(/\s+/).filter(w => w.length > 2);

        // STEP 1: Load Page 1 ONCE — discover total pages AND extract candidates simultaneously
        let totalPages = 1;
        console.log(`[Isaidub] Loading page 1 → ${baseUrl}`);
        const p1 = await context.newPage();
        let detectedDomain = 'isaidub.love'; 

        try {
            await p1.goto(baseUrl, { waitUntil: 'domcontentloaded', timeout: 30000 });
            await p1.waitForTimeout(3000);
            
            // Capture detected domain
            detectedDomain = new URL(p1.url()).hostname;
            if (detectedDomain !== 'isaidub.love') {
                console.log(`[Isaidub] Redirect detected! New domain: ${detectedDomain}`);
            }

            const data = await extractPageData(p1, normalizedQuery, searchWords);
            totalPages = data.totalPages;
            console.log(`[Isaidub] Page 1/${totalPages}: ${data.movieCount} movies, ${data.candidates.length} matches`);
            for (const c of data.candidates) {
                if (!resultsMap[c.url]) {
                    resultsMap[c.url] = { title: c.text.replace(/\s+/g, ' ').trim(), url: c.url, source: 'isaidub' };
                }
            }
        } catch (e: any) {
            console.warn(`[Isaidub] Failed to load page 1: ${e.message}`);
        } finally {
            await p1.close();
        }

        // STEP 2: Scan pages 2 through totalPages (page 1 already done above)
        for (let pageNum = 2; pageNum <= totalPages && pageNum <= 20; pageNum++) {
            if (Object.keys(resultsMap).length >= 20) break;
            await new Promise(r => setTimeout(r, 1500)); // polite delay between requests

            const pageUrl = `${baseUrl}/${pageNum}`;
            console.log(`[Isaidub] Scanning page ${pageNum}/${totalPages} → ${pageUrl}`);

            const p = await context.newPage();
            try {
                await p.goto(pageUrl, { waitUntil: 'domcontentloaded', timeout: 30000 });
                await p.waitForTimeout(2000);
                const data = await extractPageData(p, normalizedQuery, searchWords);
                console.log(`[Isaidub] Page ${pageNum}: ${data.movieCount} movies, ${data.candidates.length} matches`);
                for (const c of data.candidates) {
                    if (!resultsMap[c.url]) {
                        resultsMap[c.url] = { title: c.text.replace(/\s+/g, ' ').trim(), url: c.url, source: 'isaidub' };
                    }
                }
            } catch (e: any) {
                console.warn(`[Isaidub] Failed to load page ${pageNum}: ${e.message}`);
            } finally {
                await p.close();
            }
        }

        // STEP 3: Bing fallback if A-Z found nothing
        if (Object.keys(resultsMap).length === 0) {
            console.log(`[Isaidub] A-Z yielded 0. Falling back to Bing...`);
            const p = await context.newPage();
            try {
                // Use detected domain for Bing search
                await p.goto(`https://www.bing.com/search?q=${detectedDomain}+${encodeURIComponent(query)}`, { waitUntil: 'domcontentloaded', timeout: 15000 });
                const bingLinks = await p.evaluate(() =>
                    Array.from(document.querySelectorAll('li.b_algo h2 a')).map((a: any) => ({ text: a.textContent || '', url: a.href || '' }))
                );
                for (const l of bingLinks) {
                    if (l.url.includes('/movie/') && (l.url.includes(detectedDomain) || l.url.includes('isaidub'))) {
                        resultsMap[l.url] = { title: l.text.trim(), url: l.url, source: 'isaidub' };
                    }
                }
            } catch (e) { } finally { await p.close(); }
        }

        const results = Object.values(resultsMap);
        const duration = ((Date.now() - startTime) / 1000).toFixed(2);
        console.log(`[Isaidub] Completed in ${duration}s. Found ${results.length} results.`);
        return { status: 'success', query, results };

    } finally {
        await browser.close();
    }
}
