/* ===== Painel da Day – cadastro de produtos ===== */
(() => {
  'use strict';

  const SUPABASE_URL = 'https://anyflughdgatmiqtwdph.supabase.co';
  const SUPABASE_KEY = 'sb_publishable_dJUcDmQ0cpcHqAQRC38NnQ_0ekU3yPc';
  const BUCKET = 'produtos';
  const ADMIN_URL = location.origin + location.pathname;

  const sb = window.supabase.createClient(SUPABASE_URL, SUPABASE_KEY);

  const $ = (s, el = document) => el.querySelector(s);
  const $$ = (s, el = document) => [...el.querySelectorAll(s)];
  const brl = n => Number(n).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
  const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const parsePrice = v => {
    const s = String(v || '').trim().replace(/[R$\s]/g, '');
    if (!s) return NaN;
    const n = s.includes(',') ? s.replace(/\./g, '').replace(',', '.') : s;
    return Math.round(parseFloat(n) * 100) / 100;
  };
  const fmtPrice = n => (n === null || n === undefined || n === '') ? '' : Number(n).toFixed(2).replace('.', ',');
  const imgSrc = u => !u ? 'img/logo.jpg' : u;

  let toastTimer;
  function toast(msg) {
    const t = $('#toast');
    t.textContent = msg; t.classList.add('is-on');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => t.classList.remove('is-on'), 2400);
  }

  /* ---------- Telas ---------- */
  const VIEWS = ['viewLoading', 'viewLogin', 'viewNewPassword', 'viewDenied', 'viewPanel'];
  function show(id) { VIEWS.forEach(v => { $('#' + v).hidden = v !== id; }); }

  function friendlyError(err) {
    const m = (err && (err.message || err.error_description || err)) + '';
    if (/Invalid login credentials/i.test(m)) return 'E-mail ou senha incorretos.';
    if (/Email not confirmed/i.test(m)) return 'Confirme seu e-mail pelo link que enviamos antes de entrar.';
    if (/already registered|already been registered/i.test(m)) return 'Este e-mail já tem conta. Use “Entrar” ou “Esqueci a senha”.';
    if (/Password should be at least/i.test(m)) return 'A senha precisa ter pelo menos 8 caracteres.';
    if (/rate limit|too many/i.test(m)) return 'Muitas tentativas. Aguarde alguns minutos e tente de novo.';
    if (/row-level security|permission denied/i.test(m)) return 'Sua conta não tem permissão para isso.';
    if (/Failed to fetch|NetworkError/i.test(m)) return 'Sem conexão com o servidor. Verifique a internet.';
    return m;
  }

  /* ---------- Autenticação ---------- */
  let mode = 'login';
  let recovering = /type=recovery/.test(location.hash);

  function setMode(m) {
    mode = m;
    $$('.tab').forEach(t => t.classList.toggle('is-active', t.dataset.mode === m));
    $('#pwField').hidden = m === 'reset';
    $('#pwHint').hidden = m !== 'signup';
    $('#authPassword').autocomplete = m === 'signup' ? 'new-password' : 'current-password';
    $('#authSubmit').textContent = { login: 'Entrar', signup: 'Criar minha senha', reset: 'Enviar link para o e-mail' }[m];
    $('#authIntro').textContent = {
      login: 'Entre para cuidar dos seus produtos.',
      signup: 'Primeira vez aqui? Crie sua senha. Vamos enviar um link de confirmação para o seu e-mail.',
      reset: 'Enviaremos um link para você criar uma nova senha.'
    }[m];
    $('#authError').textContent = '';
    $('#authOk').textContent = '';
  }
  $$('.tab').forEach(t => t.addEventListener('click', () => setMode(t.dataset.mode)));

  $('#authForm').addEventListener('submit', async e => {
    e.preventDefault();
    const email = $('#authEmail').value.trim();
    const password = $('#authPassword').value;
    const errEl = $('#authError'), okEl = $('#authOk'), btn = $('#authSubmit');
    errEl.textContent = ''; okEl.textContent = '';
    if (!/^\S+@\S+\.\S+$/.test(email)) { errEl.textContent = 'Digite um e-mail válido.'; return; }
    if (mode !== 'reset' && password.length < (mode === 'signup' ? 8 : 1)) {
      errEl.textContent = mode === 'signup' ? 'A senha precisa ter pelo menos 8 caracteres.' : 'Digite sua senha.';
      return;
    }
    btn.disabled = true;
    try {
      if (mode === 'login') {
        const { error } = await sb.auth.signInWithPassword({ email, password });
        if (error) throw error;
      } else if (mode === 'signup') {
        const { data, error } = await sb.auth.signUp({ email, password, options: { emailRedirectTo: ADMIN_URL } });
        if (error) throw error;
        if (data.session) return; // confirmação desligada: já entra
        okEl.textContent = 'Pronto! Abra o e-mail que enviamos, clique no link de confirmação e depois entre aqui.';
        setTimeout(() => { setMode('login'); $('#authOk').textContent = 'Depois de confirmar o e-mail, entre com sua senha.'; }, 6000);
      } else {
        const { error } = await sb.auth.resetPasswordForEmail(email, { redirectTo: ADMIN_URL });
        if (error) throw error;
        okEl.textContent = 'Se esse e-mail tiver conta, você vai receber um link em instantes.';
      }
    } catch (err) {
      errEl.textContent = friendlyError(err);
    } finally {
      btn.disabled = false;
    }
  });

  $('#newPwForm').addEventListener('submit', async e => {
    e.preventDefault();
    const pw = $('#newPassword').value;
    const errEl = $('#newPwError');
    errEl.textContent = '';
    if (pw.length < 8) { errEl.textContent = 'A senha precisa ter pelo menos 8 caracteres.'; return; }
    const { error } = await sb.auth.updateUser({ password: pw });
    if (error) { errEl.textContent = friendlyError(error); return; }
    recovering = false;
    history.replaceState(null, '', ADMIN_URL);
    toast('Senha atualizada ✔');
    route();
  });

  async function logout() { await sb.auth.signOut(); route(); }
  $('#logoutBtn').addEventListener('click', logout);
  $('#deniedLogout').addEventListener('click', logout);

  async function route() {
    const { data: { session } } = await sb.auth.getSession();
    $('#userBox').hidden = !session;
    if (!session) { show('viewLogin'); return; }
    $('#userEmail').textContent = session.user.email;
    if (recovering) { show('viewNewPassword'); return; }
    const { data: ok, error } = await sb.rpc('is_admin');
    if (error || !ok) { show('viewDenied'); return; }
    show('viewPanel');
    loadProducts();
  }

  sb.auth.onAuthStateChange((event) => {
    if (event === 'PASSWORD_RECOVERY') recovering = true;
    if (event === 'SIGNED_IN' || event === 'SIGNED_OUT' || event === 'PASSWORD_RECOVERY') setTimeout(route, 0);
  });

  /* ---------- Lista de produtos ---------- */
  let products = [];

  async function loadProducts() {
    const { data, error } = await sb.from('products').select('*').order('sort_order').order('created_at');
    if (error) { toast(friendlyError(error)); return; }
    products = data;
    renderList();
  }

  function renderList() {
    const active = products.filter(p => p.active).length;
    $('#productsSummary').textContent = `${products.length} produto${products.length === 1 ? '' : 's'} · ${active} na loja`;
    $('#categoryList').innerHTML = [...new Set(products.map(p => p.category))].map(c => `<option value="${esc(c)}">`).join('');
    if (!products.length) {
      $('#adminList').innerHTML = '<li class="empty-admin"><p class="muted">Nenhum produto ainda.</p></li>';
      return;
    }
    $('#adminList').innerHTML = products.map((p, i) => `
      <li class="admin-item ${p.active ? '' : 'is-off'}" data-id="${p.id}">
        <div class="order-btns">
          <button class="icon-btn" data-act="up" ${i === 0 ? 'disabled' : ''} aria-label="Subir">▲</button>
          <button class="icon-btn" data-act="down" ${i === products.length - 1 ? 'disabled' : ''} aria-label="Descer">▼</button>
        </div>
        <img src="${esc(imgSrc(p.image_url))}" alt="" loading="lazy" />
        <div class="admin-item__info">
          <h3>${esc(p.name)} ${p.active ? '' : '<span class="pill pill--off">oculto</span>'}</h3>
          <div class="admin-item__meta">${esc(p.category)}${p.size ? ' · ' + esc(p.size) : ''}${(p.options || []).length ? ' · ' + p.options.length + ' opç' + (p.options.length === 1 ? 'ão' : 'ões') : ''}</div>
        </div>
        <span class="admin-item__price">${brl(p.price)}</span>
        <div class="admin-item__actions">
          <label class="switch" title="Mostrar na loja">
            <input type="checkbox" data-act="toggle" ${p.active ? 'checked' : ''} />
            <span class="switch__track"></span>
          </label>
          <button class="btn btn--ghost btn--sm" data-act="edit">Editar</button>
        </div>
      </li>`).join('');
  }

  $('#adminList').addEventListener('click', async e => {
    const b = e.target.closest('[data-act]');
    if (!b || b.dataset.act === 'toggle') return;
    const id = b.closest('.admin-item').dataset.id;
    const idx = products.findIndex(p => p.id === id);
    if (b.dataset.act === 'edit') openEditor(products[idx]);
    if (b.dataset.act === 'up' || b.dataset.act === 'down') {
      const j = b.dataset.act === 'up' ? idx - 1 : idx + 1;
      if (j < 0 || j >= products.length) return;
      [products[idx], products[j]] = [products[j], products[idx]];
      renderList();
      const updates = products.map((p, k) => ({ id: p.id, sort_order: (k + 1) * 10 })).filter((u, k) => products[k].sort_order !== u.sort_order);
      products.forEach((p, k) => { p.sort_order = (k + 1) * 10; });
      const results = await Promise.all(updates.map(u => sb.from('products').update({ sort_order: u.sort_order }).eq('id', u.id)));
      const failed = results.find(r => r.error);
      toast(failed ? friendlyError(failed.error) : 'Ordem atualizada');
    }
  });

  $('#adminList').addEventListener('change', async e => {
    if (e.target.dataset.act !== 'toggle') return;
    const id = e.target.closest('.admin-item').dataset.id;
    const active = e.target.checked;
    const { error } = await sb.from('products').update({ active }).eq('id', id);
    if (error) { toast(friendlyError(error)); e.target.checked = !active; return; }
    products.find(p => p.id === id).active = active;
    renderList();
    toast(active ? 'Produto visível na loja' : 'Produto escondido da loja');
  });

  /* ---------- Editor ---------- */
  let editing = null;      // produto em edição (null = novo)
  let newPhoto = null;     // Blob da foto escolhida

  function openEditor(p) {
    editing = p || null;
    newPhoto = null;
    $('#editorTitle').textContent = p ? 'Editar produto' : 'Novo produto';
    $('#fName').value = p?.name || '';
    $('#fPrice').value = p ? fmtPrice(p.price) : '';
    $('#fSize').value = p?.size || '';
    $('#fCategory').value = p?.category || '';
    $('#fDesc').value = p?.description || '';
    $('#fActive').checked = p ? p.active : true;
    $('#deleteBtn').hidden = !p;
    $('#editorError').textContent = '';
    setPreview(p?.image_url ? imgSrc(p.image_url) : null);
    $('#groups').innerHTML = '';
    (p?.options || []).forEach(g => addGroup(g));
    $('#editorOverlay').hidden = false;
    document.body.classList.add('locked');
    setTimeout(() => $('#fName').focus(), 50);
  }
  function closeEditor() {
    $('#editorOverlay').hidden = true;
    document.body.classList.remove('locked');
  }
  $('#newProductBtn').addEventListener('click', () => openEditor(null));
  $('#editorOverlay').addEventListener('click', e => {
    if (e.target.id === 'editorOverlay' || e.target.closest('[data-close]')) closeEditor();
  });
  document.addEventListener('keydown', e => { if (e.key === 'Escape' && !$('#editorOverlay').hidden) closeEditor(); });

  function setPreview(src) {
    const img = $('#photoPreview');
    img.hidden = !src;
    $('#photoEmpty').hidden = !!src;
    if (src) img.src = src; else img.removeAttribute('src');
  }

  // Reduz a foto para no máximo 1400px e converte em JPEG (carrega rápido no celular)
  function compressImage(file) {
    return new Promise((resolve, reject) => {
      const url = URL.createObjectURL(file);
      const img = new Image();
      img.onload = () => {
        const max = 1400;
        const scale = Math.min(1, max / Math.max(img.width, img.height));
        const c = document.createElement('canvas');
        c.width = Math.round(img.width * scale);
        c.height = Math.round(img.height * scale);
        c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
        URL.revokeObjectURL(url);
        c.toBlob(b => b ? resolve(b) : reject(new Error('Não foi possível ler a foto.')), 'image/jpeg', 0.85);
      };
      img.onerror = () => { URL.revokeObjectURL(url); reject(new Error('Arquivo de imagem inválido.')); };
      img.src = url;
    });
  }

  $('#photoInput').addEventListener('change', async e => {
    const file = e.target.files[0];
    e.target.value = '';
    if (!file) return;
    if (!/^image\/(jpeg|png|webp)$/.test(file.type)) { $('#editorError').textContent = 'Use uma foto JPG, PNG ou WebP.'; return; }
    try {
      newPhoto = await compressImage(file);
      setPreview(URL.createObjectURL(newPhoto));
      $('#editorError').textContent = '';
    } catch (err) { $('#editorError').textContent = err.message; }
  });
  const drop = $('#photoDrop');
  ['dragenter', 'dragover'].forEach(ev => drop.addEventListener(ev, () => drop.classList.add('is-over')));
  ['dragleave', 'drop'].forEach(ev => drop.addEventListener(ev, () => drop.classList.remove('is-over')));

  /* Opções (grupos e escolhas) */
  function addGroup(g = { label: '', choices: [] }) {
    const el = document.createElement('div');
    el.className = 'group';
    el.innerHTML = `
      <div class="group__head">
        <input class="group__label" type="text" maxlength="40" placeholder="Nome da opção (ex.: Sabor)" value="${esc(g.label)}" />
        <button type="button" class="x-btn" data-rm-group aria-label="Remover opção">✕</button>
      </div>
      <div class="choices"></div>
      <button type="button" class="link-btn" data-add-choice>+ escolha</button>`;
    $('#groups').appendChild(el);
    const choices = g.choices && g.choices.length ? g.choices : [{ label: '' }, { label: '' }];
    choices.forEach(c => addChoice(el, typeof c === 'string' ? { label: c } : c));
    if (!g.label) $('.group__label', el).focus();
  }
  function addChoice(groupEl, c = { label: '' }) {
    const row = document.createElement('div');
    row.className = 'choice';
    row.innerHTML = `
      <input type="text" class="choice__label" maxlength="40" placeholder="Escolha (ex.: Ninho)" value="${esc(c.label)}" />
      <input type="text" class="choice__price" inputmode="decimal" placeholder="R$ (opcional)" value="${esc(fmtPrice(c.price))}" />
      <button type="button" class="x-btn" data-rm-choice aria-label="Remover escolha">✕</button>`;
    $('.choices', groupEl).appendChild(row);
  }
  $('#addGroupBtn').addEventListener('click', () => addGroup());
  $('#groups').addEventListener('click', e => {
    if (e.target.closest('[data-rm-group]')) e.target.closest('.group').remove();
    if (e.target.closest('[data-rm-choice]')) e.target.closest('.choice').remove();
    if (e.target.closest('[data-add-choice]')) {
      const g = e.target.closest('.group');
      addChoice(g);
      $$('.choice__label', g).pop().focus();
    }
  });

  function readGroups() {
    const groups = [];
    for (const g of $$('#groups .group')) {
      const label = $('.group__label', g).value.trim();
      const choices = [];
      for (const row of $$('.choice', g)) {
        const cl = $('.choice__label', row).value.trim();
        const cpRaw = $('.choice__price', row).value.trim();
        if (!cl) continue;
        const choice = { label: cl };
        if (cpRaw) {
          const cp = parsePrice(cpRaw);
          if (isNaN(cp) || cp < 0) throw new Error(`Preço inválido na escolha “${cl}”.`);
          choice.price = cp;
        }
        choices.push(choice);
      }
      if (!label && !choices.length) continue;
      if (!label) throw new Error('Dê um nome para cada opção (ex.: Sabor).');
      if (!choices.length) throw new Error(`A opção “${label}” precisa de pelo menos uma escolha.`);
      groups.push({ label, choices });
    }
    return groups;
  }

  async function uploadPhoto(blob) {
    const path = `${crypto.randomUUID()}.jpg`;
    const { error } = await sb.storage.from(BUCKET).upload(path, blob, { contentType: 'image/jpeg', cacheControl: '31536000' });
    if (error) throw error;
    return sb.storage.from(BUCKET).getPublicUrl(path).data.publicUrl;
  }
  async function removeStoredPhoto(url) {
    const marker = `/storage/v1/object/public/${BUCKET}/`;
    if (!url || !url.includes(marker)) return;
    await sb.storage.from(BUCKET).remove([url.split(marker)[1]]);
  }

  $('#editorForm').addEventListener('submit', async e => {
    e.preventDefault();
    const errEl = $('#editorError');
    errEl.textContent = '';
    const name = $('#fName').value.trim();
    const price = parsePrice($('#fPrice').value);
    const category = $('#fCategory').value.trim();
    let options;
    try { options = readGroups(); } catch (err) { errEl.textContent = err.message; return; }
    if (!name) { errEl.textContent = 'Dê um nome ao produto.'; $('#fName').focus(); return; }
    if (isNaN(price) || price < 0) { errEl.textContent = 'Digite um preço válido (ex.: 25,00).'; $('#fPrice').focus(); return; }
    if (!category) { errEl.textContent = 'Escolha ou digite uma categoria.'; $('#fCategory').focus(); return; }
    if (!editing && !newPhoto) { errEl.textContent = 'Adicione uma foto do produto.'; return; }

    const btn = $('#saveBtn');
    btn.disabled = true; btn.textContent = 'Salvando…';
    try {
      const row = {
        name, price, category, options,
        size: $('#fSize').value.trim() || null,
        description: $('#fDesc').value.trim() || null,
        active: $('#fActive').checked
      };
      let oldUrl = null;
      if (newPhoto) {
        row.image_url = await uploadPhoto(newPhoto);
        oldUrl = editing?.image_url;
      }
      if (editing) {
        const { error } = await sb.from('products').update(row).eq('id', editing.id);
        if (error) throw error;
        if (oldUrl) removeStoredPhoto(oldUrl);
      } else {
        row.sort_order = products.reduce((m, p) => Math.max(m, p.sort_order), 0) + 10;
        const { error } = await sb.from('products').insert(row);
        if (error) throw error;
      }
      closeEditor();
      toast(editing ? 'Produto atualizado ✔' : 'Produto criado ✔');
      loadProducts();
    } catch (err) {
      errEl.textContent = friendlyError(err);
    } finally {
      btn.disabled = false; btn.textContent = 'Salvar';
    }
  });

  $('#deleteBtn').addEventListener('click', async () => {
    if (!editing) return;
    if (!confirm(`Excluir “${editing.name}” de vez? Isso não pode ser desfeito.\n\nDica: para só tirar da loja por um tempo, desligue “Mostrar na loja”.`)) return;
    const { error } = await sb.from('products').delete().eq('id', editing.id);
    if (error) { $('#editorError').textContent = friendlyError(error); return; }
    removeStoredPhoto(editing.image_url);
    closeEditor();
    toast('Produto excluído');
    loadProducts();
  });

  /* ---------- Início ---------- */
  setMode('login');
  route();
})();
