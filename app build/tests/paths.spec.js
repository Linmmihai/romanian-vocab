const {test,expect}=require('@playwright/test');
async function enter(page) {
  await page.goto('/');
  await page.getByRole('button',{name:'离线使用本机词库'}).click();
  await expect(page.locator('#fc-zh')).not.toHaveText('');
}
async function change(page,value) {
  const course='path_'+value.toLowerCase();
  await page.click('#course-switch');
  await page.locator('dialog [data-course="'+course+'"]').click();
  await expect(page.locator('#course-switch')).toHaveAttribute('data-course',course);
}

test('C1 商务一步进入，按场景练习并在换课时重置查词范围',async({page})=>{
  await page.setViewportSize({width:375,height:667});
  await enter(page);
  await expect(page.locator('#quick-business')).toBeInViewport();
  await page.click('#quick-business');
  await expect(page.locator('#course-name')).toHaveText('C1 · 商务沟通');
  await expect(page.locator('#quick-business')).toBeHidden();
  await expect(page.locator('#page-flash select:visible')).toHaveCount(0);
  await page.click('.nav-tab[data-page=list]');
  await expect(page.locator('#list-summary')).toContainText('找到 200 个');
  await expect(page.locator('#list-topic-filter')).toBeHidden();
  await page.click('#filter-caption');
  await expect(page.locator('#list-pos-filter')).toBeHidden();
  await page.getByLabel('按场景筛选').selectOption('主持会议');
  await page.click('#filter-caption');
  await expect(page.locator('#filter-caption')).toContainText('主持会议');
  await expect(page.locator('.word-row')).toHaveCount(10);
  await page.click('#practice-list-matches');
  await expect(page.locator('#path-reveal')).toBeVisible();
  expect(await page.evaluate(()=>qList.map(task=>task.word.grammar_data.scene))).toEqual(Array(10).fill('主持会议'));
  await page.getByRole('button',{name:'结束本轮'}).click();
  await page.getByRole('button',{name:'返回词汇'}).click();
  await expect(page.locator('.word-row')).toHaveCount(10);
  await page.check('#list-all');
  await expect(page.locator('#practice-list-matches')).toBeHidden();
  await page.fill('#search-input','tokamak');
  await expect(page.locator('.word-ro').first()).toHaveText('tokamak');
  await page.click('.nav-tab[data-page=flash]');
  await change(page,'A1');
  await page.click('.nav-tab[data-page=list]');
  await expect(page.locator('#list-all')).not.toBeChecked();
  await expect(page.locator('#search-input')).toHaveValue('');
  await expect(page.locator('#list-summary')).toContainText('找到 115 个');
});

test('graded paths constrain new cards, diagnostic, list, options and restore',async({page})=>{
  await enter(page);
  for(const [level,count] of Object.entries({A1:115,A2:109,B1:53,B2:102,C1:1000})) {
    await change(page,level);
    const metrics=await page.evaluate(()=>{
      const scope=getLearningCollectionWords();
      const selected=new Set(scope.map(w=>w.id));
      const queue=todayQueue.map(getWordByRo);
      qExerciseMode='diagnostic';
      const diagnostic=getQuizEligiblePool();
      const matches=renderList();
      return {total:selected.size,active:queue.length,quiz:diagnostic.length,list:matches.length,
        outside:[...queue,...diagnostic,...getQuizAnswerOptions(queue[0],'zh-to-ro'),...matches]
          .filter(w=>!selected.has(w.id)).length};
    });
    expect(metrics).toEqual({total:count,active:30,quiz:count,list:count,outside:0});
  }
  await change(page,'C1_business');
  await expect(page.locator('#s-total')).toHaveText('200');
  await page.locator('#main-card').click();
  const ro=await page.locator('#fc-ro').textContent();
  await page.locator('#mark-known-btn').click();
  await expect(page.locator('#fc-ro')).not.toHaveText(ro);
  await change(page,'A1');
  await change(page,'C1');
  await change(page,'C1_business');
  await expect(page.locator('#s-total')).toHaveText('200');
  await page.reload();
  await expect(page.locator('#course-name')).toHaveText('C1 · 商务沟通');
  await expect(page.locator('#fc-zh')).not.toHaveText('');
  expect(await page.evaluate(ro=>[hasWordProgress(getProgress(ro)),todayQueue.every(ref=>getWordByRo(ref).grammar_data.path==='business')],ro)).toEqual([true,true]);
});

