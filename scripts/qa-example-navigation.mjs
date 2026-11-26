export async function openExample(page, id) {
  if (!await page.locator('.workshop-home').isVisible()) {
    await page.getByRole('link', { name: '예제 홈으로' }).click()
  }
  await page.locator(`.workshop-example[data-example="${id}"]`).click()
  await page.locator(`#panel-${id}`).waitFor()
}
