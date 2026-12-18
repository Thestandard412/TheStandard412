/* STANDARD412 Command Center — core: state, helpers, approval gate, generators, agents.
   All data lives in this device's localStorage. Nothing is sent anywhere. */
'use strict';
const KEY = 's412_v1';
const NEWS_CATS = ['Breaking News','Transactions','Injuries','Coaching','Players','Trade Rumors','Game Day','NFL News'];
const POST_STATUSES = ['Draft','Needs Review','Approved','Scheduled','Published','Rejected'];
const LEAD_STATUSES = ['New Lead','Researching','Contact Recommended','Approved to Contact','Contacted','Awaiting Response','Negotiating','Partnership Secured','Declined'];
const POST_TYPES = ['Breaking News Post','Steelers News Post','Engagement Question','Opinion Post','Funny Post','Game Day Post','Player Spotlight','Statistical Post','Quote Post','Poll Idea','Multiple Post Ideas'];
const OUTREACH_TYPES = ['Professional email','X DM','Partnership proposal','Giveaway proposal','Follow-up message','Sponsorship pitch'];
const LABELS = ['Best Overall','Most Engaging','Most Controversial','Funny','Short and Direct'];

const DEF = () => ({
  v: 1,
  settings: {
    owner: 'Tony', brand: 'The Standard412', handle: '@TheStandard412', followers: 17000,
    voice: 'Knowledgeable, credible, confident, engaging, occasionally funny. Steelers Nation first. Natural language, no robotic AI wording, no needless all-caps.',
    hashtags: '#NFL #Steelers',
    sources: ['Steelers.com','NFL.com','ESPN','Associated Press','NFL Network','Pro Football Talk'],
    notify: { breaking: true, injury: true, transaction: true, approvals: true, reports: true },
    theme: 'dark', pinHash: ''
  },
  posts: [], approvals: [], leads: [], metrics: [], postPerf: [], news: [], notifs: [], activity: [],
  agents: { content: { last: null, on: true, result: '' }, growth: { last: null, on: true, result: '' }, analytics: { last: null, on: true, result: '' }, strategy: { last: null, on: true, result: '' } },
  sample: false, lastNewsFetch: null, hideInstall: false
});

let S = load();
function load() {
  try {
    const raw = JSON.parse(localStorage.getItem(KEY) || 'null');
    if (!raw) return DEF();
    return merge(DEF(), raw);
  } catch (e) { console.error(e); return DEF(); }
}
function merge(base, o) {
  for (const k of Object.keys(o)) {
    if (base[k] && typeof base[k] === 'object' && !Array.isArray(base[k]) && o[k] && typeof o[k] === 'object') base[k] = merge(base[k], o[k]);
    else base[k] = o[k];
  }
  return base;
}
function save() {
  try { localStorage.setItem(KEY, JSON.stringify(S)); return true; }
  catch (e) { toast('Could not save: storage full or blocked. Export a backup.', true); return false; }
}

/* ---------- helpers ---------- */
const uid = () => Math.random().toString(36).slice(2, 9) + Date.now().toString(36).slice(-4);
const now = () => new Date().toISOString();
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const num = v => { const n = Number(String(v ?? '').replace(/[, %]/g, '')); return isFinite(n) ? n : 0; };
const fmtN = n => n >= 1e6 ? (n / 1e6).toFixed(1) + 'M' : n >= 1e4 ? (n / 1e3).toFixed(1) + 'K' : Math.round(n).toLocaleString();
function ago(iso) {
  if (!iso) return '—';
  const d = (Date.now() - new Date(iso).getTime()) / 1000;
  if (isNaN(d)) return '—';
  if (d < 60) return 'just now'; if (d < 3600) return Math.floor(d / 60) + 'm ago';
  if (d < 86400) return Math.floor(d / 3600) + 'h ago'; if (d < 604800) return Math.floor(d / 86400) + 'd ago';
  return new Date(iso).toLocaleDateString();
}
const daysSince = iso => iso ? (Date.now() - new Date(iso).getTime()) / 86400000 : Infinity;
const norm = s => String(s || '').toLowerCase().replace(/^https?:\/\/(www\.)?/, '').replace(/\/+$/, '').replace(/^@/, '').trim();

function toast(msg, err) {
  const t = document.createElement('div'); t.className = 'toast' + (err ? ' err' : ''); t.textContent = msg;
  document.body.appendChild(t); setTimeout(() => t.remove(), 2600);
}
async function copyText(t) {
  try { await navigator.clipboard.writeText(t); toast('Copied'); }
  catch (e) {
    const ta = document.createElement('textarea'); ta.value = t; document.body.appendChild(ta); ta.select();
    try { document.execCommand('copy'); toast('Copied'); } catch (_) { toast('Copy failed — select the text manually', true); }
    ta.remove();
  }
}

