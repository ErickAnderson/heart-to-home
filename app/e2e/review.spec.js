import {test,expect} from '@playwright/test';
test('capture key screens for UX review',async({page},testInfo)=>{
 await page.goto('/');await expect(page.locator('.cookbook-card')).toBeVisible();await page.screenshot({path:testInfo.outputPath('landing.png'),fullPage:true});await page.locator('.cookbook-card').click();await expect(page.locator('.recipe-card')).toHaveCount(6);
 await page.screenshot({path:testInfo.outputPath('cookbook.png'),fullPage:true});
 await page.locator('.recipe-card a').first().click();await expect(page.locator('#ingredient-list')).toBeVisible();
 await page.screenshot({path:testInfo.outputPath('recipe.png'),fullPage:true});
 await page.getByRole('button',{name:'Start cooking',exact:true}).click();await expect(page.getByRole('dialog')).toBeVisible();
 await page.screenshot({path:testInfo.outputPath('cooking.png'),fullPage:true});
 await page.getByRole('button',{name:'Close',exact:true}).click();
 await page.getByRole('link',{name:'Add recipe',exact:true}).click();await expect(page.locator('#recipe-form')).toBeVisible();
 await page.screenshot({path:testInfo.outputPath('editor.png'),fullPage:true});
 await page.getByRole('link',{name:'Your profile',exact:true}).click();await expect(page.locator('#profile-form')).toBeVisible();
 await page.screenshot({path:testInfo.outputPath('profile.png'),fullPage:true});
});
