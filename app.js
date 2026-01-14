(function(){
  const els = {
    addForm: document.getElementById('addForm'),
    nameInput: document.getElementById('nameInput'),
    priceInput: document.getElementById('priceInput'),
    qtyInput: document.getElementById('qtyInput'),
    itemsBody: document.getElementById('itemsBody'),
    subtotal: document.getElementById('subtotal'),
    grandTotal: document.getElementById('grandTotal'),
    taxInput: document.getElementById('taxInput'),
    discountInput: document.getElementById('discountInput'),
    quickMenu: document.getElementById('quickMenu'),
    copyBtn: document.getElementById('copyBtn'),
    clearBtn: document.getElementById('clearBtn'),
    packagesBtn: document.getElementById('packagesBtn'),
    recipesBtn: document.getElementById('recipesBtn'),
    receipt: document.getElementById('receipt'),
  };

  const LS_KEY = 'restaurant_calc_v1';

  let state = {
    items: [],
    tax: 0,
    discount: 0,
  };

  // GTA V Recipe Database
  const recipes = {
    'Mochi': [
      '1x sugar, 1x rice, 1x mango → 3x mochi_mango',
      '1x sugar, 1x rice, 2x strawberry → 3x mochi_strawberry',
      '1x sugar, 1x rice, 1x green_tea_bag → 3x mochi_green_tea',
      '1x sugar, 1x rice, 1x cocoa_powder → 3x mochi_chocolate'
    ],
    'Rice': ['1x water, 1x uncooked_rice → 1x rice'],
    'Miso Soup': ['1x fish_sauce, 2x spring_onions_cut, 1x water, 1x tofu_cubes → 2x miso_soup'],
    'Ramen': ['1x fish_filets, 1x water, 1x uncooked_ramen, 1x spring_onions_cut, 1x eggs → 2-3x ramen'],
    'Spicy Ramen': ['1x fish_filets, 1x water, 1x uncooked_ramen, 1x spring_onions_cut, 1x chili, 1x eggs → 2-3x spicy_ramen'],
    'Green Tea': ['1x sugar, 1x green_tea_bag, 1x water → 2x green_tea'],
    'Nigiri': ['1x rice, 1x fish_filets, 1x soy_sauce → 1x nigiri'],
    'Sushi': ['1x soy_sauce, 1x rice, 1x fish_filets, 1x nori → 1x sushi'],
    'Bento Box': ['1x cabbage, 1x rice, 1x fish_filets, 1x soy_sauce → 1x bento_box'],
    'Kimchi': ['2x cabbage, 1x fish_sauce → 1x kimchi']
  };



  function save(){
    localStorage.setItem(LS_KEY, JSON.stringify(state));
  }
  function load(){
    try{
      const raw = localStorage.getItem(LS_KEY);
      if(!raw) return;
      const data = JSON.parse(raw);
      if(Array.isArray(data.items)) state.items = data.items;
      if(typeof data.tax === 'number') state.tax = data.tax;
      if(typeof data.discount === 'number') state.discount = data.discount;
    }catch(e){
      console.warn('Load failed', e);
    }
  }

  function currency(n){
    return `$${(Math.round(n*100)/100).toFixed(2)}`;
  }

  function compute(){
    const subtotal = state.items.reduce((s, it) => s + it.price * it.qty, 0);
    const taxAmt = subtotal * (state.tax/100);
    const discountAmt = subtotal * (state.discount/100);
    const total = subtotal + taxAmt - discountAmt;
    return {subtotal, taxAmt, discountAmt, total};
  }

  function render(){
    // Inputs
    els.taxInput.value = state.tax;
    els.discountInput.value = state.discount;

    // Table
    els.itemsBody.innerHTML = '';
    if(state.items.length === 0){
      const tr = document.createElement('tr');
      tr.className = 'empty';
      const td = document.createElement('td');
      td.colSpan = 6;
      td.textContent = 'No items yet. Add from above or use quick menu.';
      tr.appendChild(td);
      els.itemsBody.appendChild(tr);
    } else {
      state.items.forEach((it, idx) => {
        const tr = document.createElement('tr');

        const tdIdx = document.createElement('td');
        tdIdx.textContent = String(idx+1);

        const tdName = document.createElement('td');
        tdName.textContent = it.name;

        const tdPrice = document.createElement('td');
        tdPrice.innerHTML = `<span class="price">${currency(it.price)}</span>`;

        const tdQty = document.createElement('td');
        const qtyInput = document.createElement('input');
        qtyInput.type = 'number';
        qtyInput.min = '1';
        qtyInput.step = '1';
        qtyInput.value = String(it.qty);
        qtyInput.className = 'qty-input';
        qtyInput.addEventListener('change', () => {
          const v = parseInt(qtyInput.value, 10);
          state.items[idx].qty = isNaN(v) || v < 1 ? 1 : v;
          save();
          updateTotalsAndReceipt();
        });
        tdQty.appendChild(qtyInput);

        const tdTotal = document.createElement('td');
        tdTotal.innerHTML = `<span class="total">${currency(it.price*it.qty)}</span>`;

        const tdActions = document.createElement('td');
        tdActions.className = 'row-actions';
        const delBtn = document.createElement('button');
        delBtn.textContent = 'Remove';
        delBtn.addEventListener('click', () => {
          state.items.splice(idx,1);
          save();
          render();
          updateTotalsAndReceipt();
        });
        tdActions.appendChild(delBtn);

        tr.appendChild(tdIdx);
        tr.appendChild(tdName);
        tr.appendChild(tdPrice);
        tr.appendChild(tdQty);
        tr.appendChild(tdTotal);
        tr.appendChild(tdActions);
        els.itemsBody.appendChild(tr);
      });
    }

    updateTotalsAndReceipt();
  }

  function updateTotalsAndReceipt(){
    // Update totals
    const {subtotal, total} = compute();
    els.subtotal.textContent = currency(subtotal);
    els.grandTotal.textContent = currency(total);

    // Update line totals without re-rendering all rows
    Array.from(els.itemsBody.querySelectorAll('tr')).forEach((tr, i) => {
      if(!state.items[i]) return;
      const tdTotal = tr.children[4];
      if(tdTotal) tdTotal.innerHTML = `<span class="total">${currency(state.items[i].price*state.items[i].qty)}</span>`;
    });

    // Receipt
    const receipt = buildReceiptHTML();
    els.receipt.innerHTML = receipt;
  }

  function buildReceiptHTML(){
    const {subtotal, taxAmt, discountAmt, total} = compute();
    const lines = [
      '<div class="receipt-content">',
      '<h3>Kissaki Sushi Receipt</h3>',
      '<table class="receipt-table">',
      '<thead><tr><th class="item-col">Item</th><th class="qty-col">Qty</th><th class="price-col">Price</th><th class="total-col">Total</th></tr></thead>',
      '<tbody>'
    ];
    state.items.forEach(it => {
      lines.push(`<tr><td class="item-col">${escapeHTML(it.name)}</td><td class="qty-col">${it.qty}</td><td class="price-col">${currency(it.price)}</td><td class="total-col">${currency(it.price*it.qty)}</td></tr>`);
    });
    lines.push('</tbody>');
    lines.push('<tfoot>');
    lines.push(`<tr><td colspan="3" class="label-col">Subtotal</td><td class="amount-col">${currency(subtotal)}</td></tr>`);
    if (taxAmt > 0) {
      lines.push(`<tr><td colspan="3" class="label-col">Tax (${state.tax}%)</td><td class="amount-col">${currency(taxAmt)}</td></tr>`);
    }
    if (discountAmt > 0) {
      lines.push(`<tr><td colspan="3" class="label-col">Discount (${state.discount}%)</td><td class="amount-col">-${currency(discountAmt)}</td></tr>`);
    }
    lines.push(`<tr class="grand-total"><td colspan="3" class="label-col">Grand Total</td><td class="amount-col">${currency(total)}</td></tr>`);
    lines.push('</tfoot>');
    lines.push('</table>');
    lines.push('<div class="receipt-footer">');
    lines.push('<p>Thank you for dining with us!</p>');
    lines.push('<p>🏮🍣 Kissaki Sushi 🍣🏮</p>');
    lines.push('</div>');
    lines.push('</div>');
    return lines.join('');
  }

  function escapeHTML(str){
    return String(str).replace(/[&<>"']/g, s => ({'&':'&','<':'<','>':'&gt','"':'"','\'':'&#39;'}[s]));
  }

  // Show packages modal
  function showPackages() {
    const packageList = `
      <div class="package-section">
        <h3>📋🍱 Combo Meal Packages</h3>
        <div class="package-item">
          <h4>🟢 Small — $300</h4>
          <div class="package-contents">
            <div>🍲 2x Miso Soup</div>
            <div>🥤 2x Sprite</div>
          </div>
        </div>
        <div class="package-item">
          <h4>🟡 Medium — $550</h4>
          <div class="package-contents">
            <div>🍲 2x Miso Soup</div>
            <div>🍣 2x Sushi</div>
            <div>🥤 2x Fanta</div>
            <div>🧃 2x Capri</div>
          </div>
        </div>
        <div class="package-item">
          <h4>🔴 Large — $800</h4>
          <div class="package-contents">
            <div>🍲 2x Miso Soup</div>
            <div>🍱 2x Bento Box</div>
            <div>🌶️🍜 2x Spicy Ramen</div>
            <div>🧃 4x Capri</div>
          </div>
        </div>
        <div class="package-item">
          <h4>🚓🚑 PD, EMS & State Meal — $700</h4>
          <div class="package-contents">
            <div>🌶️🍜 5x Spicy Ramen</div>
            <div>🧃 4x Capri</div>
          </div>
        </div>
      </div>

      <div class="package-section">
        <h3>🍰🍡 Dessert Meals</h3>
        <div class="package-item">
          <h4>🧁 Mini Pack (For 1 Person) — $700</h4>
          <div class="package-contents">
            <div>🍥 5x Mochi</div>
            <div>🍓🥭🍍 4x Fruit Shake</div>
          </div>
        </div>
        <div class="package-item">
          <h4>🍮 Medium Pack (For 2 Persons) — $1000</h4>
          <div class="package-contents">
            <div>🍥 4x Mochi</div>
            <div>🥬 4x Kimchi</div>
            <div>🍵 4x Green Tea</div>
            <div>☕ 4x Bean Coffee</div>
          </div>
        </div>
        <div class="package-item">
          <h4>🎂 Large Pack (For 4 Persons) — $1999</h4>
          <div class="package-contents">
            <div>🥬 4x Kimchi</div>
            <div>🍥 4x Mochi</div>
            <div>🦑 4x Nigiri</div>
            <div>🍇 6x Mix Fruit Shake</div>
            <div>☕ 6x Bean Coffee</div>
          </div>
        </div>
      </div>

      <div class="package-section">
        <h3>🍾🎉 Alcoholic Packages (Party Only)</h3>
        <div class="package-item">
          <h4>🎶 Smooth Party Pack (For 2) — $1600</h4>
          <div class="package-contents">
            <div>🍺 4x Asahi Beer</div>
            <div>🌶️🍜 8x Spicy Ramen</div>
            <div>🥤 4x Sprite</div>
          </div>
        </div>
        <div class="package-item">
          <h4>❤️ Romantic Nights Pack (For Couple Only) — $1800</h4>
          <div class="package-contents">
            <div>🍷 6x Wine</div>
            <div>🍱 6x Bento Box</div>
          </div>
        </div>
        <div class="package-item">
          <h4>👯 Homies Party Pack (For 4 Persons) — $2100</h4>
          <div class="package-contents">
            <div>🍹 4x Rum</div>
            <div>🌶️🍜 12x Spicy Ramen</div>
            <div>🍻 4x Beer</div>
          </div>
        </div>
      </div>
    `;

    const modalHTML = `
      <div id="packagesModal" class="modal-overlay" style="
        position: fixed; top: 0; left: 0; width: 100%; height: 100%;
        background: rgba(0,0,0,0.8); display: flex; align-items: center;
        justify-content: center; z-index: 1000;">
        <div class="modal-content" style="
          background: var(--panel); border: 1px solid var(--border);
          border-radius: 14px; padding: 20px; max-width: 700px;
          max-height: 80vh; overflow-y: auto; color: white;">
          <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 20px;">
            <h2 style="margin: 0; color: #e74c3c;">🍣 Kissaki Sushi Package Details</h2>
            <button id="closePackagesBtn" style="
              background: var(--danger); color: white; border: none;
              padding: 8px 12px; border-radius: 8px; cursor: pointer;">✕ Close</button>
          </div>
          <div class="packages-list" style="line-height: 1.6;">
            ${packageList}
          </div>
        </div>
      </div>
    `;

    document.body.insertAdjacentHTML('beforeend', modalHTML);

    // Close modal functionality
    document.getElementById('closePackagesBtn').addEventListener('click', () => {
      document.getElementById('packagesModal').remove();
    });

    document.getElementById('packagesModal').addEventListener('click', (e) => {
      if (e.target.id === 'packagesModal') {
        document.getElementById('packagesModal').remove();
      }
    });
  }

  // Show recipes modal
  function showRecipes() {
    const recipeList = Object.entries(recipes).map(([item, recipeVariants]) => {
      const variants = Array.isArray(recipeVariants) ? recipeVariants : [recipeVariants];
      return `<div class="recipe-item">
        <h4>🍽️ ${item}</h4>
        ${variants.map(recipe => `<div class="recipe-variant">${recipe}</div>`).join('')}
      </div>`;
    }).join('');

    const modalHTML = `
      <div id="recipesModal" class="modal-overlay" style="
        position: fixed; top: 0; left: 0; width: 100%; height: 100%;
        background: rgba(0,0,0,0.8); display: flex; align-items: center;
        justify-content: center; z-index: 1000;">
        <div class="modal-content" style="
          background: var(--panel); border: 1px solid var(--border);
          border-radius: 14px; padding: 20px; max-width: 600px;
          max-height: 80vh; overflow-y: auto; color: white;">
          <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 20px;">
            <h2 style="margin: 0; color: #e74c3c;">🍣 Kissaki Sushi Recipes</h2>
            <button id="closeRecipesBtn" style="
              background: var(--danger); color: white; border: none;
              padding: 8px 12px; border-radius: 8px; cursor: pointer;">✕ Close</button>
          </div>
          <div class="recipes-list" style="line-height: 1.6;">
            ${recipeList}
          </div>
        </div>
      </div>
    `;

    document.body.insertAdjacentHTML('beforeend', modalHTML);

    // Close modal functionality
    document.getElementById('closeRecipesBtn').addEventListener('click', () => {
      document.getElementById('recipesModal').remove();
    });

    document.getElementById('recipesModal').addEventListener('click', (e) => {
      if (e.target.id === 'recipesModal') {
        document.getElementById('recipesModal').remove();
      }
    });
  }

  function addItem(name, price, qty){
    if(!name) return;
    const p = Number(price);
    const q = Number(qty);
    if(!isFinite(p) || p < 0) return;
    if(!Number.isInteger(q) || q < 1) return;
    state.items.push({name, price:p, qty:q});
    save();
    render();
  }

  // Events
  els.addForm.addEventListener('submit', (e) => {
    e.preventDefault();
    const name = els.nameInput.value.trim();
    const price = parseFloat(els.priceInput.value);
    const qty = parseInt(els.qtyInput.value);

    // Validation with feedback
    if (!name) {
      alert('Please enter an item name');
      els.nameInput.focus();
      return;
    }
    if (isNaN(price) || price < 0) {
      alert('Please enter a valid price');
      els.priceInput.focus();
      return;
    }
    if (isNaN(qty) || qty < 1) {
      alert('Please enter a valid quantity');
      els.qtyInput.focus();
      return;
    }

    addItem(name, price, qty);
    els.addForm.reset();
    els.qtyInput.value = '1';
    els.nameInput.focus();
  });

  els.taxInput.addEventListener('change', () => {
    const v = Number(els.taxInput.value);
    state.tax = !isFinite(v) || v < 0 ? 0 : v;
    save();
    updateTotalsAndReceipt();
  });

  els.discountInput.addEventListener('change', () => {
    const v = Number(els.discountInput.value);
    state.discount = !isFinite(v) || v < 0 ? 0 : v;
    save();
    updateTotalsAndReceipt();
  });

  els.quickMenu.addEventListener('click', (e) => {
    const btn = e.target.closest('[data-name]');
    if(!btn) return;
    const name = btn.getAttribute('data-name');
    const price = Number(btn.getAttribute('data-price'));
    addItem(name, price, 1);
  });

  // Copy receipt to clipboard
  function copyReceiptToClipboard() {
    const { total } = compute();

    // Format items as "Item Name (xQTY)"
    const itemsText = state.items.map(item => `${item.name} (x${item.qty})`).join(', ');

    const receiptText = `Items: ${itemsText || 'No items'}
Total Bill: ${currency(total)}`;

    // Copy to clipboard
    navigator.clipboard.writeText(receiptText).then(() => {
      // Show success feedback
      const btn = els.copyBtn;
      const originalText = btn.textContent;
      btn.textContent = '✅ Copied!';
      btn.style.background = 'linear-gradient(180deg, #27ae60, #229954)';

      setTimeout(() => {
        btn.textContent = originalText;
        btn.style.background = '';
      }, 2000);
    }).catch(err => {
      console.error('Failed to copy: ', err);
      // Fallback for older browsers
      const textArea = document.createElement('textarea');
      textArea.value = receiptText;
      document.body.appendChild(textArea);
      textArea.select();
      document.execCommand('copy');
      document.body.removeChild(textArea);

      // Show success feedback
      const btn = els.copyBtn;
      const originalText = btn.textContent;
      btn.textContent = '✅ Copied!';
      btn.style.background = 'linear-gradient(180deg, #27ae60, #229954)';

      setTimeout(() => {
        btn.textContent = originalText;
        btn.style.background = '';
      }, 2000);
    });
  }

  els.copyBtn.addEventListener('click', copyReceiptToClipboard);

  els.clearBtn.addEventListener('click', () => {
    if(confirm('Clear all items and reset values?')){
      state.items = [];
      state.tax = 0;
      state.discount = 0;
      save();
      render();
    }
  });

  els.packagesBtn.addEventListener('click', () => {
    showPackages();
  });

  els.recipesBtn.addEventListener('click', () => {
    showRecipes();
  });

  // Init
  load();
  render();
})();
