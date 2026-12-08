import assert from 'node:assert/strict'
import { chromium } from 'playwright-core'

const url = process.env.FRONTEND_URL ?? 'http://localhost:5173/'
const executablePath = process.env.CHROME_PATH
if (!executablePath) throw new Error('Set CHROME_PATH to your Chrome or Edge executable.')

const browser = await chromium.launch({ executablePath, headless: true })
try {
  const page = await browser.newPage({ viewport: { width: 1400, height: 900 } })
  const errors = []
  page.on('pageerror', error => errors.push(error.message))
  await page.addInitScript(() => {
    window.testSpeechCalls = []
    Object.defineProperty(window, 'speechSynthesis', {
      value: {
        speak: () => window.testSpeechCalls.push('speak'),
        cancel: () => window.testSpeechCalls.push('cancel')
      }
    })
    Object.defineProperty(window, 'SpeechRecognition', {
      value: class {
        start() {
          setTimeout(() => {
            this.onresult?.({ results: [[{ transcript: 'ход 2 чёрных' }]] })
            this.onend?.()
          }, 0)
        }
        abort() { this.onend?.() }
      }
    })
  })
  await page.goto(url)
  const button = name => page.getByRole('button', { name, exact: true })
  const review = page.locator('.review-layout')
  const board = review.locator('.board')
  const boardSquare = name => board.getByRole('img', { name, exact: true })
  const moves = review.locator('.review-move')
  const question = page.getByLabel('Команда или вопрос')

  await button('Открыть демо без сервера').click()
  assert.equal(await board.locator('.square').count(), 64)
  assert.equal(await moves.count(), 4)
  await button('Озвучить объяснение').click()
  await moves.last().click()
  assert.deepEqual(await page.evaluate(() => window.testSpeechCalls), ['speak', 'cancel'])
  await boardSquare('h4, чёрные, ферзь').waitFor()

  await page.locator('input[type="file"]').setInputFiles({
    name: 'sample.pgn',
    mimeType: 'application/x-chess-pgn',
    buffer: Buffer.from('1. f3 e5 2. g4 Qh4# 0-1')
  })
  await page.getByText('Выбран файл: sample.pgn').waitFor()
  const upload = page.waitForResponse(response => response.url().endsWith('/api/games') && response.status() === 201)
  await button('Загрузить PGN').click()
  await upload
  await button('Анализировать партию').click()
  const timeline = page.getByRole('region', { name: 'Оценка партии' })
  await timeline.waitFor()
  assert.equal(await timeline.getByRole('button').count(), 5)
  await timeline.getByRole('button', { name: /^2\. g4,/ }).click()
  await boardSquare('g4, белые, пешка').waitFor()
  await button('До хода').click()
  await boardSquare('g2, белые, пешка').waitFor()
  await board.press('ArrowRight')
  await boardSquare('h4, чёрные, ферзь').waitFor()
  await board.press('ArrowLeft')
  await boardSquare('g4, белые, пешка').waitFor()
  await page.getByText('Проверить свою оценку позиции', { exact: true }).click()
  await page.getByLabel('Моё утверждение').selectOption('empty')
  await button('Проверить').click()
  await page.getByText('Да. Поле g4 свободно.').waitFor()
  await button('Объяснить выбранный ход').click()
  await review.locator('.coach-text').waitFor()
  await page.locator('.line-preview').getByText('Ответ на сыгранный ход').waitFor()

  assert.equal(await review.locator('.voice-coach').count(), 1)
  await question.fill('Что если Nc3?')
  await button('Выполнить').click()
  await page.locator('.voice-coach .result').getByText(/Вариант Nc3.+Оценка для белых/s).waitFor()
  await button('Показать вариант на доске').click()
  await boardSquare('c3, белые, конь').waitFor()
  assert.equal(await moves.count(), 4)
  await button('После хода').click()
  await boardSquare('g4, белые, пешка').waitFor()
  await button('Диктовать').click()
  await page.waitForFunction(() => document.querySelector('#coach-question').value === 'ход 2 чёрных')
  await button('Выполнить').click()
  await boardSquare('h4, чёрные, ферзь').waitFor()

  await page.route('**/api/explain', route => route.fulfill({
    status: 404, json: { detail: 'Unknown game' }
  }), { times: 1 })
  await button('Объяснить выбранный ход').click()
  await button('Восстановить партию').click()
  await button('Анализировать партию').waitFor()
  await boardSquare('h4, чёрные, ферзь').waitFor()
  assert.equal(await moves.count(), 4)
  await button('Объяснить выбранный ход').click()
  await review.locator('.coach-text').waitFor()

  await button('Свободная доска').click()
  const practice = page.locator('.workspace:visible')
  await practice.getByRole('button', { name: /^e2 / }).click()
  await practice.getByRole('button', { name: 'e4', exact: true }).click()
  assert.match(await practice.locator('.move-list').innerText(), /e4/)
  await page.setViewportSize({ width: 390, height: 844 })
  await button('Разбор PGN').click()
  assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1), 'Horizontal overflow on mobile')
  assert.deepEqual(errors, [])
  console.log('PASS: demo, real Stockfish, timeline, voice controls, hypothetical board preview, session recovery and mobile layout')
} finally {
  await browser.close()
}
