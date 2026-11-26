export async function openExample(page, id) {
  if (!await page.locator('.workshop-home').isVisible()) {
    await page.getByRole('link', { name: '예제 홈으로' }).click()
  }
  const shortcut = page.locator(`.workshop-example[data-example="${id}"]`)
  if (await page.locator('.workshop-desktop').getAttribute('data-shortcut-desktop') !== null) await shortcut.dblclick()
  else await shortcut.click()
  await page.locator(`#panel-${id}`).waitFor()
}
