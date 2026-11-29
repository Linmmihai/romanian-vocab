// Romanian display helpers. This module is pure and must not access app state or the DOM.
(function initRomanianText(global) {
  const RO_VOWELS = 'aeiouăâîAEIOUĂÂÎ';

  function escapeHtml(value) {
    return String(value ?? '').replace(/[&<>'"]/g, char => ({
      '&': '&amp;',
      '<': '&lt;',
      '>': '&gt;',
      "'": '&#39;',
      '"': '&quot;'
    })[char]);
  }

  function isRoVowel(char) {
    return RO_VOWELS.includes(char);
  }

  function getVowelGroups(value) {
    const token = String(value || "");
    const groups = [];
    let start = -1;
    for (let index = 0; index < token.length; index++) {
      if (isRoVowel(token[index])) {
        if (start === -1) start = index;
      } else if (start !== -1) {
        groups.push({ start, end: index });
        start = -1;
      }
    }
    if (start !== -1) groups.push({ start, end: token.length });
    return groups;
  }

  function autoStressToken(token) {
    const groups = getVowelGroups(token);
    if (!groups.length) return token;

    const target = groups[Math.max(0, groups.length - 2)];
    return token
      .split('')
      .map((char, index) => (index >= target.start && index < target.end ? char.toUpperCase() : char))
      .join('');
  }

  function autoStressWord(value) {
    return String(value || '')
      .split(/([\s-]+)/)
      .map(part => (/^[\s-]+$/.test(part) ? part : autoStressToken(part)))
      .join('');
  }

  function getStressDisplay(word) {
    const manual = String(word?.ipa || '').trim();
    const status = word?.stress_status || word?.grammar_data?.stress_status;
    if (status) {
      const note = status === 'partial' ? '部分重音待核对'
        : status === 'needs_review' ? '重音待核对' : '';
      return { text: manual || lowerRo(word?.ro || ''), auto: false, note };
    }
    return manual
      ? { text: manual, auto: false, note: '' }
      : { text: autoStressWord(word?.ro || ''), auto: true, note: '自动重音待校对' };
  }

  function normalizeStressText(value) {
    return String(value || '').replace(/^\/|\/$/g, '').replace(/[ˌ']/g, '').trim();
  }

  function lowerRo(value) {
    return String(value || '').toLocaleLowerCase('ro');
  }

  function underlineTokenByUppercase(token, spelling = lowerRo(token)) {
    return token.split(/([A-ZĂÂÎȘȚ]+)/).map((part, index) => {
      const display = escapeHtml(spelling.slice(0, part.length));
      spelling = spelling.slice(part.length);
      return index % 2 ? `<span class="stress-mark">${display}</span>` : display;
    }).join('');
  }

  function underlineTokenByStressMark(token, spelling) {
    const markerIndex = token.indexOf('ˈ');
    if (markerIndex < 0) return underlineTokenByUppercase(token, spelling);
    const chars = [...token.replace('ˈ', '')];
    const start = [...token.slice(0, markerIndex)].length;
    let end = chars.length;
    for (let index = start + 1; index < chars.length; index++) {
      if (/[-.\s/]/.test(chars[index])) {
        end = index;
        break;
      }
    }
    return `${escapeHtml(lowerRo(chars.slice(0, start).join('')))}<span class="stress-mark">${escapeHtml(lowerRo(chars.slice(start, end).join('')))}</span>${escapeHtml(lowerRo(chars.slice(end).join('')))}`;
  }

  function stressToHtml(text, spelling = '') {
    const normalized = normalizeStressText(text);
    if (!normalized) return '';
    const display = lowerRo(spelling) === lowerRo(normalized) ? spelling : lowerRo(normalized);
    let offset = 0;
    return normalized.split(/(\s+)/).map(part => {
      const displayedPart = display.slice(offset, offset + part.length);
      offset += part.length;
      return /^\s+$/.test(part) ? part : underlineTokenByStressMark(part, displayedPart);
    }).join('');
  }

  function inferGrammarInfo(word) {
    const category = String(word?.cat || '');
    const romanian = lowerRo(word?.ro);
    if (category.includes('动词')) return '动词 · 变位待补充';
    if (category.includes('形容词')) return '形容词';
    if (category.includes('副词')) return '副词';
    if (category.includes('介词')) return '介词';
    if (category.includes('连词') || category.includes('连接词')) return '连词';
    if (category.includes('代词')) return '代词';
    if (category.includes('数词')) return '数词';
    if (category.includes('感叹')) return '感叹词';
    if (/(a|ea|e|i|î)$/.test(romanian) && category.includes('动')) return '动词 · 变位待补充';
    return '名词 · 复数待补充';
  }

  function getGrammarInfo(word) {
    const taxonomy = global.RomanianVocabTaxonomy;
    if (taxonomy?.formatGrammarInfo) return taxonomy.formatGrammarInfo(word);
    return String(word?.grammar_note || word?.grammar || word?.forms || word?.hint || '').trim() || inferGrammarInfo(word);
  }

  global.RomanianVocabText = Object.freeze({
    isRoVowel,
    getVowelGroups,
    autoStressToken,
    autoStressWord,
    getStressDisplay,
    normalizeStressText,
    lowerRo,
    stressToHtml,
    inferGrammarInfo,
    getGrammarInfo
  });
})(typeof window !== 'undefined' ? window : globalThis);
