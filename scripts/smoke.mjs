// End-to-end smoke for God of Java. Builds must exist in dist/ (`pnpm build`).
// Locally intercept registered CDN assets from the project lock so this test needs no credentials.
import { spawn } from 'node:child_process'
import { mkdirSync, readFileSync } from 'node:fs'
import { readFile } from 'node:fs/promises'
import { resolve } from 'node:path'
import { chromium } from 'playwright'

const port = 4300 + Math.floor(Math.random() * 500)
const url = `http://127.0.0.1:${port}/`
const out = process.env.SHOTS_DIR ?? 'shots'
const manifest = JSON.parse(readFileSync('assets.lock.json', 'utf8'))
const assetsByUrl = new Map(Object.entries(manifest.assets).map(([local, asset]) => [asset.path, local]))
mkdirSync(out, { recursive: true })

const server = spawn(process.execPath, ['node_modules/vite/bin/vite.js', 'preview', '--port', String(port), '--strictPort', '--host', '127.0.0.1'], { stdio: 'ignore' })
let browser
const guard = setTimeout(() => fail('timed out'), 120_000)

function cleanup() {
  clearTimeout(guard)
  try { server.kill('SIGTERM') } catch {}
}
async function fail(message) {
  console.error(`smoke: FAIL — ${message}`)
  await browser?.close().catch(() => {})
  cleanup()
  process.exit(1)
}
async function waitForServer() {
  for (let i = 0; i < 60; i += 1) {
    try { if ((await fetch(url)).ok) return } catch {}
    await new Promise(resolveDelay => setTimeout(resolveDelay, 250))
  }
  throw new Error('preview server did not start')
}
async function installAssetRoute(context) {
  await context.route('**/manus-storage/game/sha256/**', async route => {
    const pathname = new URL(route.request().url()).pathname
    const relativePath = assetsByUrl.get(pathname)
    if (!relativePath) return route.fulfill({ status: 404, body: `Unregistered game asset: ${pathname}` })
    const body = await readFile(resolve(relativePath))
    const contentType = relativePath.endsWith('.glb') ? 'model/gltf-binary' : 'image/png'
    return route.fulfill({ status: 200, contentType, body })
  })
}
async function openGame(context, errors) {
  await installAssetRoute(context)
  const page = await context.newPage()
  page.on('console', message => message.type() === 'error' && errors.push(message.text()))
  page.on('pageerror', error => errors.push(String(error)))
  page.on('response', response => response.status() >= 400 && errors.push(`HTTP ${response.status()} ${response.url()}`))
  await page.goto(url)
  await page.waitForSelector('#title-screen.is-active', { timeout: 30_000 })
  await page.waitForFunction(() => document.documentElement.lang === 'pt-BR'
    && document.querySelector('[data-action="play"]')?.hasAttribute('disabled') === false, undefined, { timeout: 30_000 })
  return page
}
const state = page => page.evaluate(() => {
  const game = window.__game.game
  return { mode: game.currentMode, position: { x: game.player.position.x, y: game.player.position.y, z: game.player.position.z },
    health: game.player.health, combo: game.combat.combo, xp: game.xp, enemies: game.enemies.living.length }
})