/* ---------- activity + notifications ---------- */
function logAct(agent, text) { S.activity.unshift({ id: uid(), agent, text, time: now() }); S.activity = S.activity.slice(0, 200); }
const NOTIF_PREF = { 'Breaking': 'breaking', 'Injury': 'injury', 'Transaction': 'transaction', 'Approvals': 'approvals', 'Reports': 'reports' };
function notify({ cat, priority = 'normal', title, body = '', link = '' }) {
  const pref = NOTIF_PREF[cat];
  if (pref && S.settings.notify[pref] === false) return;
  if (S.notifs.some(n => !n.archived && n.title === title && n.link === link)) return;
  S.notifs.unshift({ id: uid(), cat, priority, title, body, link, time: now(), read: false, archived: false });
  S.notifs = S.notifs.slice(0, 300);
  if (priority === 'high' && 'Notification' in window && Notification.permission === 'granted' && document.visibilityState === 'visible') {
    try { new Notification(title, { body }); } catch (e) { /* ignore */ }
  }
}

/* ---------- approval gate ----------
   Every external action (publish, contact) must pass consume(): it requires an approval
   record the user explicitly approved, and each approval is single-use. */
function mkApproval(o) {
  if (S.approvals.some(a => a.status === 'pending' && a.refType === o.refType && a.refId === o.refId)) return null;
  const a = { id: uid(), status: 'pending', created: now(), used: false, ...o };
  S.approvals.unshift(a);
  notify({ cat: 'Approvals', priority: 'normal', title: 'Awaiting approval: ' + (o.title || 'item'), link: '#/approvals' });
  return a;
}
function decide(id, st) {
  const a = S.approvals.find(x => x.id === id); if (!a) return;
  a.status = st; a.decided = now();
  if (a.refType === 'post') {
    const p = S.posts.find(x => x.id === a.refId);
    if (p) {
      if (st === 'approved') { p.text = a.text ?? p.text; p.status = 'Approved'; }
      if (st === 'rejected') p.status = 'Rejected';
      if (st === 'later') p.status = 'Needs Review';
    }
  }
  if (a.refType === 'lead') {
    const l = S.leads.find(x => x.id === a.refId);
    if (l && st === 'approved') { l.status = 'Approved to Contact'; l.approvedMsg = a.text; l.updated = now(); }
    if (l && st === 'rejected') { l.status = l.status === 'Approved to Contact' ? 'Contact Recommended' : l.status; l.updated = now(); }
  }
  save();
}
function consume(refType, refId) {
  const a = S.approvals.find(x => x.refType === refType && x.refId === refId && x.status === 'approved' && !x.used);
  if (!a) return false;
  a.used = true; a.usedAt = now(); save(); return true;
}
function supersede(refType, refId) {
  S.approvals.forEach(a => { if (a.refType === refType && a.refId === refId && (a.status === 'approved' || a.status === 'pending') && !a.used) a.status = 'superseded'; });
}

/* ---------- posts ---------- */
function addPost({ text, cat, source = '', notes = '', time = '', status = 'Draft', agent = false }) {
  const p = { id: uid(), text, cat, source, notes, time, status, created: now(), agent };
  S.posts.unshift(p); return p;
}
function submitForReview(p, why, support) {
  if (/\[[^\]]*\]/.test(p.text)) return toast('Fill in the [bracketed] parts first', true), false;
  if (!p.text.trim()) return toast('Post is empty', true), false;
  p.status = 'Needs Review';
  mkApproval({ type: 'post', refType: 'post', refId: p.id, title: (p.cat || 'Post') + ' — ' + p.text.slice(0, 40), text: p.text,
    what: 'Publish this post on X as ' + S.settings.handle + ' (you copy and post it yourself).',
    why: why || 'Drafted for your review.', support: support || (p.source ? 'Source: ' + p.source : 'No source attached'),
    benefits: 'Keeps the feed active and on-brand.', risks: 'Verify facts and attribution before posting. Posts are never sent automatically.' });
  save(); return true;
}
function publishPost(p) {
  if (p.status !== 'Approved' && p.status !== 'Scheduled') return toast('Only approved posts can be marked published', true), false;
  if (!consume('post', p.id)) return toast('No unused approval found — re-approve this post first', true), false;
  p.status = 'Published'; p.published = now(); save(); return true;
}

