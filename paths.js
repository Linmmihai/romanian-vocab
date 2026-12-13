// Practice units are contextual sentences. Their path is a task level, not
// a certification of the CEFR level or the stress of each component word.
function expandSituations(rows) {
  return rows.map(([id,path,scene,ro,zh],i) => {
    const topic = ['business','deal'].includes(path) ? 'work_management'
      : ['logic','tone','social'].includes(path) ? 'people_society' : 'daily_life';
    return {id,ro,zh,cat:topic,topic,part_of_speech:'expression',unit_type:'sentence_pattern',
      grammar_data:{path,scene,sequence:i+1,part_of_speech:'expression'},
      level:path==='a1'?'A1':'C1',cefr:path==='a1'?'A1':null,
      difficulty:path==='a1'?'beginner':'advanced',source:'situations_20261212',
      learning_track:'scenario_phrasebook',content_status:'active',naturalness_status:'revised',
      verification_status:'imported',stress_status:'needs_review'};
  });
}

const PATH_MODES = {scenario:'情景表达',gap:'搭配填空',register:'语气辨析',rewrite:'表达改写'};
const PATH_MODE_NOTES = {
  scenario:'先说出完整表达，再对照参考答案自评。提示后的回忆会单独标记。',
  gap:'结合上下文补出原句中缺少的词。只按本句拼写核对。',
  register:'两句意思相近。根据交谈对象和沟通目的，选出语气更贴切的一句。',
  rewrite:'根据语境调整原话的分寸。允许不同说法，对照参考后自评。'
};
let pathPractice = 'smart';
function restorePathSettings(row) {
  pathPractice = Object.hasOwn(PATH_MODES,row?.practice) ? row.practice : 'smart';
  if (row && normalizeLearningCollection(row.collection_id) === row.collection_id) {
    writeLearningCollection(row.collection_id);
    writeDailyNewLimit(row.new_limit);
  }
  qExerciseMode = learningCollectionId.startsWith('path_') ? preferredPathMode() : 'diagnostic';
  retryPathSettings();
}

function retryPathSettings() {
  if (currentUser?.id && !isOfflineMode() && apiReadPendingPreferences(currentUser.id)) savePathSettings();
}

async function savePathSettings() {
  const user = currentUser.id;
  const message = await apiStoreStudyPreferences(user,{
    collection_id:learningCollectionId, new_limit:dailyNewLimit, practice:pathPractice
  });
  if (user === currentUser?.id) setText('path-pref-note',message);
}
function setPathPractice(value) {
  pathPractice = value;
  savePathSettings();
  displayPath();
}
function openCoursePicker() {
  const dialog = document.getElementById('learning-collection-select');
  const options = document.getElementById('course-options');
  const advanced = LEARNING_COLLECTIONS.filter(c => c.value.startsWith('path_c1_'));
  advanced.push(LEARNING_COLLECTIONS.find(c => c.value === 'path_c1'));
  const otherLevels = LEARNING_COLLECTIONS.filter(c => /^path_[ab]/.test(c.value));
  const library = LEARNING_COLLECTIONS.filter(c => !c.value.startsWith('path_'));
  const hints = {
    path_c1_business: '会议、邮件、客户跟进', path_c1_deal: '议价、让步、拒绝',
    path_c1_daily: '邀约、购物、临时变动', path_c1_logic: '澄清、论证、转折',
    path_c1_social: '安慰、道歉、设立界限', path_c1_verb: '常用动词的地道用法',
    path_c1_tone: '正式与熟人间的说法', path_c1: '混合练习以上七类'
  };
  function choices(courses) {
    return `<div class="course-grid">${courses.map(c => {
      const hint = hints[c.value] || (c.value.startsWith('path_') ? '' : c.description);
      return `<button type="button" class="course-choice" data-course="${c.value}" aria-current="${c.value === learningCollectionId}">
        <strong>${escapeHtml(c.label)}</strong>${hint ? `<small>${escapeHtml(hint)}</small>` : ''}
      </button>`;
    }).join('')}</div>`;
  }
  options.innerHTML = `<section class="course-group">C1 进阶表达${choices(advanced)}</section>
    <section class="course-group">A1 至 B2${choices(otherLevels)}</section>
    <details class="course-group"><summary>新闻、生活与专业词汇</summary>${choices(library)}</details>`;
  options.onclick = event => {
    const button = event.target.closest('[data-course]');
    if (!button) return;
    dialog.close();
    setLearningCollection(button.dataset.course);
  };
  dialog.showModal();
  dialog.scrollTop = 0;
}

