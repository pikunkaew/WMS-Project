// ========================================
// WMS - Warehouse Management System
// ระบบจัดการคลังสินค้า
// Created by: Ms. Pikunkaew Authaiphaen
// ========================================



// ========================================
// 1. DATABASE STORAGE - SUPABASE
// ระบบจัดเก็บข้อมูลผ่านฐานข้อมูลกลาง
// ========================================

const db = window.wmsSupabase;

let productsCache = [];
let stockInCache = [];
let stockOutCache = [];
let locationsCache = [];

// ตรวจสอบการเชื่อมต่อ
function checkDatabase() {
    if (!db) {
        alert("ไม่พบการเชื่อมต่อ Supabase กรุณาตรวจสอบ supabase-config.js");
        return false;
    }
    return true;
}

// โหลดข้อมูลสินค้า
async function loadProducts() {
    if (!checkDatabase()) return [];

    const { data, error } = await db
        .from("products")
        .select(`
            id,
            product_code,
            product_name,
            category,
            unit,
            opening_stock,
            minimum_stock,
            location_id,
            storage_locations(location_code)
        `)
        .order("created_at", { ascending: false });

    if (error) {
        console.error("โหลดสินค้าไม่สำเร็จ:", error);
        alert("โหลดข้อมูลสินค้าไม่สำเร็จ: " + error.message);
        return [];
    }

    productsCache = data || [];
    return productsCache;
}

// โหลดประวัติรับสินค้าเข้า
async function loadStockIn() {
    if (!checkDatabase()) return [];

    const { data, error } = await db
        .from("stock_in")
        .select("*")
        .order("received_date", { ascending: false });

    if (error) {
        console.error("โหลดรายการรับเข้าไม่สำเร็จ:", error);
        alert("โหลดรายการรับเข้าไม่สำเร็จ: " + error.message);
        return [];
    }

    stockInCache = data || [];
    return stockInCache;
}

// โหลดประวัติจ่ายสินค้าออก
async function loadStockOut() {
    if (!checkDatabase()) return [];

    const { data, error } = await db
        .from("stock_out")
        .select("*")
        .order("issued_date", { ascending: false });

    if (error) {
        console.error("โหลดรายการจ่ายออกไม่สำเร็จ:", error);
        alert("โหลดรายการจ่ายออกไม่สำเร็จ: " + error.message);
        return [];
    }

    stockOutCache = data || [];
    return stockOutCache;
}

// โหลดตำแหน่งจัดเก็บ
async function loadStorageLocations() {
    if (!checkDatabase()) return [];

    const { data, error } = await db
        .from("storage_locations")
        .select("*")
        .order("location_code");

    if (error) {
        console.error("โหลดตำแหน่งจัดเก็บไม่สำเร็จ:", error);
        alert("โหลดตำแหน่งจัดเก็บไม่สำเร็จ: " + error.message);
        return [];
    }

    locationsCache = data || [];
    return locationsCache;
}

// เพิ่มสินค้า
async function saveProductToDB(product) {
    if (!checkDatabase()) return null;

    const { data, error } = await db
        .from("products")
        .insert(product)
        .select()
        .single();

    if (error) {
        console.error("บันทึกสินค้าไม่สำเร็จ:", error);
        alert("บันทึกสินค้าไม่สำเร็จ: " + error.message);
        return null;
    }

    return data;
}

// แก้ไขสินค้า
async function updateProductInDB(id, changes) {
    if (!checkDatabase()) return null;

    const { data, error } = await db
        .from("products")
        .update(changes)
        .eq("id", id)
        .select()
        .single();

    if (error) {
        console.error("แก้ไขสินค้าไม่สำเร็จ:", error);
        alert("แก้ไขสินค้าไม่สำเร็จ: " + error.message);
        return null;
    }

    return data;
}

// ลบสินค้า
async function deleteProductFromDB(id) {
    if (!checkDatabase()) return false;

    const { error } = await db
        .from("products")
        .delete()
        .eq("id", id);

    if (error) {
        console.error("ลบสินค้าไม่สำเร็จ:", error);
        alert("ลบสินค้าไม่สำเร็จ: " + error.message);
        return false;
    }

    return true;
}

// ========================================
// 2. PRODUCT MANAGEMENT
// ระบบจัดการสินค้า
// ========================================

// รูปแบบข้อมูลสินค้า:
// [รหัส, ชื่อ, หมวดหมู่, จำนวนเริ่มต้น, หน่วย, ตำแหน่ง]

function loadProducts() {
    let products = readData(PRODUCT_KEY);

    if (products === null) {
        const table = document.querySelector("#productTable tbody");

        products = table
            ? Array.from(table.rows)
                .filter(row => row.cells.length >= 6)
                .map(row => Array.from(row.cells)
                    .slice(0, 6)
                    .map(cell => cell.textContent.trim()))
            : [];

        saveProducts(products);
    }

    if (!Array.isArray(products)) return [];

    return products.filter(product =>
        Array.isArray(product) && product.length >= 6
    ).map(product => product.slice(0, 6));
}

function saveProducts(products) {
    return writeData(PRODUCT_KEY, products);
}

function loadStockIn() {
    const data = readData(STOCK_IN_KEY, []);
    return Array.isArray(data) ? data : [];
}

function loadStockOut() {
    const data = readData(STOCK_OUT_KEY, []);
    return Array.isArray(data) ? data : [];
}

function saveStockIn(records) {
    return writeData(STOCK_IN_KEY, records);
}

function saveStockOut(records) {
    return writeData(STOCK_OUT_KEY, records);
}

// ค้นหาสินค้าด้วยรหัส
function findProduct(code) {
    const keyword = String(code).trim().toLowerCase();

    return loadProducts().find(product =>
        String(product[0]).trim().toLowerCase() === keyword
    );
}

// คำนวณยอดคงเหลือ
// ยอดเริ่มต้น + รับเข้า - จ่ายออก
function calculateProductBalance(product) {
    const code = String(product[0]).trim().toLowerCase();

    const totalIn = loadStockIn()
        .filter(record =>
            String(record[0]).trim().toLowerCase() === code
        )
        .reduce((sum, record) => sum + Number(record[2] || 0), 0);

    const totalOut = loadStockOut()
        .filter(record =>
            String(record[0]).trim().toLowerCase() === code
        )
        .reduce((sum, record) => sum + Number(record[2] || 0), 0);

    return Number(product[3] || 0) + totalIn - totalOut;
}

// สถานะสินค้า
function getProductStatus(balance) {
    if (balance <= 0) {
        return {
            text: "สินค้าหมด",
            className: "empty"
        };
    }

    if (balance <= 10) {
        return {
            text: "สินค้าใกล้หมด",
            className: "warning"
        };
    }

    return {
        text: "สินค้าปกติ",
        className: "normal"
    };
}

// แสดงรายการสินค้า
function getProductTable() {
    return document.querySelector("#productTable tbody");
}



