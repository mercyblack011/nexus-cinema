import { chromium } from 'playwright';

async function testGoogleSearch() {
    const browser = await chromium.launch({ headless: true });
    const context = await browser.newContext({
        userAgent: 'Mozilla/5.0 (Windows NT 10.0; Win64; x64)',
    });
    const page = await context.newPage();

    let links: any[] = [];
    try {
        const query = 'sarkar';
        const searchUrl = `https://www.google.com/search?q=site:moviesda18.com+${encodeURIComponent(query)}`;
        console.log(`Searching Google: ${searchUrl}`);
        await page.goto(searchUrl, { waitUntil: 'domcontentloaded', timeout: 30000 });
        
        links = await page.evaluate(() => {
            const resultTags = Array.from(document.querySelectorAll('a'));
            const extracted: any[] = [];
            
            resultTags.forEach(a => {
                let url = a.href || '';
                let title = a.textContent || '';
                
                if (url.includes('/url?q=')) {
                    try {
                         const match = url.match(/\/url\?q=([^&]+)/);
                         if (match && match[1]) url = decodeURIComponent(match[1]);
                    } catch(e) {}
                } else if (url.includes('/url?url=')) {
                    try {
                         const match = url.match(/\/url\?url=([^&]+)/);
                         if (match && match[1]) url = decodeURIComponent(match[1]);
                    } catch(e) {}
                }
                
                if (url.includes('moviesda18.com') && title.length > 5) {
                    extracted.push({ title, url });
                }
            });
            return extracted;
        });
        
        console.log("Google results mapped:");
        links.slice(0, 5).forEach(l => console.log(l.title, "=>", l.url));
    } catch (e: any) {
        console.error("Error:", e.message);
    } finally {
        await browser.close();
    }
}

testGoogleSearch();
