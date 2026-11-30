// Reproduz uma instalação 6.0.4 com HTML em cache e a abertura nova pelo Jarvis.
const {chromium}=require(process.env.PLAYWRIGHT_MODULE||'playwright');
const fs=require('node:fs'),http=require('node:http'),path=require('node:path');
const {execFileSync}=require('node:child_process');
const assert=require('node:assert/strict');
const root=path.resolve(__dirname,'..');
const version='v'+fs.readFileSync(path.join(root,'index.html'),'utf8').match(/const VERSAO = '([^']+)'/)[1];
(async()=>{
  const old={};
  for(const name of ['index.html','sw.js']) old[name]=execFileSync('git',['show','104061d:'+name],{cwd:root,encoding:'utf8'});
  let updated=false;
  const server=http.createServer((req,res)=>{
    const name=new URL(req.url,'http://localhost').pathname.slice(1)||'index.html';
    if(!/^[\w./-]+$/.test(name)||name.includes('..')){res.writeHead(404).end();return;}
    const file=path.join(root,name);
    if(!fs.existsSync(file)){res.writeHead(404).end();return;}
    const type=name.endsWith('.js')?'text/javascript':name.endsWith('.html')?'text/html':name.endsWith('.json')?'application/json':name.endsWith('.png')?'image/png':'image/svg+xml';
    res.writeHead(200,{'Content-Type':type,'Cache-Control':name==='sw.js'||updated?'no-store':'public, max-age=31536000'});
    res.end(!updated&&old[name]?old[name]:fs.readFileSync(file));
  });
  await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
  const browser=await chromium.launch({headless:true,...(process.env.CHROME_PATH?{executablePath:process.env.CHROME_PATH}:{})});
  try{
    const page=await browser.newPage({reducedMotion:'reduce'});
    const url='http://127.0.0.1:'+server.address().port+'/';
    await page.goto(url);await page.evaluate(async()=>await navigator.serviceWorker.ready);
    await page.reload();
    assert.equal(await page.locator('#lblVersao').innerText(),'v6.0.4');
    updated=true;
    // Mesmo perfil, origem e dados: muda só o parâmetro acrescentado pelo Jarvis.
    await page.evaluate(()=>localStorage.setItem('teste-preservar','inventario'));
    await page.goto(url+'?jarvis='+Date.now());
    assert.equal(await page.locator('#lblVersao').innerText(),version);
    await page.waitForFunction(()=>swEsperando!==null);
    await page.evaluate(()=>{pularParaFase2();$('saldoAtual').value='12';alterarDiferenca(-1);});
    await page.locator('#novaVersao button').click();
    await page.waitForFunction(()=>navigator.serviceWorker.controller&&$('saldoAlvo').value==='11'&&$('novaVersao').hidden);
    assert.equal(await page.evaluate(()=>localStorage.getItem('teste-preservar')),'inventario');
    assert.equal(await page.locator('#lblVersao').innerText(),version);
    console.log('OK: Jarvis rompe cache antigo, atualiza worker e mantém dados e rascunho.');
  }finally{await browser.close();server.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