function renderProducts(products) {
    const table = getProductTable();
    if (!table) return;

    table.innerHTML = "";

    products.forEach(product => {
        const row = document.createElement("tr");
        const balance = calculateProductBalance(product);
        const status = getProductStatus(balance);

        const values = [
            product[0],
            product[1],
            product[2],
            balance,
            product[4],
            product[5]
        ];

        values.forEach(value => {
            const cell = document.createElement("td");
            cell.textContent = value;
            row.appendChild(cell);
        });

        const statusCell = document.createElement("td");
        const badge = document.createElement("span");

        badge.className = "status " + status.className;
        badge.textContent = status.text;

        statusCell.appendChild(badge);
        row.appendChild(statusCell);

        // ปุ่มแก้ไข
        const editCell = document.createElement("td");
        const editButton = document.createElement("button");

        editButton.type = "button";
        editButton.textContent = "แก้ไข";
        editButton.className = "btn-edit";

        editButton.addEventListener("click", function () {
            editProduct(product[0]);
        });

        editCell.appendChild(editButton);
        row.appendChild(editCell);

        // ปุ่มลบ
        const deleteCell = document.createElement("td");
        const deleteButton = document.createElement("button");

        deleteButton.type = "button";
        deleteButton.textContent = "ลบ";
        deleteButton.className = "btn-delete";

        deleteButton.addEventListener("click", function () {
            deleteProduct(product[0]);
        });

        deleteCell.appendChild(deleteButton);
        row.appendChild(deleteCell);

        table.appendChild(row);
    });
}


// ลบสินค้า
function deleteProduct(code) {
    const stockIn = loadStockIn();
    const stockOut = loadStockOut();

    const normalizeCode = value =>
        String(value).trim().toLowerCase();

    // ตรวจสอบประวัติรับเข้าและจ่ายออก
    const hasStockHistory =
        stockIn.some(record =>
            normalizeCode(record[0]) === normalizeCode(code)
        ) ||
        stockOut.some(record =>
            normalizeCode(record[0]) === normalizeCode(code)
        );

    if (hasStockHistory) {
        alert("ไม่สามารถลบสินค้าได้ เนื่องจากมีประวัติรับเข้าหรือจ่ายออก");
        return;
    }

    const products = loadProducts();

    const productExists = products.some(product =>
        normalizeCode(product[0]) === normalizeCode(code)
    );

    if (!productExists) {
        alert("ไม่พบสินค้าที่ต้องการลบ");
        return;
    }

    if (!confirm("ต้องการลบสินค้า " + code + " ใช่หรือไม่?")) {
        return;
    }

    const updatedProducts = products.filter(product =>
        normalizeCode(product[0]) !== normalizeCode(code)
    );

    if (saveProducts(updatedProducts)) {
        const searchInput = document.getElementById("searchProduct");

        if (searchInput && searchInput.value.trim()) {
            searchProducts();
        } else {
            renderProducts(updatedProducts);
        }

        alert("ลบสินค้าเรียบร้อยแล้ว");
    }
}


// โหลดสินค้าเมื่อเปิดหน้า
(function () {
    if (!getProductTable()) return;

    renderProducts(loadProducts());
})();

// เพิ่มสินค้าใหม่

// เปิดหน้าต่างเพิ่มสินค้า
function showAddProduct() {
    const modal = document.getElementById("addProductModal");
    const form = document.getElementById("addProductForm");

    if (!modal || !form) return;

    form.reset();
    modal.classList.add("active");

    document.getElementById("newProductCode").focus();
}


// ปิดหน้าต่างเพิ่มสินค้า
function closeAddProductModal() {
    const modal = document.getElementById("addProductModal");

    if (modal) {
        modal.classList.remove("active");
    }
}


// บันทึกสินค้าใหม่
function saveNewProduct(event) {
    event.preventDefault();

    const products = loadProducts();

    const code = document.getElementById("newProductCode").value.trim();
    const name = document.getElementById("newProductName").value.trim();
    const category = document.getElementById("newProductCategory").value.trim();
    const quantity = Number(document.getElementById("newProductQuantity").value);
    const unit = document.getElementById("newProductUnit").value.trim();
    const location = document.getElementById("newProductLocation").value.trim();

    // ตรวจสอบข้อมูลว่าง
    if (!code || !name || !category || !unit || !location) {
        alert("กรุณากรอกข้อมูลให้ครบทุกช่อง");
        return;
    }

    // ตรวจสอบรหัสสินค้าซ้ำ
    if (findProduct(code)) {
        alert("รหัสสินค้านี้มีอยู่แล้ว กรุณาใช้รหัสอื่น");
        document.getElementById("newProductCode").focus();
        return;
    }

    // ตรวจสอบจำนวนสินค้า
    if (!Number.isInteger(quantity) || quantity < 0) {
        alert("จำนวนสินค้าต้องเป็นจำนวนเต็มตั้งแต่ 0 ขึ้นไป");
        return;
    }

    // สร้างข้อมูลสินค้าใหม่
    const newProduct = [
        code,
        name,
        category,
        quantity,
        unit,
        location
    ];

    const updatedProducts = [...products, newProduct];

    // บันทึกข้อมูล
    if (saveProducts(updatedProducts)) {
        renderProducts(updatedProducts);
        closeAddProductModal();

        alert("เพิ่มสินค้าเรียบร้อยแล้ว");
    }
}


// ========================================
// EDIT PRODUCT
// ระบบแก้ไขข้อมูลสินค้า
// ========================================

let editingProductCode = null;

// เปิดหน้าต่างแก้ไขสินค้า
function editProduct(code) {
    const product = findProduct(code);

    if (!product) {
        alert("ไม่พบสินค้าที่ต้องการแก้ไข");
        return;
    }

    const modal = document.getElementById("editProductModal");
    const form = document.getElementById("editProductForm");

    if (!modal || !form) {
        alert("ไม่พบหน้าต่างแก้ไขสินค้า กรุณาตรวจสอบ products.html");
        return;
    }

    editingProductCode = code;

    document.getElementById("editProductCode").value = product[0];
    document.getElementById("editProductName").value = product[1];
    document.getElementById("editProductCategory").value = product[2];
    document.getElementById("editProductQuantity").value = product[3];
    document.getElementById("editProductUnit").value = product[4];
    document.getElementById("editProductLocation").value = product[5];

    modal.classList.add("active");
}

// ปิดหน้าต่างแก้ไขสินค้า
function closeEditProductModal() {
    const modal = document.getElementById("editProductModal");

    if (modal) {
        modal.classList.remove("active");
    }

    editingProductCode = null;
}

