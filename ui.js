/* STANDARD412 Command Center — UI: views, routing, events. */
'use strict';
const UI = { newsCat: 'All', newsQ: '', postStatus: 'All', apTab: 'post', leadStatus: 'All', leadQ: '', notifF: 'All', studio: { type: POST_TYPES[1], news: '', facts: '', attr: '' }, variants: [], running: false };
const $ = (s, r = document) => r.querySelector(s);
const NAV = [['home', '⌂', 'Home'], ['news', '📰', 'News'], ['studio', '✎', 'Studio'], ['approvals', '✓', 'Approve'], ['more', '☰', 'More']];

function route() { const h = (location.hash || '#/home').replace('#/', ''); const [name, q] = h.split('?'); return { name: name || 'home', q: new URLSearchParams(q || '') }; }
const go = h => { location.hash = h; };

function shell() {
  const unread = S.notifs.filter(n => !n.read && !n.archived).length, pend = S.approvals.filter(a => a.status === 'pending').length;
  const r = route().name;
  $('#top').innerHTML = `<div class="in"><div class="logo">STANDARD<b>412</b><small>COMMAND CENTER</small></div>
    <button class="ib" data-a="search" aria-label="Search">⌕</button>
    <button class="ib" data-a="nav" data-to="#/notifications" aria-label="Notifications">🔔${unread ? '<i class="dot"></i>' : ''}</button>
    <button class="ib" data-a="nav" data-to="#/settings" aria-label="Settings">⚙</button></div>`;
  const on = n => (n === r || (n === 'more' && ['more', 'leads', 'analytics', 'agents', 'notifications', 'settings'].includes(r)));
  $('#bot').innerHTML = `<div class="in">${NAV.map(([n, ic, l]) => `<a href="#/${n}" class="${on(n) ? 'on' : ''}"><span class="ic">${ic}</span>${l}${n === 'approvals' && pend ? `<span class="badge">${pend}</span>` : ''}</a>`).join('')}</div>`;
}

function render() {
  const { name, q } = route();
  if (name === 'studio' && q.get('news')) { UI.studio.news = q.get('news'); UI.variants = []; history.replaceState(null, '', '#/studio'); }
  const V = { home, news, studio, approvals, leads, analytics, agents, notifications, settings, more }[name] || home;
  const y = window.scrollY; $('#view').innerHTML = V(); shell();
  if (!UI.keepScroll) window.scrollTo(0, 0); else window.scrollTo(0, y); UI.keepScroll = false;
}
const rr = () => { UI.keepScroll = true; render(); };

/* ---------- small components ---------- */
const empty = (t, s) => `<div class="empty"><b>${t}</b>${s || ''}</div>`;
const vPill = v => `<span class="pill ${v === 'Official' ? 'green' : v === 'Reported' ? 'gold' : v === 'Rumor' ? 'red' : ''}">${esc(v)}</span>`;
const iPill = i => `<span class="pill ${i === 'high' ? 'red' : i === 'med' ? 'amber' : ''}">${i === 'med' ? 'medium' : esc(i)}</span>`;
function newsCard(n, compact) {
  return `<div class="card"><div class="row wrap">${vPill(n.verification)}${iPill(n.importance)}<span class="pill">${esc(n.cat)}</span></div>
  <div class="tt">${esc(n.title)}</div>${!compact && n.summary ? `<div class="mut">${esc(n.summary)}</div>` : ''}
  <div class="meta">${esc(n.source)} · ${ago(n.time)}${n.manual ? ' · manual' : ''}</div>
  <div class="row wrap" style="margin-top:10px">${n.url ? `<a class="btn sm" href="${esc(n.url)}" target="_blank" rel="noopener">Open source ↗</a>` : ''}
  <button class="btn sm pri" data-a="draftFrom" data-id="${n.id}">Draft post</button>${compact ? '' : `<button class="btn sm" data-a="dismissNews" data-id="${n.id}">Dismiss</button>`}</div></div>`;
}
function lineChart(pts, fmt = fmtN) {
  if (pts.length < 2) return empty('Need at least 2 data points', 'Add more daily entries to see the trend.');
  const W = 320, H = 130, p = 24, ys = pts.map(x => x.y), mn = Math.min(...ys), mx = Math.max(...ys), sp = mx - mn || 1;
  const X = i => p + i * (W - 2 * p) / (pts.length - 1), Y = v => H - 22 - (v - mn) / sp * (H - 44);
  const d = pts.map((q, i) => (i ? 'L' : 'M') + X(i).toFixed(1) + ' ' + Y(q.y).toFixed(1)).join(' ');
  return `<svg viewBox="0 0 ${W} ${H}" width="100%" role="img"><path d="${d} L${X(pts.length - 1)} ${H - 22} L${X(0)} ${H - 22}Z" fill="rgba(201,162,39,.12)"/><path d="${d}" fill="none" stroke="#e0bb4a" stroke-width="2.2" stroke-linejoin="round"/>
  <text x="${p}" y="12" fill="#8d8d96" font-size="10">${fmt(mx)}</text><text x="${p}" y="${H - 8}" fill="#8d8d96" font-size="10">${esc(pts[0].x)}</text><text x="${W - p}" y="${H - 8}" fill="#8d8d96" font-size="10" text-anchor="end">${esc(pts[pts.length - 1].x)}</text><text x="${W - p}" y="12" fill="#8d8d96" font-size="10" text-anchor="end">low ${fmt(mn)}</text></svg>`;
}
function barChart(items) {
  if (!items.length) return empty('No data yet');
  const mx = Math.max(...items.map(i => i.v)) || 1;
  return items.map(i => `<div style="margin:8px 0"><div class="row sp meta"><span>${esc(i.k)}</span><span>${i.l ?? fmtN(i.v)}</span></div><div style="height:8px;background:var(--card2);border-radius:6px;overflow:hidden"><div style="height:100%;width:${Math.max(3, i.v / mx * 100)}%;background:var(--gold);border-radius:6px"></div></div></div>`).join('');
}

