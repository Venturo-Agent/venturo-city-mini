import {buildSync} from 'esbuild'
import {readFileSync as read,writeFileSync as write,mkdirSync} from 'node:fs'
const output=(entry,format)=>buildSync({
 entryPoints:[entry],format,bundle:true,write:false,minify:true,charset:'utf8',
 target:'es2022',legalComments:'inline',platform:'browser',loader:{'.webp':'dataurl'}
}).outputFiles[0].text
const css=read('src/mini.css','utf8')
const notice=['LICENSE','THREE-LICENSE.txt'].map(p=>read(p,'utf8')).join('\n')
const script=output('src/start.mjs','iife').replace(/<\/script/gi,'<\\/script')
const page=`<!doctype html>
<html lang="zh-Hant-TW"><head>
<meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover">
<meta name="theme-color" content="#284e46"><title>漫途市 Mini · Venturo City</title>
<style>html,body,#mini-game{width:100%;height:100%;margin:0;padding:0;overflow:hidden;background:#dbe7dd}${css}</style>
</head><body><main id="mini-game"></main><noscript>請使用支援 JavaScript 的瀏覽器。</noscript>
<script>${script}</script>
<!--
${notice}
--></body></html>`
write('index.html',page)
mkdirSync('dist',{recursive:true})
write('dist/game.js',output('src/game.mjs','esm')+'\n/*\n'+notice+'\n*/\n')
console.log('Venturo City Mini · WEB '+Buffer.byteLength(page)+' bytes · Muse ES module built')
