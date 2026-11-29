(() => {
  const { SUPABASE_URL, SUPABASE_KEY, SHEET_VIEW_URL } = window.CFG;
  const db = supabase.createClient(SUPABASE_URL || "https://example.supabase.co", SUPABASE_KEY || "x");

  const $ = (id) => document.getElementById(id);
  const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (m) => ({
    "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;"
  }[m]));

  const toast = (msg) => {
    const el = $("toast");
    el.textContent = msg;
    el.style.display = "block";
    setTimeout(() => (el.style.display = "none"), 3000);
  };

  let currentImages = [];
  let allProducts = [];

  async function checkSession() {
    const { data: { session } } = await db.auth.getSession();
    $("login").hidden = !!session;
    $("app").hidden = !session;
    if (session) {
      $("sheet").href = SHEET_VIEW_URL || "#";
      fetchProducts();
    }
  }

  $("lf").onsubmit = async (e) => {
    e.preventDefault();
    const { error } = await db.auth.signInWithPassword({
      email: $("em").value,
      password: $("pw").value
    });
    error ? toast(error.message) : checkSession();
  };

  $("out").onclick = async () => {
    await db.auth.signOut();
    checkSession();
  };

  async function fetchProducts() {
    const { data, error } = await db.from("products").select("*").order("created_at", { ascending: false });
    if (error) return toast(error.message);

    allProducts = data;
    $("list").innerHTML = allProducts.map((p) => {
      const thumb = (p.images && p.images[0]) || p.image_url;
      return `
        <div class="item ${p.active ? "" : "off"}">
          ${thumb ? `<img src="${esc(thumb)}">` : `<div class="ph"></div>`}
          <div style="flex:1">
            <b>${esc(p.name)}</b> · ৳${p.price} · ${p.stock} pcs ${p.active ? "" : "(Hidden)"}
          </div>
          <button data-e="${p.id}">Edit</button>
          <button data-t="${p.id}">${p.active ? "Hide" : "Show"}</button>
          <button class="r" data-d="${p.id}">Delete</button>
        </div>`;
    }).join("") || "<p style='opacity:0.6'>No products added yet.</p>";
  }

  function renderImagePreviews() {
    $("pics").innerHTML = currentImages.map((url, idx) => `
      <div class="pic">
        <img src="${esc(url)}">
        <button type="button" data-rm="${idx}">✕</button>
      </div>`).join("");
  }

  $("pics").onclick = (e) => {
    const btn = e.target.closest("[data-rm]");
    if (btn) {
      currentImages.splice(Number(btn.dataset.rm), 1);
      renderImagePreviews();
    }
  };

  $("list").onclick = async (e) => {
    const btn = e.target.closest("button");
    if (!btn) return;

    if (btn.dataset.e) {
      const p = allProducts.find((item) => item.id == btn.dataset.e);
      $("ft").textContent = "Edit Product";
      ["id", "name", "brand", "category", "size", "price", "mrp", "stock"].forEach((k) => {
        $(k).value = p[k] ?? "";
      });
      $("desc").value = p.description || "";
      currentImages = p.images && p.images.length ? [...p.images] : p.image_url ? [p.image_url] : [];
      renderImagePreviews();
      window.scrollTo(0, 0);
    }

    if (btn.dataset.t) {
      const p = allProducts.find((item) => item.id == btn.dataset.t);
      await db.from("products").update({ active: !p.active }).eq("id", p.id);
      fetchProducts();
    }

    if (btn.dataset.d && confirm("Delete this product permanently?")) {
      await db.from("products").delete().eq("id", btn.dataset.d);
      fetchProducts();
      toast("Product deleted");
    }
  };

  $("clr").onclick = () => {
    $("pf").reset();
    $("id").value = "";
    $("ft").textContent = "Add a Product";
    currentImages = [];
    renderImagePreviews();
  };

  $("pf").onsubmit = async (e) => {
    e.preventDefault();
    const saveBtn = $("save");
    saveBtn.disabled = true;
    saveBtn.textContent = "Saving...";

    const uploadedUrls = [...currentImages];
    for (const file of $("files").files) {
      const fileName = `${Date.now()}-${Math.random().toString(36).slice(2, 7)}-${file.name.replace(/[^\w.]/g, "_")}`;
      const { error } = await db.storage.from("products").upload(fileName, file);
      if (error) {
        toast(error.message);
        break;
      }
      const { data } = db.storage.from("products").getPublicUrl(fileName);
      uploadedUrls.push(data.publicUrl);
    }

    const basePayload = {
      name: $("name").value,
      brand: $("brand").value,
      category: $("category").value,
      size: $("size").value,
      price: Number($("price").value),
      mrp: Number($("mrp").value) || null,
      stock: Number($("stock").value),
      description: $("desc").value,
      image_url: uploadedUrls[0] || null
    };

    const payloadWithImages = { ...basePayload, images: uploadedUrls };
    const editId = $("id").value;

    let res = editId
      ? await db.from("products").update(payloadWithImages).eq("id", editId)
      : await db.from("products").insert(payloadWithImages);

    // Fallback: যদি Supabase-এ 'images' কলাম না থাকে, তবে images ছাড়া সেভ করবে
    if (res.error && res.error.message && res.error.message.includes("images")) {
      res = editId
        ? await db.from("products").update(basePayload).eq("id", editId)
        : await db.from("products").insert(basePayload);
    }

    saveBtn.disabled = false;
    saveBtn.textContent = "Save Product";

    if (res.error) {
      toast(res.error.message);
    } else {
      toast("Product saved!");
      $("clr").click();
      fetchProducts();
    }
  };

  checkSession();
})();