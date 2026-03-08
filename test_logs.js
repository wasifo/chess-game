const puppeteer = require('puppeteer');
(async () => {
    const browser = await puppeteer.launch();
    const page = await browser.newPage();
    page.on('console', msg => console.log('LOG:', msg.text()));
    page.on('pageerror', error => console.log('ERROR:', error.message));
    await page.goto('http://localhost:9000');
    await new Promise(r => setTimeout(r, 1000));
    await page.click('#themeToggle');
    await new Promise(r => setTimeout(r, 2000));
    await browser.close();
})();
