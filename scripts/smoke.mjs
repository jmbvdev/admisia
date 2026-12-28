import assert from 'node:assert/strict'
import { createRequire } from 'node:module'
import { text } from 'node:stream/consumers'

const require = createRequire(import.meta.url)
const { firefox } = require(process.env.ADMISIA_PLAYWRIGHT_PATH || 'playwright')
const origin = 'http://127.0.0.1:4398'
const browser = await firefox.launch({ timeout: 10000 })

async function withPage(width, run) {
  const context = await browser.newContext({
    viewport: { width, height: 900 },
    acceptDownloads: true,
  })
  await context.route('**/*', (route) =>
    new URL(route.request().url()).origin === origin
      ? route.continue()
      : route.abort(),
  )
  const page = await context.newPage()
  page.setDefaultTimeout(10000)
  try {
    await page.goto(origin)
    await run(page)
  } finally {
    await context.close()
  }
}

try {
  for (const width of [1280, 390]) {
    await withPage(width, async (page) => {
      await page.keyboard.press('Tab')
      assert.equal(
        await page.locator(':focus').textContent(),
        'Saltar al contenido',
      )
      await page.keyboard.press('Enter')
      assert.equal(
        await page.locator(':focus').getAttribute('id'),
        'main-content',
      )
      const byButton = (name) => page.getByRole('button', { name, exact: true })
      await byButton('Nota').press('Enter')
      await page
        .getByLabel('Nota administrativa')
        .fill('Ada Prueba | | Pediatría | Control')
      await byButton('Extraer pacientes').press('Enter')
      await byButton('Editar Ada Prueba').press('Enter')
      const editor = page.getByRole('dialog', { name: 'Editar registro' })
      await editor.getByLabel('Motivo').fill('Revisión ficticia')
      await editor
        .getByRole('button', { name: 'Aplicar cambios' })
        .press('Enter')
      await byButton('Confirmar selección').press('Enter')
      const confirm = page.getByRole('dialog', { name: /Confirmar registros/ })
      assert.match(
        await confirm.textContent(),
        /Solo se admiten datos ficticios/,
      )
      await confirm
        .getByRole('button', { name: 'Confirmar y guardar' })
        .press('Enter')
      await page.waitForFunction(() =>
        document.activeElement?.textContent?.includes('Pacientes'),
      )
      await byButton('Ver registros').press('Enter')
      await page.waitForFunction(
        () => document.activeElement?.textContent === 'Registros de admisión',
      )
      await page
        .getByRole('cell', { name: 'Ada Prueba', exact: true })
        .waitFor()
      await byButton('English').click()
      await page.getByRole('heading', { name: 'Admission records' }).waitFor()
      const download = page.waitForEvent('download')
      await byButton('Export CSV').press('Enter')
      const csv = await text(await (await download).createReadStream())
      assert.match(csv, /"Patient","Appointment date"/)
      assert.match(
        csv,
        /"Ada Prueba","","Pediatría","Revisión ficticia","Pending"/,
      )
      const overflows = await page.evaluate(
        () => document.documentElement.scrollWidth > window.innerWidth + 1,
      )
      assert.equal(
        overflows,
        false,
        'The viewport should not scroll horizontally',
      )
      await page.reload()
      await byButton('Records').press('Enter')
      await page
        .getByRole('cell', { name: 'Ada Prueba', exact: true })
        .waitFor()
      await byButton('Evaluation').press('Enter')
      await page.getByRole('heading', { name: /Local examples/ }).waitFor()
    })
    console.log(
      `Review, keyboard focus, persistence and CSV passed at ${width}px`,
    )
  }

  await withPage(390, async (page) => {
    await page.getByRole('button', { name: 'Papeleta', exact: true }).click()
    await page.getByRole('button', { name: 'Procesar ejemplo con IA' }).click()
    await page.getByLabel('Texto reconocido').waitFor({ timeout: 45000 })
    assert.match(
      await page.getByLabel('Texto reconocido').inputValue(),
      /Elena Soto/i,
    )
  })
  console.log('Same-origin OCR recognized the fictional appointment slip')
} finally {
  await browser.close()
}