test('answer targets stay above the bottom bar on small touch screens',async({page})=>{
  await enter(page);
  await change(page,'C1');
  for(const [width,height] of [[390,844],[320,568],[375,667]]) {
    await page.setViewportSize({width,height});
    await page.locator('#main-card').click();
    await expect(page.locator('#mark-known-btn')).toBeVisible();
    await expect.poll(()=>page.evaluate(()=>Array.from(document.querySelectorAll('.card-answer-row button')).every(b=>{
      const r=b.getBoundingClientRect();
      return r.bottom<=document.querySelector('.nav-tabs').getBoundingClientRect().top+1 &&
        r.top>=0 && document.elementFromPoint(r.x+r.width/2,r.y+r.height/2)===b;
    }))).toBe(true);
    await page.locator('#main-card').click();
  }
});

test('four expression modes score separate evidence, including hinted recall',async({page})=>{
  await enter(page);
  await change(page,'C1');
  await page.locator('#start-practice').click();
  await page.click('#path-hint');
  await page.click('#path-reveal');
  await page.click('#path-ok');
  await expect(page.locator('#qnxt')).toBeVisible();
  expect(await page.evaluate(()=>qRoundResults[0].points)).toBe(0.5);
  for (const mode of ['gap','register','rewrite']) {
    await page.evaluate(mode=>configureQuiz({mode,size:1},{start:true}),mode);
    if(mode==='gap') {
      await page.fill('#gap-input',await page.evaluate(()=>qList[0].answer));
      await page.click('#gap-form button');
    } else if(mode==='register') {
      await page.getByRole('button',{name:await page.evaluate(()=>qList[0].answer),exact:true}).click();
    } else {
      await page.click('#path-reveal');
      await page.click('#path-ok');
    }
    await expect(page.locator('#qnxt')).toBeVisible();
    expect(await page.evaluate(()=>qRoundResults[0].points)).toBe(1);
    await page.click('#qnxt');
    await expect(page.locator('.result-score')).toHaveText('100%');
  }
  await page.click('.nav-tab[data-page=stats]');
  await expect(page.locator('#path-feedback')).toContainText('用过提示 1 条');
  expect(await page.evaluate(()=>Object.values(apiReadLearningEvidence(currentUser.id)).flatMap(r=>r.evidence.events.map(e=>e.exerciseType)).sort())).toEqual(['gap','register','rewrite','scenario']);
});

test('all themed C1 books have distinct cards, contrasting registers and rewrites',async({page})=>{
  await enter(page);
  const result=await page.evaluate(()=>{
    const books=LEARNING_COLLECTIONS.filter(x=>x.value.startsWith('path_c1_'));
    const words=books.map(c=>W.filter(w=>wordMatchesLearningCollection(w,c.value)));
    return [words.map(s=>s.length),new Set(words.flat().map(w=>w.id)).size,
      words.every(s=>['gap','scenario','register','rewrite'].every(mode=>pathExercises(s,mode).length>0))];
  });
  expect(result).toEqual([[200,150,200,150,100,150,50],1000,true]);
});

test('one account recovers its selection on another device, without sharing offline preferences',async({page})=>{
  await enter(page);
  const result=await page.evaluate(async()=>{
    const localUser=currentUser;
    const original=sb.from;
    const settings=new Map();
    try {
      localStorage.removeItem('offline-mode');
      currentUser={id:'path-test'};
      sb.from=name=>{
        if(name!=='study_preferences')throw new Error('unexpected table');
        let id;
        return {select(){return this;},eq(_,value){id=value;return this;},
          maybeSingle(){return Promise.resolve({data:settings.get(id) || null});},
          upsert(values){settings.set(values.user_id,values);id=values.user_id;return this;},
          single(){return this.maybeSingle();}};
      };
      await apiStoreStudyPreferences(currentUser.id,{collection_id:'path_c1_deal',practice:'rewrite',new_limit:14});
      if(apiReadPendingPreferences(currentUser.id))throw new Error('pending');
      const row=await apiReadStudyPreferences(currentUser.id);
      restorePathSettings(row);
      return [learningCollectionId,dailyNewLimit,pathPractice,await apiReadStudyPreferences('different')];
    }finally {
      currentUser=localUser;
      localStorage.setItem('offline-mode','1');
      sb.from=original;
    }
  });
  expect(result).toEqual(['path_c1_deal',14,'rewrite',null]);
});

