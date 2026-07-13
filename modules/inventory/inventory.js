import { DataService } from '../../assets/js/utils/data-service.js';
import { Validator } from '../../assets/js/utils/validator.js';
import { toast } from '../../assets/js/components/toast.js';
import { modal } from '../../assets/js/components/modal.js';
import { DataTable } from '../../assets/js/components/table.js';
import { store } from '../../assets/js/store.js';

const dataService = new DataService();

// --- RENDER FUNCTION ---
export async function renderInventory() {
    const container = document.getElementById('appContent');
    const userRole = store.getState().role;
    const canAdjust = userRole === 'admin' || userRole === 'manager';

    container.innerHTML = `
        <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:24px; flex-wrap:wrap; gap:16px;">
            <div>
                <h1 style="font-size:1.5rem; color:var(--text-primary); margin-bottom:4px;">Inventory Tracking</h1>
                <p style="color:var(--text-secondary);">Monitor stock levels, adjust quantities, and view movement history.</p>
            </div>
            ${canAdjust ? `<button id="adjustStockBtn" style="background:var(--secondary-orange); color:white; padding:10px 20px; border:none; border-radius:8px; font-weight:600; cursor:pointer; display:flex; align-items:center; gap:8px;">
                <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M7 7h10v10M7 17L17 7"/></svg>
                Adjust Stock
            </button>` : ''}
        </div>

        <div class="grid-4" id="stockSummary">
            <div class="card" style="border-left: 4px solid #10B981;">
                <p style="color:var(--text-secondary); font-size:0.9rem;">Total Items</p>
                <h3 style="font-size:1.5rem;" id="totalItems">0</h3>
            </div>
            <div class="card" style="border-left: 4px solid #3B82F6;">
                <p style="color:var(--text-secondary); font-size:0.9rem;">Stock Value</p>
                <h3 style="font-size:1.5rem;" id="totalValue">₱0.00</h3>
            </div>
            <div class="card" style="border-left: 4px solid #F59E0B;">
                <p style="color:var(--text-secondary); font-size:0.9rem;">Low Stock Items</p>
                <h3 style="font-size:1.5rem; color:#F59E0B;" id="lowStockCount">0</h3>
            </div>
            <div class="card" style="border-left: 4px solid #EF4444;">
                <p style="color:var(--text-secondary); font-size:0.9rem;">Out of Stock</p>
                <h3 style="font-size:1.5rem; color:#EF4444;" id="outOfStockCount">0</h3>
            </div>
        </div>

        <div id="inventoryDataContainer"></div>
    `;

    document.getElementById('adjustStockBtn')?.addEventListener('click', () => openAdjustmentModal());

    await renderCurrentStockView();
}

// --- STATE & DATA ---
let currentProducts = [];
let movementHistory = [];

// --- RENDER: CURRENT STOCK ---
async function renderCurrentStockView() {
    const container = document.getElementById('inventoryDataContainer');
    
    // Load Data
    currentProducts = await dataService.findAll('products');
    
    // Calculate Stats (Force Number parsing here)
    const totalItems = currentProducts.length;
    const totalValue = currentProducts.reduce((sum, p) => sum + (parseFloat(p.price || 0) * parseInt(p.stock || 0)), 0);
    const lowStockItems = currentProducts.filter(p => parseInt(p.stock || 0) <= parseInt(p.reorderLevel || 10) && parseInt(p.stock || 0) > 0);
    const outOfStock = currentProducts.filter(p => parseInt(p.stock || 0) === 0);

    document.getElementById('totalItems').textContent = totalItems;
    document.getElementById('totalValue').textContent = `₱${totalValue.toFixed(2)}`;
    document.getElementById('lowStockCount').textContent = lowStockItems.length;
    document.getElementById('outOfStockCount').textContent = outOfStock.length;

    // Render Table
    const columns = [
        { key: 'name', label: 'Product Name' },
        { key: 'sku', label: 'SKU' },
        { key: 'stock', label: 'Quantity' },
        { key: 'reorderLevel', label: 'Reorder Point' },
        { key: 'status', label: 'Stock Status' }
    ];

    const formattedData = currentProducts.map(p => ({
        ...p,
        stock: `<span style="font-weight:700;">${parseInt(p.stock || 0)}</span>`,
        reorderLevel: parseInt(p.reorderLevel || 10),
        status: getStatusBadge(p.stock, p.reorderLevel)
    }));

    container.innerHTML = `<div id="stockTableContainer"></div>`;
    new DataTable('stockTableContainer', columns, formattedData, {
        actions: true,
        onEdit: (rowData) => openAdjustmentModal(rowData)
    });
}

function getStockStatus(stock, reorderLevel) {
    const qty = parseInt(stock || 0);
    const reorder = parseInt(reorderLevel || 10);
    if (qty === 0) return 'Out of Stock';
    if (qty <= reorder) return 'Low Stock';
    return 'In Stock';
}

