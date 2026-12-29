"use strict";

const STORAGE_KEY = "daftar_smart_v3";

const $ = id => document.getElementById(id);

const emptyDatabase = () => ({
  products: [],
  customers: [],
  suppliers: [],
  sales: [],
  purchases: [],
  expenses: [],
  movements: [],
  payments: [],
  settings: {
    allowNegative: false
  }
});

let db;

try {
  db = JSON.parse(localStorage.getItem(STORAGE_KEY));
} catch {
  db = null;
}

if (
  !db ||
  !Array.isArray(db.products) ||
  !Array.isArray(db.sales) ||
  !Array.isArray(db.purchases)
) {
  db = emptyDatabase();
}

function uid() {
  return crypto.randomUUID();
}

function today() {
  return new Date().toISOString();
}

function money(value) {
  return Number(value || 0).toFixed(2) + " ج.م";
}

function sum(items, field) {
  return items.reduce(
    (total, item) => total + Number(item[field] || 0),
    0
  );
}

function safe(value) {
  return String(value ?? "").replace(
    /[&<>"']/g,
    c => ({
      "&": "&amp;",
      "<": "&lt;",
      ">": "&gt;",
      '"': "&quot;",
      "'": "&#39;"
    })[c]
  );
}

function notify(text) {
  $("message").textContent = text;
}

function save() {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(db));
    render();
    return true;
  } catch {
    notify("تعذر حفظ البيانات");
    return false;
  }
}

function findProduct(id) {
  return db.products.find(p => p.id === id);
}

function formData(form) {
  return Object.fromEntries(new FormData(form));
}

// التنقل
const pages = [
  ["dashboard", "الرئيسية"],
  ["products", "المنتجات"],
  ["sales", "المبيعات"],
  ["purchases", "المشتريات"],
  ["customers", "العملاء"],
  ["collections", "التحصيلات"],
  ["suppliers", "الموردون"],
  ["supplierPayments", "سداد الموردين"],
  ["expenses", "المصروفات"],
  ["inventory", "المخزون"],
  ["reports", "التقارير"],
  ["settings", "الإعدادات"]
];

const pages = [
  ["dashboard", "الرئيسية"],
  ["products", "المنتجات"],
  ["sales", "المبيعات"],
  ["purchases", "المشتريات"],
  ["customers", "العملاء"],
  ["suppliers", "الموردون"],
  ["expenses", "المصروفات"],
  ["inventory", "المخزون"],
  ["reports", "التقارير"],
  ["settings", "الإعدادات"]
];

$("navigation").innerHTML = pages.map(
  ([id, title]) =>
    `<button data-page="${id}">${title}</button>`
).join("");

$("navigation").addEventListener("click", event => {
  const button = event.target.closest("[data-page]");
  if (!button) return;

  document.querySelectorAll(".page").forEach(page => {
    page.classList.remove("active");
  });

  $(button.dataset.page).classList.add("active");
});

// الحسابات

function customerDebt(customerId) {
  const sales = db.sales.filter(
    s => s.customer === customerId &&
         s.payment === "credit"
  );

  const payments = db.payments.filter(
    p => p.party === customerId &&
         p.type === "customer"
  );

  return sum(sales, "total") - sum(payments, "amount");
}

function supplierDebt(supplierId) {
  const purchases = db.purchases.filter(
    p => p.supplier === supplierId &&
         p.payment === "credit"
  );

  const payments = db.payments.filter(
    p => p.party === supplierId &&
         p.type === "supplier"
  );

  return sum(purchases, "total") -
         sum(payments, "amount");
}

function cashBalance() {
  const cashSales = db.sales.filter(
    s => s.payment === "cash"
  );

  const cashPurchases = db.purchases.filter(
    p => p.payment === "cash"
  );

  const customerPayments = db.payments.filter(
    p => p.type === "customer"
  );

  const supplierPayments = db.payments.filter(
    p => p.type === "supplier"
  );

  return (
    sum(cashSales, "total") -
    sum(cashPurchases, "total") -
    sum(db.expenses, "amount") +
    sum(customerPayments, "amount") -
    sum(supplierPayments, "amount")
  );
}

