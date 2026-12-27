const { chromium } = require('playwright');
(async () => {
    const b = await chromium.launch({ headless: true });
    const p = await b.newPage();
    try {
        console.log('Testing "Soorarai Pottru"...');
        await p.goto('https://www.1tamilmv.gripe/', { waitUntil: 'domcontentloaded', timeout: 45000 });
        await p.waitForTimeout(2000);
        const searchInput = await p.waitForSelector('input[type="search"], input[name="q"]');
        
        // Try fill + Enter
        await searchInput.fill('Soorarai Pottru');
        await searchInput.press('Enter');
        
        console.log('Waiting for results...');
        await p.waitForTimeout(5000);
        console.log('Final URL:', p.url());
        
        const links = await p.evaluate(() => {
            return Array.from(document.querySelectorAll('a'))
                .map(a => ({ text: a.textContent.trim(), href: a.href }))
                .filter(l => l.href.includes('topic') && l.text.length > 4)
                .slice(0, 10);
        });
        
        console.log('Results Found:', JSON.stringify(links, null, 2));
    } catch (e) {
        console.error(e);
    } finally {
        await b.close();
    }
})();
