(() => {
  const { SUPABASE_URL, SUPABASE_KEY, SHEET_URL, WHATSAPP, MIN_QTY = 1 } = window.CFG;

  // শুধুমাত্র Dhaka City রাখা হয়েছে
  const DISTRICTS = ["Dhaka City"];

  const CARD_TONES = ["#EFECE6", "#E8ECEB", "#ECE7E8", "#EAE9E3"];

  const DEMO_PRODUCTS = [
    { id: "d1", name: "Oxford Button-Down Shirt", brand: "Zara", category: "Shirts", size: "M, L", price: 420, mrp: 3500, stock: 12, description: "100% breathable cotton Oxford weave. Inspected & steam pressed." },
    { id: "d2", name: "Linen Resort Collar Shirt", brand: "H&M", category: "Shirts", size: "L, XL", price: 450, mrp: 3900, stock: 8, description: "Lightweight summer linen blend with mother-of-pearl buttons." },
    { id: "d3", name: "Selvedge Chambray Workshirt", brand: "Uniqlo", category: "Shirts", size: "M", price: 380, mrp: 3200, stock: 3, description: "Heavyweight washed chambray with dual chest pockets." },
    { id: "d4", name: "Heavyweight Supima Tee", brand: "Massimo Dutti", category: "T-Shirts", size: "S, M, L", price: 350, mrp: 2500, stock: 20, description: "240 GSM combed cotton crew neck in pristine condition." }
  ];

  const $ = (id) => document.getElementById(id);
  const formatPrice = (n) => "৳" + Number(n).toLocaleString("en-IN");
  const escapeHTML = (str) => String(str ?? "").replace(/[&<>"']/g, (m) => ({
    "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;"
  }[m]));

  const db = SUPABASE_URL ? supabase.createClient(SUPABASE_URL, SUPABASE_KEY) : null;

  const state = {
    products: [],
    cart: JSON.parse(localStorage.getItem("hl_cart") || "{}"),
    category: "All",
    activeProduct: null,
    modalQty: 1
  };

  const getProduct = (id) => state.products.find((p) => String(p.id) === String(id));
  const getImages = (p) => (p.images && p.images.length ? p.images : p.image_url ? [p.image_url] : []);
  const totalPieces = () => Object.values(state.cart).reduce((sum, qty) => sum + qty, 0);
  const totalAmount = () => Object.entries(state.cart).reduce((sum, [id, qty]) => sum + qty * (getProduct(id)?.price || 0), 0);
  const getTone = (p) => CARD_TONES[Math.max(0, state.products.indexOf(p)) % CARD_TONES.length];

  async function loadProducts() {
    if (db) {
      const { data } = await db
        .from("products")
        .select("*")
        .eq("active", true)
        .order("created_at", { ascending: false });
      state.products = data || [];
    } else {
      state.products = DEMO_PRODUCTS;
    }

    Object.keys(state.cart).forEach((id) => {
      if (!getProduct(id)) delete state.cart[id];
    });

    renderCatalog();
    syncCartUI();
  }

  function renderCatalog() {
    const categories = ["All", ...new Set(state.products.map((p) => p.category).filter(Boolean))];
    $("filters").innerHTML = categories
      .map((cat) => `<button class="chip ${cat === state.category ? "on" : ""}" data-cat="${escapeHTML(cat)}">${escapeHTML(cat)}</button>`)
      .join("");

    const filtered = state.products.filter((p) => state.category === "All" || p.category === state.category);
    $("grid").innerHTML = filtered.length
      ? filtered.map((p, idx) => {
          const imgs = getImages(p);
          return `
            <article class="p rv" data-id="${escapeHTML(p.id)}" style="--d:${(idx % 4) * 0.05}s">
              <div class="im" style="--c:${getTone(p)}">
                ${imgs.length
                  ? imgs.slice(0, 2).map((src) => `<img src="${escapeHTML(src)}" alt="${escapeHTML(p.name)}" loading="lazy">`).join("")
                  : escapeHTML(p.brand || p.name)}
              </div>
              <div class="in">
                <h3>${escapeHTML(p.name)}</h3>
                <div class="meta">${escapeHTML(p.brand)} · Size ${escapeHTML(p.size || "-")}</div>
                <div class="price">
                  ${formatPrice(p.price)}
                  ${p.mrp ? `<s>${formatPrice(p.mrp)}</s>` : ""}
                  ${p.stock <= 5 ? `<span class="badge">${p.stock} left</span>` : ""}
                </div>
              </div>
            </article>`;
        }).join("")
      : `<div class="empty">No pieces available in this category right now.</div>`;

    const brands = [...new Set(state.products.map((p) => p.brand).filter(Boolean))];
    const trackText = (brands.length ? brands : ["Zara", "H&M", "Uniqlo", "Massimo Dutti", "COS"])
      .map((b) => `${escapeHTML(b)} &nbsp;·&nbsp; `)
      .join("")
      .repeat(5);
    $("mq").innerHTML = trackText + trackText;

    if (state.products.length) {
      $("tagPrice").textContent = formatPrice(Math.min(...state.products.map((p) => p.price)));
    }

    $("contact").innerHTML = `WhatsApp Order Desk: <a href="https://wa.me/${escapeHTML(WHATSAPP)}" target="_blank" rel="noopener" style="color:var(--accent);font-weight:600">+${escapeHTML(WHATSAPP)}</a>`;
    observeReveals();
  }

  // Snappy scroll animation observer
  const observer = new IntersectionObserver((entries) => {
    entries.forEach((entry) => {
      if (entry.isIntersecting) {
        entry.target.classList.add("in");
        observer.unobserve(entry.target);
      }
    });
  }, { threshold: 0.06, rootMargin: "0px 0px -30px 0px" });

  function observeReveals() {
    document.querySelectorAll(".rv").forEach((el) => observer.observe(el));
  }

  function openProductModal(id) {
    const p = getProduct(id);
    if (!p) return;
    state.activeProduct = p;
    state.modalQty = 1;
    const imgs = getImages(p);

    $("pv").innerHTML = `
      <button class="x" id="closePv" aria-label="Close">✕</button>
      <div class="pvg">
        <div class="gal">
          ${imgs.length
            ? imgs.map((src, i) => `<img class="${i === 0 ? "on" : ""}" src="${escapeHTML(src)}" alt="${escapeHTML(p.name)} view ${i + 1}">`).join("")
            : escapeHTML(p.brand || p.name)}
          ${imgs.length > 1
            ? `<div class="thumbs">${imgs.map((src, i) => `<button class="${i === 0 ? "on" : ""}" data-th="${i}"><img src="${escapeHTML(src)}" alt="Thumbnail ${i + 1}"></button>`).join("")}</div>`
            : ""}
        </div>
        <div class="info">
          <div class="meta" style="--n:0">${escapeHTML(p.brand)} · ${escapeHTML(p.category)}</div>
          <h2 style="--n:1">${escapeHTML(p.name)}</h2>
          <div class="price" style="--n:2">
            ${formatPrice(p.price)}
            ${p.mrp ? `<s>${formatPrice(p.mrp)}</s>` : ""}
          </div>
          <p class="msg" style="--n:3; margin-bottom:18px">${escapeHTML(p.description)}</p>
          <div class="meta" style="--n:4; margin-bottom:18px">Size: <strong>${escapeHTML(p.size || "-")}</strong> · Available: <strong>${p.stock} pcs</strong></div>
          <div style="--n:5">
            <div class="stepper">
              <button data-q="-1">−</button>
              <b id="sq">1</b>
              <button data-q="1">+</button>
            </div>
          </div>
          <button class="big" id="addBtn" style="--n:6">Add to Bag</button>
        </div>
      </div>`;

    $("pv").classList.add("on");
    document.body.classList.add("lock");
    $("pv").scrollTop = 0;
  }

  function closeProductModal() {
    $("pv").classList.remove("on");
    document.body.classList.remove("lock");
    state.activeProduct = null;
  }

  function updateCart(id, delta) {
    const p = getProduct(id);
    if (!p) return;
    const nextQty = Math.min(p.stock, Math.max(0, (state.cart[id] || 0) + delta));
    if (nextQty === 0) delete state.cart[id];
    else state.cart[id] = nextQty;
    syncCartUI();
  }

  function syncCartUI() {
    localStorage.setItem("hl_cart", JSON.stringify(state.cart));
    const count = totalPieces();
    const minReq = Number(MIN_QTY) || 1;
    const remaining = Math.max(0, minReq - count);

    $("cnt").textContent = count;
    $("bar2").classList.toggle("on", count > 0);
    $("barTxt").textContent = `${count} item${count === 1 ? "" : "s"} · ${formatPrice(totalAmount())}`;
    $("barSub").textContent = remaining ? `Add ${remaining} more item(s) to checkout` : "Ready for Dhaka City delivery ✓";

    $("dMsg").textContent = remaining
      ? `Add ${remaining} more item(s) to checkout.`
      : "Enter your Dhaka City delivery details below to complete your order.";

    if ($("drawer").classList.contains("on")) renderDrawer();
  }

  function renderDrawer() {
    const entries = Object.entries(state.cart);
    $("lines").innerHTML = entries.map(([id, qty]) => {
      const p = getProduct(id);
      if (!p) return "";
      const img = getImages(p)[0];
      return `
        <div class="line">
          <div class="t">${img ? `<img src="${escapeHTML(img)}" alt="">` : ""}</div>
          <div style="flex:1;min-width:0">
            <div style="font-weight:600;font-size:14px">${escapeHTML(p.name)}</div>
            <div class="meta">${formatPrice(p.price)} / pc</div>
          </div>
          <div class="qty">
            <button data-cid="${escapeHTML(id)}" data-d="-1">−</button>
            <b>${qty}</b>
            <button data-cid="${escapeHTML(id)}" data-d="1">+</button>
          </div>
        </div>`;
    }).join("") || `<p class="msg" style="text-align:center;padding:30px 0">Your shopping bag is empty.</p>`;

    const count = totalPieces();
    const minReq = Number(MIN_QTY) || 1;

    if (!$("orderForm") || !count) {
      $("co").innerHTML = count ? `
        <form id="orderForm">
          <input name="name" placeholder="Your Full Name" required>
          <input name="shop" placeholder="Shop / Page Name (Optional)">
          <input name="phone" type="tel" placeholder="Phone Number (01XXXXXXXXX)" required>
          <select name="district" required>
            ${DISTRICTS.map((d) => `<option value="${d}" selected>${d}</option>`).join("")}
          </select>
          <textarea name="address" rows="2" placeholder="Full Address in Dhaka City (Area, Road, House)" required></textarea>
          <p id="totLine" style="font-weight:700;margin-top:14px;color:var(--accent)"></p>
          <button class="big" id="subBtn">Confirm Order</button>
        </form>` : "";
    }

    if ($("totLine")) $("totLine").textContent = `Total Payable: ${formatPrice(totalAmount())}`;
    if ($("subBtn")) {
      const disabled = count < minReq;
      $("subBtn").disabled = disabled;
      $("subBtn").style.opacity = disabled ? "0.45" : "1";
    }
  }

  function openDrawer() {
    renderDrawer();
    $("drawer").classList.add("on");
    $("ov").classList.add("on");
    $("bar2").classList.add("hide");
  }

  function closeDrawer() {
    $("drawer").classList.remove("on");
    $("ov").classList.remove("on");
    $("bar2").classList.remove("hide");
  }

  async function submitOrder(form) {
    const fd = Object.fromEntries(new FormData(form));
    const btn = $("subBtn");
    btn.textContent = "Placing Order...";
    btn.disabled = true;

    const itemSummary = Object.entries(state.cart)
      .map(([id, qty]) => `${getProduct(id).name} x${qty}`)
      .join("; ");

    const payload = {
      ...fd,
      items: itemSummary,
      qty: totalPieces(),
      total: totalAmount(),
      time: new Date().toLocaleString("en-GB")
    };

    try {
      if (SHEET_URL) {
        await fetch(SHEET_URL, {
          method: "POST",
          mode: "no-cors",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(payload)
        });
      }

      const waText = encodeURIComponent(
        `Assalamu Alaikum Haatloom! New Order:\nName: ${fd.name} (${fd.district})\nPhone: ${fd.phone}\nAddress: ${fd.address}\nItems: ${itemSummary}\nTotal: ${formatPrice(payload.total)}`
      );
      const waLink = `https://wa.me/${WHATSAPP}?text=${waText}`;

      state.cart = {};
      syncCartUI();
      $("lines").innerHTML = "";
      $("co").innerHTML = `
        <div class="ok">
          <div class="tick">✓</div>
          <h3>Order Placed!</h3>
          <p class="msg" style="margin:10px 0 20px">We will call you at <strong>${escapeHTML(fd.phone)}</strong> shortly to confirm your Dhaka City delivery.</p>
          <a class="big wa" href="${waLink}" target="_blank" rel="noopener">Send Copy on WhatsApp</a>
        </div>`;
    } catch (err) {
      btn.textContent = "Error — Try Again";
      btn.disabled = false;
    }
  }

  document.addEventListener("click", (e) => {
    const target = e.target;

    const catBtn = target.closest("[data-cat]");
    if (catBtn) {
      state.category = catBtn.dataset.cat;
      renderCatalog();
      return;
    }

    const card = target.closest(".p");
    if (card) {
      openProductModal(card.dataset.id);
      return;
    }

    if (target.closest("#closePv")) {
      closeProductModal();
      return;
    }

    const thumb = target.closest("[data-th]");
    if (thumb) {
      const idx = thumb.dataset.th;
      document.querySelectorAll(".gal img").forEach((img, i) => img.classList.toggle("on", i == idx));
      document.querySelectorAll(".thumbs button").forEach((b) => b.classList.toggle("on", b === thumb));
      return;
    }

    const modalStep = target.closest("[data-q]");
    if (modalStep && state.activeProduct) {
      state.modalQty = Math.max(1, Math.min(state.activeProduct.stock, state.modalQty + Number(modalStep.dataset.q)));
      $("sq").textContent = state.modalQty;
      return;
    }

    if (target.closest("#addBtn") && state.activeProduct) {
      const btn = $("addBtn");
      updateCart(state.activeProduct.id, state.modalQty);
      btn.textContent = "Added to Bag ✓";
      btn.classList.add("done");

      const badge = $("cnt");
      badge.classList.remove("bump");
      void badge.offsetWidth;
      badge.classList.add("bump");

      setTimeout(() => {
        closeProductModal();
        $("bar2").classList.add("pulse");
        setTimeout(() => $("bar2").classList.remove("pulse"), 350);
      }, 380);
      return;
    }

    const cartStep = target.closest("[data-cid]");
    if (cartStep) {
      updateCart(cartStep.dataset.cid, Number(cartStep.dataset.d));
    }
  });

  document.addEventListener("keydown", (e) => {
    if (e.key === "Escape") {
      closeProductModal();
      closeDrawer();
    }
  });

  document.addEventListener("submit", (e) => {
    if (e.target.id === "orderForm") {
      e.preventDefault();
      submitOrder(e.target);
    }
  });

  $("openCart").onclick = openDrawer;
  $("barBtn").onclick = openDrawer;
  $("closeCart").onclick = closeDrawer;
  $("ov").onclick = closeDrawer;

  observeReveals();
  syncCartUI();
  loadProducts();
})();