/* ---------- HOME ---------- */
function home() {
  const s = S.settings, hr = new Date().getHours(), g = hr < 12 ? 'Good morning' : hr < 18 ? 'Good afternoon' : 'Good evening';
  const ms = metricsSorted(), last = ms[ms.length - 1], first = ms[0];
  const growth = ms.length > 1 ? num(last.followers) - num(first.followers) : null;
  const m30 = periodRows(30), imp = rangeSum(m30, 'impressions');
  const avgEr = m30.length ? m30.reduce((a, m) => a + er(m), 0) / m30.length : null;
  const pend = S.approvals.filter(a => a.status === 'pending').length, pub = S.posts.filter(p => p.status === 'Published').length;
  const tag = S.sample ? ' <span class="pill amber">sample</span>' : '';
  const news3 = S.news.filter(n => !n.dismissed).slice(0, 3), recs = recommendations();
  return `<h1>${g}, ${esc(s.owner)}.</h1><p class="sub">${new Date().toLocaleDateString(undefined, { weekday: 'long', month: 'long', day: 'numeric' })} · <span class="up">● System ready</span></p>
  <div class="grid2" style="margin-top:12px">
   <div class="stat"><div class="k">Followers</div><div class="v">${s.followers.toLocaleString()}</div><div class="n">${growth === null ? 'Editable baseline' : `${growth >= 0 ? '+' : ''}${growth} over tracked period${tag}`}</div></div>
   <div class="stat" data-a="nav" data-to="#/approvals" style="cursor:pointer"><div class="k">Pending approvals</div><div class="v ${pend ? 'gold' : ''}">${pend}</div><div class="n">${pend ? 'Tap to review' : 'All clear'}</div></div>
   <div class="stat"><div class="k">Posts published</div><div class="v">${pub}</div><div class="n">Marked in this app</div></div>
   <div class="stat"><div class="k">Avg engagement</div><div class="v">${avgEr === null ? '—' : (avgEr * 100).toFixed(2) + '%'}</div><div class="n">${avgEr === null ? 'No data yet' : '30 days' }${avgEr === null ? '' : tag}</div></div>
   <div class="stat" style="grid-column:span 2"><div class="k">Impressions (30 days)</div><div class="v">${m30.length ? fmtN(imp) : '—'}</div><div class="n">${m30.length ? m30.length + ' days of data' : 'Import analytics CSV to populate'}${m30.length ? tag : ''}</div></div></div>
  <h2>412 Recommendations</h2>${recs.length ? recs.map(r => `<div class="rec"><div style="flex:1">${esc(r.t)}</div><a class="btn sm" href="${esc(r.go)}">${esc(r.b)}</a></div>`).join('') : empty('Nothing urgent', 'Recommendations appear here based on your real data.')}
  <h2>Latest Steelers intelligence <a href="#/news">See all</a></h2>${news3.length ? news3.map(n => newsCard(n, true)).join('') : empty('No stories loaded yet', 'Press Refresh in News once the free fetcher is set up (see README), or add a story manually.')}
  <h2>Agent activity <button data-a="runAll">Run all agents</button></h2>${S.activity.length ? S.activity.slice(0, 4).map(a => `<div class="card"><div class="meta">${esc(a.agent)} · ${ago(a.time)}</div><div>${esc(a.text)}</div></div>`).join('') : empty('No agent has run yet', 'Nothing is simulated. Press "Run all agents" to start real work.')}
  <h2>Command center</h2><div class="grid3">${[['news', '📰', 'Newsroom'], ['studio', '✎', 'Studio'], ['approvals', '✓', 'Approvals'], ['leads', '🤝', 'Partnerships'], ['analytics', '📈', 'Analytics'], ['agents', '🤖', 'AI Agents']].map(([r, i, l]) => `<a class="tile" href="#/${r}"><span>${i}</span>${l}</a>`).join('')}</div>
  ${!S.hideInstall && /iPhone|iPad/.test(navigator.userAgent) && !navigator.standalone ? `<div class="banner">Install: tap <b>Share</b> → <b>Add to Home Screen</b> in Safari. <button class="btn sm" data-a="hideInstall" style="margin-left:6px">Got it</button></div>` : ''}`;
}

/* ---------- NEWS ---------- */
function news() {
  const cats = ['All', ...NEWS_CATS];
  const q = UI.newsQ.toLowerCase();
  const items = S.news.filter(n => !n.dismissed && (UI.newsCat === 'All' || n.cat === UI.newsCat) && (!q || (n.title + n.summary + n.source).toLowerCase().includes(q)));
  const ord = { high: 0, med: 1, low: 2 }; items.sort((a, b) => (ord[a.importance] - ord[b.importance]) || (new Date(b.time) - new Date(a.time)));
  return `<h1>Steelers Newsroom</h1><p class="sub">${S.lastNewsFetch ? 'Refreshed ' + ago(S.lastNewsFetch) : 'Not refreshed yet'}${S.newsFeedUpdated ? ' · feed built ' + ago(S.newsFeedUpdated) : ''}</p>
  <div class="row"><button class="btn pri" data-a="refreshNews">↻ Refresh</button><button class="btn" data-a="addNews">+ Add story</button></div>
  <input id="newsq" placeholder="Search stories" value="${esc(UI.newsQ)}" style="margin-top:12px">
  <div class="chips">${cats.map(c => `<button class="chip ${UI.newsCat === c ? 'on' : ''}" data-a="newsCat" data-c="${c}">${c}</button>`).join('')}</div>
  ${items.length ? items.map(n => newsCard(n)).join('') : empty('No stories', S.news.length ? 'Nothing matches this filter.' : 'Run the free fetcher (README) so data/news.json fills hourly, then press Refresh. You can also add stories by hand.')}
  <div class="banner">Labels: <b>Official</b> = team/league site, <b>Reported</b> = credible outlet, <b>Rumor</b> = wording suggests unconfirmed. These are automatic guesses from headlines — always click through and verify before posting.</div>`;
}

