const assert = require('assert');
const fs = require('fs');
const path = require('path');
const vm = require('vm');

const code = fs.readFileSync(path.resolve(__dirname, '..', 'romanian-text.js'), 'utf8');
const context = { globalThis: {} };
vm.createContext(context);
vm.runInContext(code, context);
const text = context.globalThis.RomanianVocabText;

assert(text, 'Romanian text helpers must be exported');
assert.strictEqual(text.autoStressWord('fenomen'), 'fenOmen');
assert.strictEqual(text.getStressDisplay({ ro: 'masă', ipa: 'mAsă' }).auto, false);
assert(text.stressToHtml('mAsă').includes('<span class="stress-mark">a</span>'));
const unresolved = text.getStressDisplay({ ro: 'SMS', ipa: '', stress_status: 'needs_review' });
assert.strictEqual(unresolved.note, '重音待核对');
assert.strictEqual(text.stressToHtml(unresolved.text, 'SMS'), 'SMS');
const partial = text.getStressDisplay({ ro: 'artă Bauhaus', ipa: 'Artă bauhaus', stress_status: 'partial' });
assert.strictEqual(partial.note, '部分重音待核对');
assert.strictEqual(text.stressToHtml(partial.text, 'artă Bauhaus'), '<span class="stress-mark">a</span>rtă Bauhaus');
assert.strictEqual(text.stressToHtml('reA-credInță'),
  're<span class="stress-mark">a</span>-cred<span class="stress-mark">i</span>nță');
assert.strictEqual(text.getGrammarInfo({ cat: '副词', ro: 'repede' }), '副词');
assert(!text.stressToHtml('<script>').includes('<script>'), 'stress markup must escape HTML');

console.log('Romanian text verification passed');