/* ---------- content generator (templates; no AI API) ---------- */
function firstSentence(t, max = 220) {
  const s = String(t).replace(/\s+/g, ' ').trim(); const m = s.match(/^.{20,}?[.!?](\s|$)/);
  const r = (m ? m[0] : s).trim(); return r.length > max ? r.slice(0, max - 1).trim() + '…' : r;
}
function wrapPost(body, attr) {
  const tag = S.settings.hashtags || '#NFL #Steelers';
  return body.trim() + (attr ? '\n\nvia ' + attr.trim() : '') + '\n\n' + tag;
}
function generate(type, facts, attr, story) {
  facts = (facts || '').trim();
  const head = story ? story.title : firstSentence(facts || '');
  if (!head) throw new Error('Pick a story or type the facts first.');
  if (type === 'Breaking News Post' && story && story.verification === 'Rumor') throw new Error('That story is labeled a rumor — it does not qualify for 🚨BREAKING🚨.');
  if (type === 'Quote Post' && !attr.trim()) throw new Error('Quote posts need who said it in the attribution box.');
  const rest = facts.split('\n').slice(story ? 0 : 1).join(' ').trim();
  const B = {
    'Breaking News Post': [`🚨BREAKING🚨\n\n${head}`, `🚨BREAKING🚨\n\n${head}\n\nSteelers Nation, thoughts?`, `🚨BREAKING🚨\n\n${head}\n\nBold move. [your take]`, `🚨BREAKING🚨\n\n${head}\n\n[add your joke]`, `🚨BREAKING🚨 ${firstSentence(head, 150)}`],
    'Steelers News Post': [head, `${head}\n\nWhat's your reaction?`, `${head}\n\nHot take: [your take]. Agree or disagree?`, `${head}\n\n[add your joke]`, firstSentence(head, 160)],
    'Engagement Question': [`${firstSentence(head, 120)}\n\nWhere do you land on this, Steelers Nation?`, `Quick one: ${firstSentence(head, 120)}\n\nDrop your answer below.`, `Be honest: [your question about ${firstSentence(head, 60)}]`, `Settle this in the replies: [funny framing of ${firstSentence(head, 60)}]`, `Thoughts on this? ${firstSentence(head, 100)}`],
    'Opinion Post': [`My take: [your opinion]\n\nContext: ${head}`, `Say it with me: [your opinion].\n\n${head}\n\nAgree?`, `Unpopular opinion: [your opinion].\n\n${head}`, `[funny opinion]\n\n${head}`, `[one-line opinion] — ${firstSentence(head, 100)}`],
    'Funny Post': [`${head}\n\n[add your joke]`, `Steelers Nation right now:\n\n[your joke about: ${firstSentence(head, 80)}]`, `[roast-style joke]\n\n${firstSentence(head, 100)}`, `Me: "[joke setup]"\nSteelers: ${firstSentence(head, 80)}`, `[one-liner joke]`],
    'Game Day Post': [`Game day in Steelers Nation.\n\n${head}`, `It's game day. ${head}\n\nWho's your X-factor today?`, `Game day prediction: [your prediction].\n\n${head}`, `Game day mood: [funny line]\n\n${head}`, `Game day. ${firstSentence(head, 100)}`],
    'Player Spotlight': [`Player spotlight: ${head}${rest ? '\n\n' + rest : ''}`, `Player spotlight: ${head}\n\nWhat do you love most about his game?`, `Player spotlight: ${head}\n\nIs he underrated? [your take]`, `Player spotlight: ${head}\n\n[add your joke]`, `Spotlight: ${firstSentence(head, 140)}`],
    'Statistical Post': [`By the numbers:\n\n${head}${rest ? '\n' + rest : ''}`, `${head}\n\nDoes that surprise you?`, `${head}\n\nThe numbers say [your take].`, `${head}\n\nMath checks out. [add your joke]`, firstSentence(head, 160)],
    'Quote Post': [`"${head}"\n\n— ${attr}`, `"${head}"\n\n— ${attr}\n\nAgree with him?`, `"${head}"\n\n— ${attr}\n\nBold statement. [your take]`, `"${head}"\n\n— ${attr}\n\n[add your joke]`, `"${firstSentence(head, 140)}" — ${attr}`],
    'Poll Idea': [`Poll: ${firstSentence(head, 120)}\n\n[Option A]\n[Option B]`, `Steelers Nation, vote:\n\n${firstSentence(head, 120)}\n\n[Option A] / [Option B]`, `Poll: ${firstSentence(head, 100)}\n\n[Option A]\n[Option B]\n[Option C: spicy]`, `Poll: ${firstSentence(head, 100)}\n\n[Option A]\n[Joke option]`, `${firstSentence(head, 100)}\n\n[A] or [B]?`],
    'Multiple Post Ideas': [`${head}`, `Question angle: Where do you stand on this? ${firstSentence(head, 100)}`, `Opinion angle: [your take on ${firstSentence(head, 80)}]`, `Humor angle: [your joke about ${firstSentence(head, 80)}]`, `Stat angle: [add a verified stat about ${firstSentence(head, 80)}]`]
  };
  const bodies = B[type] || B['Steelers News Post'];
  const noAttr = type === 'Quote Post';
  return LABELS.map((label, i) => ({ label, text: wrapPost(bodies[i], noAttr ? '' : attr) }));
}
function claudePrompt(type, facts, attr, story) {
  const f = story ? `Headline: ${story.title}\nSource: ${story.source}\nLink: ${story.url || 'n/a'}\nStatus: ${story.verification}\n${facts}` : facts;
  return `You are the content writer for ${S.settings.brand} (${S.settings.handle}), a Pittsburgh Steelers media brand on X with ${S.settings.followers.toLocaleString()}+ followers.
Brand voice: ${S.settings.voice}

Task: write a "${type}".
Rules: concise; natural, not robotic; avoid unnecessary all-caps; never invent news, quotes, stats or sources; use ONLY the facts below; put reporter attribution at the end of the post; end every standard post with exactly: ${S.settings.hashtags}; do not start every post with an emoji; use 🚨BREAKING🚨 only if the facts are confirmed breaking news.
Give 5 variations labeled: ${LABELS.join(', ')}.

Facts:
${f}
Attribution: ${attr || '(none)'}`;
}