/* ---------- STUDIO ---------- */
function studio() {
  const u = UI.studio, story = S.news.find(n => n.id === u.news);
  const pc = ['All', ...POST_STATUSES], posts = S.posts.filter(p => UI.postStatus === 'All' || p.status === UI.postStatus);
  return `<h1>412 Content Studio</h1><p class="sub">Template drafts you edit. For AI-written variations, copy the prompt into Claude.</p>
  <div class="card"><label>Post type</label><select data-b="type">${POST_TYPES.map(t => `<option ${u.type === t ? 'selected' : ''}>${t}</option>`).join('')}</select>
  <label>Story (optional)</label><select data-b="news"><option value="">— none, I'll type facts —</option>${S.news.filter(n => !n.dismissed).slice(0, 40).map(n => `<option value="${n.id}" ${u.news === n.id ? 'selected' : ''}>${esc(n.title.slice(0, 70))}</option>`).join('')}</select>
  ${story ? `<div class="meta" style="margin:-4px 0 10px">${vPill(story.verification)} ${esc(story.source)}</div>` : ''}
  <label>${story ? 'Extra facts / notes' : 'Facts (first line becomes the headline)'}</label><textarea data-b="facts" placeholder="Only verified facts. Nothing is invented for you.">${esc(u.facts)}</textarea>
  <label>Attribution (reporter / outlet / who said it)</label><input data-b="attr" value="${esc(u.attr || (story ? story.source : ''))}" placeholder="e.g. Adam Schefter">
  <div class="row wrap"><button class="btn pri" data-a="gen">Generate 5 variations</button><button class="btn" data-a="copyPrompt">Copy Claude prompt</button></div></div>
  ${UI.variants.length ? `<h2>Variations</h2>${UI.variants.map((v, i) => `<div class="card"><span class="pill gold">${v.label}</span><textarea data-v="${i}" style="min-height:120px;margin-top:8px">${esc(v.text)}</textarea>
  <div class="row wrap"><button class="btn sm" data-a="saveVar" data-i="${i}">Save draft</button><button class="btn sm ok" data-a="reviewVar" data-i="${i}">Submit for review</button><button class="btn sm" data-a="copyVar" data-i="${i}">Copy</button></div></div>`).join('')}<div class="meta">Text in [brackets] needs your input and blocks submission until filled.</div>` : ''}
  <h2>Content queue</h2><div class="chips">${pc.map(c => `<button class="chip ${UI.postStatus === c ? 'on' : ''}" data-a="postStatus" data-c="${c}">${c}${c !== 'All' ? ' ' + S.posts.filter(p => p.status === c).length : ''}</button>`).join('')}</div>
  ${posts.length ? posts.map(postCard).join('') : empty('Queue is empty', 'Generate a post above, or save a draft.')}
  <button class="btn block" data-a="newPost">+ Write a post manually</button>`;
}
function postCard(p) {
  const a = p.status;
  const btns = [`<button class="btn sm" data-a="editPost" data-id="${p.id}">Edit</button>`, `<button class="btn sm" data-a="copyPost" data-id="${p.id}">Copy</button>`];
  if (a === 'Draft') btns.push(`<button class="btn sm ok" data-a="submitPost" data-id="${p.id}">Submit for review</button>`);
  if (a === 'Needs Review') btns.push(`<button class="btn sm ok" data-a="approvePost" data-id="${p.id}">Approve</button>`, `<button class="btn sm no" data-a="rejectPost" data-id="${p.id}">Reject</button>`);
  if (a === 'Approved') btns.push(`<button class="btn sm" data-a="schedPost" data-id="${p.id}">Schedule reminder</button>`);
  if (a === 'Approved' || a === 'Scheduled') btns.push(`<button class="btn sm pri" data-a="pubPost" data-id="${p.id}">Mark as Published</button>`);
  btns.push(`<button class="btn sm no" data-a="delPost" data-id="${p.id}">Delete</button>`);
  return `<div class="card"><div class="row wrap"><span class="pill ${a === 'Approved' || a === 'Published' ? 'green' : a === 'Rejected' ? 'red' : 'gold'}">${a}</span><span class="pill">${esc(p.cat || 'Post')}</span>${p.agent ? '<span class="pill">agent draft</span>' : ''}</div>
  <div class="post">${esc(p.text)}</div><div class="meta">Created ${ago(p.created)}${p.source ? ' · ' + esc(p.source.slice(0, 60)) : ''}${p.time ? ' · suggested ' + esc(p.time) : ''}${p.notes ? '<br>Notes: ' + esc(p.notes) : ''}</div>
  ${a === 'Approved' || a === 'Scheduled' ? '<div class="meta gold">Approved — copy it and post manually on X. Nothing posts automatically.</div>' : ''}<div class="row wrap" style="margin-top:10px">${btns.join('')}</div></div>`;
}

/* ---------- APPROVALS ---------- */
function approvals() {
  const tabs = [['post', 'Posts'], ['outreach', 'Outreach'], ['growth', 'Growth'], ['other', 'Other']];
  const inTab = a => (a.type || 'other') === UI.apTab || (UI.apTab === 'other' && !['post', 'outreach', 'growth'].includes(a.type));
  const pend = S.approvals.filter(a => a.status === 'pending' || a.status === 'later');
  const list = pend.filter(inTab), done = S.approvals.filter(a => ['approved', 'rejected'].includes(a.status)).slice(0, 8);
  return `<h1>Approval Center</h1><p class="sub">Nothing public or external happens without you. Each approval is single-use.</p>
  <div class="chips">${tabs.map(([k, l]) => `<button class="chip ${UI.apTab === k ? 'on' : ''}" data-a="apTab" data-c="${k}">${l} ${pend.filter(a => (a.type || 'other') === k || (k === 'other' && !['post', 'outreach', 'growth'].includes(a.type))).length}</button>`).join('')}</div>
  ${list.length ? list.map(a => `<div class="card"><div class="row wrap"><span class="pill ${a.status === 'later' ? 'amber' : 'gold'}">${a.status === 'later' ? 'saved for later' : 'pending'}</span><span class="meta">${ago(a.created)}</span></div><div class="tt">${esc(a.title)}</div>
  ${a.text ? `<div class="post">${esc(a.text)}</div>` : ''}<div class="kv"><b>What the AI wants to do</b>${esc(a.what)}</div><div class="kv"><b>Why</b>${esc(a.why)}</div><div class="kv"><b>Supporting info</b>${esc(a.support)}</div><div class="kv"><b>Potential benefit</b>${esc(a.benefits)}</div><div class="kv"><b>Risks / uncertainty</b>${esc(a.risks)}</div>
  <div class="row wrap" style="margin-top:12px"><button class="btn ok" data-a="ap" data-id="${a.id}" data-s="approved">Approve</button><button class="btn no" data-a="ap" data-id="${a.id}" data-s="rejected">Reject</button>${a.text ? `<button class="btn" data-a="apEdit" data-id="${a.id}">Edit first</button>` : ''}<button class="btn" data-a="ap" data-id="${a.id}" data-s="later">Save for later</button></div></div>`).join('') : empty('Nothing waiting here', 'Agent drafts and outreach requests show up in this queue.')}
  ${done.length ? `<h2>Recent decisions</h2>${done.map(a => `<div class="card"><span class="pill ${a.status === 'approved' ? 'green' : 'red'}">${a.status}${a.used ? ' · used' : ''}</span> ${esc(a.title.slice(0, 60))} <span class="meta">${ago(a.decided)}</span></div>`).join('')}` : ''}`;
}

/* ---------- LEADS ---------- */
function leads() {
  const q = UI.leadQ.toLowerCase();
  const items = S.leads.filter(l => (UI.leadStatus === 'All' || l.status === UI.leadStatus) && (!q || (l.name + l.category + l.why).toLowerCase().includes(q)));
  return `<h1>Partnerships & Networking</h1><p class="sub">CRM for sponsors, brands and creators. Nothing is sent from here.</p>
  <div class="row wrap"><button class="btn pri" data-a="addLead">+ Add lead</button><button class="btn" data-a="copyResearch">Copy research prompt</button><button class="btn" data-a="importLeads">Import leads</button></div>
  <input id="leadq" placeholder="Search leads" value="${esc(UI.leadQ)}" style="margin-top:12px">
  <div class="chips">${['All', ...LEAD_STATUSES].map(c => `<button class="chip ${UI.leadStatus === c ? 'on' : ''}" data-a="leadStatus" data-c="${c}">${c}${c !== 'All' ? ' ' + S.leads.filter(l => l.status === c).length : ''}</button>`).join('')}</div>
  ${items.length ? items.map(l => `<div class="card" data-a="openLead" data-id="${l.id}" style="cursor:pointer"><div class="row sp"><span class="tt">${esc(l.name)}</span><span class="pill gold">${esc(l.status)}</span></div><div class="meta">${esc(l.category || 'Uncategorized')}${l.fit ? ' · fit: ' + esc(l.fit) : ''} · updated ${ago(l.updated)}</div>${l.why ? `<div class="mut" style="margin-top:4px">${esc(l.why.slice(0, 120))}</div>` : ''}</div>`).join('') : empty('No leads', 'Use "Copy research prompt", run it in Claude, and paste the JSON into Import leads. Or add one by hand. Only real organizations — nothing is pre-filled.')}`;
}

