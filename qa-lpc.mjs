export default async function run(page) {
  await page.locator('[data-auth="register"]').first().click();
  await page.locator('#registerForm input[name="username"]').fill('qa-lpc-user');
  await page.locator('#registerForm input[name="password"]').fill('test1234');
  await page.locator('#registerForm input[name="confirm"]').fill('test1234');
  await page.locator('#registerForm button[type="submit"]').click();
  await page.locator('#homeAvatar canvas').waitFor();
  await page.waitForTimeout(1500);
  const avatar = await page.locator('#homeAvatar canvas').evaluate(canvas => ({warning: canvas.dataset.renderWarning, error: canvas.dataset.renderError, alphaPixels: [...canvas.getContext('2d').getImageData(0, 0, canvas.width, canvas.height).data].filter((value, index) => index % 4 === 3 && value > 0).length}));
  await page.locator('#editCharacterBtn').click();
  await page.waitForTimeout(5000);
  const catalog = await page.evaluate(() => ({status: document.querySelector('#lpcCatalogStatus')?.textContent, dialog: document.querySelector('#characterModal').open, cards: document.querySelectorAll('.lpc-component-card').length, preview: (() => { const c = document.querySelector('#characterPreview canvas'); return {error:c?.dataset.renderError, warning:c?.dataset.renderWarning, alphaPixels:c ? [...c.getContext('2d').getImageData(0,0,c.width,c.height).data].filter((v,i)=>i%4===3&&v>0).length : 0}; })()}));
  await page.screenshot({path: 'qa-lpc-modal.png'});
  return {avatar, catalog};
}