// บันทึกการแก้ไขสินค้า
function saveProductEdit(event) {
    event.preventDefault();

    if (editingProductCode === null) return;

    const products = loadProducts();

    const normalize = value =>
        String(value).trim().toLowerCase();

    const index = products.findIndex(product =>
        normalize(product[0]) === normalize(editingProductCode)
    );

    if (index === -1) {
        alert("ไม่พบสินค้าเดิมในระบบ");
        return;
    }

    const code = document.getElementById("editProductCode").value.trim();
    const name = document.getElementById("editProductName").value.trim();
    const category = document.getElementById("editProductCategory").value.trim();
    const unit = document.getElementById("editProductUnit").value.trim();
    const location = document.getElementById("editProductLocation").value.trim();

    if (!code || !name || !category || !unit || !location) {
        alert("กรุณากรอกข้อมูลให้ครบทุกช่อง");
        return;
    }

    // ตรวจสอบรหัสสินค้าซ้ำ
    const duplicate = products.some((product, i) =>
        i !== index && normalize(product[0]) === normalize(code)
    );

    if (duplicate) {
        alert("รหัสสินค้านี้มีอยู่แล้ว");
        return;
    }

    const oldCode = products[index][0];

    // ตรวจสอบประวัติรับเข้าและจ่ายออก
    const hasHistory =
        loadStockIn().some(record => normalize(record[0]) === normalize(oldCode)) ||
        loadStockOut().some(record => normalize(record[0]) === normalize(oldCode));

    if (normalize(code) !== normalize(oldCode) && hasHistory) {
        alert("ไม่สามารถเปลี่ยนรหัสสินค้าได้ เนื่องจากมีประวัติรับเข้าหรือจ่ายออก");
        return;
    }

    // เก็บจำนวนเริ่มต้นเดิมไว้ ไม่แก้ไขจำนวนผ่านหน้านี้
    products[index] = [
        code,
        name,
        category,
        products[index][3],
        unit,
        location
    ];

    if (saveProducts(products)) {
        const searchInput = document.getElementById("searchProduct");

        closeEditProductModal();

        if (searchInput && searchInput.value.trim()) {
            searchProducts();
        } else {
            renderProducts(products);
        }

        alert("แก้ไขข้อมูลสินค้าเรียบร้อยแล้ว");
    }
}

// ค้นหาสินค้า
function searchProducts() {
    const input = document.getElementById("searchProduct");
    if (!input) return;

    const keyword = input.value.trim().toLowerCase();

    const filtered = loadProducts().filter(product =>
        product.join(" ").toLowerCase().includes(keyword)
    );

    renderProducts(filtered);
}



 // ========================================
 // 3. STOCK IN MANAGEMENT
 // ระบบรับสินค้าเข้า แก้ไข และลบรายการ
 // ========================================

(function () {
    const form = document.getElementById("stockInForm");
    const table = document.querySelector("#stockInTable tbody");

    if (!form && !table) return;

    let editingIndex = -1;

  const inCodeInput = document.getElementById("inCode");
const inNameInput = document.getElementById("inName");
const inUnitInput = document.getElementById("inUnit");

// แสดงรหัสสินค้าจากรายการสินค้า
const productCodeList = document.getElementById("productCodeList");

if (productCodeList) {
    productCodeList.innerHTML = "";

    loadProducts().forEach(product => {
        const option = document.createElement("option");
        option.value = product[0];
        option.label = product[1];

        productCodeList.appendChild(option);
    });
}
  
if (inCodeInput) {
    inCodeInput.addEventListener("input", function () {
        const product = findProduct(this.value);

        inNameInput.value = product ? product[1] : "";
        inUnitInput.value = product ? product[4] : "";
    });
}

    function render(records) {
        if (!table) return;

        table.innerHTML = "";

        if (records.length === 0) {
            const row = table.insertRow();
            const cell = row.insertCell();
            cell.colSpan = 7;
            cell.textContent = "ยังไม่มีประวัติรับสินค้าเข้า";
            return;
        }

        records.forEach((record, index) => {
            const row = table.insertRow();

            record.slice(0, 6).forEach(value => {
                const cell = row.insertCell();
                cell.textContent = value ?? "-";
            });

            const actionCell = row.insertCell();

            const editButton = document.createElement("button");
            editButton.type = "button";
            editButton.textContent = "แก้ไข";
            editButton.addEventListener("click", () => {
                editRecord(index);
            });

            const deleteButton = document.createElement("button");
            deleteButton.type = "button";
            deleteButton.textContent = "ลบ";
            deleteButton.addEventListener("click", () => {
                deleteRecord(index);
            });

            actionCell.append(editButton, deleteButton);
        });
    }

    function editRecord(index) {
        const records = loadStockIn();
        const record = records[index];

        if (!record) return;

        document.getElementById("inCode").value = record[0];
        document.getElementById("inQuantity").value = record[2];
        document.getElementById("inLocation").value = record[4];
        document.getElementById("inDate").value = record[5];
        document.getElementById("inNote").value = record[6] || "";

        const product = findProduct(record[0]);

        if (product) {
            document.getElementById("inName").value = product[1];
            document.getElementById("inUnit").value = product[4];
        }

        editingIndex = index;

        const submitButton = form.querySelector('[type="submit"]');
        if (submitButton) submitButton.textContent = "บันทึกการแก้ไข";

        form.scrollIntoView({ behavior: "smooth" });
    }

   
function deleteRecord(index) {
    const confirmed = confirm(
        "ต้องการลบประวัติรับสินค้าเข้ารายการนี้ใช่หรือไม่?"
    );

    if (!confirmed) return;

    const records = loadStockIn();

    if (index < 0 || index >= records.length) return;

    records.splice(index, 1);

    if (saveStockIn(records)) {

        // หากกำลังแก้ไขรายการที่ถูกลบ ให้ยกเลิกการแก้ไข
        if (editingIndex === index) {
            editingIndex = -1;
            form.reset();

            const submitButton = form.querySelector(
                'button[type="submit"]'
            );

            if (submitButton) {
                submitButton.textContent = "บันทึกรับสินค้าเข้า";
            }
        }

        // หากลบรายการก่อนหน้ารายการที่กำลังแก้ไข
        else if (editingIndex > index) {
            editingIndex--;
        }

        render(records);
        alert("ลบรายการรับสินค้าเข้าเรียบร้อยแล้ว");
    }
}


    if (table) {
        render(loadStockIn());
    }

    if (!form) return;

    
form.addEventListener("submit", function (event) {
    event.preventDefault();

    const code = document.getElementById("inCode").value.trim();
    const quantity = Number(
        document.getElementById("inQuantity").value
    );
    const location = document.getElementById("inLocation").value.trim();
    const date = document.getElementById("inDate").value;
    const note = document.getElementById("inNote").value.trim();

    const product = findProduct(code);

    if (!product) {
        alert("ไม่พบรหัสสินค้านี้ กรุณาตรวจสอบรหัสสินค้า");
        return;
    }

    if (
        !Number.isSafeInteger(quantity) ||
        quantity <= 0 ||
        !location ||
        !date
    ) {
        alert("กรุณากรอกจำนวน ตำแหน่ง และวันที่ให้ถูกต้อง");
        return;
    }

    const records = loadStockIn();

    // ตรวจสอบว่ารายการที่กำลังแก้ไขยังมีอยู่หรือไม่
    if (editingIndex >= 0 && !records[editingIndex]) {
        alert("ไม่พบรายการเดิม กรุณาเลือกแก้ไขรายการใหม่อีกครั้ง");

        editingIndex = -1;

        const button = form.querySelector('[type="submit"]');
        if (button) {
            button.textContent = "บันทึกรับสินค้าเข้า";
        }

        return;
    }

    const newRecord = [
        product[0],
        product[1],
        quantity,
        product[4],
        location,
        date,
        note
    ];

    if (editingIndex >= 0) {
        records[editingIndex] = newRecord;
    } else {
        records.push(newRecord);
    }

    if (saveStockIn(records)) {
        editingIndex = -1;

        render(records);
        form.reset();

        const submitButton = form.querySelector('[type="submit"]');

        if (submitButton) {
            submitButton.textContent = "บันทึกรับสินค้าเข้า";
        }

        alert("บันทึกข้อมูลรับสินค้าเข้าเรียบร้อยแล้ว");
    }
});

})();
 // ========================================
 // 4. STOCK OUT MANAGEMENT
 // ระบบจ่ายสินค้าออก แก้ไข และลบรายการ
 // ========================================

