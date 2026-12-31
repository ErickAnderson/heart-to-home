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
 await page.getByRole('radio',{name:/Import a recipe/}).check();
 const paste=page.locator('#paste-recipe summary');
 await paste.focus();await page.keyboard.press('Enter');
 await expect(page.getByLabel('Paste recipe text',{exact:true})).toBeVisible();
 const copy=await page.locator('body').evaluate(el=>[el.innerText,...[...el.querySelectorAll('[aria-label],[placeholder],[title]')].map(n=>[n.ariaLabel,n.placeholder,n.title].join(' '))].join(' '));
 expect(copy).not.toMatch(/\bjson\b/i);
 await expect(page.locator('#import-status')).toHaveAttribute('role','status');
 await scan(page);
 await page.getByRole('radio',{name:/Enter a recipe/}).check();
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

test('brand link adapts to the header and uses monochrome artwork in print',async({page})=>{
 await page.goto('/');
 const link=page.getByRole('link',{name:'Heart to Home',exact:true});
 await expect(link).toHaveAttribute('href','#book');
 const visible=link.locator('img:visible');
 const desktop=page.viewportSize().width>=768;
 async function checkLogo(file){
  await expect(visible).toHaveCount(1);
  expect((await visible.getAttribute('src')).split('/').pop()).toBe('logo-'+file+'.svg');
  await visible.evaluate(img=>img.decode());
  const {width,height}=await visible.boundingBox();
  expect(Math.abs(height-width*(file==='mark'?86/100:96/419.22))).toBeLessThan(1);
  expect((await link.boundingBox()).height).toBeGreaterThanOrEqual(44);
  return width;
 }
 const width=await checkLogo(desktop?'primary':'compact');
 expect(width).toBeGreaterThanOrEqual(desktop?230:160);
 expect(width).toBeLessThanOrEqual(desktop?270:209);
 const profile=await page.locator('.profile-link').boundingBox();
 expect(profile.x-(await link.boundingBox()).x-width).toBeGreaterThanOrEqual(8);
 await link.focus();
 await expect(link).toHaveCSS('outline-width','3px');
 await link.evaluate(el=>el.style.flexBasis='150px');
 await checkLogo('mark');
 await link.evaluate(el=>el.style.removeProperty('flex-basis'));
 await page.locator('.cookbook-card').first().click();
 await page.locator('.recipe-card a').first().click();
 await expect(page.locator('.recipe-detail')).toBeVisible();
 await page.emulateMedia({media:'print'});
 await checkLogo('monochrome');
 await expect(page.locator('.profile-link')).toBeHidden();
 await page.emulateMedia({media:'screen'});
 await link.focus();
 await page.keyboard.press('Enter');
 await expect(page.locator('.cookbook-card').first()).toBeVisible();
});