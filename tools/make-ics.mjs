// Run after changing the event in config.js:  node tools/make-ics.mjs
import fs from 'node:fs'; import vm from 'node:vm';
const at = f => new URL('../' + f, import.meta.url), box = vm.createContext({ window: {}, Intl, Date, TextEncoder });
vm.runInContext(fs.readFileSync(at('config.js'), 'utf8') + fs.readFileSync(at('ics.js'), 'utf8'), box);
fs.writeFileSync(at('event.ics'), vm.runInContext('makeIcs(window.SITE.event)', box)); console.log('event.ics updated');