(function () {
    const form = document.getElementById("stockOutForm");
    const table = document.querySelector("#stockOutTable tbody");

    if (!form && !table) return;

    let editingIndex = -1;

      const outCodeInput = document.getElementById("outCode");
    const outNameInput = document.getElementById("outName");
    const outUnitInput = document.getElementById("outUnit");
// แสดงรหัสสินค้าจากรายการสินค้า
const productCodeList = document.getElementById("productCodeList");

if (productCodeList) {
    productCodeList.innerHTML = "";

    loadProducts().forEach(product => {
        const option = document.createElement("option");
        option.value = product[0];
        option.label = product[1];

        productCodeList.appendChild(option);
    });
}

  
    if (outCodeInput) {
        outCodeInput.addEventListener("input", function () {
            const product = findProduct(this.value);

            outNameInput.value = product ? product[1] : "";
            outUnitInput.value = product ? product[4] : "";
        });
    }

    function render(records) {
        if (!table) return;

        table.innerHTML = "";

        if (records.length === 0) {
            const row = table.insertRow();
            const cell = row.insertCell();
            cell.colSpan = 7;
            cell.textContent = "ยังไม่มีประวัติจ่ายสินค้าออก";
            return;
        }

        records.forEach((record, index) => {
            const row = table.insertRow();

            record.slice(0, 6).forEach(value => {
                const cell = row.insertCell();
                cell.textContent = value ?? "-";
            });

            const actionCell = row.insertCell();

            const editButton = document.createElement("button");
            editButton.type = "button";
            editButton.textContent = "แก้ไข";
            editButton.addEventListener("click", () => editRecord(index));

            const deleteButton = document.createElement("button");
            deleteButton.type = "button";
            deleteButton.textContent = "ลบ";
            deleteButton.addEventListener("click", () => deleteRecord(index));

            actionCell.append(editButton, deleteButton);
        });
    }

    function editRecord(index) {
        const records = loadStockOut();
        const record = records[index];

        if (!record) return;

        document.getElementById("outCode").value = record[0];
        document.getElementById("outQuantity").value = record[2];
        document.getElementById("outReceiver").value = record[4];
        document.getElementById("outDate").value = record[5];
        document.getElementById("outNote").value = record[6] || "";

        const product = findProduct(record[0]);

        if (product) {
            document.getElementById("outName").value = product[1];
            document.getElementById("outUnit").value = product[4];
        }

        editingIndex = index;

        const submitButton = form.querySelector('[type="submit"]');
        if (submitButton) {
            submitButton.textContent = "บันทึกการแก้ไข";
        }

        form.scrollIntoView({ behavior: "smooth" });
    }

    function deleteRecord(index) {
        if (!confirm("ต้องการลบประวัติจ่ายสินค้าออกรายการนี้ใช่หรือไม่?")) {
            return;
        }

        const records = loadStockOut();

        if (!records[index]) return;

        records.splice(index, 1);

        if (saveStockOut(records)) {
            if (editingIndex === index) {
                editingIndex = -1;
                form.reset();

                const button = form.querySelector('[type="submit"]');
                if (button) button.textContent = "บันทึกจ่ายสินค้าออก";
            } else if (editingIndex > index) {
                editingIndex--;
            }

            render(records);
            alert("ลบรายการจ่ายสินค้าออกเรียบร้อยแล้ว");
        }
    }

    if (table) {
        render(loadStockOut());
    }

    if (!form) return;

    form.addEventListener("submit", function (event) {
        event.preventDefault();

        const code = document.getElementById("outCode").value.trim();
        const quantity = Number(
            document.getElementById("outQuantity").value
        );
        const receiver = document.getElementById("outReceiver").value.trim();
        const date = document.getElementById("outDate").value;
        const note = document.getElementById("outNote").value.trim();

        const product = findProduct(code);

        if (!product) {
            alert("ไม่พบรหัสสินค้านี้ กรุณาตรวจสอบรหัสสินค้า");
            return;
        }

        if (
            !Number.isSafeInteger(quantity) ||
            quantity <= 0 ||
            !receiver ||
            !date
        ) {
            alert("กรุณากรอกจำนวนสินค้า ผู้รับ และวันที่ให้ถูกต้อง");
            return;
        }

        const records = loadStockOut();

        if (editingIndex >= 0 && !records[editingIndex]) {
            alert("ไม่พบรายการเดิม กรุณาเลือกแก้ไขรายการใหม่อีกครั้ง");
            editingIndex = -1;
            return;
        }

        // คำนวณยอดคงเหลือปัจจุบัน
        let balance = calculateProductBalance(product);

        // คืนจำนวนของรายการเดิมให้สินค้าเดิมก่อนตรวจสอบ
        if (editingIndex >= 0) {
            const oldRecord = records[editingIndex];
            const oldProduct = findProduct(oldRecord[0]);

            if (oldProduct) {
                if (
                    String(oldProduct[0]).trim().toLowerCase() ===
                    String(product[0]).trim().toLowerCase()
                ) {
                    balance += Number(oldRecord[2] || 0);
                }
            }
        }

        if (quantity > balance) {
            alert(
                "สินค้าไม่เพียงพอ\n" +
                "ยอดคงเหลือที่สามารถจ่ายได้: " +
                balance + " " + product[4]
            );
            return;
        }

        const newRecord = [
            product[0],
            product[1],
            quantity,
            product[4],
            receiver,
            date,
            note
        ];

        if (editingIndex >= 0) {
            records[editingIndex] = newRecord;
        } else {
            records.push(newRecord);
        }

        if (saveStockOut(records)) {
            editingIndex = -1;
            render(records);
            form.reset();

            const submitButton = form.querySelector('[type="submit"]');
            if (submitButton) {
                submitButton.textContent = "บันทึกจ่ายสินค้าออก";
            }

            alert("บันทึกข้อมูลจ่ายสินค้าออกเรียบร้อยแล้ว");
        }
    });
})();