function displayPath() {
  const graded = learningCollectionId.startsWith('path_');
  const c1 = learningCollectionId.startsWith('path_c1');
  document.getElementById('path-strip').hidden = false;
  const label = getLearningCollectionLabel(learningCollectionId);
  setText('course-name',label);
  document.getElementById('course-switch').dataset.course = learningCollectionId;
  document.getElementById('quick-business').hidden = learningCollectionId === 'path_c1_business' || (graded && !c1);
  const pref = document.getElementById('path-practice');
  const mode = preferredPathMode();
  pref.value = pathPractice === 'smart' ? 'smart' : mode;
  for (const option of pref.options) option.disabled = ['rewrite','register'].includes(option.value) && !c1;
  const practice = document.getElementById('start-practice');
  practice.hidden = false;
  practice.textContent = (pathPractice==='smart' && graded ? '智能练习' : PATH_MODES[mode]) + ' →';
}

// Interleave contexts while preserving a stable order across reloads.
// Due dates always outrank this new-material score.
function pathPriority(w) {
  const n = Number(w.grammar_data?.sequence);
  if (!n) return 50000 + Number(w.id||0);
  if (n>1000) return n-1000;
  const scene = Math.floor((n-1)/10);
  const round = (n-1)%10;
  return round*100 + (scene*37)%100;
}
function orderPathWords(words) {
  if (!learningCollectionId.startsWith('path_')) return words;
  return words.slice().sort((a,b)=>pathPriority(a)-pathPriority(b));
}