/* ---------- ANALYTICS ---------- */
function analytics() {
  const ms = metricsSorted(), L = k => ms.map(m => ({ x: m.date.slice(5), y: k(m) }));
  const eng = p => num(p.likes) + num(p.reposts) + num(p.replies) + num(p.bookmarks);
  const top = [...S.postPerf].sort((a, b) => eng(b) - eng(a)).slice(0, 5);
  const byC = {}; S.postPerf.filter(p => p.cat).forEach(p => (byC[p.cat] = byC[p.cat] || []).push(eng(p)));
  const catItems = Object.entries(byC).map(([k, v]) => ({ k, v: v.reduce((a, b) => a + b, 0) / v.length, l: 'avg ' + fmtN(v.reduce((a, b) => a + b, 0) / v.length) })).sort((a, b) => b.v - a.v);
  const cats = ['', 'News', 'Engagement', 'Opinion', 'Humor', 'Game Day', 'Giveaway', 'Other'];
  return `<h1>Analytics</h1><p class="sub">Works from data you import or enter. No X API connection.</p>${S.sample ? '<div class="banner"><b>SAMPLE DATA</b> is loaded for preview. <button class="btn sm" data-a="rmSample">Remove sample</button></div>' : ''}
  <div class="row wrap"><button class="btn pri" data-a="importCSV">Import CSV</button><button class="btn" data-a="addMetric">+ Add day</button><button class="btn" data-a="rep7">Weekly report</button><button class="btn" data-a="rep30">Monthly report</button>${!S.metrics.length ? '<button class="btn" data-a="loadSample">Preview with sample</button>' : ''}</div>
  <h2>Insights</h2><div class="card">${insights().map(i => `<div class="rec"><div>${esc(i)}</div></div>`).join('')}</div>
  <h2>Follower growth</h2><div class="card">${lineChart(L(m => num(m.followers)).filter(p => p.y))}</div>
  <h2>Engagement rate</h2><div class="card">${lineChart(L(m => er(m) * 100), v => v.toFixed(2) + '%')}</div>
  <h2>Impressions</h2><div class="card">${lineChart(L(m => num(m.impressions)))}</div>
  <h2>Top posts</h2>${top.length ? top.map(p => `<div class="card"><div>${esc(p.text.slice(0, 140))}</div><div class="meta">${fmtN(eng(p))} engagements · ${fmtN(num(p.impressions))} impressions · ${new Date(p.date).toLocaleDateString()}</div>
  <select data-a="catPost" data-id="${p.id}" style="margin:8px 0 0">${cats.map(c => `<option value="${c}" ${p.cat === c ? 'selected' : ''}>${c || 'Tag category…'}</option>`).join('')}</select></div>`).join('') : empty('No post-level data', 'Import the post CSV from X Analytics (needs a "Post text" column).')}
  <h2>By category</h2><div class="card">${barChart(catItems)}</div>
  <div class="meta">CSV: daily rows need a date column plus any of impressions, likes, reposts, replies, bookmarks, profile visits, link clicks, followers, posts. Rows with a post-text column are stored as post data.</div>`;
}

/* ---------- AGENTS ---------- */
function agents() {
  return `<h1>AI Agent HQ</h1><p class="sub">Every run does real work and logs what actually happened.</p><button class="btn pri block" data-a="runAll" ${UI.running ? 'disabled' : ''}>${UI.running ? 'Running…' : 'Run all agents'}</button><div style="height:10px"></div>
  ${Object.entries(AGENTS).map(([k, a]) => { const st = S.agents[k], acts = S.activity.filter(x => x.agent === a.name).slice(0, 3);
    return `<div class="card"><div class="row sp"><span class="tt">${a.name}</span><span class="pill ${st.on ? 'green' : ''}">${st.on ? (st.last ? 'idle' : 'ready') : 'paused'}</span></div><div class="mut">${a.desc}</div><div class="kv"><b>What it really does</b>${a.does}</div>
    <div class="kv"><b>Last run</b>${st.last ? ago(st.last) + ' — ' + esc(st.result) : 'Never'}</div>${acts.length ? `<div class="kv"><b>Recent tasks</b>${acts.map(x => '• ' + esc(x.text)).join('<br>')}</div>` : ''}
    <div class="row wrap" style="margin-top:10px"><button class="btn sm pri" data-a="runOne" data-k="${k}" ${st.on ? '' : 'disabled'}>Run now</button><button class="btn sm" data-a="toggleAgent" data-k="${k}">${st.on ? 'Pause' : 'Enable'}</button></div></div>`; }).join('')}
  <h2>What is automated — honestly</h2><div class="card"><table>
  <tr><th>Mode</th><th>Features</th></tr>
  <tr><td>Fully automated</td><td>Hourly news collection by the free GitHub Action (after you set it up). Runs with your phone off.</td></tr>
  <tr><td>When you open the app</td><td>News file is re-read; new stories merged; alerts created.</td></tr>
  <tr><td>Press Run</td><td>Agents above: drafts, follow-ups, reviews.</td></tr>
  <tr><td>Manual input</td><td>Analytics data, leads, outreach decisions, publishing on X.</td></tr>
  <tr><td>Needs paid service</td><td>Push alerts while the app is closed, direct X analytics/posting, AI-written copy on a schedule.</td></tr></table></div>`;
}

/* ---------- NOTIFICATIONS ---------- */
function notifications() {
  const cats = ['All', 'Unread', 'Breaking', 'Injury', 'Transaction', 'Approvals', 'Reports', 'Agents'];
  const list = S.notifs.filter(n => !n.archived && (UI.notifF === 'All' || (UI.notifF === 'Unread' ? !n.read : n.cat === UI.notifF)));
  const perm = 'Notification' in window ? Notification.permission : 'unsupported';
  return `<h1>Notifications</h1><p class="sub">In-app alerts. Phone alerts while the app is closed need a paid push service, so they are not enabled.</p>
  <div class="row wrap"><button class="btn sm" data-a="readAll">Mark all read</button>${perm === 'default' ? '<button class="btn sm" data-a="askPerm">Allow alerts while app is open</button>' : ''}</div>
  <div class="chips">${cats.map(c => `<button class="chip ${UI.notifF === c ? 'on' : ''}" data-a="notifF" data-c="${c}">${c}</button>`).join('')}</div>
  ${list.length ? list.map(n => `<div class="card" style="${n.read ? 'opacity:.6' : ''}"><div class="row wrap"><span class="pill ${n.priority === 'high' ? 'red' : ''}">${esc(n.cat)}</span><span class="meta">${ago(n.time)}</span></div><div class="tt">${esc(n.title)}</div>${n.body ? `<div class="mut">${esc(n.body)}</div>` : ''}
  <div class="row wrap" style="margin-top:8px">${n.link ? `<button class="btn sm pri" data-a="openNotif" data-id="${n.id}">Open</button>` : ''}${n.read ? '' : `<button class="btn sm" data-a="readN" data-id="${n.id}">Read</button>`}<button class="btn sm" data-a="archN" data-id="${n.id}">Archive</button></div></div>`).join('') : empty('No notifications')}`;
}