// ========================================
// 5. STORAGE LOCATION MANAGEMENT
// ระบบจัดการตำแหน่งจัดเก็บ
// ========================================

(function () {
    const grid = document.getElementById("storageGrid");
    const tableBody = document.getElementById("storageTableBody");

    if (!grid && !tableBody) return;

    function renderStorage() {
        const products = loadProducts();

        const locations = [
            "A-01", "A-02", "A-03", "A-04", "A-05",
            "B-01", "B-02", "B-03", "B-04", "B-05"
        ];

        // เพิ่มตำแหน่งที่มีในข้อมูลสินค้าแต่ยังไม่มีในรายการ
        products.forEach(product => {
            const location = String(product[5]).trim();

            if (location && !locations.includes(location)) {
                locations.push(location);
            }
        });

        const storageData = locations.map(location => {
            const items = products.filter(product =>
                String(product[5]).trim().toLowerCase() ===
                location.toLowerCase()
            );

            const total = items.reduce((sum, product) => {
                return sum + Math.max(0, calculateProductBalance(product));
            }, 0);

            return {
                location,
                items,
                total,
                occupied: total > 0
            };
        });

        const occupiedCount = storageData.filter(item => item.occupied).length;
        const emptyCount = storageData.length - occupiedCount;
        const zones = new Set(
            storageData.map(item => item.location.split("-")[0])
        );

        const totalLocations = document.getElementById("totalLocations");
        const occupiedLocations = document.getElementById("occupiedLocations");
        const emptyLocations = document.getElementById("emptyLocations");
        const totalZones = document.getElementById("totalZones");

        if (totalLocations) totalLocations.textContent = storageData.length;
        if (occupiedLocations) occupiedLocations.textContent = occupiedCount;
        if (emptyLocations) emptyLocations.textContent = emptyCount;
        if (totalZones) totalZones.textContent = zones.size;

        if (grid) {
            grid.innerHTML = "";

            storageData.forEach(item => {
                const box = document.createElement("div");

                box.className = "storage-item " +
                    (item.occupied ? "occupied" : "empty");

                const title = document.createElement("strong");
                title.textContent = item.location;

                const detail = document.createElement("span");
                detail.textContent = item.occupied
                    ? "มีสินค้า " + item.total + " ชิ้น/หน่วย"
                    : "ว่าง";

                box.appendChild(title);
                box.appendChild(detail);
                grid.appendChild(box);
            });
        }

        if (tableBody) {
            tableBody.innerHTML = "";

            storageData.forEach(item => {
                const row = tableBody.insertRow();

                const productNames = item.items.length
                    ? item.items.map(product => product[1]).join(", ")
                    : "-";

                const values = [
                    item.location,
                    productNames,
                    item.total,
                    item.occupied ? "มีสินค้า" : "ว่าง"
                ];

                values.forEach(value => {
                    const cell = row.insertCell();
                    cell.textContent = value;
                });
            });
        }
    }

    renderStorage();
})();


// ========================================
// 6. USER MANAGEMENT
// ระบบจัดการผู้ใช้งานผ่าน Supabase
// ========================================

