const {chromium} = require(process.env.WORDUEL_PLAYWRIGHT_MODULE || 'playwright');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const origin = process.env.WORDUEL_TEST_ORIGIN || 'http://localhost:43992';
const output = path.resolve(__dirname,'../.worduel-native/qa');
fs.mkdirSync(output,{recursive:true});

(async()=>{
 const browser=await chromium.launch({channel:'msedge',headless:true});
 try {
  const context=await browser.newContext();
  const errors=[];
  await context.route('**/src/lib/localBackend.ts*',async route=>{
   const response=await route.fetch();
   const body=(await response.text()).replace(/(async function performLocalCall\([^)]*\)\s*\{)/,'$1\n if(method==="wordMeaning") return {definition:"A test meaning.",example:"A test example.",source:"Test dictionary",sourceUrl:""}; if(method==="wordQuiz") return {status:"not-configured"}; if(method==="submitChallengeGuess") { if(window.__hugeError) {const rejection=window.__hugeError==="validation" ? "Reject text: Not in the word list " : "";window.__hugeError=false;throw new Error("A replica returned a rejection error: Request ID: debug-secret-canary "+rejection+"IC0406 certificate headers body "+"private-canary ".repeat(12000));} if(window.__dropResponse) {window.__dropResponse=false;await performLocalCall(method,args,timeoutMs);throw new Error("Network lost response: "+"private-canary ".repeat(12000));} window.__submitCount=(window.__submitCount||0)+1; }');
   assert(body.includes('debug-secret-canary'));
   await route.fulfill({response,body,contentType:'application/javascript'});
  });
  const page=await context.newPage();
  page.on('pageerror',error=>errors.push(error.message));
  const call=(method,args=[])=>page.evaluate(async({method,args})=>{
   const {localCall}=await import('/src/lib/localBackend.ts');return localCall(method,args);
  },{method,args});
  const loaded=async()=>{
   await page.locator('[data-ocid="app.shell"]').waitFor({timeout:45000});
   await page.locator('[aria-label="Loading Worduel"]').waitFor({state:'hidden'});
  };
  await page.goto(origin+'/lobby');await loaded();
  assert.equal(await page.locator('[data-ocid="app.shell"]').getAttribute('data-worduel-release'),'2026.12.08.1');
  const sizes=[['iphone',390,844,59,34,0],['small',320,568,20,0,0],['desktop',1440,900,0,0,0],['landscape',844,390,0,21,59]];
  const configure=async(size)=>{
   const [,width,height,top,bottom,side]=size;
   await page.setViewportSize({width,height});
   await page.evaluate(({top,bottom,side})=>{
    for(const [key,value] of Object.entries({top,bottom,left:side,right:side})) document.documentElement.style.setProperty('--safe-'+key,value+'px');
   },{top,bottom,side});
  };
  const checkGeometry=async(size)=>{
   const [,width,height,top,bottom,side]=size;
   const board=await page.locator('[data-ocid="game.tile_grid"]').boundingBox();
   const keyboard=await page.locator('[data-ocid="game.keyboard"]').boundingBox();
   const status=await page.locator('[data-ocid="challenge.status"]').boundingBox();
   assert(board.height>90 && board.width>90,'board stays usable '+JSON.stringify({size,board,keyboard,status}));
   assert(board.y>=top && board.x>=side-1 && board.x+board.width<=width-side+1,'board stays inside safe bounds');
   const separate=(a,b)=>a.x+a.width<=b.x+1 || b.x+b.width<=a.x+1 || a.y+a.height<=b.y+1 || b.y+b.height<=a.y+1;
   assert(separate(board,status),'board and status do not overlap');
   assert(separate(board,keyboard),'board and keyboard do not overlap');
   assert(status.y+status.height<=keyboard.y+1,'status does not cover keyboard');
   assert(keyboard.y+keyboard.height<=height-bottom+1,'keyboard stays above home indicator');
   assert.equal(Math.round(status.height),40,'error band has a fixed height');
   assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1 && document.documentElement.scrollHeight<=innerHeight+1),'no match-page scrolling');
   const body=await page.locator('body').innerText();
   assert(!/canary|IC0406|certificate|Request ID:|headers.*body/.test(body),'technical error payload is never visible');
  };
  for(const [i,length] of [5,6,7].entries()) {
   const round=await call('dailyChallenge',[length]);
   await page.goto(origin+'/challenge/'+round.id);await loaded();await configure(sizes[i]);
   let state=await call('challengeState',[round.id]);
   if(!state.finished && !state.guesses.some(g=>g.word===({5:'banks',6:'absent',7:'library'})[length])) {
    const word=({5:'banks',6:'absent',7:'library'})[length];
    await page.keyboard.type(word);await page.keyboard.press('Enter');
    await page.waitForFunction(async({id,count})=>{
     const {localCall}=await import('/src/lib/localBackend.ts');const next=await localCall('challengeState',[id]);return next.guesses.length===count+1;
    },{id:round.id,count:state.guesses.length},{timeout:20000});
   }
   const saved=await call('challengeState',[round.id]);
   await page.reload();await loaded();
   assert.equal((await call('challengeState',[round.id])).guesses.length,saved.guesses.length);
  }
  console.log('PASS: actual Daily Duel accepts common 5/6/7-letter words and retains the puzzle after reload.');
  for(const [i,size] of sizes.entries()) {
   const length=[5,6,7,5][i];
   const round=await call('createReplay',[length]);
   await page.goto(origin+'/challenge/'+round.id);await loaded();await configure(size);
   await checkGeometry(size);
   await page.keyboard.type('q'.repeat(length));await page.keyboard.press('Enter');
   await page.getByText('Not in the word list. Try another word.',{exact:true}).waitFor({timeout:20000});
   assert.equal((await call('challengeState',[round.id])).guesses.length,0);
   await checkGeometry(size);
   await page.evaluate(()=>window.__hugeError='validation');await page.keyboard.press('Enter');
   await page.waitForFunction(()=>window.__hugeError===false);
   await page.getByText('Not in the word list. Try another word.',{exact:true}).waitFor();
   await checkGeometry(size);
   await page.screenshot({path:output+'/challenge-validation-'+size[0]+'.png'});
   for(let n=0;n<length;n++)await page.keyboard.press('Backspace');
   const word=({5:'pride',6:'absent',7:'library'})[length];
   await page.keyboard.type(word);
   await page.evaluate(()=>window.__hugeError=true);await page.keyboard.press('Enter');
   await page.getByText('Worduel could not complete that request. Please try again.',{exact:true}).waitFor();
   assert.equal((await call('challengeState',[round.id])).guesses.length,0);
   await checkGeometry(size);
   await page.screenshot({path:output+'/challenge-error-'+size[0]+'.png'});
   await page.evaluate(()=>window.__dropResponse=true);await page.keyboard.press('Enter');
   await page.waitForFunction(async id=>{
    const {localCall}=await import('/src/lib/localBackend.ts');return (await localCall('challengeState',[id])).guesses.length===1;
   },round.id,{timeout:20000});
   await page.waitForTimeout(1500);
   const state=await call('challengeState',[round.id]);
   if(!state.finished) {
    await page.keyboard.press('Enter');
    await page.getByText('Enter '+length+' letters.',{exact:true}).waitFor();
    assert.equal((await call('challengeState',[round.id])).guesses.length,1);
    await checkGeometry(size);
   }
  }
  const rapid=await call('createReplay',[5]);
  await page.goto(origin+'/challenge/'+rapid.id);await loaded();
  await page.keyboard.type('banks');
  await page.evaluate(()=>{window.__submitCount=0;document.dispatchEvent(new KeyboardEvent('keydown',{key:'Enter'}));document.dispatchEvent(new KeyboardEvent('keydown',{key:'Enter'}));});
  await page.waitForTimeout(3000);
  assert.equal(await page.evaluate(()=>window.__submitCount),1);
  assert.equal((await call('challengeState',[rapid.id])).guesses.length,1);
  assert.deepEqual(errors,[]);
  console.log('PASS: rejected and giant technical errors keep the mobile/desktop board readable; lost replies reconcile without duplicate guesses; rapid Enter submits once. No paid AI calls.');
 } finally {await browser.close();}
})().catch(error=>{console.error(error);process.exitCode=1;});