// Each contrast is attached to one specific utterance in the curriculum.
// The second utterance is a valid alternative in another register.
const PATH_CONTRASTS = {
  1:['Joi dimineață e bine pentru tine?','首次约见客户，用条件式和礼貌人称征求意见。'],
  2:['Presupun că nu s-a schimbat nimic.','确认已商定的安排，给对方明确答复的机会。'],
  3:['Fac cum vrei tu.','向初次合作的客户表示愿意配合对方日程。'],
  5:['Hai să ne vedem cu o oră mai devreme.','向外部合作伙伴提议提前一小时，先征求同意。'],
  16:['Acum vorbește colega mea.','主持正式会议时把发言权交给同事。'],
  21:['Stați puțin, acum vorbesc eu.','在讨论中礼貌请求插话。'],
  26:['Te înșeli.','在会上提出异议，避免直接否定对方。'],
  43:['Mersi că te-ai mișcat repede!','在正式邮件里感谢对方及时响应。'],
  45:['Zi-mi dacă a ajuns.','正式来信中请客户确认收悉。'],
  49:['Scuze că răspund așa târziu!','给初次联系的机构正式致歉。'],
  50:['Scrie-mi dacă mai ai întrebări.','商务邮件结尾，向客户表示愿意进一步解释。'],
  112:['Cu ce te ajut?','接待首次来访的客户，使用礼貌人称。'],
  136:['Depinde cât iei.','正式报价时说明价格随订购数量变化。'],
  162:['Ne pare rău că v-am încurcat.','在正式投诉回复中为造成的不便致歉。'],
  202:['Ce aveți de câștigat din asta?','探询对方的核心利益，避免显得在质问动机。'],
  211:['Cereți prea mult.','谈价时委婉表示价格偏高。'],
  241:['Bine, acceptăm.','表示原则性接受，暂不作最终承诺。'],
  242:['Nu spun nimic.','保留意见，同时让对方知道只是暂缓表态。'],
  246:['Nu semnez.','解释你没有签字授权，避免被理解为个人拒绝。'],
  251:['Nu se poate.','面对客户，委婉表示无法满足要求。'],
  252:['Nu vă putem ajuta.','正式书面答复，明确无法满足这项请求。'],
  257:['Acum nu e bine.','委婉表示时机欠妥，保留以后再谈的余地。'],
  270:['Asta e varianta noastră de rezervă.','强调双方可以把这个选项留作备选。'],
  304:['De ce n-ați răspuns?','催办时客观说明至今未收到回复，避免指责。'],
  325:['Am încheiat un acord.','与熟悉的合伙人口头庆祝谈妥，用地道口语。'],
  351:['Ce disponibilitate aveți?','约熟悉的朋友，随口问对方时间是否方便。'],
  353:['Vă rog să mă informați la plecare.','给亲近的朋友发消息，请他出发时说一声。'],
  365:['Vă prezint scuzele mele pentru inconvenient.','给好友临时改约道歉，语气亲近。'],
  379:['Vă sunt îndatorat.','男性对熟人随口说欠个人情。'],
  395:['Voi achita eu contravaloarea consumației.','和朋友聚餐时自然地说这次我请。'],
  521:['Acest serial mi-a captat interesul.','朋友间表示这部连续剧把自己吸引住了。'],
  554:['Nu e chiar așa.','讨论中希望给刚才的说法增加限定。'],
  559:['Merită efortul, fără discuție.','限定为自己的观点，给不同意见留空间。'],
  588:['În fine, mai e și timpul.','正式陈述中引出最后一个同样重要的论点。'],
  619:['E clar că se va răzgândi.','表达可能判断，避免把推测说成定论。'],
  656:['Nu cred o vorbă.','表达尚未完全信服，避免全盘否定。'],
  713:['Nu mai face atâta caz!','安慰朋友，强调事情没那么严重，避免指责他反应过度。'],
  723:['Am vorbit fără să mă gândesc.','跟好友承认自己一时嘴快，用形象的口语。'],
  733:['Ai înțeles totul pe dos.','解释自己想表达的意思，避免把责任推给听者。'],
  741:['Nu te privește.','保护个人隐私，委婉表示不想详谈。'],
  747:['Termină odată!','设定界限，礼貌要求对方不要再坚持。'],
  753:['Verifică imediat!','给朋友提个温和建议，让他核实一下。'],
  774:['Nu mai avem ce discuta.','争论时建议暂停，保留继续讨论的空间。'],
  781:['Vă felicit pentru această realizare.','对好友表示打心底佩服，使用简短的习语。'],
  811:['Da, știu.','以正式语气确认已知悉通知。'],
  837:['Îl voi recomanda.','为熟人向第三方美言几句，选惯用说法。'],
  951:['Verificați!','向陌生客户提出非常客气的核实请求。'],
  952:['Veniți mâine.','请对方明天再来，弱化命令语气。'],
  953:['Așteptați!','礼貌询问对方是否方便等待。'],
  954:['Am o întrebare.','发问之前先征得对方许可。'],
  958:['Stați puțin!','礼貌地请求占用对方一分钟。'],
  960:['Vorbiți mai rar!','礼貌请求对方把语速放慢一点。'],
  961:['Textul trebuie refăcut.','以试探性建议代替直接批评文稿。'],
  962:['Ați uitat ceva.','指出可能有遗漏，避免把责任归给某个人。'],
  964:['Vă grăbiți prea tare.','团队讨论中委婉表示进度太急，包含自己。'],
  967:['Trebuia să vorbim înainte.','表达事先未商量的遗憾，弱化责备。'],
  971:['Stai puțin!','正式讨论时，先为打断对方致歉。'],
  978:['Dacă greșesc, spuneți.','正式发言，邀请对方指正，表达尊重。'],
  982:['Îți trimit ce mi-ai cerut.','给机构正式回函，说明应请求寄送文件。'],
  987:['Da, au ajuns actele.','正式确认收到对方提交的文件。'],
  991:['Vă rog să prezentați pe scurt situația.','和好友聊天，请他长话短说。'],
  995:['Vă rog să mă contactați când aveți timp.','给很熟的朋友留个轻松自然的口信。'],
  1000:['Vă mulțumesc pentru informare.','向朋友随口道谢，感谢对方特意通知。']
};
function pathModel(w) {
  return PATH_CONTRASTS[w.grammar_data?.sequence];
}