// عرض البيانات

function render() {
  const revenue = sum(db.sales, "total");
  const cost = sum(db.sales, "costTotal");
  const expenses = sum(db.expenses, "amount");

  const inventoryValue = db.products.reduce(
    (total, p) => total + p.quantity * p.cost,
    0
  );

  const customerDebts = db.customers.reduce(
    (total, c) => total + customerDebt(c.id),
    0
  );

  const supplierDebts = db.suppliers.reduce(
    (total, s) => total + supplierDebt(s.id),
    0
  );

  const statistics = [
    ["المبيعات", money(revenue)],
    ["مجمل الربح", money(revenue - cost)],
    ["صافي الربح التقريبي",
      money(revenue - cost - expenses)],
    ["المصروفات", money(expenses)],
    ["قيمة المخزون", money(inventoryValue)],
    ["ديون العملاء", money(customerDebts)],
    ["ديون الموردين", money(supplierDebts)],
    ["النقدية المتوقعة", money(cashBalance())]
  ];

  $("statistics").innerHTML = statistics.map(
    ([title, value]) => `
      <div class="stat">
        ${title}
        <strong>${value}</strong>
      </div>
    `
  ).join("");

  const lowStock = db.products.filter(
    p => p.quantity <= p.minimum
  );

  $("stockAlerts").textContent =
    lowStock.length
      ? lowStock.map(p => p.name).join("، ")
      : "لا توجد تنبيهات";

  const search = $("productSearch").value.toLowerCase();

  $("productsList").innerHTML = db.products
    .filter(p =>
      p.name.toLowerCase().includes(search) ||
      p.code.toLowerCase().includes(search)
    )
    .map(p => `
      <p>
        <b>${safe(p.name)}</b>
        | الكود: ${safe(p.code)}
        | الكمية: ${p.quantity}
        | السعر: ${money(p.price)}
      </p>
    `).join("");

  const productOptions = db.products.map(
    p => `
      <option value="${p.id}">
        ${safe(p.name)} (${p.quantity})
      </option>
    `
  ).join("");

  $("saleProduct").innerHTML = productOptions;
  $("purchaseProduct").innerHTML = productOptions;
  $("inventoryProduct").innerHTML = productOptions;

  $("saleCustomer").innerHTML =
    '<option value="">بدون عميل</option>' +
    db.customers.map(c =>
      `<option value="${c.id}">${safe(c.name)}</option>`
    ).join("");

  $("purchaseSupplier").innerHTML =
    '<option value="">بدون مورد</option>' +
    db.suppliers.map(s =>
      `<option value="${s.id}">${safe(s.name)}</option>`
    ).join("");

  $("salesList").innerHTML = db.sales.map(s => `
    <p>
      فاتورة ${s.number}
      | ${safe(s.productName)}
      | ${money(s.total)}
    </p>
  `).join("");

  $("purchasesList").innerHTML = db.purchases.map(p => `
    <p>
      فاتورة شراء ${p.number}
      | ${safe(p.productName)}
      | ${money(p.total)}
    </p>
  `).join("");

  $("customersList").innerHTML = db.customers.map(c => `
    <p>
      ${safe(c.name)}
      | ${safe(c.phone)}
      | المستحق: ${money(customerDebt(c.id))}
    </p>
  `).join("");

  $("suppliersList").innerHTML = db.suppliers.map(s => `
    <p>
      ${safe(s.name)}
      | ${safe(s.phone)}
      | المستحق: ${money(supplierDebt(s.id))}
    </p>
  `).join("");

  $("expensesList").innerHTML = db.expenses.map(e => `
    <p>
      ${safe(e.title)}
      | ${money(e.amount)}
    </p>
  `).join("");

  $("inventoryList").innerHTML = db.movements.map(m => `
    <p>
      ${safe(m.productName)}
      | ${safe(m.type)}
      | ${m.change}
    </p>
  `).join("");

  $("allowNegative").checked =
    db.settings.allowNegative;
}

// إضافة منتج

