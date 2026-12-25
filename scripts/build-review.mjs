import {build} from 'vite';
import {writeFileSync,mkdirSync} from 'node:fs';
import {resolve} from 'node:path';
const participant=process.argv.includes('--participant');
const result=await build({configFile:false,define:{'process.env.NODE_ENV':'"production"'},logLevel:'error',esbuild:{jsx:'automatic'},build:{
 write:false,cssCodeSplit:false,lib:{entry:resolve(participant?'apps/web/src/participant.tsx':'apps/web/src/review.tsx'),formats:['iife'],name:'OfficeReview'}
}});
const output=(Array.isArray(result)?result[0]:result).output;
const js=output.find(x=>x.type==='chunk').code;
// A Google Fonts URL contains semicolons between weights. Remove the whole quoted import.
const css=output.find(x=>x.fileName.endsWith('.css')).source.replace(/@import\s*(?:url\(\s*)?(['"])https:\/\/fonts\.googleapis\.com\/[^'"]+\1\s*\)?\s*;/g,'');
if(css.includes('@import')||css.includes('display=swap')||!css.includes('.study{'))throw Error('Invalid offline CSS');
const html='<!doctype html><html lang="ru"><head><meta charset="UTF-8"><meta name="viewport" content="width=device-width, initial-scale=1"><meta http-equiv="Content-Security-Policy" content="default-src \'none\'; script-src \'unsafe-inline\'; style-src \'unsafe-inline\'; img-src data:"><title>ИИ-офис · Коренков А. С.</title><style>'+css+'</style></head><body><div id="root"></div><script>'+js.replaceAll('</script','<\\/script')+'</script></body></html>';
if(/127\.0\.0\.1|localhost:|\.codex[/\\]|\/api\/v1|01a1c4a6|C:\\\\Users/i.test(html))throw Error('Local references in build');
if(participant){
 mkdirSync('output',{recursive:true});
 writeFileSync('output/participant.html',html);
}else{
mkdirSync('output/review',{recursive:true});
writeFileSync('output/review/ИИ-офис.html',html);
mkdirSync('docs',{recursive:true});
writeFileSync('docs/index.html',html);
}
