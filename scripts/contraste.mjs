import { cpSync, existsSync, readFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'

const raiz = join(dirname(fileURLToPath(import.meta.url)), '..')

const LITERALES = { blanco: '#FFFFFF' }

function leerTokens() {
  const css = readFileSync(join(raiz, 'src/style.css'), 'utf8')
  const tokens = { ...LITERALES }
  for (const [, nombre, valor] of css.matchAll(/--color-([a-z0-9-]+):\s*(#[0-9a-fA-F]{6})/g)) tokens[nombre] = valor
  return tokens
}

function aRgb(valor, tokens) {
  const hex = valor.startsWith('#') ? valor : tokens[valor]
  if (!hex) throw new Error(`Color desconocido: "${valor}". Usá un token de src/style.css, "blanco" o un #RRGGBB.`)
  return [1, 3, 5].map(i => parseInt(hex.slice(i, i + 2), 16))
}

const mezclar = (frente, fondo, alfa) => frente.map((c, i) => Math.round(c * alfa + fondo[i] * (1 - alfa)))

function luminancia([r, g, b]) {
  const lineal = c => {
    const x = c / 255
    return x <= 0.04045 ? x / 12.92 : ((x + 0.055) / 1.055) ** 2.4
  }
  return 0.2126 * lineal(r) + 0.7152 * lineal(g) + 0.0722 * lineal(b)
}

function razonWcag(a, b) {
  const x = luminancia(a)
  const y = luminancia(b)
  return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05)
}

async function cargarBridgePca() {
  try {
    const anidado = join(raiz, 'node_modules/bridge-pca/node_modules/colorparsley')
    const suelto = join(raiz, 'node_modules/colorparsley')
    if (!existsSync(anidado) && existsSync(suelto)) cpSync(suelto, anidado, { recursive: true })
    const modulo = await import(pathToFileURL(join(raiz, 'node_modules/bridge-pca/src/bridge-pca.js')).href)
    return (texto, fondo) => Math.abs(modulo.BPCAcontrast(modulo.sRGBtoY([...texto, 255]), modulo.sRGBtoY([...fondo, 255])))
  } catch {
    return null
  }
}

const tokens = leerTokens()
const pares = JSON.parse(readFileSync(join(raiz, 'scripts/contraste.pares.json'), 'utf8'))
const lc = await cargarBridgePca()

const MINIMO_WCAG = { normal: 4.5, grande: 3 }
const MINIMO_LC = { normal: 75, grande: 60 }

let fallas = 0
let pendientes = 0
const yaCumplen = []

console.log('Contraste de colores · criterio que bloquea: WCAG 2 AA (4,5:1 texto normal, 3:1 texto grande)')
console.log(lc ? 'Segunda opinión: Bridge-PCA (Lc 75 texto normal, Lc 60 texto grande)\n' : 'Bridge-PCA no disponible (necesita Node 22 o más): se muestra solo WCAG 2.\n')

for (const par of pares) {
  const tamano = par.tamano ?? 'normal'
  const fondo = aRgb(par.fondo, tokens)
  const base = aRgb(par.texto, tokens)
  const texto = par.alfa && par.alfa < 1 ? mezclar(base, fondo, par.alfa) : base

  const razon = razonWcag(texto, fondo)
  const cumple = razon >= MINIMO_WCAG[tamano]
  const valorLc = lc ? lc(texto, fondo) : null
  const cumpleLc = valorLc === null ? null : valorLc >= MINIMO_LC[tamano]

  let estado
  if (cumple) estado = par.pendiente ? 'CUMPLE (sacá "pendiente")' : 'ok'
  else estado = par.pendiente ? 'pendiente' : 'FALLA'

  if (!cumple && !par.pendiente) fallas++
  if (!cumple && par.pendiente) pendientes++
  if (cumple && par.pendiente) yaCumplen.push(par.uso)

  const columnaLc = valorLc === null ? '' : ` | Lc ${valorLc.toFixed(0).padStart(3)} ${cumpleLc ? 'ok ' : 'no '}`
  console.log(`${razon.toFixed(2).padStart(5)}:1 ${estado.padEnd(26)}${columnaLc} | ${par.uso}${par.alfa < 1 ? ` (opacidad ${par.alfa})` : ''}`)
}

console.log(`\n${pares.length} pares revisados · ${fallas} fallas nuevas · ${pendientes} pendientes conocidos`)
if (yaCumplen.length) console.log(`Ya cumplen y siguen marcados como pendientes: ${yaCumplen.join(', ')}`)

if (fallas) {
  console.error('\nHay combinaciones nuevas que no cumplen. Cambiá los colores o, si es una deuda conocida, marcala con "pendiente": true en scripts/contraste.pares.json.')
  process.exit(1)
}
