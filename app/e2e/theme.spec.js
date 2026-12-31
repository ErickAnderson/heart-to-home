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
test('cookbook people, settings and personal recipes reflow with accessible controls',async({page},info)=>{
 await page.emulateMedia({reducedMotion:'reduce'});
 await page.goto('/#people');
 await expect(page).toHaveURL(/#book$/);
 await expect(page.locator('.dock-nav a')).toHaveText(['Cookbooks','Add recipe','Groceries','My recipes']);
 await page.goto('/#book');
 await page.reload();
 await page.locator('.cookbook-card').first().click();
 const first=page.locator('.book-heading h1');
 await expect(first).toBeVisible();
 const review=async name=>{
  await page.evaluate(()=>document.fonts.ready);
  const initial=page.viewportSize();
  const widths=info.project.name==='desktop'?[1280,768]:info.project.name==='phone'?[396,390,375]:[320];
  for(const width of widths){
   await page.setViewportSize({width,height:900});
   expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true);
   if([1280,396].includes(width)){
    await page.setViewportSize({width,height:await page.evaluate(()=>document.documentElement.scrollHeight)});
    await page.screenshot({path:info.outputPath(name+'-'+width+'.png'),animations:'disabled',fullPage:true});
   }
   await page.evaluate(()=>document.documentElement.style.fontSize='200%');
   expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true);
   await page.evaluate(()=>document.documentElement.style.removeProperty('font-size'));
  }
  await page.setViewportSize(initial);
  await scan(page);
 };
 await review('cookbook');
 await page.getByRole('link',{name:/Our people · 4/}).click();
 await expect(page.locator('.directory-card')).toHaveCount(4);
 await expect(page.locator('.directory-card h2')).toHaveText(['Erick','Haley','Sandy','Tara']);
 await expect(page.locator('.dock-nav [aria-current]')).toHaveText('Cookbooks');
 await expect(page.locator('main select,main [data-setting]')).toHaveCount(0);
 await review('people');
 await page.getByRole('link',{name:'Back to cookbook'}).click();
 await page.getByRole('link',{name:'Settings'}).click();
 await expect(page.locator('#book-settings')).toBeVisible();
 await page.getByLabel('Cookbook name',{exact:true}).fill('Changed name');
 await page.getByRole('button',{name:'Manage members'}).press('Enter');
 await expect(page.locator('.access-row')).toHaveCount(4);
 await review('members');
 await page.getByRole('button',{name:'Cookbook details'}).click();
 await expect(page.getByLabel('Cookbook name',{exact:true})).toHaveValue('Changed name');
 await page.locator('.dock-nav a[href="#my-recipes"]').click();
 await expect(page.getByRole('button',{name:'Keep editing'})).toBeFocused();
 await page.keyboard.press('Escape');
 await expect(page.getByLabel('Cookbook name',{exact:true})).toHaveValue('Changed name');
 await page.locator('.dock-nav a[href="#my-recipes"]').click();
 await page.getByRole('button',{name:'Discard changes'}).click();
 await page.getByRole('button',{name:/Published \(/}).click();
 await expect(page.locator('.personal-card').first()).toBeVisible();
 await review('my-recipes');
});

test('profile summary, personal counts, preferences and card images',async({page},info)=>{
 const photos=[];
 page.on('request',req=>{if(req.url().includes('/assets/recipes/'))photos.push(req.url());});
 await page.goto('/');
 const shelf=page.locator('.shelf-heading');
 await expect(shelf.getByRole('button')).toHaveText(['Create a cookbook','Join a cookbook']);
 await expect(shelf.getByRole('link')).toHaveCount(0);
 await expect(page.locator('.dock-nav [href="#my-recipes"]')).toBeVisible();
 await page.locator('.cookbook-card').first().click();
 const card=page.locator('.recipe-card img').first();
 await expect.poll(()=>card.evaluate(el=>el.naturalWidth)).toBeGreaterThan(0);
 expect(photos.every(url=>url.endsWith('-thumb.webp'))).toBe(true);
 await card.click();
 await expect(page.locator('.detail-photo')).toHaveAttribute('src',/-full.webp$/);
 await page.getByRole('link',{name:'My profile'}).click();
 await expect(page.locator('.profile-hero')).toBeVisible();
 await expect(page.locator('.profile-section[open],#profile-form')).toHaveCount(0);
 await expect(page.locator('.profile-section > summary')).toHaveText(['Cooking preferences','My account']);
 await expect(page.locator('main')).not.toContainText(/device copies|download cookbook|make cookbook pdf/i);
 await scan(page);
 const initial=page.viewportSize();
 for(const width of info.project.name==='desktop'?[1280,768]:info.project.name==='phone'?[390,375]:[320]){
  await page.setViewportSize({width,height:1100});
  await expect(page.locator('.profile-hero')).toBeVisible();
  await page.screenshot({path:info.outputPath('profile-'+width+'.png'),animations:'disabled',fullPage:true});
  expect(await page.evaluate(()=>document.documentElement.scrollWidth)).toBeLessThanOrEqual(width);
 }
 await page.setViewportSize(initial);
 await page.getByText('Edit profile').click();
 await page.getByText('Cooking preferences',{exact:true}).click();
 await page.getByText('My account',{exact:true}).click();
 await scan(page);
 await page.getByLabel('Display name').fill('Grandmother'.repeat(6));
 await page.getByLabel('Country',{exact:true}).fill('France');
 await page.getByLabel('About me',{exact:true}).fill('Family recipes for Sundays. '.repeat(6));
 await page.getByRole('button',{name:'Cancel',exact:true}).click();
 await expect(page.getByText('Keep editing')).toBeFocused();
 await page.keyboard.press('Escape');
 await page.getByRole('button',{name:'Save profile'}).click();
 await expect(page.locator('.profile-hero')).toContainText('France');
 await page.evaluate(()=>document.documentElement.style.fontSize='200%');
 expect(await page.evaluate(()=>document.documentElement.scrollWidth)).toBeLessThanOrEqual(initial.width);
 await page.evaluate(()=>document.documentElement.style.fontSize='');
 await page.locator('.profile-stats a').click();
 await expect(page.locator('[data-tab=published]')).toHaveAttribute('aria-pressed','true');
});
