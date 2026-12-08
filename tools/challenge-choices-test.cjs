const { chromium } = require(process.env.WORDUEL_PLAYWRIGHT_MODULE || 'playwright');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const origin = process.env.WORDUEL_TEST_ORIGIN || 'http://localhost:43992';
const output = path.resolve(__dirname, '../.worduel-native/qa');
fs.mkdirSync(output, {recursive:true});

(async () => {
 const browser = await chromium.launch({channel:'msedge',headless:true});
 try {
  for (const [name,width,height,touch,timeZone] of [
   ['touch-390',390,844,true,'America/New_York'],
   ['touch-320',320,568,true,'Asia/Tokyo'],
   ['desktop',1440,900,false,'America/New_York'],
  ]) {
   const context=await browser.newContext({viewport:{width,height},hasTouch:touch,isMobile:touch,timezoneId:timeZone});
   await context.addInitScript(({top,bottom})=>document.addEventListener('DOMContentLoaded',()=>{
    document.documentElement.style.setProperty('--safe-top',top+'px');
    document.documentElement.style.setProperty('--safe-bottom',bottom+'px');
   }),{top:touch?(width===390?59:20):0,bottom:touch&&width===390?34:0});
   const errors=[];
   await context.route('**/src/lib/localBackend.ts*',async route=>{
    const response=await route.fetch();
    const body=(await response.text()).replace(/(async function performLocalCall\([^)]*\)\s*\{)/,
     '$1 if(method==="wordMeaning") return {definition:"A test meaning.",source:"Test dictionary"}; if(method==="wordQuiz") return {status:"not-configured"}; if(method==="listChallenges" && window.__qaRecent) return window.__qaRecent; if(method==="dailyChallenge" || method==="createReplay") {window.__qaStarts=(window.__qaStarts||0)+1;if(window.__qaHoldStart) await new Promise(resolve=>window.__qaReleaseStart=resolve);}');
    assert(body.includes('__qaStarts'));
    await route.fulfill({response,body,contentType:'application/javascript'});
   });
   const page=await context.newPage();
   page.on('pageerror',error=>errors.push(error.message));
   const activate=locator=>touch?locator.tap():locator.click();
   const back=async()=>{
    await activate(page.getByRole('button',{name:'Back to challenges',exact:true}));
    await page.waitForURL('**/challenges');
    await page.locator('[data-ocid="challenges.page"]').waitFor();
   };
   await page.goto(origin+'/challenges');
   await page.locator('[data-ocid="challenges.page"]').waitFor({timeout:45000});
   await page.locator('[aria-label="Loading Worduel"]').waitFor({state:'hidden'});
   await page.getByRole('group',{name:'Word length for either challenge',exact:true}).waitFor();
   for (const selector of ['challenges.daily_button','challenges.friend_button']) {
    const action=page.locator(`[data-ocid="${selector}"]`);
    assert(!/bg-primary|border-primary/.test(await action.getAttribute('class')),'action is neutral, not selected');
    assert.equal(await action.getAttribute('aria-pressed'),null);
    assert.equal(await action.getAttribute('aria-selected'),null);
    assert.equal(await action.evaluate(el=>el.matches(':focus-visible')),false,'no default keyboard selection');
   }
   assert(await page.getByRole('radio',{name:'5 letters',exact:true}).isChecked());
   const lengths=await page.locator('input[name="challenge-word-length"]').evaluateAll(inputs=>inputs.map(input=>input.parentElement.getBoundingClientRect().toJSON()));
   assert(lengths.every(rect=>rect.y===lengths[0].y),'all lengths stay on one row');
   await activate(page.getByRole('radio',{name:'7 letters',exact:true}));
   assert(await page.getByRole('radio',{name:'7 letters',exact:true}).isChecked());
   assert.equal(await page.evaluate(()=>window.__qaStarts||0),0,'length selection never starts a game');
   if (!touch) {
    await page.getByRole('radio',{name:'5 letters',exact:true}).focus();
    await page.keyboard.press('ArrowRight');
    assert(await page.getByRole('radio',{name:'6 letters',exact:true}).isChecked());
    await page.keyboard.press('Enter');
    assert.equal(await page.evaluate(()=>window.__qaStarts||0),0,'radio Enter never triggers a mode');
    await page.getByRole('radio',{name:'7 letters',exact:true}).check();
    await page.keyboard.press('Tab');
    assert(await page.locator('[data-ocid="challenges.daily_button"]').evaluate(el=>el.matches(':focus-visible')),'keyboard focus is distinct and visible');
   }
   await page.evaluate(()=>{window.__qaHoldStart=true;});
   if(touch) await activate(page.locator('[data-ocid="challenges.daily_button"]'));
   else await page.keyboard.press('Enter');
   await page.getByRole('button',{name:'Opening puzzle...',exact:true}).waitFor();
   assert(await page.locator('[data-ocid="challenges.friend_button"]').isDisabled());
   assert(await page.getByRole('radio',{name:'7 letters',exact:true}).isDisabled());
   assert.equal(await page.evaluate(()=>window.__qaStarts),1,'one activation starts one puzzle');
   await page.evaluate(()=>{window.__qaHoldStart=false;window.__qaReleaseStart();});
   await page.waitForURL('**/challenge/**');
   await page.getByRole('heading',{name:'Daily puzzle · 7 letters',exact:true}).waitFor();
   const dailyId=new URL(page.url()).pathname.split('/').at(-1);
   await back();
   await activate(page.getByRole('radio',{name:'6 letters',exact:true}));
   await activate(page.locator('[data-ocid="challenges.friend_button"]'));
   await page.waitForURL('**/challenge/**');
   await page.getByRole('heading',{name:'Friend challenge · 6 letters',exact:true}).waitFor();
   assert.equal(await page.evaluate(()=>window.__qaStarts),2,'friend action also starts directly');
   const friendId=new URL(page.url()).pathname.split('/').at(-1);
   // History states use deterministic view fixtures; creation/navigation above
   // and the oversized-error suite use the actual native backend.
   await page.evaluate(({dailyId,friendId})=>{
    const day=new Date().toISOString().slice(0,10);
    const rawDay=String(Math.floor(Date.parse(day)/86400000));
    const base={day,wordLength:7,guesses:[],finished:false,solved:false,streak:0,scores:[]};
    window.__qaRecent=[
     {...base,id:dailyId,kind:'daily',day:rawDay,guesses:[{}]},
     {...base,id:friendId,kind:'replay',wordLength:6},
     {...base,id:'qa-solved',kind:'daily',wordLength:5,finished:true,solved:true,guesses:[{},{},{}]},
     {...base,id:'qa-ended',kind:'replay',finished:true,guesses:Array(6).fill({})},
    ];
   },{dailyId,friendId});
   await back();
   await page.waitForFunction(()=>document.querySelectorAll('[data-ocid="challenges.recent_item"]').length===4);
   await activate(page.getByRole('radio',{name:'5 letters',exact:true}));
   await page.getByRole('button',{name:/View today's results/}).waitFor();
   await activate(page.getByRole('radio',{name:'7 letters',exact:true}));
   await page.getByRole('button',{name:/Continue today's puzzle/}).waitFor();
   const rows=page.locator('[data-ocid="challenges.recent_item"]');
   assert.equal(await rows.count(),4);
   for(const [i,status,guesses,action] of [[0,'In progress',1,'Continue'],[1,'Not started',0,'Start'],[2,'Solved',3,'View results'],[3,'Not solved',6,'View results']]) {
    const text=await rows.nth(i).innerText();
    assert(text.includes(status) && text.includes(`${guesses} of 6 guesses used`) && text.includes(action),text);
    assert(!/\d\/6/.test(text));
   }
   const reset=await page.locator('[data-ocid="challenges.reset_time"]').innerText();
   assert(/Today at |Tomorrow at /.test(reset));
   const expected=await page.locator('[data-ocid="challenges.reset_time"]').evaluate(el=>new Intl.DateTimeFormat(undefined,{hour:'numeric',minute:'2-digit',timeZoneName:'short'}).format(new Date(el.dateTime)));
   assert(reset.endsWith(expected),'reset time uses this browser timezone');
   assert(await page.locator('[data-ocid="challenges.page"]').evaluate(el=>el.scrollWidth<=el.clientWidth+1),'no horizontal overflow');
   await page.screenshot({path:output+'/challenge-choices-'+name+'.png',fullPage:true});
   await activate(rows.first());
   await page.waitForURL('**/challenge/'+dailyId);
   assert.deepEqual(errors,[]);
   await context.close();
   console.log('PASS '+name+': neutral actions, explicit length scope, one-step activation, keyboard separation, both native flows, dated history states and local reset time.');
  }
 } catch(error) {
  for(const context of browser.contexts()) for(const page of context.pages()) {
   console.error('Failed page:',page.url(),(await page.locator('body').innerText()).slice(0,1800));
   await page.screenshot({path:output+'/challenge-choices-failure.png'}).catch(()=>{});
  }
  throw error;
 } finally {await browser.close();}
})().catch(error=>{console.error(error);process.exitCode=1;});
