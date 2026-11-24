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
 const result=await esbuild.build({stdin:{contents:`import React from 'react';import {createRoot} from 'react-dom/client';import {VintageMemberRemoval} from './components/vintage/VintageMemberRemoval';createRoot(document.getElementById('root')).render(<VintageMemberRemoval communityId="11111111-1111-4111-8111-111111111111" actorId="00000000-0000-4000-8000-000000000004" memberId="00000000-0000-4000-8000-000000000009" revoked={false} onRemoved={()=>{window.removed=true}}/>);`,resolveDir:root,loader:'jsx'},bundle:true,write:false,jsx:'automatic',platform:'browser',format:'iife',nodePaths:[modules],define:{'process.env.NODE_ENV':'"development"',__DEV__:'true'},plugins:[{name:'fixtures',setup(build){build.onResolve({filter:/.*/},args=>{if(mocks[args.path])return {path:args.path,namespace:'fixture'};if(args.path==='react-native')return {path:require.resolve('react-native-web',{paths:[root]})}});build.onLoad({filter:/.*/,namespace:'fixture'},args=>({contents:mocks[args.path],loader:'js',resolveDir:root}));}}]});
 const browser=await chromium.launch({headless:true,executablePath:process.env.HIVE_CHROMIUM_EXECUTABLE||'/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',args:['--unsafely-treat-insecure-origin-as-secure=http://hive.test']});
 try {
  const context=await browser.newContext();
  await context.addInitScript(token=>{window.fixtureToken=token},process.argv[3]);
  let dropSaveResponse=true;
  await context.route('http://hive.test/**',async route=>{const url=new URL(route.request().url());if(url.pathname.startsWith('/api/')){const response=await route.fetch({url:`http://127.0.0.1:${process.argv[2]}/${url.pathname.slice(5)}${url.search}`});if(dropSaveResponse&&url.pathname==='/api/rpc/hive_remove_annual_member'){dropSaveResponse=false;if(response.status()!==200)throw Error('Fixture save failed: '+response.status()+' '+await response.text());return route.abort('failed')}return route.fulfill({response});}if(url.pathname==='/bundle.js')return route.fulfill({contentType:'application/javascript',body:result.outputFiles[0].text});return route.fulfill({contentType:'text/html',body:'<div id="root"></div><script src="/bundle.js"></script>'});});
  const page=await context.newPage();page.on('pageerror',error=>console.error('Browser error:',error.message));page.on('response',response=>{if(response.status()>=400)console.error('Fixture request failed:',response.status(),new URL(response.url()).pathname)});await page.goto('http://hive.test/');
  await page.getByRole('button',{name:'Remove 2027 HIVE access'}).click();await page.getByRole('button',{name:'Confirm 2027 HIVE removal'}).click();await page.getByText('Could not confirm the removal. Retry the earlier request.').waitFor({timeout:15000});await page.reload();await page.getByRole('button',{name:'Retry removal'}).click();await page.waitForFunction(()=>window.removed===true);
  const jobs=await page.evaluate(async()=>{const r=await fetch('/api/rpc/hive_annual_offboarding_status',{method:'POST',headers:{Authorization:'Bearer '+window.fixtureToken,'Content-Type':'application/json'},body:JSON.stringify({p_community:'11111111-1111-4111-8111-111111111111',p_vintage:2027})});if(!r.ok)throw Error('Could not check offboarding status');return r.json()});if(!jobs.some(j=>j.user_id==='00000000-0000-4000-8000-000000000009'&&j.external_status==='needs_inventory'))throw Error('External access follow-up was not reported as pending');console.log('PASS: local removal recovered after a lost response and external access remains pending.');
 } finally {await browser.close()}
})().catch(error=>{console.error(error);process.exitCode=1});