function pathGap(word) {
  const tokens = [...word.ro.matchAll(/[\p{L}]+(?:-[\p{L}]+)*/gu)];
  if (tokens.length < 2) return null;
  // Prefer a governing preposition, then a lexical item inside the phrase.
  const item = tokens.find((m,i)=>i && i<tokens.length-1 && /^(de|din|la|în|pe|despre|prin|cu|fără|pentru|asupra|spre|până|dintre)$/.test(m[0]))
    || tokens.slice(1).sort((a,b)=>b[0].length-a[0].length)[0];
  return {word, type:'gap', question:word.ro.slice(0,item.index)+' ____ '+word.ro.slice(item.index+item[0].length),answer:item[0]};
}
function pathExercises(words,mode) {
  return words.flatMap(word=>{
    if (mode==='gap') return pathGap(word) || [];
    if (mode==='scenario') {
      const sample = word.grammar_data?.path ? null : getSyncExampleSentence(word);
      if (!sample?.ro && !word.grammar_data?.path) return [];
      return {word,type:mode,question:sample?.zh || word.zh,answer:sample?.ro || word.ro};
    }
    const model = pathModel(word);
    if (!model) return [];
    return {word,type:mode,question:model[1],answer:word.ro,original:model[0]};
  });
}

function preferredPathMode() {
  const hasContrast = learningCollectionId.startsWith('path_c1');
  if (pathPractice!=='smart') {
    return !hasContrast && ['rewrite','register'].includes(pathPractice) ? 'scenario' : pathPractice;
  }
  return 'scenario';
}

function prioritizeExercises(pool) {
  const history = apiReadLearningEvidence(currentUser.id);
  const last = new Map(Object.values(history).map(r=>[Number(r.wordId),r.evidence?.events?.at(-1)]));
  const rank = ({word,type})=>{
    const e = last.get(word.id);
    if (e?.correct===false || e?.promptMode==='hinted') return 0;
    if (isDueReviewWord(word)) return 1;
    if (e?.exerciseType==='translation' && type==='scenario') return 2;
    if (!e) return 3;
    return 4;
  };
  const sorted = shuffleGroup(pool).map(task=>({task,rank:rank(task)}))
    .sort((a,b)=>a.rank-b.rank).map(x=>x.task);
  if (qPracticeScope!=='smart' || !learningCollectionId.startsWith('path_c1')) return sorted;
  // A 10-item cycle favours practice, reserves two slots for weaknesses and
  // one for register transfer. An empty tier can only draw from this scope.
  const groups = [[],[],[]];
  for (const task of sorted) {
    const tier = rank(task)<=1 ? 1 : pathModel(task.word) ? 2 : 0;
    groups[tier].push(task);
  }
  return mixPathTiers(groups);
}

function mixPathTiers(groups) {
  const offsets=[0,0,0], order=[1,0,0,0,2,1,0,0,0,0];
  const total=groups.reduce((sum,g)=>sum+g.length,0);
  const tasks=[];
  while (tasks.length<total) {
    const tier=[order[tasks.length%10],0,1,2].find(i=>offsets[i]<groups[i].length);
    tasks.push(groups[tier][offsets[tier]++]);
  }
  return tasks;
}