test('商务卡片逐句显示用法，翻面保留原答案，换课清空提示',async({page})=>{
  await enter(page);
  await page.click('#quick-business');
  for (const [width,height] of [[320,568],[375,667],[1440,900]]) {
    await page.setViewportSize({width,height});
    const result=await page.evaluate(()=>{
      const cards=getLearningCollectionWords();
      const notes=new Set();
      const overflow=[];
      const face=document.querySelector('#main-card .card-face');
      for(const w of cards) {
        renderCardFront(w);
        face.querySelector('details').open=true;
        const note=face.querySelector('.usage-note')?.textContent;
        if(note && !note.includes(w.ro)) notes.add(note);
        if(face.scrollWidth>face.clientWidth+1 || face.scrollHeight>face.clientHeight+1) overflow.push(w.id);
      }
      flashOverrideRo=cards.find(w=>w.id===8948).ro;
      renderCard();
      return {count:notes.size,overflow};
    });
    expect(result).toEqual({count:200,overflow:[]});
  }
  await expect(page.locator('#fc-front-example')).toContainText('cu albastru');
  await expect(page.locator('#fc-front-example .usage-note')).toBeHidden();
  await page.click('#fc-front-example summary');
  await expect(page.locator('#fc-front-example .usage-note')).toBeVisible();
  await expect(page.locator('#main-card')).toHaveAttribute('aria-expanded','false');
  await page.click('#fc-zh');
  await expect(page.locator('#main-card')).toHaveAttribute('aria-expanded','true');
  await expect(page.locator('#fc-ro')).toHaveText('Am marcat modificările cu roșu.');
  await change(page,'A1');
  await expect(page.locator('#fc-front-example')).not.toContainText('cu albastru');
  await expect(page.locator('#fc-front-example .usage-note')).toBeHidden();
});

test('词卡提示与当前词形对齐，旧句仍能定位原学习记录',async({page})=>{
  await enter(page);
  const result=await page.evaluate(()=>{
    const errors=[];
    for(const w of W) {
      const g=w.grammar_data;
      renderFrontExampleRecall('fc-front-example',w,g.path ? null : getSyncExampleSentence(w));
      const el=document.getElementById('fc-front-example');
      if (g.path) {
        if (el.querySelector('.usage-note')?.textContent!==g.usage_note) errors.push(w.id);
      } else {
        const example=getSyncExampleSentence(w);
        if (!example?.focus || !exampleHtml(example).includes('<mark>'+escapeHtml(example.focus)+'</mark>')) errors.push(w.id);
      }
      if (el.querySelector('details[open]')) errors.push(w.id);
    }
    const corrected=getWordByRo('A ieșit la apă.');
    return [W.length,errors,corrected?.id,corrected?.ro];
  });
  expect(result).toEqual([6109,[],9304,'A intrat la apă.']);
  await page.evaluate(()=>{ flashOverrideRo='absolut'; renderCard(); });
  await page.locator('#fc-front-example summary').press('Enter');
  await expect(page.locator('#fc-front-example .usage-note')).toContainText('garanție ____');
  await page.click('#fc-zh');
  await expect(page.locator('#fc-example mark')).toHaveText('absolută');
});

test('需加强卡片在情景句和普通词之间切换时重置提示与例句',async({page})=>{
  await page.setViewportSize({width:375,height:667});
  await enter(page);
  await page.evaluate(()=>{
    switchPage('wrongbook');
    wbList=[getWordByRo('A intrat la apă.'),getWordByRo('absolut')];
    wbIdx=0;
    renderWrongbookCard();
  });
  await page.click('#wb-front-example summary');
  await expect(page.locator('#wb-front-example .usage-note')).toBeVisible();
  await page.click('#wb-zh');
  await expect(page.locator('#wb-ipa mark')).toHaveText('intrat la apă');
  await page.evaluate(()=>{wbIdx=1;renderWrongbookCard()});
  await expect(page.locator('#wb-front-example .usage-note')).toBeHidden();
  await expect(page.locator('#wb-phint')).not.toContainText('缩水');
  await expect(page.locator('#wb-example mark')).toHaveText('absolută');
});
