const { chromium } = require('playwright');
(async () => {
    const b = await chromium.launch({ headless: true });
    const p = await b.newPage();
    try {
        console.log('Verifying Fix for "Soorarai Pottru"...');
        await p.goto('https://www.1tamilmv.gripe/', { waitUntil: 'domcontentloaded' });
        await p.waitForTimeout(2000);
        
        const searchInput = await p.waitForSelector('input[type="search"], input[name="q"]');
        await searchInput.fill('Soorarai Pottru');
        
        // Use the new logic: click explicit button
        const searchBtn = await p.$('button.cSearchSubmit, i.fa-search');
        if (searchBtn) {
            console.log('Clicking search button...');
            await searchBtn.click();
        } else {
            console.log('Pressing Enter...');
            await searchInput.press('Enter');
        }

        await p.waitForNavigation({ waitUntil: 'domcontentloaded', timeout: 15000 }).catch(() => { });
        await p.waitForTimeout(4000);
        
        console.log('Final URL:', p.url());
        
        const links = await p.evaluate((query) => {
            const normalizedSearch = query.toLowerCase().replace(/\s+/g, ' ').trim();
            return Array.from(document.querySelectorAll('a'))
                .map(a => ({ text: a.textContent.trim(), href: a.href }))
                .filter(l => {
                    const normalizedText = l.text.toLowerCase().replace(/\s+/g, ' ');
                    return l.href.includes('topic') && normalizedText.includes(normalizedSearch);
                })
                .slice(0, 5);
        }, 'Soorarai Pottru');
        
        console.log('Results Found:', JSON.stringify(links, null, 2));
    } catch (e) {
        console.error(e);
    } finally {
        await b.close();
    }
})();
