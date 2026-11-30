const $ = id => document.getElementById(id);
let posts = [], settings = null, busy = false;
function read(key) {
    try { const value = JSON.parse(localStorage.getItem(key) || '[]'); return Array.isArray(value) ? value : []; }
    catch { return []; }
}
let saved = read('socialSaved'), history = read('socialHistory');
function store() {
    try { localStorage.setItem('socialSaved', JSON.stringify(saved)); localStorage.setItem('socialHistory', JSON.stringify(history)); }
    catch { status('Browser storage unavailable.', true); }
}
function status(message, error = false) {
    $('status').textContent = message;
    $('status').classList.toggle('error', error);
}
function node(tag, text, cls) {
    const el = document.createElement(tag);
    el.textContent = text;
    if (cls) el.className = cls;
    return el;
}
function button(text, action, cls = 'secondary') {
    const el = node('button', text, cls);
    el.type = 'button'; el.onclick = action; return el;
}
function same(a,b) { return a.title === b.title && a.date === b.date && a.platform === b.platform; }
function card(post) {
    const el = node('article', '', 'post');
    el.append(node('div', `${post.date} · ${post.platform} · ${post.format} · ${post.time}`, 'meta'), node('h3',post.title), node('p',post.caption), node('div',post.hashtags.join(' '),'tags'));
    const actions = node('div','','actions');
    actions.append(button('Copy caption', async () => {
        try { await navigator.clipboard.writeText(post.caption + '\n' + post.hashtags.join(' ')); alert('Copied!'); } catch { alert('Clipboard unavailable.'); }
    }), button(saved.some(p=>same(p,post))?'♥ Remove saved':'♡ Save post', () => {
        if (saved.some(p=>same(p,post))) saved = saved.filter(p=>!same(p,post)); else saved.unshift(post);
        store(); render();
    }));
    el.append(actions); return el;
}
function render() {
    $('posts').replaceChildren(); $('calendar').replaceChildren(); $('savedPosts').replaceChildren();
    posts.forEach((post,i) => {
        const el = card(post); el.id = `post-${i}`; $('posts').append(el);
        const day = button('',()=>el.scrollIntoView({behavior:'smooth'}),'day');
        day.append(node('span',post.date),node('strong',post.format),node('span',post.title)); $('calendar').append(day);
    });
    saved.forEach(p=>$('savedPosts').append(card(p)));
    if (!saved.length) $('savedPosts').append(node('p','No saved posts yet.'));
    $('historyList').replaceChildren();
    history.forEach(entry=>{
        const el = node('div','','history-item');
        el.append(node('h3',entry.settings.niche),node('p',`${entry.settings.platform} · ${entry.posts.length} days · ${entry.settings.start}`),button('View calendar',()=>{
            if (busy) return;
            settings = entry.settings; posts = entry.posts;
            Object.keys(settings).forEach(k=>{ if ($(k)) $(k).value = settings[k]; });
            showPage('planner'); showResults();
        })); $('historyList').append(el);
    });
    if (!history.length) $('historyList').append(node('p','No calendar history yet.'));
}
function showResults() { $('results').hidden = false; $('regen').hidden = false; render(); }
function showPage(page) {
    document.querySelectorAll('.page').forEach(el=>el.hidden = el.id !== page);
    document.querySelectorAll('nav button').forEach(el=>el.classList.toggle('active',el.dataset.page===page));
}
async function generate(regenerate = false) {
    if (busy) return;
    const next = regenerate && settings ? {...settings} : {niche:$('niche').value.trim(),platform:$('platform').value,tone:$('tone').value,days:Number($('days').value),start:$('start').value};
    if (!next.niche || !next.start) { status('Enter a niche and start date.',true); return; }
    busy = true; $('generate').disabled = $('regen').disabled = true;
    status(regenerate?'Regenerating your calendar…':'Gemini is creating your calendar…');
    try {
        const response = await fetch('/api/generate',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({...next,previous:regenerate?posts.map(p=>p.title):[]})});
        const data = await response.json();
        if (!response.ok) throw new Error(data.error || 'Generation failed');
        posts = data.posts; settings = next;
        history.unshift({settings,posts}); history = history.slice(0,20); store(); showResults();
        status(`${posts.length} posts generated successfully.`);
    } catch(error) { status(error.message,true); }
    finally { busy = false; $('generate').disabled = $('regen').disabled = false; }
}
$('form').onsubmit = event => { event.preventDefault(); generate(); };
$('regen').onclick = () => generate(true);
document.querySelectorAll('nav button').forEach(el=>el.onclick=()=>showPage(el.dataset.page));
$('clear').onclick = () => { if(confirm('Clear calendar history?')) { history=[]; store(); render(); } };
$('download').onclick = () => {
    const quote = value => { let s=String(value); if (/^[\s]*[=+\-@\t\r]/.test(s)) s="'"+s; return '"'+s.replaceAll('"','""')+'"'; };
    const rows = [['Date','Platform','Format','Title','Caption','Hashtags','Suggested time'],...posts.map(p=>[p.date,p.platform,p.format,p.title,p.caption,p.hashtags.join(' '),p.time])];
    const url = URL.createObjectURL(new Blob(['\ufeff'+rows.map(r=>r.map(quote).join(',')).join('\r\n')],{type:'text/csv;charset=utf-8'}));
    const link = document.createElement('a'); link.href=url; link.download='social-calendar.csv'; link.click(); setTimeout(()=>URL.revokeObjectURL(url),1000);
};
const today = new Date();
$('start').value = `${today.getFullYear()}-${String(today.getMonth()+1).padStart(2,'0')}-${String(today.getDate()).padStart(2,'0')}`;
render();