$("productForm").addEventListener("submit", event => {
  event.preventDefault();

  const data = formData(event.target);

  if (db.products.some(p => p.code === data.code)) {
    notify("كود المنتج موجود بالفعل");
    return;
  }

  const product = {
    id: uid(),
    name: data.name.trim(),
    code: data.code.trim(),
    barcode: data.barcode.trim(),
    category: data.category.trim(),
    unit: data.unit.trim(),
    cost: Number(data.cost),
    price: Number(data.price),
    quantity: Number(data.quantity),
    minimum: Number(data.minimum),
    createdAt: today()
  };

  db.products.push(product);

  db.movements.push({
    id: uid(),
    productName: product.name,
    type: "رصيد افتتاحي",
    change: product.quantity,
    date: today()
  });

  if (save()) {
    event.target.reset();
    notify("تم حفظ المنتج");
  }
});

// المبيعات

$("salesForm").addEventListener("submit", event => {
  event.preventDefault();

  const data = formData(event.target);
  const product = findProduct(data.product);

  const quantity = Number(data.quantity);
  const discount = Number(data.discount);

  if (!product || quantity <= 0) {
    notify("بيانات البيع غير صحيحة");
    return;
  }

  if (
    !db.settings.allowNegative &&
    quantity > product.quantity
  ) {
    notify("الكمية المطلوبة أكبر من المخزون");
    return;
  }

  const gross = product.price * quantity;

  if (discount < 0 || discount > gross) {
    notify("الخصم غير صحيح");
    return;
  }

  if (data.payment === "credit" && !data.customer) {
    notify("اختر العميل للبيع الآجل");
    return;
  }

  const sale = {
    id: uid(),
    number: db.sales.length + 1,
    date: today(),
    productId: product.id,
    productName: product.name,
    quantity,
    discount,
    total: gross - discount,
    costTotal: product.cost * quantity,
    payment: data.payment,
    customer: data.customer
  };

  product.quantity -= quantity;

  db.sales.push(sale);

  db.movements.push({
    id: uid(),
    productName: product.name,
    type: "بيع",
    change: -quantity,
    date: today()
  });

  if (save()) {
    event.target.reset();
    notify("تم تسجيل فاتورة البيع");
  }
});

// المشتريات

$("purchaseForm").addEventListener("submit", event => {
  event.preventDefault();

  const data = formData(event.target);
  const product = findProduct(data.product);

  const quantity = Number(data.quantity);
  const cost = Number(data.cost);

  if (!product || quantity <= 0 || cost < 0) {
    notify("بيانات المشتريات غير صحيحة");
    return;
  }

  if (data.payment === "credit" && !data.supplier) {
    notify("اختر المورد للشراء الآجل");
    return;
  }

  const purchase = {
    id: uid(),
    number: db.purchases.length + 1,
    date: today(),
    productId: product.id,
    productName: product.name,
    supplier: data.supplier,
    quantity,
    cost,
    total: quantity * cost,
    payment: data.payment
  };

  product.quantity += quantity;
  product.cost = cost;

  db.purchases.push(purchase);

  db.movements.push({
    id: uid(),
    productName: product.name,
    type: "شراء",
    change: quantity,
    date: today()
  });

  if (save()) {
    event.target.reset();
    notify("تم تسجيل المشتريات");
  }
});

// العملاء والموردون

function registerParty(formId, collection) {
  $(formId).addEventListener("submit", event => {
    event.preventDefault();

    const data = formData(event.target);

    db[collection].push({
      id: uid(),
      name: data.name.trim(),
      phone: data.phone.trim(),
      createdAt: today()
    });

    if (save()) {
      event.target.reset();
      notify("تمت الإضافة بنجاح");
    }
  });
}

registerParty("customerForm", "customers");
registerParty("supplierForm", "suppliers");

// المصروفات

$("expenseForm").addEventListener("submit", event => {
  event.preventDefault();

  const data = formData(event.target);
  const amount = Number(data.amount);

  if (amount <= 0) {
    notify("قيمة المصروف غير صحيحة");
    return;
  }

  db.expenses.push({
    id: uid(),
    title: data.title.trim(),
    category: data.category.trim(),
    amount,
    date: today()
  });

  if (save()) {
    event.target.reset();
    notify("تم تسجيل المصروف");
  }
});

