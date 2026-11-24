// Optional local integration test: synthetic identity, disposable database, isolated browser.
const esbuild=require(process.env.HIVE_ESBUILD_MODULE||'/Users/thenateffect/.npm/_npx/7f657307477966ff/node_modules/esbuild');
const {chromium}=require(process.env.HIVE_PLAYWRIGHT_MODULE||'/Users/thenateffect/.npm/_npx/5ac6c035ee513f86/node_modules/playwright');
const path=require('path');
const root=path.resolve(__dirname,'..');
const modules=path.join(root,'node_modules');
const mocks={
 'expo-crypto':`export function randomUUID(){return crypto.randomUUID()}`,
 '@react-native-async-storage/async-storage':`export default {getItem:async k=>localStorage.getItem(k),setItem:async(k,v)=>localStorage.setItem(k,v),removeItem:async k=>localStorage.removeItem(k)}`,
 '../../lib/supabase':`import {createClient} from '@supabase/supabase-js'; export const supabase=createClient('http://hive.test','fixture-key',{global:{headers:{Authorization:'Bearer '+window.fixtureToken},fetch:(url,options)=>fetch(String(url).replace('/rest/v1/','/api/'),options)}});`
};
(async()=>{
 const result=await esbuild.build({stdin:{contents:`import React from 'react';import {createRoot} from 'react-dom/client';import {VintageMeetingUpdates} from './components/vintage/VintageMeetingUpdates';createRoot(document.getElementById('root')).render(<VintageMeetingUpdates communityId="11111111-1111-4111-8111-111111111111" userId="00000000-0000-4000-8000-000000000004" eventId="55555555-aaaa-4555-8555-555555555555"/>);`,resolveDir:root,loader:'jsx'},bundle:true,write:false,jsx:'automatic',platform:'browser',format:'iife',nodePaths:[modules],define:{'process.env.NODE_ENV':'"development"',__DEV__:'true'},plugins:[{name:'fixtures',setup(build){build.onResolve({filter:/.*/},args=>{if(mocks[args.path])return {path:args.path,namespace:'fixture'};if(args.path==='react-native')return {path:require.resolve('react-native-web',{paths:[root]})}});build.onLoad({filter:/.*/,namespace:'fixture'},args=>({contents:mocks[args.path],loader:'js',resolveDir:root}));}}]});
 const browser=await chromium.launch({headless:true,executablePath:process.env.HIVE_CHROMIUM_EXECUTABLE||'/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',args:['--unsafely-treat-insecure-origin-as-secure=http://hive.test']});
 try {
  const context=await browser.newContext();
  await context.addInitScript(token=>{window.fixtureToken=token},process.argv[3]);
  await context.route('http://hive.test/**',async route=>{const url=new URL(route.request().url());if(url.pathname.startsWith('/api/')){const response=await route.fetch({url:`http://127.0.0.1:${process.argv[2]}/${url.pathname.slice(5)}${url.search}`});return route.fulfill({response});}if(url.pathname==='/bundle.js')return route.fulfill({contentType:'application/javascript',body:result.outputFiles[0].text});return route.fulfill({contentType:'text/html',body:'<div id="root"></div><script src="/bundle.js"></script>'});});
  const page=await context.newPage();page.on('pageerror',error=>console.error('Browser error:',error.message));page.on('response',response=>{if(response.status()>=400)console.error('Fixture request failed:',response.status(),new URL(response.url()).pathname)});await page.goto('http://hive.test/');
  const field=page.locator('textarea').first();try{await field.waitFor({timeout:15000})}catch(error){console.error('Fixture screen:',await page.locator('body').innerText());throw error}
  const other=await context.newPage();await other.goto('http://hive.test/');const otherField=other.locator('textarea').first();await otherField.waitFor();await otherField.fill('Second browser draft');
  await field.fill('Browser fixture update');await page.getByRole('button',{name:'Save update'}).click();await page.getByText('Update saved.').waitFor({timeout:15000});
  await other.getByRole('button',{name:'Save update'}).click();await other.getByText('Your update changed elsewhere.',{exact:false}).waitFor({timeout:15000});await other.getByRole('button',{name:'Refresh updates'}).click();await other.getByText('Latest saved update').waitFor();if(await otherField.inputValue()!=='Second browser draft')throw Error('Conflicting draft was lost');await other.getByText('Browser fixture update',{exact:false}).waitFor();
  await other.getByRole('button',{name:'Save update'}).click();await other.getByText('Update saved.').waitFor({timeout:15000});await other.reload();await otherField.waitFor();if(await otherField.inputValue()!=='Second browser draft')throw Error('Resolved update did not survive reload');
  console.log('PASS: two isolated browser tabs preserved and resolved a real local API version conflict.');
  const deniedContext=await browser.newContext();await deniedContext.addInitScript(token=>{window.fixtureToken=token},process.argv[4]);
  await deniedContext.route('http://hive.test/**',async route=>{const url=new URL(route.request().url());if(url.pathname.startsWith('/api/')){const response=await route.fetch({url:`http://127.0.0.1:${process.argv[2]}/${url.pathname.slice(5)}${url.search}`});return route.fulfill({response});}if(url.pathname==='/bundle.js')return route.fulfill({contentType:'application/javascript',body:result.outputFiles[0].text});return route.fulfill({contentType:'text/html',body:'<div id="root"></div><script src="/bundle.js"></script>'});});
  const denied=await deniedContext.newPage();await denied.goto('http://hive.test/');await denied.getByText('Could not load meeting updates.').waitFor({timeout:15000});if((await denied.locator('body').innerText()).includes('Second browser draft')||await denied.locator('textarea').count())throw Error('Other HIVE member could access meeting update');await deniedContext.close();
  console.log('PASS: other HIVE member cannot view or edit the local meeting update screen.');
 } finally {await browser.close()}
})().catch(error=>{console.error(error);process.exitCode=1});
