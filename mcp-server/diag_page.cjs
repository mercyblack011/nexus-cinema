const { chromium } = require('playwright');
(async () => {
    const b = await chromium.launch({ headless: true });
    const p = await b.newPage();
    try {
        await p.goto('https://moviesda18.com/tamil-2023-movies/', { waitUntil: 'domcontentloaded', timeout: 15000 });
        const nextInfo = await p.evaluate(() => {
            const next = document.querySelector('a.next, a[rel="next"], .nav-previous a, .older-posts');
            if (!next) return "NOT_FOUND";
            return {
                text: next.textContent.trim(),
                href: next.href,
                className: next.className,
                html: next.outerHTML
            };
        });
        console.log('NEXT_INFO:', JSON.stringify(nextInfo, null, 2));
    } catch (e) {
        console.error(e);
    } finally {
        await b.close();
    }
})();
