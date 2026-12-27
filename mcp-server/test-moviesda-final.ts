import { chromium } from 'playwright';
import fs from 'fs';

async function debugScraper() {
    const query = 'sarkar';
    console.log(`Debugging scraper for: ${query}`);
    
    const browser = await chromium.launch({ 
        headless: true,
        args: ['--no-sandbox', '--disable-setuid-sandbox']
    });
    
    const context = await browser.newContext({
        userAgent: 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Safari/537.36',
        viewport: { width: 1280, height: 720 }
    });

    const page = await context.newPage();

    try {
        const bingUrl = `https://www.bing.com/search?q=site:moviesda18.com+${encodeURIComponent(query)}`;
        console.log(`Navigating to Bing: ${bingUrl}`);
        await page.goto(bingUrl, { waitUntil: 'domcontentloaded', timeout: 30000 });
        await page.waitForTimeout(3000);
        
        const bingHTML = await page.content();
        fs.writeFileSync('bing_raw.html', bingHTML);
        
        const bingLinks = await page.evaluate(() => {
            const selectors = ["li.b_algo h2 a", "h2 a", "a"];
            const results: any[] = [];
            selectors.forEach(sel => {
                const elements = Array.from(document.querySelectorAll(sel));
                elements.forEach(el => {
                    const a = el as HTMLAnchorElement;
                    if (a.href && a.href.includes('moviesda18.com')) {
                        results.push({ sel, text: a.textContent?.trim(), url: a.href });
                    }
                });
            });
            return results;
        });
        
        console.log("Bing Links Found:", bingLinks.length);
        if (bingLinks.length > 0) console.log("Sample:", bingLinks[0]);

        if (bingLinks.length === 0) {
            const googleUrl = `https://www.google.com/search?q=site:moviesda18.com+${encodeURIComponent(query)}`;
            console.log(`Navigating to Google: ${googleUrl}`);
            await page.goto(googleUrl, { waitUntil: 'domcontentloaded', timeout: 30000 });
            await page.waitForTimeout(3000);
            
            const googleHTML = await page.content();
            fs.writeFileSync('google_raw.html', googleHTML);
            
            const googleLinks = await page.evaluate(() => {
                const results: any[] = [];
                const aTags = Array.from(document.querySelectorAll('a'));
                aTags.forEach(a => {
                    if (a.href && (a.href.includes('moviesda18.com') || a.href.includes('/url?q='))) {
                        results.push({ text: a.textContent?.trim(), url: a.href });
                    }
                });
                return results;
            });
            console.log("Google Links Found:", googleLinks.length);
        }

    } catch (error: any) {
        console.error("Error:", error.message);
    } finally {
        await browser.close();
    }
}

debugScraper();
