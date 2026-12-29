"use strict";

// ========================================
// دفتر المحل الذكي
// نظام إدارة المحلات - النسخة التجريبية
// ========================================

// قاعدة البيانات المحلية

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
  !Array.isArray(db.purchases) ||
  !Array.isArray(db.customers) ||
  !Array.isArray(db.suppliers) ||
  !Array.isArray(db.expenses) ||
  !Array.isArray(db.movements) ||
  !Array.isArray(db.payments)
) {
  db = emptyDatabase();
}

if (!db.settings) {
  db.settings = { allowNegative: false };
}

// ========================================
// أدوات مساعدة
// ========================================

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
    localStorage.setItem(
      STORAGE_KEY,
      JSON.stringify(db)
    );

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

// ========================================
// القائمة الرئيسية
// ========================================

const pages = [
  ["dashboard", "الرئيسية"],
  ["products", "المنتجات"],
  ["sales", "المبيعات"],
  ["purchases", "المشتريات"],
  ["customers", "العملاء"],
  ["collections", "التحصيلات"],
  ["suppliers", "الموردون"],
  ["supplierPayments", "سداد الموردين"],
  ["expenses", "المdata-page]");

  if (!button) return;

  document.querySelectorAll(".page").forEach(page => {
    page.classList.remove("active");
  });

  $(button.dataset.page).classList.add("active");

  document.querySelectorAll(
    "#navigation button"
  ).forEach(btn => {
    btn.classList.toggle(
      "active",
      btn === button
    );
  });

});

// ========================================
// حساب ديون العملاء
// ========================================

function customerDebt(customerId) {

  const sales = db.sales.filter(
    s =>
      s.customer === customerId &&
      s.payment ===
