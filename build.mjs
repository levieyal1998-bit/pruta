import { build } from 'esbuild'
import { cpSync, rmSync, writeFileSync } from 'fs'
const v = String(Date.now())
rmSync('docs', { recursive: true, force: true })
cpSync('static', 'docs', { recursive: true })
await build({ entryPoints: { app: 'src/app.jsx' }, outdir: 'docs', bundle: true, minify: true, format: 'esm', target: 'es2021', jsx: 'automatic', jsxImportSource: 'preact', define: { __VERSION__: JSON.stringify(v) } })
writeFileSync('docs/version.json', JSON.stringify({ v }))
await build({ entryPoints: { app: 'src/styles.css' }, outdir: 'docs', bundle: true, minify: true, loader: { '.woff2': 'file', '.woff': 'empty' }, assetNames: 'fonts/[name]-[hash]' })