(function () {
    const form = document.getElementById("userForm");
    const tableBody = document.getElementById("userTableBody");

    if (!form || !tableBody) return;

    const message = document.getElementById("userMessage");

    const nameInput = document.getElementById("userName");
    const emailInput = document.getElementById("userEmail");
    const passwordInput = document.getElementById("userPassword");
    const roleInput = document.getElementById("userRole");
    const departmentInput = document.getElementById("userDepartment");
    const phoneInput = document.getElementById("userPhone");
    const departmentGroup = document.getElementById("departmentGroup");

    const supabaseClient = window.wmsSupabase;

    const roleNames = {
        manager: "Manager",
        admin: "Admin",
        employee: "Employee"
    };

    let users = [];

    function showMessage(text, color = "red") {
        message.textContent = text;
        message.style.color = color;
    }

    function updateDepartment() {
        const isEmployee = roleInput.value === "Employee";

        departmentGroup.style.display = isEmployee ? "block" : "none";
        departmentInput.required = isEmployee;

        if (!isEmployee) {
            departmentInput.value = "";
        }
    }

    function updateCounts() {
        document.getElementById("totalUsers").textContent = users.length;

        document.getElementById("managerCount").textContent =
            users.filter(user => user.role === "Manager").length;

        document.getElementById("adminCount").textContent =
            users.filter(user => user.role === "Admin").length;

        document.getElementById("employeeCount").textContent =
            users.filter(user => user.role === "Employee").length;
    }


function renderUsers() {
    tableBody.innerHTML = "";

    users.forEach((user, index) => {
        const row = document.createElement("tr");

        const values = [
            index + 1,
            user.name || "-",
            user.email || "-",
            roleNames[user.role] || user.role || "-",
            user.department || "-",
            user.phone || "-",
            user.status || "-"
        ];

        values.forEach(value => {
            const cell = document.createElement("td");
            cell.textContent = value;
            row.appendChild(cell);
        });

        // ช่องจัดการ
        const actionCell = document.createElement("td");
        const deleteButton = document.createElement("button");

        deleteButton.textContent = "ลบ";
        deleteButton.type = "button";
        deleteButton.style.backgroundColor = "#dc3545";
        deleteButton.style.color = "#ffffff";
        deleteButton.style.border = "none";
        deleteButton.style.padding = "7px 14px";
        deleteButton.style.borderRadius = "5px";
        deleteButton.style.cursor = "pointer";

        deleteButton.addEventListener("click", function () {
            deleteUser(user, deleteButton);
        });

        actionCell.appendChild(deleteButton);
        row.appendChild(actionCell);

        tableBody.appendChild(row);
    });

    updateCounts();
}

// ========================================
// DELETE USER
// ลบผู้ใช้งาน
// ========================================

async function deleteUser(user, button) {

    if (!user.id) {
        alert("ไม่พบรหัสผู้ใช้งาน");
        return;
    }

    // ตรวจสอบบัญชีที่กำลังเข้าสู่ระบบ
    const { data: authData, error: authError } =
        await supabaseClient.auth.getUser();

    if (authError || !authData.user) {
        alert("กรุณาเข้าสู่ระบบใหม่");
        return;
    }

    // ป้องกันการลบบัญชีตัวเอง
    if (user.id === authData.user.id) {
        alert("ไม่สามารถลบบัญชีของตัวเองได้");
        return;
    }

    // ยืนยันก่อนลบ
    const confirmed = confirm(
        `คุณต้องการลบบัญชี ${user.name} ใช่หรือไม่?\nการลบนี้ไม่สามารถย้อนกลับได้`
    );

    if (!confirmed) return;

    button.disabled = true;
    button.textContent = "กำลังลบ...";

    try {
        const { data, error } =
            await supabaseClient.functions.invoke("manage-users", {
                body: {
                    action: "delete",
                    userId: user.id
                }
            });

        if (error) throw error;
        if (data.error) throw new Error(data.error);

        alert("ลบบัญชีผู้ใช้งานสำเร็จ");

        await loadUsers();

    } catch (error) {
        console.error("Delete user error:", error);
        alert("ลบบัญชีไม่สำเร็จ: " + error.message);

        button.disabled = false;
        button.textContent = "ลบ";
    }
}


    async function loadUsers() {
        try {
            if (!supabaseClient) {
                throw new Error("ไม่พบการเชื่อมต่อ Supabase");
            }

            const { data, error } =
                await supabaseClient.functions.invoke("manage-users", {
                    body: { action: "list" }
                });

            if (error) throw error;
            if (data.error) throw new Error(data.error);

            users = (data.users || []).map(user => ({
                ...user,
                role: roleNames[user.role] || user.role
            }));

            renderUsers();

        } catch (error) {
            console.error("Load users error:", error);
            showMessage(
                "โหลดรายชื่อไม่สำเร็จ: " + error.message
            );
        }
    }

    roleInput.addEventListener("change", updateDepartment);

    form.addEventListener("submit", async function (event) {
        event.preventDefault();

        const name = nameInput.value.trim();
        const email = emailInput.value.trim().toLowerCase();
        const password = passwordInput.value;
        const role = roleInput.value;
        const phone = phoneInput.value.trim();

        let department = "";

        if (role === "Manager") {
            department = "บริหาร";
        } else if (role === "Admin") {
            department = "ดูแลระบบ";
        } else if (role === "Employee") {
            department = departmentInput.value;
        }

        if (!name || !email || !password || !role) {
            showMessage("กรุณากรอกข้อมูลให้ครบถ้วน");
            return;
        }

        if (password.length < 8) {
            showMessage("รหัสผ่านต้องมีอย่างน้อย 8 ตัวอักษร");
            return;
        }

        if (role === "Employee" && !department) {
            showMessage("กรุณาเลือกแผนก");
            return;
        }

        if (users.some(user =>
            user.email.toLowerCase() === email
        )) {
            showMessage("อีเมลนี้มีในระบบแล้ว");
            return;
        }

        const submitButton = form.querySelector('button[type="submit"]');
        submitButton.disabled = true;
        submitButton.textContent = "กำลังบันทึก...";
        showMessage("");

        try {
            const { data, error } =
                await supabaseClient.functions.invoke("manage-users", {
                    body: {
                        action: "create",
                        name,
                        email,
                        password,
                        role,
                        department,
                        phone
                    }
                });

            if (error) throw error;
            if (data.error) throw new Error(data.error);

            showMessage(
                "สร้างบัญชีผู้ใช้งานสำเร็จ",
                "green"
            );

            form.reset();
            updateDepartment();

            await loadUsers();

        } catch (error) {
            console.error("Create user error:", error);
            showMessage(
                "สร้างบัญชีไม่สำเร็จ: " + error.message
            );
        } finally {
            submitButton.disabled = false;
            submitButton.textContent = "+ เพิ่มผู้ใช้งาน";
            passwordInput.value = "";
        }
    });

    updateDepartment();
    loadUsers();

})();

// ========================================
// 7. DASHBOARD MANAGEMENT
// ระบบแสดงภาพรวมคลังสินค้า
// ========================================

(function () {
    const productTable = document.getElementById(
        "dashboardProductTableBody"
    );

    const movementTable = document.getElementById(
        "dashboardMovementTableBody"
    );

    // ทำงานเฉพาะหน้า Dashboard
    if (!productTable && !movementTable) return;

    const products = loadProducts();
    const stockIn = loadStockIn();
    const stockOut = loadStockOut();

    // แสดงรายการสินค้า
    if (productTable) {
        productTable.innerHTML = "";

        if (products.length === 0) {
            productTable.innerHTML =
                '<tr><td colspan="7">ยังไม่มีข้อมูลสินค้า</td></tr>';
        } else {
            products.forEach(product => {
                const balance = calculateProductBalance(product);
                const status = getProductStatus(balance);

                const row = document.createElement("tr");

                const values = [
                    product[0],
                    product[1],
                    product[2],
                    balance,
                    product[4],
                    product[5]
                ];

                values.forEach(value => {
                    const cell = document.createElement("td");
                    cell.textContent = value;
                    row.appendChild(cell);
                });

                const statusCell = document.createElement("td");
                const badge = document.createElement("span");

                badge.className = "status " + status.className;
                badge.textContent = status.text;

                statusCell.appendChild(badge);
                row.appendChild(statusCell);

                productTable.appendChild(row);
            });
        }
    }

    // คำนวณยอดรวม
    const totalIn = stockIn.reduce(
        (sum, record) => sum + Number(record[2] || 0), 0
    );

    const totalOut = stockOut.reduce(
        (sum, record) => sum + Number(record[2] || 0), 0
    );

    const lowStock = products.filter(product =>
        calculateProductBalance(product) <= 10
    ).length;

    const totalProducts = document.getElementById(
        "dashboardTotalProducts"
    );

    const totalInElement = document.getElementById(
        "dashboardTotalIn"
    );

    const totalOutElement = document.getElementById(
        "dashboardTotalOut"
    );

    const lowStockElement = document.getElementById(
        "dashboardLowStock"
    );

    if (totalProducts) {
        totalProducts.textContent = products.length;
    }

    if (totalInElement) {
        totalInElement.textContent = totalIn;
    }

    if (totalOutElement) {
        totalOutElement.textContent = totalOut;
    }

    if (lowStockElement) {
        lowStockElement.textContent = lowStock;
    }

    // แสดงประวัติการเคลื่อนไหวสินค้า
    if (movementTable) {
        movementTable.innerHTML = "";

        const movements = [
            ...stockIn.map(record => ({
                type: "รับสินค้าเข้า",
                code: record[0],
                name: record[1],
                quantity: record[2],
                date: record[5]
            })),

            ...stockOut.map(record => ({
                type: "จ่ายสินค้าออก",
                code: record[0],
                name: record[1],
                quantity: record[2],
                date: record[5]
            }))
        ];

        movements.sort((a, b) =>
            String(b.date).localeCompare(String(a.date))
        );

        const latestMovements = movements.slice(0, 10);

        if (latestMovements.length === 0) {
            movementTable.innerHTML =
                '<tr><td colspan="5">ยังไม่มีข้อมูลการเคลื่อนไหวสินค้า</td></tr>';
        } else {
            latestMovements.forEach(item => {
                const row = document.createElement("tr");

                [
                    item.type,
                    item.code,
                    item.name,
                    item.quantity,
                    item.date
                ].forEach(value => {
                    const cell = document.createElement("td");
                    cell.textContent = value ?? "-";
                    row.appendChild(cell);
                });

                movementTable.appendChild(row);
            });
        }
    }
})();