/* ---------- MORE ---------- */
function more() {
  const un = S.notifs.filter(n => !n.read && !n.archived).length;
  return `<h1>More</h1><div class="grid2" style="margin-top:12px">${[['leads', '🤝', 'Partnerships', 'CRM & outreach'], ['analytics', '📈', 'Analytics', 'Charts & reports'], ['agents', '🤖', 'AI Agents', 'HQ & runs'], ['notifications', '🔔', 'Notifications', un + ' unread'], ['settings', '⚙', 'Settings', 'Data & backup']].map(([r, i, t, s]) => `<a class="tile" href="#/${r}"><span>${i}</span>${t}<small>${s}</small></a>`).join('')}</div>`;
}

/* ---------- SETTINGS ---------- */
function settings() {
  const s = S.settings;
  return `<h1>Settings</h1><form data-f="settings" class="card"><label>Your name</label><input name="owner" value="${esc(s.owner)}"><label>Brand name</label><input name="brand" value="${esc(s.brand)}"><label>X handle</label><input name="handle" value="${esc(s.handle)}">
  <label>Follower count (edit anytime)</label><input name="followers" inputmode="numeric" value="${s.followers}"><label>Brand voice</label><textarea name="voice">${esc(s.voice)}</textarea><label>Hashtags (end of standard posts)</label><input name="hashtags" value="${esc(s.hashtags)}">
  <label>Research sources (one per line)</label><textarea name="sources">${esc(s.sources.join('\n'))}</textarea>
  <label>Alert me for</label>${[['breaking', 'Breaking news'], ['injury', 'Injury updates'], ['transaction', 'Transactions'], ['approvals', 'Approvals'], ['reports', 'Reports']].map(([k, l]) => `<div style="margin:6px 0"><label><input type="checkbox" name="n_${k}" ${s.notify[k] !== false ? 'checked' : ''}>${l}</label></div>`).join('')}
  <label>Theme</label><select name="theme"><option value="dark" ${s.theme === 'dark' ? 'selected' : ''}>Charcoal</option><option value="black" ${s.theme === 'black' ? 'selected' : ''}>True black</option></select><button class="btn pri block">Save settings</button></form>
  <h2>Data & backup</h2><div class="card"><p class="mut" style="margin-top:0">Your data is stored <b>only on this device's browser</b>. Export a backup regularly, and before clearing Safari data.</p>
  <div class="row wrap"><button class="btn" data-a="exportJSON">Backup (JSON)</button><button class="btn" data-a="restore">Restore backup</button></div><div class="row wrap" style="margin-top:8px"><button class="btn sm" data-a="exportCSV" data-k="posts">Posts CSV</button><button class="btn sm" data-a="exportCSV" data-k="leads">Leads CSV</button><button class="btn sm" data-a="exportCSV" data-k="metrics">Metrics CSV</button></div>
  <div class="row wrap" style="margin-top:8px">${S.sample ? '<button class="btn sm" data-a="rmSample">Remove sample data</button>' : '<button class="btn sm" data-a="loadSample">Load sample data</button>'}<button class="btn sm no" data-a="clearAll">Erase everything</button></div></div>
  <h2>Privacy & security</h2><div class="card"><p class="mut" style="margin-top:0">No accounts, passwords or API keys are stored. Nothing leaves your device except downloading data/news.json. An optional PIN hides the app screen — it is a casual lock, not encryption.</p><button class="btn" data-a="setPin">${s.pinHash ? 'Change / remove PIN' : 'Set PIN'}</button></div>
  <div class="meta" style="text-align:center;margin-top:16px">Standard412 Command Center v1 · installable web app, not an App Store app</div>`;
}

/* ---------- modals ---------- */
function modal(html) { closeModal(); const m = document.createElement('div'); m.className = 'modal'; m.id = 'modal'; m.innerHTML = `<div class="sheet">${html}</div>`; m.addEventListener('click', e => { if (e.target === m) closeModal(); }); document.body.appendChild(m); const f = m.querySelector('input,textarea'); if (f && !f.matches('[type=file]')) setTimeout(() => f.focus(), 50); }
const closeModal = () => { const m = $('#modal'); if (m) m.remove(); };
function confirmBox(msg, cb) { modal(`<div class="tt">${esc(msg)}</div><div class="row" style="margin-top:14px"><button class="btn no" id="cy">Yes</button><button class="btn" data-a="close">Cancel</button></div>`); $('#cy').onclick = () => { closeModal(); cb(); }; }
const field = (l, n, v = '', t = 'text') => `<label>${l}</label><input name="${n}" type="${t}" value="${esc(v)}">`;
function leadForm(l = {}) {
  return `<form data-f="lead" data-id="${l.id || ''}"><div class="tt">${l.id ? 'Edit lead' : 'New lead'}</div>${field('Name / company *', 'name', l.name)}${field('Website', 'website', l.website)}${field('Public social account', 'social', l.social)}${field('Public contact info', 'contact', l.contact)}${field('Category', 'category', l.category)}
  <label>Why it is relevant</label><textarea name="why">${esc(l.why || '')}</textarea><label>Audience fit</label><select name="fit">${['', 'High', 'Medium', 'Low'].map(x => `<option ${l.fit === x ? 'selected' : ''}>${x}</option>`).join('')}</select><label>Collaboration idea</label><textarea name="idea">${esc(l.idea || '')}</textarea><button class="btn pri block">Save</button></form>`;
}
function leadDetail(id) {
  const l = S.leads.find(x => x.id === id); if (!l) return;
  const ap = S.approvals.find(a => a.refType === 'lead' && a.refId === id && a.status === 'approved' && !a.used);
  modal(`<div class="row sp"><div class="tt">${esc(l.name)}</div><span class="pill gold">${esc(l.status)}</span></div><div class="meta">${esc(l.category)} ${l.fit ? '· fit ' + esc(l.fit) : ''}</div>
  ${[['Website', l.website], ['Social', l.social], ['Contact', l.contact], ['Why relevant', l.why], ['Collaboration idea', l.idea]].filter(x => x[1]).map(([k, v]) => `<div class="kv"><b>${k}</b>${esc(v)}</div>`).join('')}
  <label style="margin-top:12px">Status</label><select data-a="leadSt" data-id="${id}">${LEAD_STATUSES.map(s => `<option ${l.status === s ? 'selected' : ''}>${s}</option>`).join('')}</select>
  <label>Outreach generator</label><select id="otype">${OUTREACH_TYPES.map(t => `<option>${t}</option>`).join('')}</select><button class="btn block" data-a="genOut" data-id="${id}">Draft message</button>
  <textarea id="outtxt" style="min-height:150px;margin-top:10px" placeholder="Drafted message appears here. Edit freely.">${esc(ap ? ap.text : '')}</textarea>
  <div class="row wrap"><button class="btn ok" data-a="reqAppr" data-id="${id}">Request approval to contact</button>${ap ? `<button class="btn" data-a="copyOut">Copy approved message</button>` : ''}</div>
  ${ap ? '<div class="meta gold" style="margin-top:8px">Approved. Send it yourself, then set status to Contacted (uses up the approval).</div>' : ''}
  <div class="row wrap" style="margin-top:14px"><button class="btn sm" data-a="editLead" data-id="${id}">Edit details</button><button class="btn sm no" data-a="delLead" data-id="${id}">Delete</button><button class="btn sm" data-a="close">Close</button></div>`);
}
function searchSheet() {
  modal(`<input id="gs" placeholder="Search posts, news, leads, approvals…" style="margin-top:0"><div id="gsr"></div>`);
  $('#gs').addEventListener('input', e => {
    const q = e.target.value.toLowerCase().trim(); if (q.length < 2) return $('#gsr').innerHTML = '';
    const hit = (s) => String(s).toLowerCase().includes(q), R = [];
    S.news.filter(n => hit(n.title + n.source)).slice(0, 5).forEach(n => R.push(['News', n.title, '#/news']));
    S.posts.filter(p => hit(p.text)).slice(0, 5).forEach(p => R.push(['Post', p.text.slice(0, 70), '#/studio']));
    S.leads.filter(l => hit(l.name + l.category)).slice(0, 5).forEach(l => R.push(['Lead', l.name, '#/leads']));
    S.approvals.filter(a => hit(a.title)).slice(0, 4).forEach(a => R.push(['Approval', a.title, '#/approvals']));
    S.notifs.filter(n => hit(n.title)).slice(0, 3).forEach(n => R.push(['Alert', n.title, '#/notifications']));
    $('#gsr').innerHTML = R.length ? R.map(r => `<div class="card" data-a="nav" data-to="${r[2]}" style="cursor:pointer"><span class="pill">${r[0]}</span>${esc(r[1])}</div>`).join('') : empty('No results');
  });
}

