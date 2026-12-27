const { chromium } = require('playwright');
(async () => {
    const b = await chromium.launch({ headless: true });
    const p = await b.newPage();
    try {
        await p.goto('https://www.1tamilmv.gripe/', { waitUntil: 'domcontentloaded' });
        await p.waitForTimeout(2000);
        
        const formInfo = await p.evaluate(() => {
            const input = document.querySelector('input[type="search"], input[name="q"]');
            const form = input?.closest('form');
            const button = form?.querySelector('button, input[type="submit"]');
            return {
                action: form?.action,
                method: form?.method,
                buttonSelector: button ? (button.tagName + (button.className ? '.' + button.className.replace(/ /g, '.') : '')) : 'NOT_FOUND'
            };
        });
        console.log('FORM_INFO:', JSON.stringify(formInfo, null, 2));
    } catch (e) {
        console.error(e);
    } finally {
        await b.close();
    }
})();
