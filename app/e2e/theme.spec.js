import {test,expect} from '@playwright/test';

async function scan(page){
 await page.evaluate(()=>document.fonts.ready);
 await page.addScriptTag({path:'node_modules/axe-core/axe.min.js'});
 const issues=await page.evaluate(async()=>{
  const options={runOnly:{type:'tag',values:['wcag2a','wcag2aa','wcag21a','wcag21aa','wcag22aa']}};
  const report=await window.axe.run(document,options);
  return report.violations.map(({id,nodes})=>[id,nodes.map(n=>n.target)]);
 });
 expect(issues).toEqual([]);
}

test('Heirloom Kitchen supports keyboard navigation, reduced motion and plain language',async({page})=>{
 await page.emulateMedia({reducedMotion:'reduce'});
 await page.goto('/');
 await expect(page.locator('.cookbook-card').first()).toBeVisible();
 await expect(page.locator('body')).toHaveCSS('color','rgb(71, 45, 48)');
 await expect(page.locator('body')).toHaveCSS('background-color','rgb(255, 249, 239)');
 await expect(page.locator('.dock-nav [aria-current]')).toHaveCSS('background-color','rgb(243, 224, 217)');
 await expect(page.locator('.shelf-actions .btn-primary')).toHaveCSS('transition-duration','0s');
 await scan(page);
 await page.locator('.dock-nav a[href="#edit"]').focus();
 await page.keyboard.press('Enter');
 const paste=page.locator('#paste-recipe summary');
 await paste.focus();await page.keyboard.press('Enter');
 await expect(page.getByLabel('Paste recipe text',{exact:true})).toBeVisible();
 const copy=await page.locator('body').evaluate(el=>[el.innerText,...[...el.querySelectorAll('[aria-label],[placeholder],[title]')].map(n=>[n.ariaLabel,n.placeholder,n.title].join(' '))].join(' '));
 expect(copy).not.toMatch(/\bjson\b/i);
 await expect(page.locator('#import-status')).toHaveAttribute('role','status');
 await scan(page);
 const title=page.locator('#recipe-form [name=title]');
 await title.evaluate(el=>el.reportValidity());
 await expect(title).toHaveAttribute('aria-invalid','true');
 await expect(title).toHaveAccessibleDescription(/.+/);
 await title.fill('Honey toast');
 await expect(title).not.toHaveAttribute('aria-invalid','true');
 await page.getByLabel('Dinner',{exact:true}).check();
 await expect(page.getByLabel('Dinner',{exact:true})).toBeChecked();
});

test('long titles and quantities reflow with enlarged text',async({page})=>{
 await page.goto('/');
 await page.locator('.cookbook-card').first().click();
 await page.locator('.recipe-card a').first().click();
 await page.locator('.ingredients label span').first().evaluate(el=>{
  el.textContent='12 3/4 tablespoons finely chopped fresh seasonal herbs and extra for serving';
  document.querySelector('h1').textContent='Grandma’s walnut cookies with honey and chocolate '.repeat(4);
  document.documentElement.style.fontSize='200%';
 });
 expect(await page.evaluate(()=>document.documentElement.scrollWidth)).toBeLessThanOrEqual(page.viewportSize().width);
});