function getStatusBadge(stock, reorderLevel) {
    const status = getStockStatus(stock, reorderLevel);
    const colorMap = {
        'In Stock': 'background:#D1FAE5; color:#065F46;',
        'Low Stock': 'background:#FEF3C7; color:#92400E; animation: pulse-border 1.5s infinite;',
        'Out of Stock': 'background:#FEE2E2; color:#991B1B;'
    };
    return `<span style="padding:4px 10px; border-radius:999px; font-size:0.8rem; font-weight:500; ${colorMap[status] || ''}">${status}</span>`;
}

// --- CRUD: ADJUSTMENT MODAL ---
async function openAdjustmentModal(product = null) {
    const isSpecificProduct = !!product;
    const title = isSpecificProduct ? `Adjust Stock: ${product.name}` : 'Manual Stock Adjustment';

    let allProducts = [];
    if (!isSpecificProduct) {
        allProducts = await dataService.findAll('products');
    }

    const formHTML = `
        <form id="adjustForm" style="display:grid; gap:16px;">
            ${!isSpecificProduct ? `
            <div>
                <label style="display:block; font-weight:500; margin-bottom:4px;">Select Product *</label>
                <select id="adj_product" class="form-input">
                    <option value="">-- Select Product --</option>
                    ${allProducts.map(p => `<option value="${p.id}">${p.name} (SKU: ${p.sku}) - Current: ${parseInt(p.stock || 0)}</option>`).join('')}
                </select>
            </div>` : `
            <div>
                <label style="display:block; font-weight:500; margin-bottom:4px;">Product</label>
                <input type="text" value="${product.name}" class="form-input" disabled style="background:var(--bg-gray);">
                <input type="hidden" id="adj_product" value="${product.id}">
            </div>`}

            <div>
                <label style="display:block; font-weight:500; margin-bottom:4px;">Adjustment Type *</label>
                <select id="adj_type" class="form-input">
                    <option value="Stock In">Stock In (Add Stock)</option>
                    <option value="Stock Out">Stock Out (Remove Stock)</option>
                    <option value="Adjustment">Adjustment (Correct Count)</option>
                </select>
            </div>

            <div>
                <label style="display:block; font-weight:500; margin-bottom:4px;">Quantity *</label>
                <input type="number" id="adj_quantity" class="form-input" placeholder="Enter quantity" min="1" required>
            </div>

            <div>
                <label style="display:block; font-weight:500; margin-bottom:4px;">Reason for Adjustment *</label>
                <select id="adj_reason" class="form-input">
                    <option value="Restock">Restock</option>
                    <option value="Sales">Sales (Order Fulfillment)</option>
                    <option value="Damaged">Damaged Goods</option>
                    <option value="Expired">Expired Items</option>
                    <option value="Inventory Count">Cycle Count / Correction</option>
                    <option value="Return">Customer Return</option>
                </select>
            </div>
            
            <div>
                <label style="display:block; font-weight:500; margin-bottom:4px;">Notes (Optional)</label>
                <textarea id="adj_notes" rows="2" class="form-input" style="resize:vertical;" placeholder="Add any internal notes..."></textarea>
            </div>
        </form>
    `;

    modal.open(title, formHTML, {
        confirmText: 'Submit Adjustment',
        onConfirm: async () => {
            const productId = document.getElementById('adj_product').value;
            const type = document.getElementById('adj_type').value;
            const quantity = parseInt(document.getElementById('adj_quantity').value);
            const reason = document.getElementById('adj_reason').value;
            const notes = document.getElementById('adj_notes').value.trim();

            // Basic Validation
            if (!productId) {
                toast.show('Please select a product.', 'error');
                return;
            }
            if (!quantity || quantity < 1) {
                toast.show('Please enter a valid quantity.', 'error');
                return;
            }

            try {
                // 1. Fetch current product data
                const productData = await dataService.findById('products', productId);
                if (!productData) {
                    toast.show('Product not found.', 'error');
                    return;
                }

                // FORCE NUMBERS TO AVOID STRING CONCATENATION
                let currentStock = parseInt(productData.stock || 0);
                let newStock = currentStock;
                
                // 2. Calculate new stock based on type
                if (type === 'Stock In') {
                    newStock += quantity;
                } else if (type === 'Stock Out') {
                    if (currentStock < quantity) {
                        toast.show(`Insufficient stock! Current: ${currentStock}. Requested: ${quantity}`, 'error');
                        return;
                    }
                    newStock -= quantity;
                } else if (type === 'Adjustment') {
                    newStock = quantity; 
                }

                // 3. Update Product
                const updates = {
                    stock: newStock,
                    status: getStockStatus(newStock, productData.reorderLevel),
                    lastUpdated: new Date().toISOString()
                };
                await dataService.update('products', productId, updates);

                // 4. Log to Inventory Movement History
                const movementLog = {
                    productId: productData.id,
                    productName: productData.name,
                    date: new Date().toISOString(),
                    type: type,
                    quantity: quantity,
                    newBalance: newStock,
                    reason: reason,
                    notes: notes,
                    user: store.getState().user?.name || 'System'
                };
                await dataService.create('inventory_movements', movementLog);

                toast.show(`Stock updated successfully! New balance: ${newStock}`, 'success');
                modal.close();
                
                // Refresh the current view
                await renderCurrentStockView();

            } catch (error) {
                console.error(error);
                toast.show('Failed to update stock.', 'error');
            }
        }
    });
}