// ========================================
// 8. LOGIN PAGE
// ระบบเข้าสู่ระบบด้วย Supabase
// รองรับ Admin, Manager และ Employee
// ========================================

(function () {
    const loginForm = document.getElementById("loginForm");
    const message = document.getElementById("message");

    if (!loginForm || !message) return;

    loginForm.addEventListener("submit", async function (event) {
        event.preventDefault();

        const email = document.getElementById("email").value.trim();
        const password = document.getElementById("password").value;
        const button = document.getElementById("loginButton");

        if (!email || !password) {
            message.textContent = "กรุณากรอกอีเมลและรหัสผ่าน";
            message.style.color = "#dc2626";
            return;
        }

        if (!window.wmsSupabase) {
            message.textContent =
                "ไม่สามารถเชื่อมต่อฐานข้อมูลได้ กรุณาตรวจสอบการตั้งค่า";
            message.style.color = "#dc2626";
            return;
        }

        if (button) button.disabled = true;

        message.textContent = "กำลังตรวจสอบข้อมูล...";
        message.style.color = "#1d4ed8";

        try {
            // ตรวจสอบอีเมลและรหัสผ่าน
            const { data, error } =
                await window.wmsSupabase.auth.signInWithPassword({
                    email: email,
                    password: password
                });

            if (error) throw error;

            // ตรวจสอบระดับสิทธิ์จากตาราง profiles
            const { data: profile, error: profileError } =
                await window.wmsSupabase
                    .from("profiles")
                    .select("full_name, role")
                    .eq("id", data.user.id)
                    .maybeSingle();

            if (profileError) throw profileError;

            const allowedRoles = ["admin", "manager", "employee"];

            if (!profile || !allowedRoles.includes(profile.role)) {
                await window.wmsSupabase.auth.signOut();

                throw new Error(
                    "บัญชีนี้ยังไม่ได้กำหนดสิทธิ์เข้าใช้งาน กรุณาติดต่อผู้ดูแลระบบ"
                );
            }

            // บันทึกข้อมูลผู้ใช้ที่เข้าสู่ระบบ
            sessionStorage.setItem("wms_user_name", profile.full_name || "");
            sessionStorage.setItem("wms_user_role", profile.role);

            // เข้าสู่หน้า Dashboard
            window.location.href = "dashboard.html";

        } catch (error) {
            message.textContent =
                error.message || "เข้าสู่ระบบไม่สำเร็จ";

            message.style.color = "#dc2626";

        } finally {
            if (button) button.disabled = false;
        }
    });
})();



// ========================================
// 9. STOCK AUDIT MANAGEMENT
// ระบบตรวจสอบความถูกต้องของสต็อก
// ========================================

let stockAuditResults = [];

function runStockAudit() {
    const products = loadProducts();
    const stockIn = loadStockIn();
    const stockOut = loadStockOut();

    const tableBody = document.getElementById("auditTableBody");

    if (!tableBody) return;

    stockAuditResults = [];

    const normalize = value =>
        String(value ?? "").trim().toLowerCase();

    // ตรวจสอบข้อมูลสินค้า
    products.forEach(product => {
        const code = normalize(product[0]);
        const balance = calculateProductBalance(product);
        const problems = [];

        if (!code) {
            problems.push("ไม่พบรหัสสินค้า");
        }

        if (
            !Number.isSafeInteger(Number(product[3])) ||
            Number(product[3]) < 0
        ) {
            problems.push("จำนวนเริ่มต้นไม่ถูกต้อง");
        }

        if (!Number.isFinite(balance)) {
            problems.push("ไม่สามารถคำนวณยอดคงเหลือได้");
        } else if (balance < 0) {
            problems.push("ยอดคงเหลือติดลบ");
        }

        if (!product[1] || !String(product[1]).trim()) {
            problems.push("ไม่พบชื่อสินค้า");
        }

        if (!product[4] || !String(product[4]).trim()) {
            problems.push("ไม่พบหน่วยสินค้า");
        }

        stockAuditResults.push({
            code: product[0] || "-",
            name: product[1] || "-",
            balance,
            status: problems.length === 0 ? "ปกติ" : "ผิดปกติ",
            detail: problems.length === 0
                ? "ข้อมูลสินค้าถูกต้อง"
                : problems.join(", ")
        });
    });

    // ฟังก์ชันตรวจสอบประวัติรับเข้าและจ่ายออก
    function auditMovements(records, movementType) {
        records.forEach(record => {
            const code = normalize(record?.[0]);
            const product = products.find(item =>
                normalize(item[0]) === code
            );

            const quantity = Number(record?.[2]);
            const problems = [];

            if (!product) {
                problems.push("รหัสสินค้าไม่มีในระบบ");
            }

            if (
                !Number.isSafeInteger(quantity) ||
                quantity <= 0
            ) {
                problems.push("จำนวนสินค้าไม่ถูกต้อง");
            }

            stockAuditResults.push({
                code: record?.[0] || "-",
                name: record?.[1] || "-",
                balance: product
                    ? calculateProductBalance(product)
                    : "-",
                status: problems.length === 0 ? "ปกติ" : "ผิดปกติ",
                detail: problems.length === 0
                    ? "ประวัติ" + movementType + "ถูกต้อง"
                    : problems.join(", ")
            });
        });
    }

    // ตรวจสอบประวัติรับเข้า
    auditMovements(stockIn, "รับเข้า");

    // ตรวจสอบประวัติจ่ายออก
    auditMovements(stockOut, "จ่ายออก");

    // นับผลตรวจสอบจากรายการทั้งหมด
    const normalCount = stockAuditResults.filter(
        item => item.status === "ปกติ"
    ).length;

    const problemCount = stockAuditResults.filter(
        item => item.status === "ผิดปกติ"
    ).length;

    // แสดงผลในตาราง
    tableBody.innerHTML = "";

    if (stockAuditResults.length === 0) {
        tableBody.innerHTML =
            '<tr><td colspan="5">ยังไม่มีข้อมูลให้ตรวจสอบ</td></tr>';
    } else {
        stockAuditResults.forEach(item => {
            const row = document.createElement("tr");

            [
                item.code,
                item.name,
                item.balance,
                item.status,
                item.detail
            ].forEach(value => {
                const cell = document.createElement("td");
                cell.textContent = value;
                row.appendChild(cell);
            });

            tableBody.appendChild(row);
        });
    }

    // แสดงสรุปผล
    document.getElementById("auditTotal").textContent =
        stockAuditResults.length;

    document.getElementById("auditNormal").textContent =
        normalCount;

    document.getElementById("auditProblem").textContent =
        problemCount;

    alert(
        "ตรวจสอบสต็อกเรียบร้อยแล้ว\n" +
        "รายการทั้งหมด: " + stockAuditResults.length +
        "\nรายการปกติ: " + normalCount +
        "\nรายการผิดปกติ: " + problemCount
    );
}



