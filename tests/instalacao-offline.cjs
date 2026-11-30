// App servido na porta 8837; mesmas variáveis opcionais de ajuste-diferenca.cjs.
const {chromium} = require(process.env.PLAYWRIGHT_MODULE || 'playwright');
const assert = require('node:assert/strict');
const fs = require('node:fs'), os = require('node:os'), path = require('node:path');
(async () => {
  const profile=fs.mkdtempSync(path.join(os.tmpdir(),'pedalada-install-'));
  const context=await chromium.launchPersistentContext(profile,{headless:true,reducedMotion:'reduce',...(process.env.CHROME_PATH?{executablePath:process.env.CHROME_PATH}:{})});
  try {
    const page=await context.newPage(), errors=[];
    page.on('pageerror',e=>errors.push(String(e)));
    const base=process.env.APP_URL||'http://127.0.0.1:8837/';
    await page.goto(base+'?jarvis=teste');
    await page.evaluate(async()=>{await navigator.serviceWorker.ready;});
    await page.waitForFunction(()=>navigator.serviceWorker.controller);
    assert.equal(await page.locator('#atalhoInstalar').count(),1);
    await page.evaluate(()=>{
      const e=new Event('beforeinstallprompt',{cancelable:true});
      window.__prompt=0;
      e.prompt=async()=>{window.__prompt++;};
      e.userChoice=Promise.resolve({outcome:'dismissed'});
      window.dispatchEvent(e);
    });
    await page.locator('#atalhoInstalar').click();
    assert.equal(await page.evaluate(()=>window.__prompt),1);
    await page.locator('#atalhoInstalar').click();
    assert.match(await page.locator('#dlgTx').innerText(),/Chrome ou Edge/);
    await page.locator('#dlgSim').click();
    const cdp=await context.newCDPSession(page);
    const {installabilityErrors}=await cdp.send('Page.getInstallabilityErrors');
    assert.deepEqual(installabilityErrors,[],JSON.stringify(installabilityErrors));
    // Uma atualização explícita preserva o rascunho em vez de apagar os dados.
    await page.evaluate(()=>{pularParaFase2();$('saldoAtual').value='12';alterarDiferenca(-1);alterarDiferenca(-1);alterarDiferenca(-1);});
    await context.setOffline(true);
    await page.goto(base+'index.html?jarvis=offline');
    assert.equal(await page.inputValue('#saldoAlvo'),'9');
    await page.locator('#maisAjuste').click();
    assert.equal(await page.inputValue('#saldoAlvo'),'10');
    for (const name of ['icon-192.png','icon-512.png','vendor/gsap.min.js','fx/movimento.js']) {
      const status=await page.evaluate(async name=>(await fetch(name)).status,name);
      assert.equal(status,200,name);
    }
    await context.setOffline(false);
    await page.evaluate(()=>window.dispatchEvent(new Event('appinstalled')));
    assert.equal(await page.locator('#atalhoInstalar').isHidden(),true);
    assert.deepEqual(errors,[]);
    console.log('OK: instalação elegível no Chrome, botão nativo, ajuda, ícones e ajuste offline com rascunho.');
  }finally{await context.close();if(path.dirname(profile)===os.tmpdir()&&path.basename(profile).startsWith('pedalada-install-'))fs.rmSync(profile,{recursive:true,force:true});}
})().catch(e=>{console.error(e);process.exitCode=1;});