/* ---------- news ---------- */
function mergeNews(items) {
  const have = new Set(S.news.map(n => n.id));
  const haveUrl = new Set(S.news.filter(n => n.url).map(n => norm(n.url)));
  const fresh = [];
  for (const it of items) {
    if (!it || !it.title) continue;
    const id = it.id || uid();
    if (have.has(id) || (it.url && haveUrl.has(norm(it.url)))) continue;
    const n = { id, title: it.title, summary: it.summary || '', source: it.source || 'Unknown', url: it.url || '', time: it.time || now(), cat: NEWS_CATS.includes(it.cat) ? it.cat : 'NFL News', verification: it.verification || 'Unverified', importance: it.importance || 'low', manual: !!it.manual, dismissed: false };
    S.news.push(n); fresh.push(n); have.add(id);
  }
  S.news.sort((a, b) => new Date(b.time) - new Date(a.time));
  S.news = S.news.slice(0, 400);
  return fresh;
}
async function fetchNews() {
  const res = await fetch('data/news.json?t=' + Date.now(), { cache: 'no-store' });
  if (!res.ok) throw new Error('news.json not found (' + res.status + '). Set up the free GitHub fetcher — see README.');
  const j = await res.json();
  const fresh = mergeNews(j.items || []);
  S.lastNewsFetch = now(); S.newsFeedUpdated = j.updated || null;
  for (const n of fresh) {
    if (daysSince(n.time) > 2) continue;
    if (n.cat === 'Breaking News' || n.importance === 'high') notify({ cat: 'Breaking', priority: 'high', title: n.title, body: n.source, link: '#/news' });
    else if (n.cat === 'Injuries' && n.importance !== 'low') notify({ cat: 'Injury', priority: 'normal', title: n.title, body: n.source, link: '#/news' });
    else if (n.cat === 'Transactions' && n.importance !== 'low') notify({ cat: 'Transaction', priority: 'normal', title: n.title, body: n.source, link: '#/news' });
  }
  save(); return fresh;
}