/* ---------- events ---------- */
const download = (name, text, type = 'application/json') => { const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([text], { type })); a.download = name; document.body.appendChild(a); a.click(); a.remove(); };
const pickFile = cb => { const i = document.createElement('input'); i.type = 'file'; i.onchange = () => { const f = i.files[0]; if (!f) return; const r = new FileReader(); r.onload = () => cb(r.result, f.name); r.readAsText(f); }; i.click(); };
const post = id => S.posts.find(p => p.id === id);

const ACT = {
  nav: d => { closeModal(); go(d.to); }, close: closeModal, search: searchSheet, hideInstall: () => { S.hideInstall = true; save(); rr(); },
  newsCat: d => { UI.newsCat = d.c; rr(); }, postStatus: d => { UI.postStatus = d.c; rr(); }, apTab: d => { UI.apTab = d.c; rr(); }, leadStatus: d => { UI.leadStatus = d.c; rr(); }, notifF: d => { UI.notifF = d.c; rr(); },
  async refreshNews() { toast('Refreshing…'); try { const f = await fetchNews(); toast(f.length ? f.length + ' new stories' : 'No new stories'); } catch (e) { toast(e.message, true); } rr(); },
  addNews() { modal(`<form data-f="news"><div class="tt">Add a story manually</div>${field('Headline *', 'title')}${field('Source / outlet *', 'source')}${field('Link', 'url')}<label>Summary</label><textarea name="summary"></textarea><label>Category</label><select name="cat">${NEWS_CATS.map(c => `<option>${c}</option>`).join('')}</select><label>Verification</label><select name="verification"><option>Reported</option><option>Official</option><option>Rumor</option><option>Unverified</option></select><label>Importance</label><select name="importance"><option value="low">Low</option><option value="med">Medium</option><option value="high">High</option></select><button class="btn pri block">Add</button></form>`); },
  dismissNews: d => { const n = S.news.find(x => x.id === d.id); if (n) n.dismissed = true; save(); rr(); },
  draftFrom: d => { UI.studio.news = d.id; UI.studio.attr = ''; UI.variants = []; go('#/studio'); },
  gen() {
    const u = UI.studio, story = S.news.find(n => n.id === u.news);
    try { UI.variants = generate(u.type, u.facts, u.attr || (story ? story.source : ''), story); } catch (e) { return toast(e.message, true); }
    rr(); setTimeout(() => window.scrollBy({ top: 330, behavior: 'smooth' }), 50);
  },
  copyPrompt() { const u = UI.studio, story = S.news.find(n => n.id === u.news); if (!story && !u.facts.trim()) return toast('Add facts or pick a story first', true); copyText(claudePrompt(u.type, u.facts, u.attr, story)); toast('Prompt copied — paste it into Claude'); },
  saveVar(d) { const v = UI.variants[d.i], story = S.news.find(n => n.id === UI.studio.news); const p = addPost({ text: v.text, cat: UI.studio.type.replace(' Post', ''), source: story ? story.source + (story.url ? ' — ' + story.url : '') : UI.studio.attr }); if (story) p.newsId = story.id; save(); toast('Saved as draft'); },
  reviewVar(d) { const v = UI.variants[d.i], story = S.news.find(n => n.id === UI.studio.news); const p = addPost({ text: v.text, cat: UI.studio.type.replace(' Post', ''), source: story ? story.source + (story.url ? ' — ' + story.url : '') : UI.studio.attr }); if (story) p.newsId = story.id; if (!submitForReview(p, 'Drafted in Content Studio.')) { S.posts = S.posts.filter(x => x.id !== p.id); return; } toast('Sent to Approval Center'); rr(); },
  copyVar: d => copyText(UI.variants[d.i].text),
  newPost() { modal(`<form data-f="newpost"><div class="tt">New post</div><label>Text</label><textarea name="text" style="min-height:140px"></textarea>${field('Category', 'cat', 'Steelers News')}${field('Source', 'source')}${field('Suggested publish time', 'time')}<label>Notes</label><textarea name="notes" style="min-height:60px"></textarea><button class="btn pri block">Save draft</button></form>`); },
  editPost(d) { const p = post(d.id); modal(`<form data-f="editpost" data-id="${p.id}"><div class="tt">Edit post</div>${['Approved', 'Scheduled'].includes(p.status) ? '<div class="banner">Editing an approved post cancels its approval — it must be re-approved.</div>' : ''}<textarea name="text" style="min-height:150px">${esc(p.text)}</textarea>${field('Category', 'cat', p.cat)}${field('Source', 'source', p.source)}${field('Suggested time', 'time', p.time)}<label>Notes</label><textarea name="notes" style="min-height:60px">${esc(p.notes)}</textarea><button class="btn pri block">Save</button></form>`); },
  copyPost: d => copyText(post(d.id).text),
  submitPost: d => { if (submitForReview(post(d.id))) { toast('Sent to Approval Center'); rr(); } },
  approvePost: d => { const p = post(d.id); const a = S.approvals.find(x => x.refType === 'post' && x.refId === p.id && x.status === 'pending'); if (!a) { submitForReview(p); } const b = S.approvals.find(x => x.refType === 'post' && x.refId === p.id && x.status === 'pending'); if (b) { b.text = p.text; decide(b.id, 'approved'); } toast('Approved'); rr(); },
  rejectPost: d => { const a = S.approvals.find(x => x.refType === 'post' && x.refId === d.id && x.status === 'pending'); if (a) decide(a.id, 'rejected'); else { post(d.id).status = 'Rejected'; save(); } rr(); },
  schedPost(d) { modal(`<form data-f="sched" data-id="${d.id}"><div class="tt">Schedule reminder</div><div class="mut">Nothing posts automatically — this just labels when you plan to post.</div>${field('When (e.g. Sat 9am)', 'time', post(d.id).time)}<button class="btn pri block">Save</button></form>`); },
  pubPost: d => { const p = post(d.id); confirmBox('Mark as published? Only do this after you actually posted it on X.', () => { if (publishPost(p)) { toast('Marked published'); rr(); } }); },
  delPost: d => confirmBox('Delete this post?', () => { supersede('post', d.id); S.posts = S.posts.filter(p => p.id !== d.id); save(); rr(); }),
  ap(d) { decide(d.id, d.s); toast(d.s === 'approved' ? 'Approved — single use' : d.s === 'later' ? 'Saved for later' : 'Rejected'); rr(); },
  apEdit(d) { const a = S.approvals.find(x => x.id === d.id); modal(`<form data-f="apedit" data-id="${a.id}"><div class="tt">Edit before approval</div><textarea name="text" style="min-height:160px">${esc(a.text)}</textarea><button class="btn pri block">Save changes</button></form>`); },
  addLead: () => modal(leadForm()), editLead: d => modal(leadForm(S.leads.find(l => l.id === d.id))), openLead: d => leadDetail(d.id),
  delLead: d => confirmBox('Delete this lead?', () => { supersede('lead', d.id); S.leads = S.leads.filter(l => l.id !== d.id); save(); closeModal(); rr(); }),
  copyResearch: () => { copyText(researchPrompt()); toast('Prompt copied — run it in Claude'); },
  importLeads() { modal(`<form data-f="impleads"><div class="tt">Import leads</div><div class="mut">Paste the JSON array Claude returned. Duplicates are skipped. Verify each lead before contacting.</div><textarea name="json" style="min-height:180px"></textarea><button class="btn pri block">Import</button></form>`); },
  leadSt(d, el) { const l = S.leads.find(x => x.id === d.id); if (!setLeadStatus(l, el.value)) el.value = l.status; else { toast('Status updated'); } },
  genOut(d) { const l = S.leads.find(x => x.id === d.id); $('#outtxt').value = outreach($('#otype').value, l); },
  reqAppr(d) { const l = S.leads.find(x => x.id === d.id), t = $('#outtxt').value.trim(); if (!t) return toast('Draft a message first', true); if (/\[[^\]]*\]/.test(t)) return toast('Fill in the [bracketed] parts first', true);
    if (!mkApproval({ type: 'outreach', refType: 'lead', refId: l.id, title: 'Contact ' + l.name, text: t, what: `Send this message to ${l.name} (you send it yourself).`, why: l.why || 'Potential partner.', support: [l.website, l.social, l.contact].filter(Boolean).join(' · ') || 'No contact details on file', benefits: l.idea || 'Possible collaboration.', risks: 'Verify the organization and contact details yourself first.' })) toast('Already awaiting approval'); else { if (l.status === 'New Lead' || l.status === 'Researching') l.status = 'Contact Recommended'; l.updated = now(); save(); toast('Sent to Approval Center'); closeModal(); rr(); } },
  copyOut: () => copyText($('#outtxt').value),
  importCSV: () => pickFile((txt) => { try { const r = importAnalyticsCSV(txt); toast(`Imported ${r.m} daily rows, ${r.p} posts`); rr(); } catch (e) { toast(e.message, true); } }),
  addMetric() { modal(`<form data-f="metric"><div class="tt">Add daily metrics</div>${field('Date', 'date', new Date().toISOString().slice(0, 10), 'date')}${['followers', 'impressions', 'likes', 'reposts', 'replies', 'bookmarks', 'visits', 'clicks', 'posts'].map(k => field(k[0].toUpperCase() + k.slice(1), k, '', 'number')).join('')}<button class="btn pri block">Save</button></form>`); },
  rep7: () => showReport(7), rep30: () => showReport(30),
  catPost(d, el) { const p = S.postPerf.find(x => x.id === d.id); p.cat = el.value; save(); rr(); },
  loadSample: () => { loadSample(); toast('Sample data loaded (labeled SAMPLE)'); rr(); }, rmSample: () => { removeSample(); toast('Sample data removed'); rr(); },
  runOne: async d => { toast('Running…'); const r = await runAgent(d.k); toast(r.slice(0, 80)); rr(); },
  async runAll() { if (UI.running) return; UI.running = true; rr(); for (const k of Object.keys(AGENTS)) if (S.agents[k].on) await runAgent(k); UI.running = false; toast('All agents finished'); rr(); },
  toggleAgent: d => { S.agents[d.k].on = !S.agents[d.k].on; save(); rr(); },
  readAll: () => { S.notifs.forEach(n => n.read = true); save(); rr(); }, readN: d => { S.notifs.find(n => n.id === d.id).read = true; save(); rr(); }, archN: d => { S.notifs.find(n => n.id === d.id).archived = true; save(); rr(); },
  openNotif: d => { const n = S.notifs.find(x => x.id === d.id); n.read = true; save(); go(n.link); },
  askPerm: () => Notification.requestPermission().then(rr),
  exportJSON: () => { download(`standard412-backup-${new Date().toISOString().slice(0, 10)}.json`, JSON.stringify(S, null, 1)); toast('Backup downloaded'); },
  restore: () => pickFile(txt => { try { const j = JSON.parse(txt); if (!j.settings || !Array.isArray(j.posts)) throw new Error('Not a Standard412 backup'); confirmBox('Replace ALL current data with this backup?', () => { S = merge(DEF(), j); save(); applyTheme(); toast('Restored'); render(); }); } catch (e) { toast(e.message, true); } }),
  exportCSV(d) { const cols = { posts: ['status', 'cat', 'text', 'source', 'created', 'notes', 'time'], leads: ['name', 'status', 'category', 'website', 'social', 'contact', 'fit', 'why', 'idea'], metrics: ['date', 'followers', 'impressions', 'likes', 'reposts', 'replies', 'bookmarks', 'visits', 'clicks', 'posts'] }[d.k]; download(`standard412-${d.k}.csv`, toCSV(S[d.k], cols), 'text/csv'); },
  clearAll: () => confirmBox('Erase ALL data on this device? Export a backup first.', () => { S = DEF(); save(); toast('Erased'); render(); }),
  setPin() { modal(`<form data-f="pin"><div class="tt">PIN lock</div><div class="mut">Casual screen lock. Leave blank to remove.</div><input name="pin" type="password" inputmode="numeric" placeholder="4+ digits"><button class="btn pri block">Save</button></form>`); }
};
function showReport(days) { const t = report(days); modal(`<div class="tt">${days === 7 ? 'Weekly' : 'Monthly'} report</div><div class="post">${esc(t)}</div><div class="row"><button class="btn pri" id="rc">Copy</button><button class="btn" id="rs">Save to notifications</button></div>`); $('#rc').onclick = () => copyText(t); $('#rs').onclick = () => { notify({ cat: 'Reports', title: (days === 7 ? 'Weekly' : 'Monthly') + ' report ' + new Date().toLocaleDateString(), body: t.slice(0, 300), link: '#/analytics' }); save(); toast('Saved'); closeModal(); }; }
function applyTheme() { document.documentElement.dataset.theme = S.settings.theme; }

