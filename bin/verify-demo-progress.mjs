import {chromium,expect} from '@playwright/test';
// Verify the real demo signer and progress contents, including the exit animation.
const baseURL=process.env.LETSRUNIT_BASE_URL ?? 'http://127.0.0.1:4387';
const browser=await chromium.launch({headless:true});
try {
 const page=await browser.newPage({viewport:{width:1440,height:1000}});
 await page.goto(baseURL);
 await page.getByRole('button',{name:/Issue an Ownable/}).click();
 await page.evaluate(()=>{
  window.progressSamples=[];
  const sample=()=>{
   const title=document.getElementById('progress-dialog-title');
   if(title) {
    const dialog=title.closest('[role=dialog]');
    const root=title.closest('.modal__backdrop');
    window.progressSamples.push({time:performance.now(),title:title.textContent,steps:dialog.querySelectorAll('[data-progress-step]').length,exiting:root?.dataset.exiting==='true'});
   }
   requestAnimationFrame(sample);
  };requestAnimationFrame(sample);
 });
 await page.getByRole('button',{name:'Block Stack Stack up to 7 blocks using public events',exact:true}).click();
 await expect(page.getByText('Sign the event',{exact:true})).toBeVisible();
 await expect(page.getByRole('heading',{name:'Block Stack',exact:true})).toBeVisible({timeout:15000});
 await expect(page.locator('#progress-dialog-title')).toHaveCount(0);
 const forged=await page.evaluate(()=>window.progressSamples);
 expect(forged.every(s=>s.title&&s.steps>0)).toBe(true);
 expect(forged.some(s=>s.exiting)).toBe(true);
 expect(forged.at(-1).time-forged[0].time).toBeGreaterThanOrEqual(1900);
 const widget=page.frameLocator('main iframe[aria-label="Ownable widget"]');
 await expect(widget.getByTestId('stacked-cube')).toHaveCount(1);
 await page.evaluate(()=>{window.progressSamples=[]});
 const started=Date.now();
 await widget.getByRole('button',{name:'Stack one more',exact:true}).click();
 await expect(page.getByText('Emit the public event',{exact:true})).toBeVisible();
 expect(await widget.getByTestId('stacked-cube').count()).toBe(1);
 await expect(widget.getByTestId('stacked-cube')).toHaveCount(2,{timeout:15000});
 expect(Date.now()-started).toBeGreaterThanOrEqual(2000);
 await expect(page.locator('#progress-dialog-title')).toHaveCount(0);
 const emitted=await page.evaluate(()=>window.progressSamples);
 expect(emitted.every(s=>s.title&&s.steps>0)).toBe(true);
 expect(emitted.some(s=>s.exiting)).toBe(true);
 console.log('Verified real forge and widget action: visible steps, two-second signing delay before state change, populated content throughout exit.');
} finally {await browser.close()}