// المخزون والجرد

$("inventoryForm").addEventListener("submit", event => {
  event.preventDefault();

  const data = formData(event.target);
  const product = findProduct(data.product);

  const quantity = Number(data.quantity);

  if (!product || quantity < 0) {
    notify("بيانات المخزون غير صحيحة");
    return;
  }

  let change = 0;

  if (data.type === "count") {
    change = quantity - product.quantity;
  }

  if (data.type === "damage") {
    change = -quantity;
  }

  if (data.type === "return") {
    change = quantity;
  }

  if (
    !db.settings.allowNegative &&
    product.quantity + change < 0
  ) {
    notify("لا يمكن جعل رصيد المخزون سالبًا");
    return;
  }

  product.quantity += change;

  db.movements.push({
    id: uid(),
    productName: product.name,
    type: data.type,
    change,
    reason: data.reason,
    date: today()
  });

  if (save()) {
    event.target.reset();
    notify("تم تسجيل حركة المخزون");
  }
});

// التقارير

function filteredSales() {
  const from = $("reportFrom").value;
  const to = $("reportTo").value;

  return db.sales.filter(s => {
    const date = s.date.slice(0, 10);

    return (!from || date >= from) &&
           (!to || date <= to);
  });
}

$("generateReport").addEventListener("click", () => {
  const sales = filteredSales();

  const revenue = sum(sales, "total");
  const cost = sum(sales, "costTotal");

  $("reportResults").innerHTML = `
    <h3>نتائج التقرير</h3>
    <p>عدد الفواتير: ${sales.length}</p>
    <p>المبيعات: ${money(revenue)}</p>
    <p>مجمل الربح: ${money(revenue - cost)}</p>
  `;
});

// تصدير Excel CSV

function downloadFile(filename, content, type) {
  const blob = new Blob([content], { type });
  const url = URL.createObjectURL(blob);

  const link = document.createElement("a");

  link.href = url;
  link.download = filename;
  link.click();

  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

$("exportExcel").addEventListener("click", () => {
  const rows = [
    ["الفاتورة", "التاريخ", "المنتج", "الإجمالي"],
    ...filteredSales().map(s => [
      s.number,
      s.date,
      s.productName,
      s.total
    ])
  ];

  const csv = "\ufeff" + rows.map(row =>
    row.map(value =>
      '"' + String(value).replace(/"/g, '""') + '"'
    ).join(",")
  ).join("\r\n");

  downloadFile(
    "sales.csv",
    csv,
    "text/csv;charset=utf-8"
  );
});

// الإعدادات

$("allowNegative").addEventListener("change", event => {
  db.settings.allowNegative = event.target.checked;
  save();
});

// النسخ الاحتياطي

$("backupButton").addEventListener("click", () => {
  downloadFile(
    "daftar_backup.json",
    JSON.stringify(db, null, 2),
    "application/json"
  );
});

// استعادة البيانات

$("restoreFile").addEventListener("change", async event => {
  const file = event.target.files[0];

  if (!file) return;

  try {
    const restored = JSON.parse(await file.text());

    if (
      !Array.isArray(restored.products) ||
      !Array.isArray(restored.sales) ||
      !Array.isArray(restored.purchases) ||
      !Array.isArray(restored.customers) ||
      !Array.isArray(restored.suppliers) ||
      !Array.isArray(restored.expenses) ||
      !Array.isArray(restored.movements) ||
      !Array.isArray(restored.payments) ||
      !restored.settings
    ) {
      throw new Error("Invalid backup");
    }

    if (confirm("استبدال جميع البيانات الحالية؟")) {
      db = restored;
      save();
      notify("تمت استعادة البيانات");
    }

  } catch {
    notify("ملف النسخة الاحتياطية غير صالح");
  }

  event.target.value = "";
});

$("productSearch").addEventListener("input", render);

render();
