/* 名字打码 1.3.0 —— 只改显示，不动聊天记录。魔法棒 → 名字打码 */
(() => {
'use strict';
const VER = '1.3.0', KEY = 'st-dama-v1';
const DEF = { on: false, user: 'role', char: 'role', other: 'block', userTxt: '', charTxt: '', otherTxt: '', extra: [], pickUser: false, autoUser: true, autoChar: true, users: [], chars: [], extraOff: [], where: { name: true, body: true, avatar: false } };
let S = load();
try { if (S.pickUser && !(S.users || []).length) { const c0 = ctx(); if (c0 && c0.name1) S.users = [String(c0.name1).trim()]; } S.pickUser = false; } catch (e) { /* ignore */ } let busy = false, obs = null, raf = 0, rootEl = null, tapSent = null;
function load() { try { const v = JSON.parse(localStorage.getItem(KEY) || 'null'); return Object.assign({}, DEF, v || {}, { where: Object.assign({}, DEF.where, (v && v.where) || {}) }); } catch (e) { return JSON.parse(JSON.stringify(DEF)); } }
function save() { try { localStorage.setItem(KEY, JSON.stringify(S)); } catch (e) { /* ignore */ } }
function ctx() { try { return (window.SillyTavern && window.SillyTavern.getContext && window.SillyTavern.getContext()) || null; } catch (e) { return null; } }
const MODES = [['role', '换成 user / char'], ['custom', '自定义'], ['block', '方块 ██'], ['star', '星号 **'], ['first', '保留首字'], ['bar', '黑条'], ['blur', '模糊']];
const ROLE = { user: 'user', char: 'char', other: 'NPC' };
function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c])); }
function reEsc(s) { return s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'); }
function len(s) { return Array.from(s).length; }
// 一个名字按某种方式打码后的样子；bar / blur 返回 null（用样式盖住原字）
function maskText(name, kind) {
    const m = S[kind];
    if (m === 'role') return ROLE[kind];
    if (m === 'custom') return (S[kind + 'Txt'] || '').trim() || ROLE[kind];
    if (m === 'block') return '█'.repeat(Math.min(Math.max(len(name), 2), 6));
    if (m === 'star') return '*'.repeat(Math.min(Math.max(len(name), 2), 6));
    if (m === 'first') { const a = Array.from(name); return a[0] + '*'.repeat(Math.min(Math.max(a.length - 1, 1), 5)); }
    return null;
}
function maskSpan(name, kind) {
    const t = maskText(name, kind), m = S[kind];
    if (t == null) return `<span class="dm-m dm-${m}" data-o="${esc(name)}">${esc(name)}</span>`;
    return `<span class="dm-m" data-o="${esc(name)}">${esc(t)}</span>`;
}
// 当前要打码的名字：我（persona）、角色（群聊里所有成员）、其他名字
function targets() {
    const c = ctx() || {}; const out = [];
    const add = (n, kind) => { n = String(n || '').trim(); if (n && !out.some(x => x.n === n)) out.push({ n, kind }); };
    (S.users || []).forEach(n => add(n, 'user'));
    if (S.autoUser) userNow().forEach(n => add(n, 'user'));
    charNames().forEach(n => { if (picked(n, 'char')) add(n, 'char'); });
    (S.extra || []).forEach(n => { if (picked(n, 'other')) add(n, 'other'); });
    return out.sort((a, b) => len(b.n) - len(a.n));
}
// 当前聊天里的角色（群聊是所有成员）
function charNames() {
    const c = ctx() || {}; const out = [];
    const add = n => { n = String(n || '').trim(); if (n && out.indexOf(n) < 0) out.push(n); };
    try {
        if (c.groupId && Array.isArray(c.groups)) {
            const g = c.groups.find(x => x.id === c.groupId);
            if (g && Array.isArray(g.members)) (c.characters || []).forEach(ch => { if (ch && g.members.indexOf(ch.avatar) >= 0) add(ch.name); });
        }
    } catch (e) { /* ignore */ }
    if (!c.groupId) add(c.name2);
    return out;
}
// 酒馆里所有用户人设的名字（不止当前这个）
function userNames() {
    const c = ctx() || {}; const out = [];
    const add = n => { n = String(n || '').trim(); if (n && out.indexOf(n) < 0) out.push(n); };
    add(c.name1);
    try { const pu = c.powerUserSettings || c.power_user || (window.power_user) || {}; const ps = pu.personas || {}; Object.keys(ps).forEach(k => add(ps[k])); } catch (e) { /* ignore */ }
    try { document.querySelectorAll('#user_avatar_block .avatar-container').forEach(el => { const n = el.querySelector('.ch_name'); if (n) add(n.textContent); }); } catch (e) { /* ignore */ }
    try { document.querySelectorAll('#chat .mes[is_user="true"]').forEach(m => add(m.getAttribute('ch_name'))); } catch (e) { /* ignore */ }
    (S.users || []).forEach(add);
    return out;
}
// 当前人设 + 聊天里出现过的我方名字
function userNow() { const c = ctx() || {}; const o = []; const a = n => { n = String(n || '').trim(); if (n && o.indexOf(n) < 0) o.push(n); }; a(c.name1); try { document.querySelectorAll('#chat .mes[is_user="true"]').forEach(m => a(m.getAttribute('ch_name'))); } catch (e) { /* ignore */ } return o; }
// 只有选中的才打码
function picked(n, kind) {
    const c = ctx() || {};
    if (kind === 'user') return (S.users || []).indexOf(n) >= 0 || (S.autoUser && userNow().indexOf(n) >= 0);
    if (kind === 'char') return (S.chars || []).indexOf(n) >= 0 || (S.autoChar && charNames().indexOf(n) >= 0);
    return (S.extra || []).indexOf(n) >= 0 && (S.extraOff || []).indexOf(n) < 0;
}
function buildRe(list) {
    // 正文里：单个汉字的名字不打（会把「我」「你」这种字都盖掉）；英文名按整词
    const parts = list.filter(t => len(t.n) >= 2 || /^[A-Za-z]{2,}$/.test(t.n)).map(t => /^[A-Za-z0-9 ._-]+$/.test(t.n) ? `\\b${reEsc(t.n)}\\b` : reEsc(t.n));
    return parts.length ? new RegExp(parts.join('|'), 'gi') : null;
}
function maskBody(el, list, re) {
    if (!re) return;
    const w = document.createTreeWalker(el, NodeFilter.SHOW_TEXT, { acceptNode: n => (n.parentElement && n.parentElement.closest('.dm-m, code, pre, script, style, textarea')) ? NodeFilter.FILTER_REJECT : NodeFilter.FILTER_ACCEPT });
    const nodes = []; let n; while ((n = w.nextNode())) { re.lastIndex = 0; if (re.test(n.nodeValue)) nodes.push(n); }
    nodes.forEach(tn => {
        re.lastIndex = 0;
        const html = esc(tn.nodeValue).replace(new RegExp(re.source, 'gi'), m0 => { const raw = m0.replace(/&amp;/g, '&'); const t = list.find(x => x.n.toLowerCase() === raw.toLowerCase()) || { n: raw, kind: 'other' }; return maskSpan(raw, t.kind); });
        const span = document.createElement('span'); span.className = 'dm-wrap'; span.innerHTML = html;
        tn.parentNode.replaceChild(span, tn);
    });
}
function maskName(mes) {
    const nt = mes.querySelector('.name_text');
    const name = String(mes.getAttribute('ch_name') || (nt && nt.textContent) || '').trim(); if (!name) return;
    const kind = mes.getAttribute('is_user') === 'true' ? 'user' : ((S.extra || []).indexOf(name) >= 0 ? 'other' : 'char');
    if (!picked(name, kind)) return;
    // 名字可能被美化脚本放在别处：正文以外、文字正好是这个名字的地方都打
    const w = document.createTreeWalker(mes, NodeFilter.SHOW_TEXT, { acceptNode: n => (n.parentElement && n.parentElement.closest('.mes_text, .dm-m, .dm-nm, script, style, textarea, .mes_buttons, .extraMesButtons')) ? NodeFilter.FILTER_REJECT : NodeFilter.FILTER_ACCEPT });
    const hit = []; let n; while ((n = w.nextNode())) if (n.nodeValue.trim() === name) hit.push(n);
    hit.forEach(tn => { const s = document.createElement('span'); s.className = 'dm-nm'; s.dataset.o = tn.nodeValue; s.innerHTML = maskSpan(name, kind); tn.parentNode.replaceChild(s, tn); });
}
function unmaskAll() {
    document.querySelectorAll('#chat .name_text[data-dm-o]').forEach(nt => { nt.textContent = nt.dataset.dmO; delete nt.dataset.dmO; });
    document.querySelectorAll('#chat .dm-nm').forEach(s => s.parentNode.replaceChild(document.createTextNode(s.dataset.o), s));
    document.querySelectorAll('#chat .dm-wrap').forEach(w => { const t = document.createTextNode(Array.from(w.childNodes).map(c => c.nodeType === 3 ? c.nodeValue : (c.dataset && c.dataset.o != null ? c.dataset.o : c.textContent)).join('')); w.parentNode.replaceChild(t, w); });
    document.querySelectorAll('#chat .mes[data-dm]').forEach(m => m.removeAttribute('data-dm'));
}
function apply() {
    raf = 0; const chat = document.getElementById('chat'); if (!chat) return;
    busy = true;
    try {
        unmaskAll();
        document.body.classList.toggle('dm-av', !!(S.on && S.where.avatar));
        if (S.on) {
            const list = targets(), re = buildRe(list);
            chat.querySelectorAll('.mes').forEach(m => {
                if (m.getAttribute('is_system') === 'true') return;
                try { if (S.where.name) maskName(m); } catch (e) { /* ignore */ }
                try { if (S.where.body) { const mt = m.querySelector('.mes_text'); if (mt) maskBody(mt, list, re); } } catch (e) { /* ignore */ }
                m.setAttribute('data-dm', '1');
            });
        }
    } finally { if (obs) obs.takeRecords(); busy = false; }
    upWand();
}
// 兜底：每 1.5 秒看一眼，有没打上码的楼层就补
setInterval(() => { try { if (!S.on) return; watch(); const ch = document.getElementById('chat'); if (ch && ch.querySelector('.mes:not([data-dm]):not([is_system="true"])')) soon(); } catch (e) { /* ignore */ } }, 1500);
function soon() { if (!raf) raf = requestAnimationFrame(apply); }
function watch() {
    const chat = document.getElementById('chat'); if (!chat) return false;
    if (obs && obs._el === chat && chat.isConnected) return true;
    if (obs) obs.disconnect();
    obs = new MutationObserver(() => { if (!busy && S.on) soon(); });
    obs._el = chat; obs.observe(chat, { childList: true, subtree: true, characterData: true });
    return true;
}
/* ---------------- 设置页 ---------------- */
const CSS = `
body.dm-av #chat .mes .avatar img { filter: blur(7px) !important; }
#chat .dm-m.dm-bar { background: #111 !important; color: transparent !important; border-radius: 3px; padding: 0 2px; -webkit-user-select: none; user-select: none; }
#chat .dm-m.dm-blur { filter: blur(5px); -webkit-user-select: none; user-select: none; }
#dm-root { position: fixed; inset: 0; z-index: 99999; background: rgba(0,0,0,.28); display: flex; align-items: flex-end; justify-content: center; font-family: -apple-system, "PingFang SC", "Helvetica Neue", Arial, sans-serif; touch-action: manipulation; -webkit-tap-highlight-color: transparent; }
#dm-root * { box-sizing: border-box; touch-action: manipulation; }
#dm-root .dm-sheet { width: 100%; max-width: 520px; max-height: 92vh; max-height: 92dvh; background: #f7f7f7; color: #222; border-radius: 18px 18px 0 0; display: flex; flex-direction: column; overflow: hidden; }
#dm-root .dm-hd { flex: none; height: 52px; display: flex; align-items: center; justify-content: center; position: relative; background: #fff; border-bottom: 1px solid #eee; font-size: 16px; font-weight: 600; }
#dm-root .dm-x { position: absolute; right: 8px; top: 6px; width: 40px; height: 40px; border: 0; background: none; font-size: 22px; line-height: 40px; color: #333; cursor: pointer; padding: 0; }
#dm-root .dm-bd { flex: 1; overflow-y: auto; padding: 12px 14px 28px; scrollbar-width: none; }
#dm-root .dm-bd::-webkit-scrollbar { display: none; }
#dm-root .dm-card { background: #fff; border-radius: 12px; padding: 12px 14px; margin-bottom: 12px; }
#dm-root .dm-row { display: flex; align-items: center; justify-content: space-between; gap: 10px; min-height: 30px; font-size: 15px; }
#dm-root .dm-row + .dm-row { margin-top: 10px; }
#dm-root .dm-t { font-size: 15px; font-weight: 600; margin-bottom: 8px; }
#dm-root .dm-t small { font-weight: 400; color: #999; font-size: 12.5px; margin-left: 6px; }
#dm-root .dm-sub { font-size: 12.5px; color: #999; margin-top: 6px; line-height: 1.5; }
#dm-root .dm-chips { display: flex; flex-wrap: wrap; gap: 7px; }
#dm-root .dm-chip { border: 1px solid #e3e3e3; background: #fff; color: #333; border-radius: 15px; height: 30px; padding: 0 12px; font-size: 13px; cursor: pointer; }
#dm-root .dm-chip.on { background: #222; border-color: #222; color: #fff; }
#dm-root .dm-chip em { font-style: normal; font-size: 11px; color: #999; margin-left: 4px; }
#dm-root .dm-chip.on em { color: #bbb; }
#dm-root .dm-in { display: flex; align-items: center; margin-top: 9px; background: #f3f3f3; border-radius: 10px; padding: 0 4px 0 12px; height: 38px; }
#dm-root .dm-in input { flex: 1; min-width: 0; border: 0 !important; outline: 0; background: transparent !important; font-size: 15px; color: #222 !important; height: 36px; padding: 0 !important; margin: 0 !important; box-shadow: none !important; }
#dm-root .dm-in button { border: 0; background: none; color: #999; width: 32px; height: 32px; font-size: 16px; cursor: pointer; padding: 0; }
#dm-root .dm-in .dm-add { width: auto; color: #222; font-size: 14px; padding: 0 10px; }
#dm-root .dm-tags { display: flex; flex-wrap: wrap; gap: 6px; margin-top: 9px; }
#dm-root .dm-tag { display: inline-flex; align-items: center; height: 28px; padding: 0 4px 0 11px; border-radius: 14px; color: #222; background: #f1f1f1; font-size: 13.5px; }
#dm-root .dm-tag { opacity: .45; }
#dm-root .dm-tag.on { opacity: 1; background: #222; color: #fff; }
#dm-root .dm-tag .dm-po { width: auto; height: 28px; color: inherit; font-size: 13.5px; padding: 0 2px 0 0; }
#dm-root .dm-tag.on .dm-del { color: #bbb; }
#dm-root .dm-tag button { border: 0; background: none; color: #999; width: 24px; height: 24px; font-size: 13px; cursor: pointer; padding: 0; }
#dm-root .dm-sw { position: relative; width: 46px; height: 27px; flex: none; }
#dm-root .dm-sw input { position: absolute; opacity: 0; width: 1px; height: 1px; }
#dm-root .dm-sw i { position: absolute; inset: 0; border-radius: 14px; background: #e3e3e3; transition: background .15s; }
#dm-root .dm-sw i::after { content: ""; position: absolute; left: 2px; top: 2px; width: 23px; height: 23px; border-radius: 50%; background: #fff; box-shadow: 0 1px 2px rgba(0,0,0,.2); transition: left .15s; }
#dm-root .dm-sw input:checked + i { background: #222; }
#dm-root .dm-sw input:checked + i::after { left: 21px; }
#dm-root .dm-pv { font-size: 14.5px; line-height: 1.6; background: #f6f6f6; border-radius: 10px; padding: 10px 12px; color: #333; }
#dm-root .dm-pv b { font-weight: 600; }
#dm-root .dm-m.dm-bar { background: #111; color: transparent; border-radius: 3px; padding: 0 2px; }
#dm-root .dm-m.dm-blur { filter: blur(4px); }
#dm-fab { position: fixed; right: 12px; bottom: 140px; z-index: 9998; width: 40px; height: 40px; border-radius: 50%; border: 1px solid #ddd; background: #fff; color: #222; font-size: 13px; font-weight: 600; box-shadow: 0 2px 8px rgba(0,0,0,.12); }
`;
function addCss() { if (document.getElementById('dm-css')) return; const s = document.createElement('style'); s.id = 'dm-css'; s.textContent = CSS; document.head.appendChild(s); }
function chips(kind) { return `<div class="dm-chips">${MODES.filter(m => !(kind === 'other' && m[0] === 'role') || true).map(([k, n]) => `<button type="button" class="dm-chip ${S[kind] === k ? 'on' : ''}" data-kind="${kind}" data-m="${k}">${k === 'role' ? '换成 ' + ROLE[kind] : n}</button>`).join('')}</div>${S[kind] === 'custom' ? `<div class="dm-in"><input type="text" class="dm-ctxt" data-kind="${kind}" placeholder="打码后显示的名字" value="${esc(S[kind + 'Txt'])}"><button type="button" class="dm-clr" data-kind="${kind}" aria-label="清空">×</button></div>` : ''}`; }
function preview() {
    const c = ctx() || {}; const u = (c.name1 || '').trim() || '林夏', ch = charNames()[0] || '沈砚';
    const sp = (n, k, w) => S.on && w && picked(n, k) ? maskSpan(n, k) : esc(n);
    return `<b>${sp(ch, 'char', S.where.name)}</b>：${sp(u, 'user', S.where.body)}，过来。<br><b>${sp(u, 'user', S.where.name)}</b>：${sp(ch, 'char', S.where.body)}你又凶我。`;
}
function body() {
    const c = ctx() || {};
    return `<div class="dm-card"><div class="dm-row"><span>打开名字打码</span><label class="dm-sw"><input type="checkbox" class="dm-on" ${S.on ? 'checked' : ''}><i></i></label></div><div class="dm-sub">只改屏幕上显示的，聊天记录不变。关掉就恢复。</div></div>
<div class="dm-card"><div class="dm-t">预览</div><div class="dm-pv">${preview()}</div></div>
<div class="dm-card"><div class="dm-row"><span>自动打码当前人设</span><label class="dm-sw"><input type="checkbox" class="dm-a" data-a="autoUser" ${S.autoUser ? 'checked' : ''}><i></i></label></div><div class="dm-row"><span>自动打码当前角色</span><label class="dm-sw"><input type="checkbox" class="dm-a" data-a="autoChar" ${S.autoChar ? 'checked' : ''}><i></i></label></div><div class="dm-sub">打开后换角色、换人设也会跟着打码，不用每次再点选。</div></div>
<div class="dm-card"><div class="dm-t">我的名字<small>酒馆里的用户人设，点选要打码的</small></div>${userNames().length ? `<div class="dm-chips">${userNames().map(n => `<button type="button" class="dm-chip dm-pu ${(S.users || []).indexOf(n) >= 0 || (S.autoUser && n === (c.name1 || '').trim()) ? 'on' : ''}" data-n="${esc(n)}">${esc(n)}${n === (c.name1 || '').trim() ? '<em>当前</em>' : ''}</button>`).join('')}</div>` : '<div class="dm-sub">还没有用户人设。</div>'}${(S.users || []).length || S.autoUser ? `<div class="dm-t" style="margin:12px 0 8px">打码方式</div>${chips('user')}` : ''}</div>
<div class="dm-card"><div class="dm-t">角色名字<small>点选要打码的</small></div>${charNames().length ? `<div class="dm-chips">${charNames().map(n => `<button type="button" class="dm-chip dm-pc ${picked(n, 'char') ? 'on' : ''}" data-n="${esc(n)}">${esc(n)}</button>`).join('')}</div>` : '<div class="dm-sub">先打开一个角色的聊天。</div>'}${(S.chars || []).length || S.autoChar ? `<div class="dm-t" style="margin:12px 0 8px">打码方式</div>${chips('char')}` : ''}</div>
<div class="dm-card"><div class="dm-t">其他名字<small>配角、昵称、外号，点名字开关</small></div><div class="dm-in"><input type="text" class="dm-new" placeholder="输入名字，点添加"><button type="button" class="dm-add">添加</button></div>${(S.extra || []).length ? `<div class="dm-tags">${S.extra.map((n, i) => `<span class="dm-tag ${picked(n, 'other') ? 'on' : ''}"><button type="button" class="dm-po" data-n="${esc(n)}">${esc(n)}</button><button type="button" class="dm-del" data-i="${i}" aria-label="删除">×</button></span>`).join('')}</div><div class="dm-t" style="margin:12px 0 8px">打码方式</div>${chips('other')}` : ''}</div>
<div class="dm-card"><div class="dm-t">打码位置</div>
<div class="dm-row"><span>发言人名字</span><label class="dm-sw"><input type="checkbox" class="dm-w" data-w="name" ${S.where.name ? 'checked' : ''}><i></i></label></div>
<div class="dm-row"><span>正文里出现的名字</span><label class="dm-sw"><input type="checkbox" class="dm-w" data-w="body" ${S.where.body ? 'checked' : ''}><i></i></label></div>
<div class="dm-row"><span>头像模糊</span><label class="dm-sw"><input type="checkbox" class="dm-w" data-w="avatar" ${S.where.avatar ? 'checked' : ''}><i></i></label></div>
<div class="dm-sub">正文里只打两个字以上的名字，单字名只在发言人那里打码。</div></div>
<div class="dm-sub" style="text-align:center">名字打码 ${VER}</div>`;
}
function draw() { if (!rootEl) return; const bd = rootEl.querySelector('.dm-bd'); const st = bd.scrollTop; bd.innerHTML = body(); bd.scrollTop = st; }
function changed() { save(); apply(); }
function openPanel() {
    try { const m = document.getElementById('extensionsMenu'); if (m) m.style.display = 'none'; } catch (e) { /* ignore */ }
    if (rootEl) return;
    addCss();
    rootEl = document.createElement('div'); rootEl.id = 'dm-root';
    rootEl.innerHTML = `<div class="dm-sheet"><div class="dm-hd">名字打码<button type="button" class="dm-x" aria-label="关闭">×</button></div><div class="dm-bd"></div></div>`;
    document.body.appendChild(rootEl); draw();
    ['click', 'dblclick', 'contextmenu', 'mousedown', 'mouseup', 'touchstart', 'touchmove', 'touchend', 'pointerdown', 'keydown', 'wheel'].forEach(t => rootEl.addEventListener(t, e => e.stopPropagation(), t.indexOf('touch') === 0 || t === 'wheel' ? { passive: true } : false));
    bindTap(rootEl);
    rootEl.addEventListener('click', e => {
        const t = e.target;
        if (t === rootEl || t.closest('.dm-x')) return closePanel();
        const pu = t.closest('.dm-pu'); if (pu) { const n = pu.dataset.n; S.users = S.users || []; const i = S.users.indexOf(n); if (i >= 0) S.users.splice(i, 1); else S.users.push(n); changed(); draw(); return; }
        const ch = t.closest('.dm-chip:not(.dm-pc):not(.dm-pu)'); if (ch) { S[ch.dataset.kind] = ch.dataset.m; changed(); draw(); return; }
        const cl = t.closest('.dm-clr'); if (cl) { S[cl.dataset.kind + 'Txt'] = ''; changed(); draw(); return; }
        const dl = t.closest('.dm-del'); if (dl) { const n = S.extra[+dl.dataset.i]; S.extra.splice(+dl.dataset.i, 1); S.extraOff = (S.extraOff || []).filter(x => x !== n); changed(); draw(); return; }
        const pc = t.closest('.dm-pc'); if (pc) { const n = pc.dataset.n; S.chars = S.chars || []; const i = S.chars.indexOf(n); if (i >= 0) S.chars.splice(i, 1); else S.chars.push(n); changed(); draw(); return; }
        const po = t.closest('.dm-po'); if (po) { const n = po.dataset.n; S.extraOff = S.extraOff || []; const i = S.extraOff.indexOf(n); if (i >= 0) S.extraOff.splice(i, 1); else S.extraOff.push(n); changed(); draw(); return; }
        if (t.closest('.dm-add')) { const i = rootEl.querySelector('.dm-new'); const v = (i.value || '').trim(); if (v) { v.split(/[,，、\s]+/).filter(Boolean).forEach(x => { if (S.extra.indexOf(x) < 0) S.extra.push(x); }); changed(); draw(); } return; }
    });
    rootEl.addEventListener('change', e => {
        const t = e.target;
        if (t.classList.contains('dm-on')) { S.on = t.checked; changed(); draw(); return; }
        if (t.classList.contains('dm-a')) { S[t.dataset.a] = t.checked; changed(); draw(); return; }
        if (t.classList.contains('dm-w')) { S.where[t.dataset.w] = t.checked; changed(); draw(); return; }
    });
    rootEl.addEventListener('input', e => { const t = e.target; if (t.classList.contains('dm-ctxt')) { S[t.dataset.kind + 'Txt'] = t.value; save(); soon(); const pv = rootEl.querySelector('.dm-pv'); if (pv) pv.innerHTML = preview(); } });
    rootEl.addEventListener('keydown', e => { if (e.key === 'Escape') closePanel(); if (e.key === 'Enter' && e.target.classList.contains('dm-new')) { e.preventDefault(); const a = rootEl.querySelector('.dm-add'); if (a) a.click(); } });
}
function closePanel() { if (rootEl) { rootEl.remove(); rootEl = null; } }
// 部分 WebView 丢 click：手指没动、400ms 没收到 click 就补一次；补过之后迟到的真点击吞掉
function bindTap(r) {
    let tap = null;
    r.addEventListener('touchstart', e => { const t = e.touches[0]; tap = e.touches.length === 1 ? { x: t.clientX, y: t.clientY, el: e.target, t: Date.now() } : null; }, { passive: true, capture: true });
    r.addEventListener('touchmove', e => { const t = e.touches[0]; if (tap && t && Math.abs(t.clientX - tap.x) + Math.abs(t.clientY - tap.y) > 10) tap = null; }, { passive: true, capture: true });
    r.addEventListener('touchcancel', () => { tap = null; }, { passive: true, capture: true });
    r.addEventListener('touchend', () => {
        const tg = tap && Date.now() - tap.t < 450 && tap.el; const tp = tap; tap = null; if (!tg || !tg.closest) return;
        const b = tg.closest('button, label.dm-sw, .dm-x') || (tg === r ? r : null); if (!b) return;
        let got = false; const on = () => { got = true; }; r.addEventListener('click', on, true);
        setTimeout(() => { r.removeEventListener('click', on, true); if (!got && document.body.contains(b)) { tapSent = { t: Date.now(), x: tp.x, y: tp.y }; try { if (b.matches('label.dm-sw')) { const i = b.querySelector('input'); i.checked = !i.checked; i.dispatchEvent(new Event('change', { bubbles: true })); } else b.click(); } catch (e) { /* ignore */ } } }, 400);
    }, { passive: true, capture: true });
    r.addEventListener('click', e => { if (e.isTrusted && tapSent && Date.now() - tapSent.t < 1500 && Math.abs(e.clientX - tapSent.x) + Math.abs(e.clientY - tapSent.y) < 30) { tapSent = null; e.stopPropagation(); e.preventDefault(); } }, true);
}
/* ---------------- 入口 ---------------- */
function upWand() { const s = document.querySelector('#dm-wand span'); if (s) s.textContent = '名字打码' + (S.on ? '（开）' : ''); }
function addWand() {
    if (document.getElementById('dm-wand')) return true;
    const menu = document.getElementById('extensionsMenu'); if (!menu) return false;
    const it = document.createElement('div'); it.id = 'dm-wand'; it.className = 'list-group-item flex-container flexGap5 interactable'; it.tabIndex = 0; it.title = '名字打码';
    it.innerHTML = '<div class="fa-solid fa-user-secret extensionsMenuExtensionButton"></div><span>名字打码</span>';
    it.addEventListener('click', openPanel);
    menu.appendChild(it); upWand(); return true;
}
function addFab() { if (document.getElementById('dm-fab') || document.getElementById('dm-wand')) return; addCss(); const b = document.createElement('button'); b.type = 'button'; b.id = 'dm-fab'; b.textContent = '码'; b.addEventListener('click', openPanel); let ht = 0; b.addEventListener('touchstart', () => { ht = setTimeout(() => b.remove(), 1200); }, { passive: true }); ['touchend', 'touchmove', 'touchcancel'].forEach(k => b.addEventListener(k, () => clearTimeout(ht), { passive: true })); document.body.appendChild(b); }
let hooked = false, inited = false;
function hook() {
    if (hooked) return; const c = ctx(); if (!c || !c.eventSource || !c.eventTypes) return;
    hooked = true; const E = c.eventTypes, es = c.eventSource;
    ['CHAT_CHANGED', 'MESSAGE_RENDERED', 'CHARACTER_MESSAGE_RENDERED', 'USER_MESSAGE_RENDERED', 'MESSAGE_UPDATED', 'MESSAGE_SWIPED', 'MESSAGE_EDITED', 'MORE_MESSAGES_LOADED'].forEach(k => { if (E[k]) es.on(E[k], () => { watch(); if (S.on) soon(); }); });
    if (E.APP_READY) es.on(E.APP_READY, ui);
}
function ui() { try { addCss(); } catch (e) { /* ignore */ } try { addWand(); } catch (e) { console.warn('[名字打码] 魔法棒', e); } try { hook(); } catch (e) { /* ignore */ } try { if (watch() && S.on) soon(); } catch (e) { /* ignore */ } }
function init() {
    if (inited) return; inited = true;
    window.STDama = { open: openPanel, apply, version: VER, _S: () => S };
    ui(); let n = 0;
    const t = setInterval(() => { ui(); n++; if (n === 8 && !document.getElementById('dm-wand')) { try { addFab(); } catch (e) { /* ignore */ } } if ((document.getElementById('dm-wand') && hooked && obs) || n > 60) clearInterval(t); }, 1000);
    try { if (window.jQuery) window.jQuery(ui); } catch (e) { /* ignore */ }
}
try { if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init); else init(); } catch (e) { console.warn('[名字打码] 初始化', e); }
})();