document.addEventListener('click', e => { const b = e.target.closest('[data-a]'); if (!b || b.tagName === 'SELECT') return; const f = ACT[b.dataset.a]; if (f) { try { f(b.dataset, b, e); } catch (err) { console.error(err); toast('Error: ' + err.message, true); } } });
document.addEventListener('change', e => { const b = e.target.closest('select[data-a]'); if (b) { ACT[b.dataset.a](b.dataset, b, e); return; } const x = e.target.closest('[data-b]'); if (x) { UI.studio[x.dataset.b] = x.value; if (x.dataset.b === 'news') { UI.studio.attr = ''; UI.variants = []; rr(); } if (x.dataset.b === 'type') UI.variants = []; } });
document.addEventListener('input', e => { const x = e.target; if (x.dataset.b) UI.studio[x.dataset.b] = x.value; if (x.dataset.v !== undefined) UI.variants[x.dataset.v].text = x.value; if (x.id === 'newsq') { UI.newsQ = x.value; const p = x.selectionStart; rr(); const n = $('#newsq'); n.focus(); n.setSelectionRange(p, p); } if (x.id === 'leadq') { UI.leadQ = x.value; const p = x.selectionStart; rr(); const n = $('#leadq'); n.focus(); n.setSelectionRange(p, p); } });
document.addEventListener('submit', async e => {
  const f = e.target.closest('form[data-f]'); if (!f) return; e.preventDefault();
  const d = Object.fromEntries(new FormData(f)), id = f.dataset.id, k = f.dataset.f, T = v => String(v || '').trim();
  try {
    if (k === 'settings') {
      const fol = num(d.followers); if (fol < 0) return toast('Invalid follower count', true);
      Object.assign(S.settings, { owner: T(d.owner) || 'Tony', brand: T(d.brand), handle: T(d.handle), followers: Math.round(fol), voice: T(d.voice), hashtags: T(d.hashtags) || '#NFL #Steelers', sources: T(d.sources).split('\n').map(T).filter(Boolean), theme: d.theme });
      ['breaking', 'injury', 'transaction', 'approvals', 'reports'].forEach(n => S.settings.notify[n] = !!d['n_' + n]); save(); applyTheme(); toast('Saved'); rr();
    } else if (k === 'news') {
      if (!T(d.title) || !T(d.source)) return toast('Headline and source are required', true);
      const fresh = mergeNews([{ ...d, title: T(d.title), source: T(d.source), manual: true, time: now() }]); if (!fresh.length) return toast('Duplicate story', true); save(); closeModal(); rr();
    } else if (k === 'newpost') { if (!T(d.text)) return toast('Write something first', true); addPost({ text: T(d.text), cat: T(d.cat), source: T(d.source), time: T(d.time), notes: T(d.notes) }); save(); closeModal(); rr(); }
    else if (k === 'editpost') { const p = post(id), changed = T(d.text) !== p.text; if (!T(d.text)) return toast('Post is empty', true); if (changed && ['Approved', 'Scheduled', 'Needs Review', 'Rejected'].includes(p.status)) { supersede('post', p.id); p.status = 'Draft'; } Object.assign(p, { text: T(d.text), cat: T(d.cat), source: T(d.source), time: T(d.time), notes: T(d.notes) }); save(); closeModal(); toast(changed ? 'Saved — back to Draft' : 'Saved'); rr(); }
    else if (k === 'sched') { const p = post(id); p.time = T(d.time); p.status = 'Scheduled'; save(); closeModal(); rr(); }
    else if (k === 'apedit') { const a = S.approvals.find(x => x.id === id); a.text = T(d.text); const p = a.refType === 'post' && post(a.refId); if (p) p.text = a.text; save(); closeModal(); rr(); }
    else if (k === 'lead') {
      if (!T(d.name)) return toast('Name is required', true);
      const l = id ? S.leads.find(x => x.id === id) : { id: uid(), status: 'New Lead', created: now(), notes: '' };
      const nl = { ...l, ...Object.fromEntries(Object.entries(d).map(([a, b]) => [a, T(b)])), updated: now() };
      const dup = dupLead(nl, id); if (dup) return toast('Duplicate of "' + dup.name + '"', true);
      if (id) Object.assign(l, nl); else S.leads.unshift(nl); save(); closeModal(); rr();
    } else if (k === 'impleads') { const r = importLeads(JSON.parse(d.json.replace(/^```json|```$/g, '').trim())); toast(`${r.added} added, ${r.dup} duplicates skipped`); closeModal(); rr(); }
    else if (k === 'metric') {
      if (!d.date) return toast('Date required', true); if (S.metrics.some(m => m.date === d.date && !m.sample)) return toast('That date already has an entry', true);
      const m = { date: d.date }; ['followers', 'impressions', 'likes', 'reposts', 'replies', 'bookmarks', 'visits', 'clicks', 'posts'].forEach(x => { const v = num(d[x]); if (v < 0) throw new Error('No negative numbers'); m[x] = v; }); S.metrics.push(m); save(); closeModal(); rr();
    } else if (k === 'pin') { const p = T(d.pin); if (p && p.length < 4) return toast('Use at least 4 digits', true); S.settings.pinHash = p ? await sha(p) : ''; save(); closeModal(); toast(p ? 'PIN set' : 'PIN removed'); rr(); }
  } catch (err) { toast(err.message, true); }
});