function openPathPractice() {
  if (isQuizInProgress()) { switchPage('quiz'); return; }
  let mode = preferredPathMode();
  const scope = getCurrentScopeWords();
  const available = pathExercises(scope, mode);
  if (!available.length) {
    mode = 'scenario';
    if (!pathExercises(scope,mode).length) { showToast('本课程暂无情景题，可去测验选择其他题型');return; }
  }
  if (pathPractice==='smart') {
    const ids = new Set(scope.map(w=>String(w.id)));
    const recent = Object.values(apiReadLearningEvidence(currentUser.id))
      .filter(r=>ids.has(String(r.wordId))).map(r=>r.evidence?.events?.at(-1)).filter(Boolean)
      .sort((a,b)=>b.at.localeCompare(a.at)).slice(0,12);
    const misses = recent.filter(e=>e.correct===false || e.promptMode==='hinted');
    if (misses.length>=2 && pathExercises(scope,'gap').length) mode='gap';
    else if (recent.filter(e=>e.exerciseType==='scenario' && e.correct).length>=5 &&
      pathExercises(scope,'rewrite').length) mode='rewrite';
  }
  configureQuiz({mode,scope:'smart',size:20,difficulty:'standard'},{navigate:true,start:true});
}
function renderPathExercise(task) {
  const {type,word,question,answer,original}=task;
  const scene = word.grammar_data?.scene || word.grammar_data?.study_group || getTopicLabel(word.topic);
  const label = PATH_MODES[type];
  const area = document.getElementById('quiz-area');
  const transfer = type==='scenario' && transferTask(word);
  const choice = type==='register';
  const gap = type==='gap';
  const tokens=answer.trim().split(/\s+/);
  const hint = (tokens.length===1 ? answer[0] : tokens.slice(0,tokens.length>=6?2:1).join(' '))+'…';
  area.innerHTML=renderQuizHeader()+
    '<div class="quiz-session-tools"><span>'+escapeHtml(scene+' · '+label)+'</span><button class="quiz-exit-btn" onclick="endQuizEarly()">结束本轮</button></div>'+
    '<div class="quiz-q">'+escapeHtml(question)+'</div>'+
    (type==='rewrite'?'<div class="path-answer" lang="ro">'+escapeHtml(original)+'</div>':'')+
    '<div class="quiz-sub">'+escapeHtml(gap?word.zh+' · 补全原句，注意变音符号':PATH_MODE_NOTES[type])+'</div>'+
    (transfer?'<div class="path-transfer">延伸表达 · '+escapeHtml(transfer)+'</div>':'')+
    (choice?'<div class="opts">'+shuffleGroup([original,answer]).map(s=>renderExerciseAnswerButton(s,escapeHtml(s))).join('')+'</div>'
      :gap?'<form id="gap-form" class="path-actions"><input id="gap-input" lang="ro" autocomplete="off" aria-label="补全原句" placeholder="输入缺少的词" required><button class="btn-primary">核对</button></form>'
      :'<div id="path-cue" lang="ro"></div><div class="path-actions" id="path-first"><button class="btn-secondary" id="path-hint">给个提示</button><button class="btn-primary" id="path-reveal">查看参考说法</button></div>'+
        '<div hidden id="path-model" class="path-answer"><strong lang="ro">'+escapeHtml(answer)+'</strong>'+escapeHtml(word.zh)+
        (pathModel(word)?'<br>'+escapeHtml(pathModel(word)[1]):'')+
        '<div class="path-actions"><button class="btn-secondary" id="path-retry">还需练习</button><button class="btn-primary" id="path-ok">能说出来</button></div></div>')+
    '<div class="quiz-fb" id="qfb" role="status"></div><button class="next-btn" id="qnxt" style="display:none" onclick="nextQ()">下一题 →</button>';
  if (choice) return;
  const fb=document.getElementById('qfb');
  if (gap) {
    document.getElementById('gap-form').onsubmit=e=>{
      e.preventDefault();
      const input=document.getElementById('gap-input');
      if(qAnswerLocked || !input.value.trim())return;
      const norm=window.RomanianVocabQuizEngine.normalizeRomanianAnswer;
      const ok=norm(input.value)===norm(answer);
      input.disabled=true;
      e.target.querySelector('button').disabled=true;
      fb.textContent=(ok?'正确 · ':'原句用 '+answer+' · ')+word.ro;
      recordQuizAnswer(word,type,{exact:ok,points:Number(ok),promptMode:'cloze'});
    };
    return;
  }
  let hinted=false;
  document.getElementById('path-hint').onclick=e=>{
    hinted=true;
    setText('path-cue',hint);
    e.target.hidden=true;
  };
  document.getElementById('path-reveal').onclick=()=>{
    document.getElementById('path-first').style.display='none';
    document.getElementById('path-model').hidden=false;
  };
  function grade(ok) {
    if(qAnswerLocked)return;
    area.querySelector('#path-model .path-actions').style.display='none';
    fb.textContent=ok ? (hinted?'提示后说出 · 半分':'独立说出 · 自评') : '已记录为需要加强';
    recordQuizAnswer(word,type,{exact:ok&&!hinted,points:ok?(hinted?0.5:1):0,
      promptMode:hinted?'hinted':'independent'});
  }
  document.getElementById('path-retry').onclick=()=>grade(false);
  document.getElementById('path-ok').onclick=()=>grade(true);
}

