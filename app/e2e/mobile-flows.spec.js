import {test,expect} from '@playwright/test';
async function noOverflow(page){expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1)).toBe(true);}
async function reachable(page,locator){await locator.scrollIntoViewIfNeeded();const b=await locator.boundingBox();const dock=await page.locator('.dock-nav').boundingBox();expect(b.height).toBeGreaterThanOrEqual(44);expect(b.y+b.height).toBeLessThanOrEqual(dock.y+1);}
test('recipes, cooking, groceries and comments remain usable on small screens',async({page})=>{
 const errors=[];page.on('pageerror',err=>errors.push(err.message));
 await page.goto('/');await expect(page.locator('.cookbook-card')).toHaveCount(1);await noOverflow(page);
 await page.getByRole('searchbox').fill('poutine');await expect(page.locator('.recipe-card:visible')).toHaveCount(1);await page.getByRole('searchbox').clear();
 await page.locator('.cookbook-card').click();await expect(page.locator('.recipe-card')).toHaveCount(6);await page.locator('.recipe-card a').filter({hasText:'Lemon & basil pasta'}).click();await expect(page.locator('#ingredient-list')).toBeVisible();await noOverflow(page);
 await reachable(page,page.getByRole('button',{name:'Start cooking',exact:true}));
 await expect(page.getByRole('link',{name:'Edit recipe',exact:true})).toHaveCount(0);await expect(page.getByRole('button',{name:'Delete recipe',exact:true})).toHaveCount(0);await expect(page.getByRole('button',{name:'Print recipe',exact:true})).toBeVisible();await expect(page.getByRole('button',{name:'Copy recipe',exact:true})).toBeVisible();
 await page.getByRole('button',{name:'More servings'}).click();await expect(page.locator('#amount')).toContainText('5 servings');await expect(page.locator('#ingredient-list')).toContainText('500 g pasta');
 await page.getByRole('button',{name:'Start cooking',exact:true}).click();await expect(page.getByRole('dialog')).toBeVisible();
 const rect=await page.getByRole('dialog').boundingBox();expect(rect.y).toBe(0);expect(rect.height).toBe(page.viewportSize().height);
 const next=page.getByRole('button',{name:'Next step',exact:true});const b=await next.boundingBox();expect(b.y+b.height).toBeLessThanOrEqual(page.viewportSize().height);
 await next.click();await expect(page.locator('#cook-progress')).toContainText('Step 2');await page.getByRole('button',{name:'Previous',exact:true}).click();await expect(page.getByRole('button',{name:'Previous',exact:true})).toBeDisabled();
 await page.getByRole('button',{name:'Close',exact:true}).click();await expect(page.getByRole('dialog')).not.toBeVisible();
 await page.getByRole('button',{name:'Save favorite'}).click();await expect(page.getByRole('button',{name:'Remove favorite'})).toHaveAttribute('aria-pressed','true');
 await page.getByLabel('Leave a comment').fill('Made this with extra lemon.');await page.getByRole('button',{name:'Post comment'}).click();await expect(page.locator('.comment')).toContainText('Made this with extra lemon.');
 await page.getByRole('button',{name:'Add to groceries'}).click();await expect(page.locator('.grocery-list')).toContainText('500 g pasta');await noOverflow(page);
 await page.getByLabel('Add an item').fill('Fresh bread');await page.getByRole('button',{name:'Add',exact:true}).click();await expect(page.locator('.grocery-list')).toContainText('Fresh bread');
 await page.locator('[data-grocery]').first().check();await expect(page.locator('#grocery-count')).toContainText('1 of');
 await page.locator('.dock-nav a[href="#book"]').click();await page.locator('.cookbook-card').first().click();await page.getByRole('link',{name:/Our people/}).click();await expect(page.locator('.directory-card')).toHaveCount(4);await noOverflow(page);expect(errors).toEqual([]);
});
test('profile preferences and recipe editing persist without crowded controls',async({page})=>{
 await page.goto('/');await page.getByRole('link',{name:'My profile'}).click();await expect(page.getByRole('heading',{name:'My profile'})).toBeVisible();await noOverflow(page);
 await page.getByText('Cooking preferences').click();
 await page.getByRole('radio',{name:/Home/}).check();await page.getByRole('radio',{name:/Fahrenheit/}).check();
 await page.getByRole('button',{name:'Save preferences'}).click();await expect(page.locator('#notice')).toHaveText('Cooking preferences saved.');
 await page.getByRole('link',{name:'Add recipe',exact:true}).click();await noOverflow(page);
 await page.getByLabel('Recipe name',{exact:true}).fill('Mobile test cookies');await page.locator('[data-part=ingredient]').fill('flour');await page.locator('[data-part=amount]').fill('120');await page.locator('[data-part=unit]').selectOption('g');await page.getByLabel('Instructions',{exact:true}).fill('Mix the ingredients.\nBake at 180°C.');
 const choices=page.locator('.category-picker');
 await expect(choices.locator('label')).toHaveText(['Breakfast','Lunch','Dinner','Appetizers','Sides','Desserts','Drinks']);
 await page.getByRole('button',{name:'Publish recipe',exact:true}).click();
 await expect(page.locator('#problem')).toContainText('Choose at least one category');
 await expect(choices.getByLabel('Breakfast')).toBeFocused();
 await page.getByRole('button',{name:'Dismiss message'}).click();
 await choices.getByLabel('Dinner').check();
 await page.locator('#recipe-form details.panel summary').first().click();await page.getByLabel('Tags (optional)').fill('freaky, healthy, naughty,  HEALTHY');
 await reachable(page,page.getByRole('button',{name:'Publish recipe',exact:true}));await page.getByRole('button',{name:'Publish recipe',exact:true}).click();await expect(page.locator('h1')).toHaveText('Mobile test cookies');await expect(page.getByLabel('Home',{exact:true})).toBeChecked();await page.getByLabel('Metric',{exact:true}).check();await expect(page.locator('#ingredient-list')).toContainText('120 g flour');await page.getByLabel('Home',{exact:true}).check();await expect(page.locator('#ingredient-list')).toContainText('1 cup flour');await expect(page.locator('#method')).toContainText('356 °F');
 await expect(page.locator('.recipe-labels span')).toHaveText(['Dinner','freaky','healthy','naughty']);
 await expect(page).toHaveURL(/#recipe\/mobile-test-cookies/);await page.reload();await expect(page.locator('h1')).toHaveText('Mobile test cookies');await page.goto(page.url().replace('#recipe/','#edit/'));await expect(page.locator('#recipe-form')).toHaveCount(0);await expect(page.locator('main')).toContainText('Sign in with a real account');
});