/* ---------- lock + boot ---------- */
async function boot() {
  applyTheme();
  if (S.settings.pinHash && !sessionStorage.getItem('s412u')) {
    const l = document.createElement('div'); l.className = 'lock'; l.innerHTML = `<div class="box"><div class="logo" style="font-size:22px;margin-bottom:18px">STANDARD<b>412</b></div><input id="pin" type="password" inputmode="numeric" placeholder="PIN" style="text-align:center"><button class="btn pri block" id="pgo">Unlock</button></div>`; document.body.appendChild(l);
    const t = async () => { if (await sha($('#pin').value) === S.settings.pinHash) { sessionStorage.setItem('s412u', '1'); l.remove(); } else { toast('Wrong PIN', true); $('#pin').value = ''; } }; $('#pgo').onclick = t; $('#pin').onkeydown = e => e.key === 'Enter' && t();
  }
  window.addEventListener('hashchange', render); render();
  try { if (navigator.storage && navigator.storage.persist) navigator.storage.persist(); } catch (e) { /* ignore */ }
  fetchNews().then(f => { if (f.length) { toast(f.length + ' new Steelers stories'); rr(); } }).catch(() => { /* feed not set up yet */ });
  if ('serviceWorker' in navigator && location.protocol.startsWith('http')) navigator.serviceWorker.register('sw.js').catch(() => { });
}
if (typeof document !== 'undefined' && document.getElementById('view')) boot();
