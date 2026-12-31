import {test,expect} from '@playwright/test';
const background=locator=>locator.evaluate(el=>getComputedStyle(el).backgroundColor);
test('buttons provide hover or touch feedback, visible focus and correct cursors',async({page},testInfo)=>{
 await page.goto('/');await page.getByRole('link',{name:'My profile',exact:true}).click();
 await page.getByText('Edit profile').click();
 const primary=page.getByRole('button',{name:'Save profile',exact:true});await primary.scrollIntoViewIfNeeded();
 await expect(primary).toHaveCSS('cursor','pointer');const rest=await background(primary);expect(rest).toBe('rgb(114, 61, 70)');
 if(testInfo.project.name==='desktop'){
  for(const control of [primary,page.getByRole('button',{name:'Cancel',exact:true}),page.locator('.dock-nav').getByRole('link',{name:'My recipes',exact:true})]){
   await page.mouse.move(0,0);const before=await background(control);await control.hover();await expect.poll(()=>background(control)).not.toBe(before);
  }
  await primary.hover();await expect(primary).toHaveCSS('background-color','rgb(96, 50, 59)');await page.mouse.down();await expect(primary).toHaveCSS('background-color','rgb(81, 43, 51)');await expect.poll(()=>primary.evaluate(el=>el.matches(':active'))).toBe(true);await expect.poll(()=>background(primary)).not.toBe(rest);await page.mouse.move(0,0);await page.mouse.up();
  await primary.focus();await page.keyboard.press('Tab');await page.keyboard.press('Shift+Tab');await expect.poll(()=>primary.evaluate(el=>el.matches(':focus-visible'))).toBe(true);await expect(primary).toHaveCSS('outline-width','3px');
 }else{
  expect(await page.evaluate(()=>matchMedia('(hover: hover)').matches)).toBe(false);
  const client=await page.context().newCDPSession(page),box=await primary.boundingBox();
  await client.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{x:box.x+box.width/2,y:box.y+box.height/2}]});
  await expect.poll(()=>background(primary)).not.toBe(rest);await page.screenshot({path:testInfo.outputPath('pressed-state.png')});
  await client.send('Input.dispatchTouchEvent',{type:'touchCancel',touchPoints:[]});await expect.poll(()=>background(primary)).toBe(rest);
 }
 await primary.evaluate(el=>el.disabled=true);await expect(primary).toHaveCSS('cursor','not-allowed');await expect(primary).toHaveCSS('opacity','1');await primary.evaluate(el=>el.disabled=false);
 await expect(page.getByLabel('Country',{exact:true})).toBeEditable();
 await page.locator('.dock-nav a[href="#book"]').click();await page.locator('.cookbook-card').first().click();await page.getByRole('link',{name:'Settings',exact:true}).click();await page.getByRole('button',{name:'Manage members'}).click();const remove=page.locator('.access-row').filter({hasText:'Tara'}).getByRole('button',{name:'Remove member'});await remove.scrollIntoViewIfNeeded();await expect(remove).toHaveCSS('cursor','pointer');
 if(testInfo.project.name==='desktop'){const before=await background(remove);await remove.hover();await expect.poll(()=>background(remove)).not.toBe(before);await page.screenshot({path:testInfo.outputPath('hover-state.png')});}
});
