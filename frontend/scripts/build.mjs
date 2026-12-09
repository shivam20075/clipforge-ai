// Builds the frontend into dist/. Uses esbuild for JavaScript and Tailwind's
// compiler API for CSS. `--single` also writes a self-contained preview.html.
import * as esbuild from 'esbuild'
import { compile } from 'tailwindcss'
import { readFile, writeFile, readdir, mkdir, cp, rm } from 'node:fs/promises'
import { createRequire } from 'node:module'
import { fileURLToPath, pathToFileURL } from 'node:url'
import path from 'node:path'

const require = createRequire(import.meta.url)
export const root = path.resolve(fileURLToPath(new URL('..', import.meta.url)))
const src = path.join(root, 'src')
const dist = path.join(root, 'dist')

async function sourceFiles(dir) {
  const entries = await readdir(dir, { withFileTypes: true })
  const nested = await Promise.all(entries.map((e) => {
    const p = path.join(dir, e.name)
    return e.isDirectory() ? sourceFiles(p) : /\.(jsx?|html)$/.test(e.name) ? [p] : []
  }))
  return nested.flat()
}

async function buildCss() {
  const input = await readFile(path.join(src, 'styles/index.css'), 'utf8')
  const compiler = await compile(input, {
    base: path.join(src, 'styles'),
    async loadStylesheet(id, base) {
      const file = id === 'tailwindcss'
        ? require.resolve('tailwindcss/index.css')
        : path.resolve(base, id)
      return { path: file, base: path.dirname(file), content: await readFile(file, 'utf8') }
    },
  })
  const candidates = new Set()
  for (const file of await sourceFiles(src)) {
    const text = await readFile(file, 'utf8')
    for (const token of text.split(/[\s"'`<>{}]+/)) if (token) candidates.add(token)
  }
  const css = compiler.build([...candidates])
  const min = await esbuild.transform(css, { loader: 'css', minify: true })
  return min.code
}

export async function build({ dev = false, single = false } = {}) {
  await rm(dist, { recursive: true, force: true })
  await mkdir(path.join(dist, 'assets'), { recursive: true })
  await cp(path.join(root, 'public'), dist, { recursive: true })

  const js = await esbuild.build({
    entryPoints: [path.join(src, 'main.jsx')],
    bundle: true,
    write: false,
    format: 'iife',
    jsx: 'automatic',
    minify: !dev,
    sourcemap: dev ? 'inline' : false,
    define: { 'process.env.NODE_ENV': JSON.stringify(dev ? 'development' : 'production') },
    logLevel: 'warning',
  })
  const script = js.outputFiles[0].text
  const css = await buildCss()
  const html = await readFile(path.join(root, 'index.html'), 'utf8')
  await writeFile(path.join(dist, 'assets/app.js'), script)
  await writeFile(path.join(dist, 'assets/app.css'), css)
  await writeFile(path.join(dist, 'index.html'), html)

  if (single) {
    let inlineCss = css
    for (const name of await readdir(path.join(root, 'public/fonts'))) {
      if (!/\.(woff|otf)$/.test(name)) continue
      const data = (await readFile(path.join(root, 'public/fonts', name))).toString('base64')
      inlineCss = inlineCss.replaceAll(new RegExp(`(\\.\\./|\\./|/)?fonts/${name.replace('.', '\\.')}`, 'g'), `data:font/${name.split('.').pop()};base64,${data}`)
    }
    const page = html
      .replace(/<link rel="stylesheet" href="\.\/assets[^>]*>/, () => `<style>${inlineCss}</style>`)
      .replace(/<script defer src[^>]*><\/script>/, '')
      .replace('</body>', () => `<script>${script.replaceAll('</script', '<\\/script')}</script></body>`)
    await writeFile(path.join(dist, 'preview.html'), page)
  }
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  await build({ single: process.argv.includes('--single') })
  console.log('Built to dist/')
}