function renderPathStats(events) {
  const box=document.getElementById('path-feedback');
  const latest=new Map();
  const misses=new Map();
  const domains=new Map();
  const byId=new Map(W.map(w=>[String(w.id),w]));
  let week=0,retained=0;
  const first=new Map(),checked=new Set();
  for(const e of events.slice().sort((a,b)=>a.at.localeCompare(b.at))) {
    const w=byId.get(String(e.wordId));
    if(!w)continue;
    if(e.exerciseType==='gap') {
      if (e.correct) misses.delete(w.ro);
      else misses.set(w.ro,(misses.get(w.ro)||0)+1);
    }
    if(!['scenario','rewrite','activeRecall'].includes(e.exerciseType))continue;
    const id=String(w.id);
    const day=Date.parse(e.at);
    if(first.has(id)&&!checked.has(id)&&day-first.get(id)>=7*86400000) {
      checked.add(id); week++; if(e.correct && e.promptMode!=='hinted')retained++;
    }
    if(!first.has(id)&&e.correct)first.set(id,day);
    latest.set(id,e);
    const d=w.grammar_data?.path;
    if(d) {
      const key=d==='a1'?'生活入门':RomanianVocabTaxonomy.PATHS['path_c1_'+d]?.split(' · ')[1];
      if(!domains.has(key))domains.set(key,[0,0]);
      const counts=domains.get(key);
      counts[0]+=Number(!!e.correct);counts[1]++;
    }
  }
  if(!learningCollectionId.startsWith('path_')&&!misses.size&&!events.some(e=>PATH_MODES[e.exerciseType])){box.textContent='';return;}
  const values=[...latest.values()];
  const common=[...misses].sort((a,b)=>b[1]-a[1]).slice(0,3);
  const lines=['近 30 天 · 每条取最近一次表达自评',
    '独立说出 '+values.filter(e=>e.correct).length+' 条 · 用过提示 '+values.filter(e=>e.promptMode==='hinted').length+' 条',
    week?'间隔至少 7 天首次再练，独立说出 '+retained+' / '+week+' 条':'尚无间隔 7 天的复测样本',
    ...[...domains].map(([name,[n,total]])=>name+' · 独立说出 '+n+' / '+total+' 次'),
    ...common.map(([ro,n])=>'填空待加强 × '+n+' · '+ro)];
  box.innerHTML=lines.map(escapeHtml).join('<br>');
  const missesCount = values.filter(e=>!e.correct).length;
  const mode = !values.length?'scenario':common.length || missesCount>values.length/3?'gap':
    learningCollectionId.startsWith('path_c1')&&values.length>=5?'rewrite':'scenario';
  const button=document.createElement('button');
  button.className='btn-sm';
  button.textContent='建议练习 · '+PATH_MODES[mode];
  button.onclick=()=>{
    if (isQuizInProgress()) {switchPage('quiz');return;}
    if (!pathExercises(getCurrentScopeWords(),mode).length) {openPathPractice();return;}
    configureQuiz({mode,scope:'smart',size:20,difficulty:'standard'},{navigate:true,start:true});
  };
  box.append(document.createElement('br'),button);
}

