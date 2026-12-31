import {test,expect} from '@playwright/test';

test('recipe sections follow reading order with consistent gaps at every size',async({page},info)=>{
 await page.goto('/');
 await page.getByRole('link',{name:'Add recipe',exact:true}).click();
 const form=page.locator('#recipe-form');
 const extra=form.locator('summary').filter({hasText:'Extra details'});
 await expect(form.locator('.panel > :is(h2,summary)')).toHaveText([
  'Recipe details','Extra details (optional)','Ingredients','Instructions','Make it yours (optional)'
 ]);
 await expect(form.locator('[name=servings]')).toBeHidden();
 await extra.click();
 await expect(form.locator('[name=servings]')).toBeVisible();
 await form.locator('.recipe-extras summary').click();
 await page.getByRole('button',{name:'Add ingredient section'}).click();
 const widths={phone:[390,375,767],'small-phone':[320],desktop:[1280,768]};
 for(const width of widths[info.project.name]){
  await page.setViewportSize({width,height:812});
  const layout=await form.evaluate(f=>{
   const get=css=>f.querySelector(css);
   const rect=css=>get(css).getBoundingClientRect();
   const method=get('#method-text'),panel=method.closest('section');
   const heading=panel.querySelector('h2').getBoundingClientRect();
   const hint=rect('#method-help'),box=rect('#method-text'),button=rect('[data-action=reorder-steps]');
   const innerWidthOf=el=>el.clientWidth-parseFloat(getComputedStyle(el).paddingInlineStart)-parseFloat(getComputedStyle(el).paddingInlineEnd);
   const css=getComputedStyle(method);
   return {
    gaps:[hint.top-heading.bottom,box.top-hint.bottom,button.top-box.bottom],
    lines:(method.clientHeight-parseFloat(css.paddingTop)-parseFloat(css.paddingBottom))/parseFloat(css.lineHeight),
    fullText:box.width===innerWidthOf(panel),fullButton:button.width===box.width,
    height:button.height,stacked:[...f.querySelectorAll('.recipe-basics>.field,.panel')].every(el=>el.offsetWidth===el.parentElement.clientWidth),
    overflow:document.documentElement.scrollWidth>window.innerWidth||[...f.querySelectorAll('.panel,.ingredient-editor-row')].some(el=>el.scrollWidth>el.clientWidth)
   };
  });
  expect(layout.gaps).toEqual([8,8,16]);
  expect(layout.lines).toBeGreaterThanOrEqual(6);
  expect(layout.fullText).toBe(true);
  expect(layout.overflow).toBe(false);
  if(width<768){
   expect(layout.stacked).toBe(true);
   expect(layout.fullButton).toBe(true);
   expect(layout.height).toBeGreaterThanOrEqual(44);
  }
  if([375,1280].includes(width)){
   const panel=form.locator('section').filter({has:page.locator('#method-text')});
   await panel.evaluate(el=>el.scrollIntoView({block:'center'}));
   await panel.screenshot({path:info.outputPath('instructions-'+width+'.png')});
  }
 }
 await extra.click();
 await expect(form.locator('[name=servings]')).toBeHidden();
});

test('reorder steps by touch at 375px and keep the applied order',async({page},info)=>{
 test.skip(info.project.name!=='phone','Touch gesture at the requested phone size');
 await page.setViewportSize({width:375,height:812});
 await page.goto('/');
 await page.getByRole('link',{name:'Add recipe',exact:true}).tap();
 await page.getByLabel('Recipe name',{exact:true}).fill('Test rolls');
 await page.getByRole('checkbox',{name:'Breakfast'}).check();
 await page.getByText('Extra details',{exact:false}).tap();
 await page.getByLabel('Tags (optional)').fill('Weekend');
 await page.locator('[data-part=ingredient]').fill('rolls');
 await page.locator('[data-part=amount]').fill('6');
 await page.locator('[data-part=unit]').selectOption('whole');
 const method=page.locator('#method-text');
 await method.fill('Cool.\nBake.\nServe.');
 await page.getByRole('button',{name:'Arrange steps'}).tap();
 const dialog=page.getByRole('dialog'),rows=dialog.locator('.step-editor textarea');
 await expect(dialog).toBeVisible();
 expect(await dialog.evaluate(el=>el.scrollWidth<=el.clientWidth)).toBe(true);
 await dialog.getByRole('button',{name:'Move step down'}).first().tap();
 await expect(rows.nth(1)).toHaveValue('Cool.');
 await dialog.getByRole('button',{name:'Move step up'}).nth(1).tap();
 await expect(rows.first()).toHaveValue('Cool.');
 const handles=dialog.locator('.drag-handle');
 const from=await handles.first().boundingBox(),to=await rows.nth(1).boundingBox();
 const session=await page.context().newCDPSession(page);
 const x=from.x+from.width/2,start=from.y+from.height/2,end=to.y+to.height*0.75;
 const touch=(type,y)=>session.send('Input.dispatchTouchEvent',{type,touchPoints:y==null?[]:[{x,y}]});
 try{
  await touch('touchStart',start);
  for(let i=1;i<=20;i++)await touch('touchMove',start+(end-start)*i/20);
  await touch('touchEnd');
 }finally{await session.detach()}
 await expect(rows.nth(1)).toHaveValue('Cool.');
 await dialog.getByRole('button',{name:'Apply order'}).tap();
 await expect(method).toHaveValue('Bake.\nCool.\nServe.');
 await page.getByRole('button',{name:'Publish recipe'}).tap();
 await expect(page.locator('h1')).toHaveText('Test rolls');
 await page.reload();
 await expect(page.locator('#method li')).toHaveText(['Bake.','Cool.','Serve.']);
 await expect(page.locator('.recipe-labels span')).toHaveText(['Breakfast','Weekend']);
});