try {
  await waitForServer()
  browser = await chromium.launch({ args: ['--ignore-gpu-blocklist', '--use-gl=angle', '--use-angle=swiftshader'] })
  const errors = []

  const desktop = await browser.newContext({ viewport: { width: 1280, height: 720 }, locale: 'pt-BR' })
  const page = await openGame(desktop, errors)
  const playLabel = await page.locator('[data-action="play"]').innerText()
  const optionsLabel = await page.locator('#title-screen [data-action="options"]').innerText()
  if (playLabel.toLocaleLowerCase('pt-BR') !== 'jogar' || optionsLabel.toLocaleLowerCase('pt-BR') !== 'opções') {
    throw new Error(`rótulos do menu: Jogar=${JSON.stringify(playLabel)}, Opções=${JSON.stringify(optionsLabel)}`)
  }
  const menuArt = await page.locator('#title-screen').evaluate(element => getComputedStyle(element).backgroundImage)
  if (!menuArt.includes('/manus-storage/')) throw new Error('arte de menu fornecida não foi conectada ao título')
  await page.screenshot({ path: `${out}/01-menu.png` })
  console.log('smoke: menu loaded')

  await page.click('[data-action="options"]')
  await page.waitForSelector('#options-modal:not(.hidden)')
  await page.locator('#music-volume').evaluate(element => { element.value = '0.5'; element.dispatchEvent(new Event('input', { bubbles: true })) })
  await page.click('[data-action="close-options"]')
  await page.waitForFunction(() => document.querySelector('#options-modal')?.classList.contains('hidden'), undefined, { timeout: 5_000 })
  console.log('smoke: options closed')
  await page.click('[data-action="play"]')
  await page.waitForSelector('#hud:not(.hidden)')
  await page.waitForFunction(() => window.__game.game.currentMode === 'playing', undefined, { timeout: 5_000 })
  console.log('smoke: game started')
  if (await page.locator('#title-screen').isVisible()) throw new Error('tela de título permaneceu sobre a arena')
  if (await page.locator('.touch:not(.hidden)').count()) throw new Error('controles táteis devem permanecer ocultos em desktop')

  const beforeMove = await state(page)
  await page.keyboard.down('w')
  await page.waitForTimeout(700)
  await page.keyboard.up('w')
  await page.waitForTimeout(100)
  const afterMove = await state(page)
  const moved = Math.hypot(afterMove.position.x - beforeMove.position.x, afterMove.position.z - beforeMove.position.z)
  if (moved < 1) throw new Error(`WASD não moveu o personagem (${moved.toFixed(2)} m)`)

  // Deixa a unidade ao alcance e valida a regra real de combate sem depender do pixel-hit do canvas no headless.
  const combatResult = await page.evaluate(() => {
    const game = window.__game.game
    const enemy = game.enemies.living[0]
    game.player.position.set(enemy.root.position.x, 0, enemy.root.position.z + 2.1)
    game.player.root.rotation.y = Math.PI
    const targets = game.enemies.living
    const skills = new Set(game.snapshot().unlocked)
    game.combat.attack('light', 0, game.player.position, game.player.root.rotation.y, targets, game.chests, skills, false)
    game.combat.attack('light', 0, game.player.position, game.player.root.rotation.y, targets, game.chests, skills, false)
    const qteReady = !!game.enemies.qteTarget
    const finalized = !!game.enemies.qteFinish()
    return { qteReady, finalized, aliveAfter: game.enemies.living.length }
  })
  if (!combatResult.qteReady || !combatResult.finalized || combatResult.aliveAfter >= 3) throw new Error(`QTE/finalização falhou: ${JSON.stringify(combatResult)}`)
  await page.waitForFunction(() => window.__game.game.xp >= 28, undefined, { timeout: 5_000 })
  await page.screenshot({ path: `${out}/02-combate-qte.png` })

  // Abre um baú real de XP por meio da tecla E e confirma progressão da habilidade.
  await page.evaluate(() => window.__game.game.player.position.set(4.7, 0, -20))
  await page.keyboard.press('e')
  await page.waitForFunction(() => window.__game.game.xp >= 35, undefined, { timeout: 5_000 })
  await page.keyboard.press('Tab')
  await page.waitForSelector('#skill-modal:not(.hidden)')
  await page.screenshot({ path: `${out}/03-arvore-habilidades.png` })
  await page.click('[data-skill="gc-fury"]')
  const unlocked = await page.evaluate(() => window.__game.game.buySkill === undefined
    ? false : window.__game.game.snapshot().unlocked.includes('gc-fury'))
  if (!unlocked) throw new Error('Fúria do Garbage Collector não foi desbloqueada')
  await page.click('[data-action="close-skills"]')
  await page.waitForFunction(() => window.__game.game.currentMode === 'playing', undefined, { timeout: 5_000 })
  await page.keyboard.press('Escape')
  await page.waitForSelector('#pause-modal:not(.hidden)')
  await page.click('[data-action="resume"]')
  await page.waitForFunction(() => window.__game.game.currentMode === 'playing', undefined, { timeout: 5_000 })

  // Aciona a entrada da luta final e verifica o click do cursor como ataque de verdade.
  await page.evaluate(() => window.__game.game.startPietro())
  await page.waitForFunction(() => window.__game.game.currentMode === 'final' && document.body.classList.contains('cursor-hunt'), undefined, { timeout: 5_000 })
  const beforeFinal = await page.evaluate(() => window.__game.game.pietro.heroHealth)
  for (let attempt = 0; attempt < 7; attempt += 1) {
    const point = await page.evaluate(() => {
      const game = window.__game.game
      const screen = game.player.position.clone().add({ x: 0, y: 1.25, z: 0 }).project(game.arena.camera)
      return { x: (screen.x + 1) * 0.5 * window.innerWidth, y: (1 - screen.y) * 0.5 * window.innerHeight }
    })
    await page.mouse.move(point.x, point.y)
    await page.mouse.down()
    await page.waitForTimeout(25)
    await page.mouse.up()
    await page.waitForTimeout(80)
    const current = await page.evaluate(() => window.__game.game.pietro.heroHealth)
    if (current < beforeFinal) break
  }
  const afterFinal = await page.evaluate(() => window.__game.game.pietro.heroHealth)
  if (afterFinal >= beforeFinal) throw new Error('clique do cursor não causou dano no Ceifador da fase final')
  await page.mouse.move(20, 20)
  await page.screenshot({ path: `${out}/04-quebra-quarta-parede.png` })
  console.log(`smoke: movimento ${moved.toFixed(1)} m, QTE/XP/skill OK, fase final ${beforeFinal} → ${afterFinal} HP`)
  await desktop.close()

  const phone = await browser.newContext({ viewport: { width: 844, height: 390 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, locale: 'pt-BR' })
  const phonePage = await openGame(phone, errors)
  await phonePage.tap('[data-action="play"]')
  await phonePage.waitForSelector('#hud:not(.hidden)')
  await phonePage.waitForFunction(() => window.__game.game.currentMode === 'playing', undefined, { timeout: 5_000 })
  if (await phonePage.locator('.touch.hidden').count() !== 0) throw new Error('controles móveis não ficaram visíveis')
  await phonePage.screenshot({ path: `${out}/05-hud-mobile.png` })
  await phone.close()

  if (errors.length) throw new Error(`console/browser errors:\n  ${errors.join('\n  ')}`)
  await browser.close()
  cleanup()
  console.log(`smoke: OK — capturas em ${out}/`)
} catch (error) {
  await fail(error?.stack ?? error?.message ?? String(error))
}
