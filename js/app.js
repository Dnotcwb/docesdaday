/* ===== Doces da Day – catálogo, sacola e pedido via WhatsApp ===== */
(() => {
  'use strict';

  const WHATSAPP = '5541984532218';
  const MIN_DAYS_AHEAD = 1;           // encomendas a partir de amanhã
  const STORAGE_KEY = 'docesdaday:cart:v1';

  /* ---------- Produtos ---------- */
  /* Lista reserva: usada só se o banco de dados não responder */
  const FALLBACK_PRODUCTS = [
    {
      id: 'brownie-tradicional',
      name: 'Brownie Tradicional',
      category: 'Brownies',
      price: 10,
      size: '55 g',
      img: 'img/brownie-tradicional.jpg',
      desc: 'Brownie artesanal com 50% cacau, casquinha crocante e interior macio e bem chocolatudo.',
      options: []
    },
    {
      id: 'brownie-recheado',
      name: 'Brownie Recheado',
      category: 'Brownies',
      price: 15,
      img: 'img/brownie-recheado.jpg',
      desc: 'Duas camadas do nosso brownie 50% cacau com um recheio cremoso e generoso no meio.',
      options: []
    },
    {
      id: 'pote-brownie',
      name: 'Pote de Brownie',
      category: 'Potes & Copos',
      price: 18,
      img: 'img/pote-brownie.jpg',
      desc: 'Camadas de brownie e recheio cremoso. Escolha o sabor e, se quiser, uma fruta.',
      options: [
        { id: 'sabor', label: 'Sabor do recheio', choices: ['Ninho', 'Brigadeiro'] },
        { id: 'fruta', label: 'Fruta', choices: ['Morango', 'Uva', 'Sem fruta'] }
      ]
    },
    {
      id: 'copo-brownie',
      name: 'Copo de Brownie',
      category: 'Potes & Copos',
      price: 20,
      img: 'img/copo-brownie.jpg',
      desc: 'Camadas de brownie e creme no copo. Escolha o sabor e se quer com ou sem fruta.',
      options: [
        { id: 'sabor', label: 'Sabor do creme', choices: ['Leite Ninho', 'Brigadeiro'] },
        { id: 'fruta', label: 'Fruta', choices: ['Morango', 'Sem fruta'] }
      ]
    },
    {
      id: 'surpresa-morango',
      name: 'Surpresa de Morango',
      category: 'Travessas',
      price: 130,
      size: '1,3 L',
      img: 'img/surpresa-morango.jpg',
      desc: 'Morangos frescos com brigadeiro de Ninho e chocolate blend, finalizada com granulado.',
      options: []
    },
    {
      id: 'surpresa-uva',
      name: 'Surpresa de Uva',
      category: 'Travessas',
      price: 130,
      size: '1,3 L',
      img: 'img/surpresa-uva.jpg',
      desc: 'Uvas verdes com brigadeiro de Ninho e chocolate blend, finalizada com granulado.',
      options: []
    },
    {
      id: 'banoffee',
      name: 'Banoffee',
      category: 'Travessas',
      price: 90,
      size: '1,3 L',
      img: 'img/banoffee.jpg',
      desc: 'Base crocante, doce de leite, bananas, creme leve e cacau polvilhado por cima.',
      options: [
        { id: 'tamanho', label: 'Tamanho', choices: [
          { label: '1,3 L', price: 90 },
          { label: 'Grande', price: 150 }
        ] }
      ]
    },
    {
      id: 'cheesecake',
      name: 'Cheesecake de Frutas Vermelhas',
      category: 'Bolos & Tortas',
      price: 220,
      size: '1,9 kg',
      img: 'img/cheesecake.jpg',
      desc: 'Cheesecake cremoso coberto com calda artesanal de frutas vermelhas, morangos e amoras.',
      options: []
    },
    {
      id: 'bolo-nuvem',
      name: 'Bolo Nuvem',
      category: 'Bolos & Tortas',
      price: 150,
      size: '2,5 kg',
      img: 'img/bolo-nuvem.jpg',
      desc: 'Massa de chocolate molhadinha com recheio de brigadeiro e cobertura leve como uma nuvem.',
      options: []
    }
  ];

  let PRODUCTS = FALLBACK_PRODUCTS;
  let CATEGORIES = [];
  const setCategories = () => { CATEGORIES = ['Todos', ...new Set(PRODUCTS.map(p => p.category))]; };
  setCategories();

  /* ---------- Banco de dados (Supabase) ---------- */
  const SUPABASE_URL = 'https://anyflughdgatmiqtwdph.supabase.co';
  const SUPABASE_KEY = 'sb_publishable_dJUcDmQ0cpcHqAQRC38NnQ_0ekU3yPc';

  async function loadProducts() {
    const url = `${SUPABASE_URL}/rest/v1/products?select=*&active=eq.true&order=sort_order.asc,created_at.asc`;
    const res = await fetch(url, { headers: { apikey: SUPABASE_KEY, Authorization: `Bearer ${SUPABASE_KEY}` } });
    if (!res.ok) throw new Error('HTTP ' + res.status);
    const rows = await res.json();
    if (!Array.isArray(rows) || !rows.length) throw new Error('sem produtos');
    return rows.map(r => ({
      id: r.id,
      name: r.name,
      category: r.category || 'Outros',
      price: Number(r.price),
      size: r.size || '',
      img: r.image_url || 'img/logo.jpg',
      desc: r.description || '',
      options: (Array.isArray(r.options) ? r.options : [])
        .filter(o => o && o.label && Array.isArray(o.choices) && o.choices.length)
        .map((o, i) => ({ id: 'opt' + i, label: o.label, choices: o.choices }))
    }));
  }

  /* ---------- Utilidades ---------- */
  const $ = (s, el = document) => el.querySelector(s);
  const $$ = (s, el = document) => [...el.querySelectorAll(s)];
  const brl = n => n.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
  const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const choiceLabel = c => (typeof c === 'string' ? c : c.label);
  const pad = n => String(n).padStart(2, '0');
  const toISO = d => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
  const fromISO = s => { const [y, m, d] = s.split('-').map(Number); return new Date(y, m - 1, d); };
  const addDays = (d, n) => { const x = new Date(d); x.setDate(x.getDate() + n); return x; };
  const WEEK = ['dom', 'seg', 'ter', 'qua', 'qui', 'sex', 'sáb'];
  const MONTH = ['jan', 'fev', 'mar', 'abr', 'mai', 'jun', 'jul', 'ago', 'set', 'out', 'nov', 'dez'];
  const longDate = d => d.toLocaleDateString('pt-BR', { weekday: 'long', day: '2-digit', month: 'long' });

  let toastTimer;
  function toast(msg) {
    const t = $('#toast');
    t.textContent = msg;
    t.classList.add('is-on');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => t.classList.remove('is-on'), 2200);
  }

  /* ---------- Estado da sacola ---------- */
  let cart = [];
  try { cart = JSON.parse(localStorage.getItem(STORAGE_KEY)) || []; } catch { cart = []; }
  const save = () => { try { localStorage.setItem(STORAGE_KEY, JSON.stringify(cart)); } catch {} };
  const cartCount = () => cart.reduce((s, i) => s + i.qty, 0);
  const cartTotal = () => cart.reduce((s, i) => s + i.qty * i.unitPrice, 0);

  /* ---------- Catálogo ---------- */
  let activeCat = 'Todos';

  function renderFilters() {
    $('#filters').innerHTML = CATEGORIES.map(c =>
      `<button class="filter ${c === activeCat ? 'is-active' : ''}" role="tab" aria-selected="${c === activeCat}" data-cat="${esc(c)}">${esc(c)}</button>`
    ).join('');
  }

  function minPrice(p) {
    const priced = (p.options || []).flatMap(o => o.choices).filter(c => typeof c === 'object' && c.price);
    return priced.length ? Math.min(...priced.map(c => c.price)) : p.price;
  }

  function renderGrid() {
    const list = PRODUCTS.filter(p => activeCat === 'Todos' || p.category === activeCat);
    $('#productGrid').innerHTML = list.map((p, i) => {
      const hasVariants = (p.options || []).some(o => o.choices.some(c => typeof c === 'object' && c.price));
      return `
      <article class="card" tabindex="0" data-id="${p.id}" style="animation-delay:${i * 50}ms" aria-label="${esc(p.name)}">
        <div class="card__media">
          <img src="${p.img}" alt="${esc(p.name)}" loading="lazy" />
          <span class="card__tag">${esc(p.category)}</span>
          ${p.size ? `<span class="card__size">${esc(p.size)}</span>` : ''}
        </div>
        <div class="card__body">
          <h3>${esc(p.name)}</h3>
          <p>${esc(p.desc)}</p>
          <div class="card__foot">
            <span class="price">${hasVariants ? '<small>a partir de</small>' : ''}${brl(minPrice(p))}</span>
            <button class="add" aria-label="Adicionar ${esc(p.name)}" data-id="${p.id}">+</button>
          </div>
        </div>
      </article>`;
    }).join('');
  }

  $('#filters').addEventListener('click', e => {
    const b = e.target.closest('[data-cat]');
    if (!b) return;
    activeCat = b.dataset.cat;
    renderFilters();
    renderGrid();
  });

  $('#productGrid').addEventListener('click', e => {
    const card = e.target.closest('.card');
    if (card) openProduct(card.dataset.id);
  });
  $('#productGrid').addEventListener('keydown', e => {
    if ((e.key === 'Enter' || e.key === ' ') && e.target.classList.contains('card')) {
      e.preventDefault();
      openProduct(e.target.dataset.id);
    }
  });

  /* ---------- Overlays ---------- */
  let lastFocus = null;
  function openOverlay(el) {
    lastFocus = document.activeElement;
    el.hidden = false;
    document.body.classList.add('locked');
    setTimeout(() => (el.querySelector('[data-close]') || el).focus(), 30);
  }
  function closeOverlay(el) {
    el.hidden = true;
    if ($$('.overlay').every(o => o.hidden)) document.body.classList.remove('locked');
    if (lastFocus) lastFocus.focus({ preventScroll: true });
  }
  $$('.overlay').forEach(ov => {
    ov.addEventListener('click', e => {
      if (e.target === ov || e.target.closest('[data-close]')) closeOverlay(ov);
    });
  });
  document.addEventListener('keydown', e => {
    if (e.key === 'Escape') {
      const open = $$('.overlay').filter(o => !o.hidden).pop();
      if (open) closeOverlay(open);
    }
  });

  /* ---------- Modal de produto ---------- */
  let current = null;
  let qty = 1;

  function openProduct(id) {
    current = PRODUCTS.find(p => p.id === id);
    if (!current) return;
    qty = 1;
    $('#pmImg').src = current.img;
    $('#pmImg').alt = current.name;
    $('#pmTag').textContent = current.size ? `${current.category} · ${current.size}` : current.category;
    $('#pmTitle').textContent = current.name;
    $('#pmDesc').textContent = current.desc;
    $('#pmNote').value = '';
    $('#pmForm').innerHTML = (current.options || []).map(o => `
      <fieldset class="opt-group">
        <legend>${esc(o.label)} <small>· obrigatório</small></legend>
        <div class="chips">
          ${o.choices.map((c, i) => `
            <label class="chip">
              <input type="radio" name="${o.id}" value="${esc(choiceLabel(c))}" ${i === 0 ? 'checked' : ''} />
              <span>${esc(choiceLabel(c))}${typeof c === 'object' && c.price ? ` <em>${brl(c.price)}</em>` : ''}</span>
            </label>`).join('')}
        </div>
      </fieldset>`).join('');
    updateModalTotal();
    openOverlay($('#productOverlay'));
  }

  function selectedOptions() {
    const out = [];
    let price = current.price;
    (current.options || []).forEach(o => {
      const checked = $(`input[name="${o.id}"]:checked`, $('#pmForm'));
      if (!checked) return;
      const choice = o.choices.find(c => choiceLabel(c) === checked.value);
      if (typeof choice === 'object' && choice.price) price = choice.price;
      out.push({ label: o.label, value: checked.value });
    });
    return { options: out, unitPrice: price };
  }

  function updateModalTotal() {
    const { unitPrice } = selectedOptions();
    $('#pmQty').textContent = qty;
    $('#pmTotal').textContent = brl(unitPrice * qty);
  }

  $('#pmForm').addEventListener('change', updateModalTotal);
  $('#pmMinus').addEventListener('click', () => { qty = Math.max(1, qty - 1); updateModalTotal(); });
  $('#pmPlus').addEventListener('click', () => { qty = Math.min(99, qty + 1); updateModalTotal(); });

  $('#pmAdd').addEventListener('click', () => {
    const { options, unitPrice } = selectedOptions();
    const note = $('#pmNote').value.trim();
    const key = current.id + '|' + options.map(o => o.value).join('|') + '|' + note;
    const existing = cart.find(i => i.key === key);
    if (existing) existing.qty += qty;
    else cart.push({ key, productId: current.id, name: current.name, img: current.img, options, note, unitPrice, qty });
    save();
    renderCart();
    closeOverlay($('#productOverlay'));
    toast(`${qty}× ${current.name} na sacola 🍫`);
    const btn = $('#openCart');
    btn.classList.remove('bump'); void btn.offsetWidth; btn.classList.add('bump');
  });

  /* ---------- Sacola ---------- */
  function renderCart() {
    const count = cartCount();
    const total = cartTotal();
    $('#cartCount').textContent = count;
    $('#floatCount').textContent = `${count} ${count === 1 ? 'item' : 'itens'}`;
    $('#floatTotal').textContent = brl(total);
    $('#floatbar').hidden = count === 0;
    $('#cartTotal').textContent = brl(total);

    const empty = cart.length === 0;
    $('#cartEmpty').hidden = !empty;
    $('#checkout').hidden = empty;
    $('#drawerFoot').hidden = empty;

    $('#cartList').innerHTML = cart.map((i, idx) => `
      <li class="cart-item">
        <img src="${i.img}" alt="" />
        <div>
          <h5>${esc(i.name)}</h5>
          <div class="cart-item__opts">
            ${i.options.map(o => esc(o.value)).join(' · ')}${i.note ? `${i.options.length ? '<br>' : ''}“${esc(i.note)}”` : ''}
            ${!i.options.length && !i.note ? brl(i.unitPrice) + ' cada' : ''}
          </div>
          <div class="qty qty--sm">
            <button type="button" data-act="minus" data-idx="${idx}" aria-label="Diminuir">−</button>
            <output>${i.qty}</output>
            <button type="button" data-act="plus" data-idx="${idx}" aria-label="Aumentar">+</button>
          </div>
        </div>
        <div class="cart-item__right">
          <span class="cart-item__price">${brl(i.unitPrice * i.qty)}</span>
          <button class="remove" data-act="remove" data-idx="${idx}">remover</button>
        </div>
      </li>`).join('');
  }

  $('#cartList').addEventListener('click', e => {
    const b = e.target.closest('[data-act]');
    if (!b) return;
    const i = cart[+b.dataset.idx];
    if (!i) return;
    if (b.dataset.act === 'plus') i.qty = Math.min(99, i.qty + 1);
    if (b.dataset.act === 'minus') i.qty -= 1;
    if (b.dataset.act === 'remove' || i.qty <= 0) cart.splice(+b.dataset.idx, 1);
    save();
    renderCart();
  });

  const openCart = () => { renderCart(); openOverlay($('#cartOverlay')); };
  $('#openCart').addEventListener('click', openCart);
  $('#floatbar').addEventListener('click', openCart);

  /* ---------- Data da encomenda ---------- */
  const today = new Date(); today.setHours(0, 0, 0, 0);
  const minDate = addDays(today, MIN_DAYS_AHEAD);
  const maxDate = addDays(today, 90);
  const dateInput = $('#cDate');
  dateInput.min = toISO(minDate);
  dateInput.max = toISO(maxDate);

  function renderQuickDates() {
    const pills = [];
    for (let k = 0; k < 14; k++) {
      const d = addDays(minDate, k);
      const iso = toISO(d);
      pills.push(`<button type="button" class="date-pill ${dateInput.value === iso ? 'is-active' : ''}" data-date="${iso}">
        <small>${k === 0 && MIN_DAYS_AHEAD === 1 ? 'amanhã' : WEEK[d.getDay()]}</small>
        <strong>${d.getDate()}</strong>
        <span>${MONTH[d.getMonth()]}</span>
      </button>`);
    }
    $('#quickDates').innerHTML = pills.join('');
  }
  function updateDateHint() {
    $('#dateHint').textContent = dateInput.value
      ? `📅 ${longDate(fromISO(dateInput.value))}`
      : `Encomendas a partir de ${longDate(minDate)}. Ou escolha outra data no calendário.`;
  }
  $('#quickDates').addEventListener('click', e => {
    const b = e.target.closest('[data-date]');
    if (!b) return;
    dateInput.value = b.dataset.date;
    dateInput.classList.remove('is-invalid');
    renderQuickDates();
    updateDateHint();
  });
  dateInput.addEventListener('change', () => {
    dateInput.classList.remove('is-invalid');
    renderQuickDates();
    updateDateHint();
    const active = $('.date-pill.is-active');
    if (active) active.scrollIntoView({ inline: 'center', block: 'nearest', behavior: 'smooth' });
  });

  /* ---------- Entrega ---------- */
  $$('input[name="delivery"]').forEach(r => r.addEventListener('change', () => {
    $('#addressField').hidden = r.value !== 'Entrega' || !r.checked;
  }));

  /* ---------- Envio para o WhatsApp ---------- */
  function buildMessage(d) {
    const lines = [];
    lines.push('Olá, Day! 🍫 Gostaria de fazer uma encomenda:');
    lines.push('');
    lines.push('*🧁 PEDIDO*');
    cart.forEach(i => {
      lines.push(`• ${i.qty}x *${i.name}* — ${brl(i.unitPrice * i.qty)}`);
      if (i.options.length) lines.push(`   ${i.options.map(o => `${o.label}: ${o.value}`).join(' | ')}`);
      if (i.note) lines.push(`   Obs.: ${i.note}`);
    });
    lines.push('');
    lines.push(`*Total dos produtos: ${brl(cartTotal())}*`);
    lines.push('');
    lines.push('*📅 ENCOMENDA*');
    lines.push(`Data: ${longDate(fromISO(d.date))} (${fromISO(d.date).toLocaleDateString('pt-BR')})`);
    lines.push(`Período: ${d.period}`);
    lines.push(`Recebimento: ${d.delivery}`);
    if (d.delivery === 'Entrega') lines.push(`Endereço: ${d.address}`);
    lines.push(`Pagamento: ${d.payment}`);
    lines.push('');
    lines.push(`*👤 Nome:* ${d.name}`);
    if (d.notes) lines.push(`*📝 Observações:* ${d.notes}`);
    return lines.join('\n');
  }

  $('#checkout').addEventListener('submit', e => {
    e.preventDefault();
    const err = $('#formError');
    err.textContent = '';
    $$('.is-invalid').forEach(el => el.classList.remove('is-invalid'));

    if (!cart.length) { err.textContent = 'Sua sacola está vazia.'; return; }

    const d = {
      name: $('#cName').value.trim(),
      date: dateInput.value,
      period: ($('input[name="period"]:checked') || {}).value,
      delivery: ($('input[name="delivery"]:checked') || {}).value,
      address: $('#cAddress').value.trim(),
      payment: ($('input[name="payment"]:checked') || {}).value || 'A combinar',
      notes: $('#cNotes').value.trim()
    };

    const problems = [];
    if (!d.name) { problems.push('seu nome'); $('#cName').classList.add('is-invalid'); }
    if (!d.date) { problems.push('a data'); dateInput.classList.add('is-invalid'); }
    else {
      const chosen = fromISO(d.date);
      if (chosen < minDate || chosen > maxDate) {
        err.textContent = `Escolha uma data entre ${minDate.toLocaleDateString('pt-BR')} e ${maxDate.toLocaleDateString('pt-BR')}.`;
        dateInput.classList.add('is-invalid');
        dateInput.scrollIntoView({ block: 'center', behavior: 'smooth' });
        return;
      }
    }
    if (!d.period) problems.push('o período');
    if (!d.delivery) problems.push('retirada ou entrega');
    if (d.delivery === 'Entrega' && !d.address) { problems.push('o endereço'); $('#cAddress').classList.add('is-invalid'); }

    if (problems.length) {
      err.textContent = `Falta preencher: ${problems.join(', ')}.`;
      const first = $('.is-invalid') || err;
      first.scrollIntoView({ block: 'center', behavior: 'smooth' });
      return;
    }

    try { localStorage.setItem('docesdaday:name', d.name); } catch {}

    const url = `https://wa.me/${WHATSAPP}?text=${encodeURIComponent(buildMessage(d))}`;
    const a = document.createElement('a');
    a.href = url; a.target = '_blank'; a.rel = 'noopener';
    document.body.appendChild(a); a.click(); a.remove();
    toast('Abrindo o WhatsApp… 💬');
  });

  /* ---------- Inicialização ---------- */
  try { $('#cName').value = localStorage.getItem('docesdaday:name') || ''; } catch {}
  $('#year').textContent = new Date().getFullYear();
  window.addEventListener('scroll', () => $('#topbar').classList.toggle('is-scrolled', window.scrollY > 10), { passive: true });

  function applyProducts(list) {
    PRODUCTS = list;
    setCategories();
    if (!CATEGORIES.includes(activeCat)) activeCat = 'Todos';
    cart = cart.filter(i => PRODUCTS.some(p => p.id === i.productId));
    save();
    renderFilters();
    renderGrid();
    renderCart();
    $('#heroCount').textContent = PRODUCTS.length;
  }

  $('#productGrid').innerHTML = '<p class="loading">Carregando delícias…</p>';
  renderQuickDates();
  updateDateHint();
  renderCart();
  loadProducts()
    .then(applyProducts)
    .catch(err => { console.warn('Usando cardápio reserva:', err); applyProducts(FALLBACK_PRODUCTS); });
})();
