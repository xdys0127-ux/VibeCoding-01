import { openExample } from './qa-example-navigation.mjs'
import { chromium } from 'playwright'
import assert from 'node:assert/strict'
import {writeFile} from 'node:fs/promises'
const browser=await chromium.launch({headless:true,executablePath:'/Applications/Google Chrome.app/Contents/MacOS/Google Chrome'})
const results=[]
try {
for(const width of [1440,390]){
 const page=await browser.newPage({viewport:{width,height:width===390?844:1000}}), errors=[]
 page.on('pageerror',e=>errors.push(e.message))
 await page.goto('https://localhost:5173/#scarf')
 await page.locator('.scarf-start-manual').click()
 await page.locator('[data-scarf-choice="scarf-weight"][data-value="0.6"]').click()
 await page.locator('.scarf-manual').click()
 assert.equal(await page.locator('.scarf-length').textContent(),'1.2')
 await page.locator('.scarf-finish').click()
 await page.screenshot({path:`자료/목도리 뜨기/검증/결과/short-${width}.png`})
 await page.locator('.scarf-resume').click()
 await page.locator('[data-scarf-choice="scarf-weight"][data-value="1.6"]').click()
 await page.locator('.scarf-auto').click()
 await page.waitForTimeout(1500)
 await page.locator('.scarf-auto').click()
 const count=Number(await page.locator('.scarf-page').getAttribute('data-rows'))
 assert.ok(count>=5)
 await page.waitForTimeout(450)
 assert.equal(Number(await page.locator('.scarf-page').getAttribute('data-rows')),count)
 const length=await page.locator('.scarf-length').textContent()
 await page.locator('[data-scarf-choice="scarf-direction"][data-value="width"]').click()
 await page.locator('.scarf-auto').click();await page.waitForTimeout(1500);await page.locator('.scarf-auto').click()
 assert.equal(await page.locator('.scarf-length').textContent(),length)
 assert.ok(Number(await page.locator('.scarf-page').getAttribute('data-rows'))>count)
 await page.screenshot({path:`자료/목도리 뜨기/검증/결과/easy-${width}.png`})
 await page.locator('.scarf-auto').click();await page.locator('.scarf-finish').click()
 const finished=await page.locator('.scarf-page').getAttribute('data-rows');await page.waitForTimeout(700)
 assert.equal(await page.locator('.scarf-page').getAttribute('data-rows'),finished)
 await page.screenshot({path:`자료/목도리 뜨기/검증/결과/front-only-${width}.png`})
 await page.locator('.scarf-resume').click();assert.equal(await page.locator('.scarf-auto').getAttribute('aria-pressed'),'false')
 await page.locator('.scarf-auto').click();await openExample(page, 'water-touch');await openExample(page, 'scarf')
 assert.equal(await page.locator('.scarf-auto').getAttribute('aria-pressed'),'false')
 assert.deepEqual(errors,[]);results.push({width,count,length,finished,errors});await page.close()
}
await writeFile('자료/목도리 뜨기/검증/결과/easy-results.json',JSON.stringify(results,null,2))
console.log(results)
}finally{await browser.close()}
