// Servir o app na porta 8837. Executar: node tests/ajuste-diferenca.cjs
// PLAYWRIGHT_MODULE pode apontar para uma instalação de Playwright fora do projeto.
const { chromium } = require(process.env.PLAYWRIGHT_MODULE || 'playwright');
const assert = require('node:assert/strict');

(async () => {
  const browser = await chromium.launch({headless:true,
    ...(process.env.CHROME_PATH ? {executablePath:process.env.CHROME_PATH} : {})});
  try {
    const page = await browser.newPage({viewport:{width:1366,height:768}, reducedMotion:'reduce'});
    const errors = [];
    page.on('pageerror', e => errors.push(String(e)));
    await page.goto(process.env.APP_URL || 'http://127.0.0.1:8837/');
    await page.evaluate(() => {
      limparGeral(); pularParaFase2();
      config.flutuante = false; config.margemSeguranca = 95;
      config.estrategia = 'menos'; config.evitarUsadas = false;
      historicoGlobal = []; produtoAtual = {cod:'TESTE',nome:'Inventário'};
      docsDisponiveis = [{numeroDoc:'1',tamanhoOriginal:10,saldoMin:12,ativo:true,data:'01/11/26'}];
      renderListaDocs();
    });
    await page.locator('#saldoAtual').fill('12');
    assert.equal(await page.locator('select#modoAjuste').count(),0);
    for (let i=0;i<3;i++) await page.locator('#menosAjuste').click();
    assert.equal(await page.inputValue('#saldoAlvo'),'9');
    await page.locator('#quantidadeAjuste').fill('-5');
    assert.equal(await page.inputValue('#saldoAlvo'),'7');
    await page.locator('#saldoAtual').fill('10');
    assert.equal(await page.inputValue('#saldoAlvo'),'5');
    await page.reload();
    assert.equal(await page.inputValue('#modoAjuste'),'diferenca');
    assert.equal(await page.inputValue('#quantidadeAjuste'),'-5');
    assert.equal(await page.inputValue('#saldoAlvo'),'5');
    await page.locator('#quantidadeAjuste').fill('0,5');
    assert.equal(await page.inputValue('#saldoAlvo'),'10,5');
    await page.locator('#maisAjuste').click();
    assert.equal(await page.inputValue('#saldoAlvo'),'11,5');
    await page.locator('#quantidadeAjuste').fill('abc');
    assert.equal(await page.inputValue('#saldoAlvo'),'');
    await page.locator('#quantidadeAjuste').fill('-11');
    assert.match(await page.locator('#previa').innerText(),/não pode ser negativo/);
    await page.getByRole('button',{name:'Baixar o máximo possível',exact:true}).click();
    assert.equal(await page.inputValue('#saldoAlvo'),'0');
    await page.getByRole('button',{name:'Aumentar o máximo possível',exact:true}).click();
    assert.equal(await page.inputValue('#saldoAlvo'),'19');
    await page.evaluate(() => {
      const check = (ok,msg) => {if (!ok) throw Error(msg);};
      const doc = (n,tam,saldo=null) => ({numeroDoc:n,tamanhoOriginal:tam,saldoMin:saldo,ativo:true});
      const max = modo => {$('modoAjuste').value=modo;atualizarPrevia();return num($('saldoAlvo').value);};
      $('saldoAtual').value='100';
      docsDisponiveis=[doc('1',1)];
      check(max('maxBaixar')===90.0001,'teto ERP');
      check(ultimaPrevia.rest===0 && ultimaPrevia.passos[0].pctNum===999.99,'cobertura do máximo');
      docsDisponiveis=[doc('1',10,3),doc('2',10,8)];
      check(max('maxBaixar')===92,'mínimo da ficha conservador');
      docsDisponiveis[0].fixo=1;
      check(max('maxBaixar')===97,'REQ fixa');
      delete docsDisponiveis[0].fixo;
      docsDisponiveis[1].ativo=false;
      check(max('maxAumentar')===109,'REQ inativa');
      docsDisponiveis[0].data='01/11/26';filtro={de:'2026-11-01',ate:'2026-11-01'};
      check(max('maxAumentar')===100,'período excluído');
      filtro={de:'',ate:''};
      historicoGlobal=[{produto:'TESTE',op:'adicao',conferencia:{tipo:'recusado'},passos:[{numeroDoc:'1',q:3,copiado:true}]}];
      check(max('maxBaixar')===98,'recusa anterior');
      historicoGlobal=[];docsDisponiveis=[];
      check(max('maxAumentar')===100,'sem documentos');
      docsDisponiveis=[doc('1',10,12)];
      $('modoAjuste').value='baixar';$('quantidadeAjuste').value='3';$('saldoAtual').value='12';
      atualizarPrevia();processarFase2(false);
      check(faseAtual==='fase3' && sol.alvo===9 && sol.dif===3 && sol.op==='adicao','execução por diferença');
      corrigirSaldos();
      check($('modoAjuste').value==='alvo' && num($('saldoAlvo').value)===9,'corrigir saldos preserva alvo');
    });
    for (const width of [390,768,1366]) {
      await page.setViewportSize({width,height:768});
      for (const theme of ['escuro','claro']) {
        await page.evaluate(theme => setAparencia('tema',theme),theme);
        // Os controles novos devem caber mesmo se o app já tiver overflow em outras áreas.
        for (const selector of ['.ajuste-opcoes','.ajuste-maximos']) {
          const box=await page.locator(selector).boundingBox();
          assert.ok(box.x>=0 && box.x+box.width<=width+1,`${selector}: ${width}, ${theme}`);
        }
      }
    }
    assert.deepEqual(errors,[]);
    console.log('OK: diferenças, decimais, restauração, máximos, limites ERP, filtros, recusas e execução.');
  } finally {await browser.close();}
})().catch(e => {console.error(e);process.exitCode=1;});
