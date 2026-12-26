(() => {
  'use strict';
  const $ = id => document.getElementById(id);
  const coupons = [
    ['专属陪玩券', '凭券召唤本搭子一局：你带飞，我负责抗伤、喊666'],
    ['背锅券', '连败时使用，本券承包甩锅服务：陪你吐槽系统一分钟哈哈，绝不把锅甩给天才少女'],
    ['快乐补给券', '凭券兑换一杯奶茶/热饮'],
    ['搞笑券', '谢谢参与哈哈哈（如果抽到还可以找我换惊喜）'],
    ['好奇券', '凭券解锁一个关于我的小档案']
  ];
  const dialog = $('gift'), choices = $('giftChoices'), card = $('giftCoupon');
  const status = $('giftStatus'), sky = $('giftSky'), ctx = sky.getContext('2d');
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  const dbName = 'westlake-2027-gift';
  let stored, channel, session = 0, started = 0;

  // All tabs share a single ticket. Check and insert in the SAME transaction,
  // then wait for the commit before starting the reveal. Never redraw on error.
  function ticket(draw = false) {
    return new Promise((resolve, reject) => {
      const request = indexedDB.open(dbName, 1);
      request.onupgradeneeded = () => request.result.createObjectStore('tickets');
      request.onerror = () => reject(request.error);
      request.onsuccess = () => {
        const db = request.result;
        const tx = db.transaction('tickets', draw ? 'readwrite' : 'readonly');
        const tickets = tx.objectStore('tickets');
        let index, fresh = false;
        const read = tickets.get('2027');
        read.onsuccess = () => {
          index = read.result;
          if (draw && index === undefined) {
            const random = new Uint8Array(1);
            do { crypto.getRandomValues(random); } while (random[0] === 255);
            index = random[0] % coupons.length;
            tickets.add(index, '2027');
            fresh = true;
          }
          if (index !== undefined && (!Number.isInteger(index) || !coupons[index])) tx.abort();
        };
        tx.oncomplete = () => { db.close(); resolve({index, fresh}); };
        tx.onabort = () => { db.close(); reject(tx.error); };
      };
    });
  }

  const seal = `<symbol id="pawSeal" viewBox="0 0 34 34">
    <g fill="currentColor" stroke="none">
      <ellipse cx="12" cy="8.4" rx="3.25" ry="4.9" transform="rotate(-12 12 8)"/>
      <ellipse cx="22" cy="8.4" rx="3.25" ry="4.9" transform="rotate(12 22 8)"/>
      <ellipse cx="5.5" cy="16" rx="3.1" ry="4.2" transform="rotate(-25 5.5 16)"/>
      <ellipse cx="28.5" cy="16" rx="3.1" ry="4.2" transform="rotate(25 28.5 16)"/>
      <path d="M17 15C11 15 3 26 8 29C11 32 14 29 17 29S24 32 27 29C31 25 23 15 17 15Z"/>
    </g>
  </symbol>`;

  // The raised lid and the lower lacquer box have independent pivots.
  document.querySelector('.symbols defs').insertAdjacentHTML('beforeend', seal + `
    <linearGradient id="gbRed" x2=".4" y2="1">
      <stop stop-color="#6d141a"/><stop offset=".28" stop-color="#c8341f"/><stop offset=".66" stop-color="#a01f1a"/><stop offset="1" stop-color="#5b1317"/>
    </linearGradient>
    <linearGradient id="gbGold" x1=".1" x2=".92" y2=".6">
      <stop stop-color="#df8b35"/><stop offset=".18" stop-color="#ffe6a6"/><stop offset=".43" stop-color="#d38736"/><stop offset=".74" stop-color="#fff1ac"/><stop offset="1" stop-color="#b26525"/>
    </linearGradient>
    <linearGradient id="gbSilk" x1=".1" x2=".8" y2=".8">
      <stop stop-color="#ffb865"/><stop offset=".32" stop-color="#f04e2b"/><stop offset=".76" stop-color="#a32418"/><stop offset="1" stop-color="#76181c"/>
    </linearGradient>
    <pattern id="gbWaves" width="30" height="15" patternUnits="userSpaceOnUse">
      <path d="M-15 15A15 15 0 0 1 15 15A15 15 0 0 1 45 15M-10 15A10 10 0 0 1 10 15M20 15A10 10 0 0 1 40 15M-5 15A5 5 0 0 1 5 15M25 15A5 5 0 0 1 35 15" fill="none" stroke="#ffbc62" stroke-width="1.3"/>
    </pattern>
    <symbol id="gbBase" viewBox="0 0 200 200">
      <path d="M22 91 100 68 178 91V156L100 186 22 156Z" fill="#51121b" stroke="#f5a140" stroke-width="2"/>
      <path d="M22 91 100 117V186L22 156Z" fill="url(#gbRed)"/>
      <path d="M100 117 178 91V156L100 186Z" fill="url(#gbRed)" opacity=".58"/>
      <path d="M22 91 100 117 178 91V156L100 186 22 156Z" fill="url(#gbWaves)" opacity=".31"/>
      <path d="M22 149 100 178 178 149M100 117V185M22 156 100 186 178 156M22 93 100 119 178 93Z" fill="none" stroke="url(#gbGold)" stroke-width="2.5"/>
      <path fill="url(#gbGold)" d="M48 102 70 106V174L48 166ZM130 106 152 102V166L130 174Z"/>
      <path fill="#b35420" opacity=".52" d="M52 102 66 107V171L52 166ZM134 107 148 102V166L134 171Z"/>
    </symbol>
    <symbol id="gbLid" viewBox="0 0 200 200">
      <path d="M13 70 100 42 187 70V95L100 125 13 95Z" fill="url(#gbRed)" stroke="url(#gbGold)" stroke-width="2"/>
      <path d="M13 70 100 42 187 70 100 101Z" fill="url(#gbSilk)" stroke="url(#gbGold)" stroke-width="2"/>
      <path d="M13 88 100 118 187 88M100 101V125" fill="none" stroke="#ef983e" stroke-width="2"/>
      <path fill="url(#gbGold)" d="M45 82V106L68 114V90L155 60 131 52ZM155 82V106L132 114V90L45 60 69 52Z"/>
      <path fill="url(#gbRed)" stroke="#ffbc57" stroke-width="2.4" d="M100 71Q37 69 45 40Q51 22 78 51ZM100 71Q163 69 155 40Q149 22 122 51Z"/>
      <path fill="url(#gbGold)" stroke="#ffdda1" stroke-width="1.5" d="M100 71C76 29 56 26 45 40Q53 12 71 22C93 31 95 54 100 71ZM100 71C124 29 144 26 155 40Q147 12 129 22C107 31 105 54 100 71Z"/>
      <ellipse cx="100" cy="65" rx="12" ry="10" fill="url(#gbSilk)" stroke="#ffd57b" stroke-width="2"/>
      <path d="M100 74V106" stroke="#ffb744" stroke-width="2.5"/>
      <circle cx="100" cy="119" r="21" stroke="url(#gbGold)" stroke-width="4" fill="#89201a"/>
      <use href="#pawSeal" x="85" y="104" width="30" height="30" style="color:#ffdc88"/>
    </symbol>`);

  const ordinals = ['一','二','三','四','五'];
  const boxes = coupons.map((_, i) => {
    const box = document.createElement('button');
    box.className = 'giftBox';
    box.style.setProperty('--i', i);
    box.setAttribute('aria-label', '抽取第' + ordinals[i] + '只礼盒');
    box.innerHTML = `<span class="giftFloat" aria-hidden="true">
      <svg viewBox="0 0 200 200"><use href="#gbBase"/></svg>
      <span class="giftBeam"></span>
      <svg class="giftLid" viewBox="0 0 200 200"><use href="#gbLid"/></svg>
    </span>`;
    box.addEventListener('click', () => choose(box));
    choices.append(box);
    return box;
  });

  function remember(index) {
    stored = index;
    $('giftOpen').querySelector('span').textContent = '查看我的礼券';
    $('myGift').hidden = false;
    $('touch').hidden = true;
  }

  function phase(value, text = '') {
    dialog.dataset.phase = value;
    status.textContent = text;
    choices.inert = value !== 'pick';
    $('giftIntro').setAttribute('aria-hidden', String(value !== 'pick'));
    dialog.setAttribute('aria-busy', String(value === 'opening' || value === 'committing'));
  }
  function showCoupon(reveal = false) {
    const [name, copy] = coupons[stored];
    $('giftTitle').textContent = name;
    // Break after a complete thought; keep the coupon's exact text intact.
    const lines = copy.replace('：', '：\n').replace('哈哈，', '哈哈，\n').replace('（', '\n（').split('\n');
    $('giftWords').replaceChildren(...lines.map(line => {
      const text = document.createElement('span');
      text.textContent = line;
      return text;
    }));
    card.hidden = false;
    phase(reveal ? 'reveal' : 'won');
    card.setAttribute('aria-live', 'polite');
    $('giftClose').setAttribute('aria-label', '收起礼券');
  }
  function unavailable() {
    phase('error', '浏览器暂时无法保存礼券，请允许网站存储后再打开。');
  }
  function displayOtherTab() {
    ticket().then(({index}) => {
      if (index === undefined) return;
      remember(index);
      if (dialog.open && dialog.dataset.phase === 'pick') showCoupon();
    }).catch(() => {}); // Explain unavailable storage when the gift is opened.
  }
  if ('BroadcastChannel' in window) {
    channel = new BroadcastChannel(dbName);
    channel.onmessage = displayOtherTab;
  }
  window.addEventListener('pageshow', displayOtherTab);
  document.addEventListener('visibilitychange', () => {
    if (!document.hidden && stored === undefined) displayOtherTab();
  });

  async function openGift() {
    if (dialog.open) return;
    const id = ++session;
    started = 0;
    card.hidden = true;
    $('giftClose').setAttribute('aria-label', '收起盲盒');
    boxes.forEach(box => box.classList.remove('chosen'));
    phase('reading', '正在取出纪念票…');
    dialog.showModal();
    paint(id);
    if (stored !== undefined) { showCoupon(); return; }
    try {
      const {index} = await ticket();
      if (index !== undefined) remember(index);
      if (id !== session || !dialog.open) return;
      if (stored !== undefined) showCoupon();
      else {
        phase('pick', '点一只礼盒 · 只能抽一次');
        boxes[0].focus({preventScroll:true});
      }
    } catch { if (id === session) unavailable(); }
  }

  async function choose(box) {
    if (dialog.dataset.phase !== 'pick') return;
    const id = session;
    phase('committing', '正在收好你的礼券…');
    $('giftClose').focus({preventScroll:true});
    try {
      const {index, fresh} = await ticket(true);
      remember(index);
      if (fresh) channel?.postMessage('claimed');
      if (id !== session || !dialog.open) return;
      if (!fresh) { showCoupon(); return; }
      box.classList.add('chosen');
      started = performance.now();
      phase('opening', '小猫正在拆开你的礼盒…');
      const pause = ms => new Promise(resolve => setTimeout(resolve, ms));
      await pause(reduced.matches ? 680 : 1470);
      if (id !== session || !dialog.open) return;
      phase('lit', '一张礼券，从月光里寄来');
      await pause(reduced.matches ? 650 : 1000);
      if (id === session && dialog.open) showCoupon(true);
    } catch { if (id === session) unavailable(); }
  }

  $('giftOpen').onclick = $('myGift').onclick = openGift;
  $('giftClose').onclick = () => dialog.close();
  dialog.addEventListener('close', () => { if (!dialog.open) ++session; });
  // Keep automatic live starts and the host's synchronized replay in charge.
  new MutationObserver(() => {
    if (dialog.open && document.body.classList.contains('play') && $('credits').hidden) dialog.close();
  }).observe(document.body, {attributeFilter:['class']});
  $('modal').addEventListener('close', () => { if (dialog.open) dialog.close(); });

  // Night motes and a single gold firework behind the paper ticket.
  const motes = Array.from({length:100}, () =>
    [Math.random(), Math.random(), Math.random(), Math.random()*Math.PI*2]);
  function paint(id) {
    if (!dialog.open || id !== session) return;
    const w = innerWidth, h = innerHeight, ratio = Math.min(1.5, devicePixelRatio || 1);
    if (sky.width !== Math.round(w*ratio) || sky.height !== Math.round(h*ratio)) {
      sky.width = Math.round(w*ratio);
      sky.height = Math.round(h*ratio);
      ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
    }
    ctx.clearRect(0,0,w,h);
    const now = performance.now(), time = reduced.matches ? 0 : now/1000;
    const burst = (now - started - 1510) / 2650;
    ctx.lineCap = 'round';
    for (const [u,v,size,angle] of motes) {
      const x = u*w + 14*Math.sin(angle+time*.52), y = ((v-time*(.01+.017*size))%1+1)%1*h;
      ctx.globalAlpha = .5+.45*Math.sin(angle+time*1.43);
      ctx.fillStyle = '#ffdf91';
      ctx.beginPath();ctx.arc(x,y,.46+size*1.24,0,Math.PI*2);ctx.fill();
      if (!started || reduced.matches || burst<0 || burst>1) continue;
      ctx.globalAlpha=(1-burst)**1.5;
      ctx.strokeStyle = size>.38 ? '#ffdc88' : '#fff8e7';
      ctx.lineWidth = .6+2*v;
      const r = Math.min(w,h)*(.24+size*.48);
      const point = t => [w*.5+Math.cos(angle)*r*(1-(1-t)**4),
        h*(.48+t*t*.35)+Math.sin(angle)*r*(1-(1-t)**4)];
      ctx.beginPath();ctx.moveTo(...point(Math.max(0,burst-.065)));ctx.lineTo(...point(burst));ctx.stroke();
    }
    if (!reduced.matches) requestAnimationFrame(() => paint(id));
  }
})();