// Transfer tasks are deliberately open-ended. Score the communicative goal
// and not a literal match with the reference sentence.
const TRANSFER = {
  预约洽谈:'说明自己哪天方便，同时给对方留出另选时间的余地。',
  主持会议:'让下一位与会者知道现在轮到谁、接下来谈什么。',
  讨论分歧:'先承认对方说得有道理的部分，再提出不同看法。',
  会后跟进:'补充下一步由谁负责、何时回复，避免含糊承诺。',
  邮件往来:'把这句话放进给客户的简短邮件，保持称呼和语气一致。',
  文件修订:'指出需要采用哪一版，以及上一版如何处理。',
  推进项目:'区分已经完成的事项和仍需确认的安排。',
  任务分工:'再明确一项责任边界，让同事知道谁做决定。',
  交付期限:'再给出一个能兑现的时间点，说明它的前提。',
  资源预算:'说明这一变动对另外一项开支有什么影响。',
  数据汇报:'加上比较基准，避免把短期波动说成长期趋势。',
  客户接洽:'用开放式问题请对方进一步说明需求。',
  产品演示:'从客户的使用场景出发，举一个具体例子。',
  供应商询价:'进一步确认报价是否含税或含运费。',
  订单处理:'补充订单细节，请对方复核。',
  财务核对:'客观说明账面差异，避免暗示对方有过错。',
  处理投诉:'先回应对方的不便，再提出可执行的下一步。',
  招聘面谈:'用一个具体经历展开，区分个人贡献和团队成果。',
  工作交接:'补充一项待办和一位联系人。',
  视频会议:'让对方知道如何继续刚才中断的讨论。',
  探明意向:'补一句追问，区分对方的偏好和硬性条件。',
  议价:'给出一个依据，再把话题引向可调整的条件。',
  提出条件:'指出条件不满足时的替代安排。',
  让步交换:'说清楚让步对应的交换条件。',
  暂缓承诺:'补充说明谁来确认以及何时能给准信。',
  礼貌拒绝:'简短说明理由，保留未来合作的可能。',
  替代方案:'比较备选方案与原方案的一个具体差异。',
  风险分担:'补充风险触发的条件及双方各自的责任。',
  合同措辞:'把口头约定改成一句不含歧义的书面表述。',
  权责边界:'指出什么情况下需获得另一方同意。',
  催促履约:'给出明确的回复期限，保持克制。',
  打破僵局:'找出仍有共识的一点，并提议下一步。',
  达成共识:'区分已经谈妥的条件和尚未确定的细节。',
  续约退出:'补充说明现有承诺将如何处理。',
  代理合作:'追问一项可衡量的合作条件。',
  约朋友:'补充一个时间选择，让朋友无需特意迁就你。',
  临时变化:'说明变化，给对方一个重新安排的选择。',
  顺路帮忙:'说明是否顺路，给对方留出拒绝的余地。',
  做客:'换成第一次去长辈家做客时的说法。',
  聚餐结账:'换成与不熟悉的同事一起吃饭时的说法。',
  购物退换:'再说明一个具体需求并请店员给出替代方案。',
  租房看房:'向中介追问一项未说清的条件。',
  家务维修:'说明从何时开始、在什么情况下出现问题。',
  邻里沟通:'在不指责邻居的前提下商量一个解决办法。',
  通勤路况:'向等你的人解释这对到达时间的影响。',
  出行安排:'再询问一个备选班次或住宿方案。',
  办事排队:'向工作人员确认下一步需要做什么。',
  电话联系:'加一句安排回电或结束通话的话。',
  聊近况:'自然地把话题转回对方身上。',
  休息状态:'向同事说明自己的状态，同时提出一个小调整。',
  时间管理:'补充你打算优先处理的事和原因。',
  聊天气:'顺势提出调整今天的计划。',
  兴趣喜好:'比较过去和现在的偏好，并说明变化原因。',
  讲述偶遇:'用过去时补上一句当时发生的意外细节。',
  适应新生活:'补充一个刚来时和现在的对比。',
  表达理解:'接一句开放式提问，避免急着给建议。',
  安慰鼓励:'先承认对方的感受，再用自己的话表示支持。',
  道歉补救:'具体说明下一次你会怎样处理。',
  消除误会:'区分自己的本意和对方听到的意思。',
  设立界限:'把同一条界限分别说给朋友和同事听。',
  委婉相劝:'补上一句，把决定权留给对方。',
  表达不满:'指出具体行为和影响，避免评价对方的人品。',
  缓和争执:'建议双方什么时候重新讨论。',
  赞赏感谢:'说明对方做的哪件小事帮到了你。',
  替人着想:'给对方一个无需解释就可以拒绝的选项。'
};
function transferTask(w) {
  const {path,scene}=w.grammar_data || {};
  if (!path || path==='a1') return '';
  if (path==='verb') return '保留这个动词搭配，换一个人称或时态讲自己的经历。';
  if (path==='tone') return scene==='熟人间的说法'?'把同样的意思改写给初次联系的客户。':'把同样的意思说给熟悉的朋友听。';
  if (path==='logic') return '用这个表达讨论远程办公，补充一个理由或反例。';
  return TRANSFER[scene] || '';
}