/* ---------- analytics ---------- */
const er = m => num(m.impressions) ? (num(m.likes) + num(m.reposts) + num(m.replies) + num(m.bookmarks)) / num(m.impressions) : 0;
const metricsSorted = () => [...S.metrics].sort((a, b) => a.date.localeCompare(b.date));
function rangeSum(rows, key) { return rows.reduce((s, m) => s + num(m[key]), 0); }
function periodRows(days, offset = 0) {
  const end = Date.now() - offset * 86400000, start = end - days * 86400000;
  return S.metrics.filter(m => { const t = new Date(m.date).getTime(); return t > start && t <= end; });
}
function parseCSV(text) {
  const rows = []; let row = [], cur = '', q = false;
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (q) { if (c === '"') { if (text[i + 1] === '"') { cur += '"'; i++; } else q = false; } else cur += c; }
    else if (c === '"') q = true;
    else if (c === ',') { row.push(cur); cur = ''; }
    else if (c === '\n' || c === '\r') { if (c === '\r' && text[i + 1] === '\n') i++; row.push(cur); cur = ''; if (row.some(x => x.trim())) rows.push(row); row = []; }
    else cur += c;
  }
  row.push(cur); if (row.some(x => x.trim())) rows.push(row);
  return rows;
}
function toCSV(rows, cols) {
  const q = v => { v = String(v ?? ''); return /[",\n]/.test(v) ? '"' + v.replace(/"/g, '""') + '"' : v; };
  return [cols.join(','), ...rows.map(r => cols.map(c => q(r[c])).join(','))].join('\n');
}
function importAnalyticsCSV(text) {
  const rows = parseCSV(text); if (rows.length < 2) throw new Error('CSV needs a header row and at least one data row.');
  const head = rows[0].map(h => h.trim().toLowerCase());
  const find = (...ks) => head.findIndex(h => ks.some(k => h.includes(k)));
  const iDate = find('date', 'time'), iTxt = find('post text', 'text', 'tweet');
  const col = { impressions: find('impression'), likes: find('like'), reposts: find('repost', 'retweet'), replies: find('repl'), bookmarks: find('bookmark'), visits: find('profile visit', 'visits'), clicks: find('link click', 'url click', 'clicks'), followers: find('follower'), posts: find('posts', 'tweets published') };
  if (iDate < 0) throw new Error('Could not find a date column.');
  let m = 0, p = 0;
  for (const r of rows.slice(1)) {
    const d = new Date(r[iDate]); if (isNaN(d)) continue;
    const g = k => col[k] >= 0 ? num(r[col[k]]) : 0;
    if (iTxt >= 0 && r[iTxt]) {
      const id = 'p_' + norm(r[iTxt]).slice(0, 40) + d.getTime();
      if (S.postPerf.some(x => x.id === id)) continue;
      S.postPerf.push({ id, date: d.toISOString(), text: r[iTxt], cat: '', impressions: g('impressions'), likes: g('likes'), reposts: g('reposts'), replies: g('replies'), bookmarks: g('bookmarks') }); p++;
    } else {
      const date = d.toISOString().slice(0, 10);
      if (S.metrics.some(x => x.date === date && !x.sample)) continue;
      S.metrics.push({ date, followers: g('followers'), impressions: g('impressions'), likes: g('likes'), reposts: g('reposts'), replies: g('replies'), bookmarks: g('bookmarks'), visits: g('visits'), clicks: g('clicks'), posts: g('posts') }); m++;
    }
  }
  save(); return { m, p };
}
function insights() {
  const out = [];
  const cur = periodRows(7), prev = periodRows(7, 7);
  if (cur.length && prev.length) {
    const ci = rangeSum(cur, 'impressions'), pi = rangeSum(prev, 'impressions');
    if (pi) out.push(`Impressions ${ci >= pi ? 'up' : 'down'} ${Math.abs(Math.round((ci - pi) / pi * 100))}% vs the previous 7 days (${fmtN(ci)} vs ${fmtN(pi)}).`);
    const ce = cur.reduce((s, m) => s + er(m), 0) / cur.length, pe = prev.reduce((s, m) => s + er(m), 0) / prev.length;
    out.push(`Avg engagement rate ${(ce * 100).toFixed(2)}% (previous 7 days: ${(pe * 100).toFixed(2)}%).`);
  }
  const pp = S.postPerf;
  if (pp.length >= 5) {
    const eng = p => num(p.likes) + num(p.reposts) + num(p.replies) + num(p.bookmarks);
    const top = [...pp].sort((a, b) => eng(b) - eng(a))[0];
    out.push(`Top post so far: "${top.text.slice(0, 70)}…" with ${fmtN(eng(top))} engagements.`);
    const byH = {}; pp.forEach(p => { const h = new Date(p.date).getHours(); (byH[h] = byH[h] || []).push(eng(p)); });
    const best = Object.entries(byH).filter(([, v]) => v.length >= 2).map(([h, v]) => [h, v.reduce((a, b) => a + b, 0) / v.length]).sort((a, b) => b[1] - a[1])[0];
    if (best) out.push(`Posts around ${((+best[0] + 11) % 12) + 1}${+best[0] < 12 ? 'am' : 'pm'} average the most engagement in your data (needs more samples to be reliable).`);
    const byC = {}; pp.filter(p => p.cat).forEach(p => (byC[p.cat] = byC[p.cat] || []).push(eng(p)));
    const cs = Object.entries(byC).map(([c, v]) => [c, v.reduce((a, b) => a + b, 0) / v.length, v.length]).sort((a, b) => b[1] - a[1]);
    if (cs.length >= 2) out.push(`Best category: ${cs[0][0]} (avg ${fmtN(cs[0][1])}); weakest: ${cs[cs.length - 1][0]} (avg ${fmtN(cs[cs.length - 1][1])}).`);
    else out.push('Tag your posts with a category (Analytics → Top posts) to unlock category insights.');
  }
  if (!out.length) out.push('Not enough data yet. Import an X analytics CSV or add daily metrics manually.');
  return out;
}
function report(days) {
  const cur = periodRows(days), prev = periodRows(days, days);
  const name = days === 7 ? 'Weekly' : 'Monthly';
  if (!cur.length) return `${name} report: no metrics entered for the last ${days} days.`;
  const f = k => rangeSum(cur, k);
  const sorted = [...cur].sort((a, b) => a.date.localeCompare(b.date));
  const fg = sorted.length > 1 ? num(sorted[sorted.length - 1].followers) - num(sorted[0].followers) : 0;
  const ci = f('impressions'), pi = rangeSum(prev, 'impressions');
  const eng = f('likes') + f('reposts') + f('replies') + f('bookmarks');
  return `${name} performance report — ${S.settings.brand}\n${new Date().toLocaleDateString()}${S.sample ? '\n(Includes SAMPLE data)' : ''}\n\nDays with data: ${cur.length}\nImpressions: ${fmtN(ci)}${pi ? ` (${ci >= pi ? '+' : ''}${Math.round((ci - pi) / pi * 100)}% vs prior)` : ''}\nEngagements: ${fmtN(eng)} (${ci ? (eng / ci * 100).toFixed(2) : '0.00'}% rate)\nLikes ${fmtN(f('likes'))} · Reposts ${fmtN(f('reposts'))} · Replies ${fmtN(f('replies'))} · Bookmarks ${fmtN(f('bookmarks'))}\nProfile visits ${fmtN(f('visits'))} · Link clicks ${fmtN(f('clicks'))}\nPosts: ${fmtN(f('posts'))}\nFollower change (first→last entry): ${fg >= 0 ? '+' : ''}${fg}\n\nInsights:\n- ${insights().join('\n- ')}`;
}

/* ---------- leads / outreach ---------- */
function dupLead(l, exceptId) {
  const n = norm(l.name), w = norm(l.website), s = norm(l.social);
  return S.leads.find(x => x.id !== exceptId && (norm(x.name) === n || (w && norm(x.website) === w) || (s && norm(x.social) === s)));
}
function setLeadStatus(l, st) {
  if (st === 'Approved to Contact' && l.status !== st) return toast('Use "Request approval" — status changes to Approved only after you approve in the Approval Center', true), false;
  if (st === 'Contacted' && l.status !== 'Contacted') {
    if (!consume('lead', l.id)) return toast('Contacting requires an approved message first', true), false;
  }
  l.status = st; l.updated = now(); save(); return true;
}
function outreach(type, l) {
  const s = S.settings, fol = s.followers.toLocaleString() + '+';
  const idea = l.idea ? l.idea : 'a collaboration that gives both audiences something valuable';
  const intro = `I run ${s.brand} (${s.handle}), a Pittsburgh Steelers media brand on X with ${fol} followers.`;
  const T = {
    'Professional email': `Subject: Partnership idea — ${s.brand} x ${l.name}\n\nHi ${l.name} team,\n\n${intro}${l.why ? ' ' + l.why : ''}\n\nI'd love to explore ${idea}.\n\nWould you be open to a quick conversation this week?\n\nThanks,\n${s.owner}\n${s.brand}`,
    'X DM': `Hey! ${s.owner} here from ${s.handle}. ${intro.replace(/^I run/, 'I run')} Would love to explore ${idea}. Open to chatting?`,
    'Partnership proposal': `Subject: Proposal — ${s.brand} x ${l.name}\n\nHi ${l.name} team,\n\n${intro}\n\nProposal: ${idea}.\n\nWhat ${s.brand} brings: a engaged Steelers audience, consistent content, and credible, on-brand promotion.\nWhat we'd need from you: [details]\nSuggested next step: a 15-minute call.\n\nBest,\n${s.owner}\n${s.brand}`,
    'Giveaway proposal': `Subject: Giveaway collaboration — ${s.brand} x ${l.name}\n\nHi ${l.name} team,\n\n${intro}\n\nI'd like to run a giveaway featuring [item/experience from ${l.name}]. It would be promoted to my audience with proper credit and a clear call to action. ${l.idea ? 'Idea: ' + l.idea + '.' : ''}\n\nHappy to share past giveaway results. Interested?\n\nThanks,\n${s.owner}\n${s.brand}`,
    'Follow-up message': `Hi ${l.name} team — following up on my earlier note about ${idea}. Still very interested if the timing works. Happy to adjust the idea to fit your goals.\n\nThanks,\n${s.owner} (${s.handle})`,
    'Sponsorship pitch': `Subject: Sponsorship opportunity — ${s.brand}\n\nHi ${l.name} team,\n\n${intro}\n\nI'm opening a limited number of sponsored placements for brands that fit Steelers fans. For ${l.name}, I could see ${idea}.\n\nI can send audience details and format options. Would that be useful?\n\nThanks,\n${s.owner}\n${s.brand}`
  };
  return T[type] || T['Professional email'];
}
function researchPrompt() {
  return `Research real, currently active partnership and networking opportunities for ${S.settings.brand} (${S.settings.handle}), a Pittsburgh Steelers media brand on X (${S.settings.followers.toLocaleString()}+ followers). Targets: Steelers creators/podcasters, Pittsburgh sports media, memorabilia companies, ticket companies, merchandise brands, local Pittsburgh businesses, brands that sponsor sports creators.
Only include organizations you can verify exist, with real public websites/accounts. Do not invent contact info — leave it blank if you can't find it. Prefer quality and fit over quantity (max 10).
Return ONLY a JSON array, each item: {"name":"","website":"","social":"","contact":"","category":"","why":"why relevant","fit":"High|Medium|Low","idea":"collaboration idea"}
Already in my CRM (skip these): ${S.leads.map(l => l.name).join(', ') || 'none'}`;
}
function importLeads(arr) {
  if (!Array.isArray(arr)) throw new Error('Expected a JSON array of leads.');
  let added = 0, dup = 0;
  for (const x of arr) {
    if (!x || !String(x.name || '').trim()) continue;
    const l = { id: uid(), name: String(x.name).trim(), website: x.website || '', social: x.social || '', contact: x.contact || '', category: x.category || '', why: x.why || '', fit: x.fit || '', idea: x.idea || '', status: 'New Lead', created: now(), updated: now(), notes: '' };
    if (dupLead(l)) { dup++; continue; }
    S.leads.unshift(l); added++;
  }
  save(); return { added, dup };
}

/* ---------- recommendations (computed from real state only) ---------- */
function recommendations() {
  const r = [];
  const pend = S.approvals.filter(a => a.status === 'pending').length;
  if (pend) r.push({ t: `${pend} item${pend > 1 ? 's' : ''} waiting for your approval.`, go: '#/approvals', b: 'Review' });
  const hot = S.news.filter(n => !n.dismissed && daysSince(n.time) < 1 && (n.cat === 'Breaking News' || n.importance === 'high') && !S.posts.some(p => p.newsId === n.id));
  hot.slice(0, 2).forEach(n => r.push({ t: `Important story with no draft yet: ${n.title.slice(0, 80)}`, go: '#/studio?news=' + n.id, b: 'Draft post' }));
  const stale = S.leads.filter(l => ['Contacted', 'Awaiting Response'].includes(l.status) && daysSince(l.updated) > 7);
  if (stale.length) r.push({ t: `${stale.length} lead${stale.length > 1 ? 's' : ''} with no update in 7+ days — consider a follow-up.`, go: '#/leads', b: 'Open CRM' });
  const sec = S.leads.filter(l => l.status === 'Partnership Secured').length;
  if (!S.leads.length) r.push({ t: 'No leads in the CRM yet. Use the research prompt to find real partners.', go: '#/leads', b: 'Find partners' });
  const latest = metricsSorted().slice(-1)[0];
  if (!latest || daysSince(latest.date) > 7) r.push({ t: 'No analytics entered in the last 7 days. Import your X analytics CSV.', go: '#/analytics', b: 'Add data' });
  if (!S.posts.some(p => p.status === 'Published' && daysSince(p.published) < 3) && S.posts.length) r.push({ t: 'Nothing marked published in 3 days.', go: '#/studio', b: 'Create post' });
  if (sec) r.push({ t: `${sec} active partnership${sec > 1 ? 's' : ''} — consider a giveaway or content tie-in.`, go: '#/leads', b: 'View' });
  return r.slice(0, 5);
}

/* ---------- agents (each run does real work on real data and logs what it actually did) ---------- */
const AGENTS = {
  content: { name: '412 Content Machine', desc: 'Loads new Steelers stories, ranks them, drafts posts for your review.', does: 'Reads data/news.json (filled hourly by the free GitHub fetcher), finds stories you have not seen, notifies on important ones, and drafts up to 2 posts into the approval queue.' },
  growth: { name: '412 Growth Scout', desc: 'Keeps the partnership CRM clean and flags follow-ups.', does: 'Reviews your CRM, flags stale leads, and drafts follow-ups for approval. It cannot browse the web by itself — use "Copy research prompt" in Claude, then import the leads.' },
  analytics: { name: '412 Analytics Manager', desc: 'Reviews your performance data and trends.', does: 'Compares recent periods using the metrics you imported or entered. No data, no report.' },
  strategy: { name: '412 Strategy Manager', desc: 'Weighs the whole operation and sets priorities.', does: 'Summarizes approvals, pipeline, content cadence and data freshness into a priority list.' }
};
async function runAgent(key) {
  const a = S.agents[key]; let res = '';
  try {
    if (key === 'content') {
      let fresh = [];
      try { fresh = await fetchNews(); } catch (e) { res = 'News feed unavailable: ' + e.message; }
      if (!res) {
        const cand = fresh.filter(n => !n.dismissed && daysSince(n.time) < 3 && n.verification !== 'Rumor' && n.verification !== 'Unverified').sort((x, y) => (y.importance === 'high') - (x.importance === 'high')).slice(0, 2);
        let drafted = 0;
        for (const n of cand) {
          if (S.posts.some(p => p.newsId === n.id)) continue;
          const body = generate(n.cat === 'Breaking News' && n.verification === 'Official' ? 'Breaking News Post' : 'Steelers News Post', '', n.source, n)[0].text;
          const p = addPost({ text: body, cat: n.cat, source: n.source + (n.url ? ' — ' + n.url : ''), agent: true }); p.newsId = n.id;
          submitForReview(p, `New ${n.verification.toLowerCase()} story from ${n.source}.`, `${n.title} (${n.url || 'no link'})`); drafted++;
        }
        res = `${fresh.length} new stor${fresh.length === 1 ? 'y' : 'ies'} found; ${drafted} draft${drafted === 1 ? '' : 's'} sent for approval.`;
      }
    } else if (key === 'growth') {
      if (!S.leads.length) res = 'CRM is empty — nothing to review. Use "Copy research prompt" in Partnerships.';
      else {
        let n = 0;
        S.leads.filter(l => ['Contacted', 'Awaiting Response'].includes(l.status) && daysSince(l.updated) > 7).forEach(l => {
          const ap = mkApproval({ type: 'outreach', refType: 'lead', refId: l.id, title: 'Follow up with ' + l.name, text: outreach('Follow-up message', l),
            what: `Send a follow-up to ${l.name} (you send it yourself).`, why: `No update for ${Math.floor(daysSince(l.updated))} days.`, support: `Status: ${l.status}. ${l.why || ''}`, benefits: 'Keeps the opportunity warm.', risks: 'Could feel pushy if they already declined informally.' });
          if (ap) n++;
        });
        res = `Reviewed ${S.leads.length} leads; ${n} follow-up${n === 1 ? '' : 's'} queued for approval.`;
      }
    } else if (key === 'analytics') {
      if (S.metrics.length < 2) res = 'Not enough data (need at least 2 daily entries). Import a CSV in Analytics.';
      else { res = insights()[0]; notify({ cat: 'Reports', title: 'Analytics review complete', body: res, link: '#/analytics' }); }
    } else if (key === 'strategy') {
      const pend = S.approvals.filter(x => x.status === 'pending').length, rec = recommendations();
      res = `${pend} pending approvals, ${S.leads.length} leads (${S.leads.filter(l => l.status === 'Partnership Secured').length} secured), ${S.posts.filter(p => p.status === 'Published').length} posts published. Top priority: ${rec[0] ? rec[0].t : 'nothing urgent.'}`;
    }
  } catch (e) { res = 'Error: ' + e.message; }
  a.last = now(); a.result = res; logAct(AGENTS[key].name, res);
  if (key !== 'analytics') notify({ cat: 'Agents', title: AGENTS[key].name + ' finished', body: res, link: '#/agents' });
  save(); return res;
}

/* ---------- samples ---------- */
function loadSample() {
  removeSample();
  const base = 16800, cats = ['News', 'Engagement', 'Opinion', 'Humor'];
  for (let i = 13; i >= 0; i--) {
    const d = new Date(Date.now() - i * 86400000).toISOString().slice(0, 10), imp = 20000 + Math.round(Math.sin(i) * 4000) + (14 - i) * 600;
    S.metrics.push({ date: d, followers: base + (14 - i) * 14, impressions: imp, likes: Math.round(imp * .02), reposts: Math.round(imp * .004), replies: Math.round(imp * .002), bookmarks: Math.round(imp * .001), visits: 300 + i * 3, clicks: 40 + i, posts: 3, sample: true });
  }
  for (let i = 0; i < 8; i++) {
    const d = new Date(Date.now() - i * 8 * 3600000); const imp = 4000 + i * 900 % 5000;
    S.postPerf.push({ id: 'sample' + i, date: d.toISOString(), text: 'SAMPLE post ' + (i + 1) + ' — placeholder text for chart preview', cat: cats[i % 4], impressions: imp, likes: Math.round(imp * (.01 + (i % 4) * .006)), reposts: Math.round(imp * .003), replies: Math.round(imp * .002), bookmarks: Math.round(imp * .001), sample: true });
  }
  S.sample = true; save();
}
function removeSample() { S.metrics = S.metrics.filter(m => !m.sample); S.postPerf = S.postPerf.filter(m => !m.sample); S.sample = false; save(); }
async function sha(t) { const b = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(t)); return [...new Uint8Array(b)].map(x => x.toString(16).padStart(2, '0')).join(''); }

if (typeof module !== 'undefined') module.exports = { get S() { return S; }, generate, importAnalyticsCSV, parseCSV, decide, consume, submitForReview, publishPost, addPost, mkApproval, setLeadStatus, importLeads, mergeNews, runAgent, insights, report, outreach, recommendations, dupLead };