// ========================================
// 10. STOCK AUDIT FILTER
// ระบบค้นหาและกรองผลตรวจสอบสต็อก
// ========================================

function filterStockAudit() {
    const searchInput = document.getElementById("auditSearch");
    const statusInput = document.getElementById("auditStatusFilter");
    const tableBody = document.getElementById("auditTableBody");

    if (!searchInput || !statusInput || !tableBody) return;

    const keyword = searchInput.value.trim().toLowerCase();
    const selectedStatus = statusInput.value;

    const filtered = stockAuditResults.filter(item => {
        const matchSearch =
            String(item.code).toLowerCase().includes(keyword) ||
            String(item.name).toLowerCase().includes(keyword);

        const matchStatus =
            selectedStatus === "all" ||
            item.status === selectedStatus;

        return matchSearch && matchStatus;
    });

    tableBody.innerHTML = "";

    if (filtered.length === 0) {
        tableBody.innerHTML =
            '<tr><td colspan="5">ไม่พบข้อมูลที่ค้นหา</td></tr>';
        return;
    }

    filtered.forEach(item => {
        const row = document.createElement("tr");

        [
            item.code,
            item.name,
            item.balance,
            item.status,
            item.detail
        ].forEach(value => {
            const cell = document.createElement("td");
            cell.textContent = value;
            row.appendChild(cell);
        });

        tableBody.appendChild(row);
    });
}


function exportStockAudit() {
    if (stockAuditResults.length === 0) {
        alert("กรุณาตรวจสอบสต็อกก่อนส่งออกรายงาน");
        return;
    }

    if (typeof XLSX === "undefined") {
        alert("ไม่พบไลบรารี Excel กรุณาตรวจสอบการเชื่อมต่ออินเทอร์เน็ต");
        return;
    }

    const headers = [
        "รหัสสินค้า",
        "ชื่อสินค้า",
        "จำนวนคงเหลือ",
        "สถานะ",
        "รายละเอียด"
    ];

    const rows = stockAuditResults.map(item => [
        item.code,
        item.name,
        item.balance,
        item.status,
        item.detail
    ]);

    const worksheet = XLSX.utils.aoa_to_sheet([
        ["รายงานตรวจสอบสต็อกสินค้า WMS"],
        [],
        headers,
        ...rows
    ]);

    worksheet["!cols"] = [
        { wch: 18 },
        { wch: 28 },
        { wch: 18 },
        { wch: 16 },
        { wch: 35 }
    ];

    worksheet["!merges"] = [
        { s: { r: 0, c: 0 }, e: { r: 0, c: 4 } }
    ];

    const workbook = XLSX.utils.book_new();

    XLSX.utils.book_append_sheet(
        workbook,
        worksheet,
        "Stock Audit"
    );

    XLSX.writeFile(
        workbook,
        "WMS_Stock_Audit_Report.xlsx"
    );
}


// ========================================
// 10. FORGOT PASSWORD
// ระบบส่งอีเมลรีเซ็ตรหัสผ่าน
// ========================================

(function () {
    const forgotLink = document.getElementById("forgotPasswordLink");

    if (!forgotLink) return;

    forgotLink.addEventListener("click", async function (event) {
        event.preventDefault();

        const email = document.getElementById("email").value.trim();
        const message = document.getElementById("message");

        if (!email) {
            message.textContent = "กรุณากรอกอีเมลก่อนกดลืมรหัสผ่าน";
            message.style.color = "#dc2626";
            document.getElementById("email").focus();
            return;
        }

        if (!window.wmsSupabase) {
            message.textContent = "ไม่สามารถเชื่อมต่อฐานข้อมูลได้";
            message.style.color = "#dc2626";
            return;
        }

        message.textContent = "กำลังส่งอีเมล...";
        message.style.color = "#1d4ed8";

        try {
            const { error } =
                await window.wmsSupabase.auth.resetPasswordForEmail(email, {
                    redirectTo:
                        "http://127.0.0.1:5500/reset-password.html"
                });

            if (error) throw error;

            message.textContent =
                "ส่งลิงก์รีเซ็ตรหัสผ่านแล้ว กรุณาตรวจสอบอีเมลของคุณ";

            message.style.color = "green";

        } catch (error) {
            message.textContent =
                error.message || "ส่งอีเมลไม่สำเร็จ";

            message.style.color = "#dc2626";
        }
    });
})();

// ========================================
// 11. PAGE ACCESS CONTROL
// ระบบตรวจสอบสิทธิ์การเข้าถึงหน้าเว็บ
// ========================================

(async function () {

    // ทำงานเฉพาะหน้า users.html
    const currentPage = window.location.pathname
        .split("/")
        .pop()
        .toLowerCase();

    if (currentPage !== "users.html") return;

    // ตรวจสอบการเชื่อมต่อ Supabase
    if (!window.wmsSupabase) {
        window.location.href = "index.html";
        return;
    }

    try {
        // ตรวจสอบบัญชีที่เข้าสู่ระบบจริง
        const { data: userData, error: userError } =
            await window.wmsSupabase.auth.getUser();

        if (userError || !userData.user) {
            window.location.href = "index.html";
            return;
        }

        // ตรวจสอบตำแหน่งจากฐานข้อมูล
        const { data: profile, error: profileError } =
            await window.wmsSupabase
                .from("profiles")
                .select("role")
                .eq("id", userData.user.id)
                .maybeSingle();

        if (profileError || !profile || profile.role !== "admin") {
            alert("คุณไม่มีสิทธิ์เข้าถึงหน้าจัดการผู้ใช้งาน");
            window.location.href = "dashboard.html";
            return;
        }

    } catch (error) {
        console.error("ตรวจสอบสิทธิ์ไม่สำเร็จ:", error);
        window.location.href = "dashboard.html";
    }

})();

// ========================================
// 12. GLOBAL MENU PERMISSION
// ระบบซ่อนเมนูตามระดับสิทธิ์
// ========================================

document.addEventListener("DOMContentLoaded", function () {

    const role = sessionStorage.getItem("wms_user_role");

    // ซ่อนเมนูจัดการผู้ใช้งานสำหรับผู้ที่ไม่ใช่ Admin
    if (role !== "admin") {
        document.querySelectorAll("[data-admin-only]").forEach(menu => {
            menu.style.display = "none";
        });
    }

});
