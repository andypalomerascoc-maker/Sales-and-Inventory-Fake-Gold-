import StockInApiService from '../js/stockIn/stockInApiService.js';
import { initializeStockReceives } from '../js/stockIn/stockInUtils.js';

const modal = document.createElement('div');
modal.className = 'fixed inset-0 bg-black/50 backdrop-blur-sm flex items-center justify-center z-50 hidden p-4 animate-in fade-in duration-300';
modal.innerHTML = `
    <div class="relative bg-white/95 backdrop-blur-xl rounded-3xl w-full max-w-5xl max-h-[95vh] overflow-hidden shadow-2xl shadow-black/20 border border-white/20 animate-in zoom-in-95 slide-in-from-bottom-4 duration-500">
        <!-- Modal Header -->
        <div class="relative bg-gradient-to-r from-emerald-500 via-emerald-600 to-teal-600 px-8 py-6">
            <!-- Background Pattern -->
            <div class="absolute inset-0 bg-[url('data:image/svg+xml,%3Csvg width="60" height="60" viewBox="0 0 60 60" xmlns="http://www.w3.org/2000/svg"%3E%3Cg fill="none" fill-rule="evenodd"%3E%3Cg fill="%23ffffff" fill-opacity="0.1"%3E%3Ccircle cx="7" cy="7" r="7"/%3E%3C/g%3E%3C/g%3E%3C/svg%3E')] opacity-30"></div>
            
            <div class="relative flex justify-between items-center">
                <div class="flex items-center gap-4">
                    <div class="w-12 h-12 bg-white/20 backdrop-blur-sm rounded-2xl flex items-center justify-center">
                        <i class="fas fa-dolly text-white text-xl"></i>
                    </div>
                    <div>
                        <h3 class="text-2xl font-bold text-white mb-1">New Stock Receipt</h3>
                        <p class="text-emerald-100 text-sm">Record incoming stock and update inventory</p>
                    </div>
                </div>
                <button class="modal-close w-10 h-10 bg-white/20 hover:bg-white/30 backdrop-blur-sm rounded-xl flex items-center justify-center text-white hover:text-white transition-all duration-200 hover:scale-105">
                    <i class="fas fa-times text-lg"></i>
                </button>
            </div>
        </div>
        
        <!-- Modal Content -->
        <div class="overflow-y-auto max-h-[calc(95vh-120px)] bg-slate-50/50">
            <form id="stock-receive-form" class="p-8">
                <div class="space-y-6">
                    <!-- Receipt Basic Information -->
                    <div class="bg-white/80 backdrop-blur-sm rounded-2xl p-6 border border-white/50 shadow-lg">
                        <label class="block text-sm font-bold text-slate-700 mb-4">
                            <i class="fas fa-receipt text-emerald-500 mr-2"></i>Receipt Information
                        </label>
                        
                        <div class="grid grid-cols-1 md:grid-cols-3 gap-4">
                            <div>
                                <label class="block text-sm font-semibold text-slate-700 mb-2">Receipt Code</label>
                                <input type="text" name="receive_code" readonly
                                    class="w-full px-4 py-3 bg-gray-100 border border-slate-300 rounded-xl text-gray-600 font-mono"
                                    placeholder="Auto-generated">
                            </div>
                            
                            <div>
                                <label class="block text-sm font-semibold text-slate-700 mb-2">Supplier *</label>
                                <select name="supplier_id" required 
                                    class="w-full px-4 py-3 bg-white border border-slate-300 rounded-xl focus:ring-4 focus:ring-emerald-500/20 focus:border-emerald-500 transition-all duration-200">
                                    <option value="">Select supplier...</option>
                                </select>
                            </div>
                            
                            <div>
                                <label class="block text-sm font-semibold text-slate-700 mb-2">Warehouse *</label>
                                <select name="warehouse_id" required 
                                    class="w-full px-4 py-3 bg-white border border-slate-300 rounded-xl focus:ring-4 focus:ring-emerald-500/20 focus:border-emerald-500 transition-all duration-200">
                                    <option value="">Select warehouse...</option>
                                </select>
                            </div>
                            
                            <div>
                                <label class="block text-sm font-semibold text-slate-700 mb-2">Receive Date *</label>
                                <input type="date" name="receive_date" required 
                                    class="w-full px-4 py-3 bg-white border border-slate-300 rounded-xl focus:ring-4 focus:ring-emerald-500/20 focus:border-emerald-500 transition-all duration-200">
                            </div>
                            
                            <div class="md:col-span-2">
                                <label class="block text-sm font-semibold text-slate-700 mb-2">Reference</label>
                                <input type="text" name="reference" 
                                    class="w-full px-4 py-3 bg-white border border-slate-300 rounded-xl focus:ring-4 focus:ring-emerald-500/20 focus:border-emerald-500 transition-all duration-200 placeholder-slate-400"
                                    placeholder="Purchase order, invoice number, etc.">
                            </div>
                        </div>
                    </div>

                    <!-- Items Section -->
                    <div class="bg-white/80 backdrop-blur-sm rounded-2xl p-6 border border-white/50 shadow-lg">
                        <div class="flex items-center justify-between mb-4">
                            <label class="block text-sm font-bold text-slate-700">
                                <i class="fas fa-boxes text-emerald-500 mr-2"></i>Stock Items
                            </label>
                            <button type="button" id="add-item-btn" class="px-4 py-2 bg-gradient-to-r from-emerald-500 to-emerald-600 hover:from-emerald-600 hover:to-emerald-700 text-white font-semibold rounded-xl transition-all duration-300 hover:scale-[1.02] flex items-center gap-2">
                                <i class="fas fa-plus text-sm"></i>
                                Add Item
                            </button>
                        </div>
                        
                        <div class="overflow-x-auto">
                            <table class="w-full">
                                <thead>
                                    <tr class="border-b border-slate-200">
                                        <th class="text-left text-sm font-semibold text-slate-700 py-3 pr-4">Product *</th>
                                        <th class="text-left text-sm font-semibold text-slate-700 py-3 px-4">Quantity *</th>
                                        <th class="text-left text-sm font-semibold text-slate-700 py-3 px-4">Unit Cost</th>
                                        <th class="text-left text-sm font-semibold text-slate-700 py-3 px-4">Total</th>
                                        <th class="text-left text-sm font-semibold text-slate-700 py-3 pl-4">Action</th>
                                    </tr>
                                </thead>
                                <tbody id="items-table-body">
                                    <!-- Items will be added dynamically -->
                                </tbody>
                            </table>
                            
                            <div id="no-items-message" class="text-center py-8">
                                <div class="flex flex-col items-center justify-center text-gray-500">
                                    <div class="w-16 h-16 bg-gray-100 rounded-full flex items-center justify-center mb-4">
                                        <i class="fas fa-box-open text-2xl"></i>
                                    </div>
                                    <p class="text-lg font-medium mb-2">No items added yet</p>
                                    <p class="text-sm">Click "Add Item" to start adding products</p>
                                </div>
                            </div>
                        </div>
                        
                        <!-- Items Summary -->
                        <div id="items-summary" class="hidden mt-6 pt-4 border-t border-slate-200">
                            <div class="flex justify-between items-center text-lg font-semibold">
                                <span class="text-slate-700">Total Items: <span id="total-items">0</span></span>
                                <span class="text-slate-700">Total Quantity: <span id="total-quantity">0</span></span>
                                <span class="text-emerald-700">Grand Total: ₱<span id="grand-total">0.00</span></span>
                            </div>
                        </div>
                    </div>

                    <!-- Notes Section -->
                    <div class="bg-white/80 backdrop-blur-sm rounded-2xl p-6 border border-white/50 shadow-lg">
                        <label class="block text-sm font-bold text-slate-700 mb-4">
                            <i class="fas fa-sticky-note text-emerald-500 mr-2"></i>Additional Notes
                        </label>
                        
                        <textarea name="notes" rows="3" 
                            class="w-full px-4 py-3 bg-white border border-slate-300 rounded-xl focus:ring-4 focus:ring-emerald-500/20 focus:border-emerald-500 transition-all duration-200 placeholder-slate-400 resize-none"
                            placeholder="Any additional notes or comments about this stock receipt..."></textarea>
                    </div>
                </div>
                
                <!-- Form Actions -->
                <div class="flex items-center justify-between pt-8 mt-8 border-t border-slate-200">
                    <div class="flex items-center text-sm text-slate-500">
                        <i class="fas fa-asterisk text-xs text-red-400 mr-1"></i>
                        Required fields are marked with an asterisk
                    </div>
                    
                    <div class="flex items-center gap-4">
                        <button type="button" class="modal-close px-6 py-3 bg-slate-200 hover:bg-slate-300 text-slate-700 font-semibold rounded-xl transition-all duration-200 hover:scale-[1.02]">
                            <i class="fas fa-times mr-2"></i>Cancel
                        </button>
                        <button type="submit" class="px-8 py-3 bg-gradient-to-r from-emerald-500 to-emerald-600 hover:from-emerald-600 hover:to-emerald-700 text-white font-bold rounded-xl shadow-lg shadow-emerald-500/25 hover:shadow-emerald-500/40 transition-all duration-300 hover:scale-[1.02]">
                            <i class="fas fa-save mr-2"></i>Save Receipt
                        </button>
                    </div>
                </div>
            </form>
        </div>
        
        <!-- Loading Overlay -->
        <div id="modal-loading" class="hidden absolute inset-0 bg-white/80 backdrop-blur-sm flex items-center justify-center z-10">
            <div class="text-center">
                <div class="w-16 h-16 bg-gradient-to-br from-emerald-400 to-emerald-600 rounded-2xl flex items-center justify-center mx-auto mb-4 animate-pulse">
                    <i class="fas fa-spinner animate-spin text-white text-xl"></i>
                </div>
                <p class="text-slate-600 font-semibold">Processing stock receipt...</p>
            </div>
        </div>
    </div>
`;
document.body.appendChild(modal);

// Modal elements
const modalCloseButtons = modal.querySelectorAll('.modal-close');
const stockReceiveForm = modal.querySelector('#stock-receive-form');
const addItemBtn = modal.querySelector('#add-item-btn');
const itemsTableBody = modal.querySelector('#items-table-body');
const noItemsMessage = modal.querySelector('#no-items-message');
const itemsSummary = modal.querySelector('#items-summary');

// Data arrays
let items = [];
let suppliers = [];
let products = [];
let warehouses = [];
let itemCounter = 0;

// Initialize dropdowns data
async function initializeDropdowns() {
    try {
        const [suppliersResponse, productsResponse, warehousesResponse] = await Promise.all([
            StockInApiService.getAllSuppliers(),
            StockInApiService.getAllProducts(),
            StockInApiService.getAllWarehouses()
        ]);

        suppliers = suppliersResponse.status === 'success' ? suppliersResponse.data : [];
        products = productsResponse.status === 'success' ? productsResponse.data : [];
        warehouses = warehousesResponse.status === 'success' ? warehousesResponse.data : [];

        populateSupplierDropdown();
        populateWarehouseDropdown();
    } catch (error) {
        console.error('Error loading dropdown data:', error);
        showNotification('Error loading form data', 'error');
    }
}

function populateSupplierDropdown() {
    const supplierSelect = modal.querySelector('select[name="supplier_id"]');
    supplierSelect.innerHTML = '<option value="">Select supplier...</option>';
    
    suppliers.forEach(supplier => {
        const option = document.createElement('option');
        option.value = supplier.supplier_id;
        option.textContent = supplier.supplier_name;
        supplierSelect.appendChild(option);
    });
}

function populateWarehouseDropdown() {
    const warehouseSelect = modal.querySelector('select[name="warehouse_id"]');
    warehouseSelect.innerHTML = '<option value="">Select warehouse...</option>';
    
    warehouses.forEach(warehouse => {
        const option = document.createElement('option');
        option.value = warehouse.warehouse_id;
        option.textContent = warehouse.warehouse_name;
        warehouseSelect.appendChild(option);
    });
}

function addItemRow() {
    itemCounter++;
    const row = document.createElement('tr');
    row.className = 'border-b border-slate-100';
    row.dataset.itemId = itemCounter;
    
    row.innerHTML = `
        <td class="py-3 pr-4">
            <select name="product_id[]" required class="w-full px-3 py-2 bg-white border border-slate-300 rounded-lg focus:ring-2 focus:ring-emerald-500/20 focus:border-emerald-500 transition-all duration-200 text-sm">
                <option value="">Select product...</option>
                ${products.map(product => `<option value="${product.product_id}" data-name="${product.product_name}" data-unit="${product.unit || ''}">${product.product_name} ${product.sku ? `(${product.sku})` : ''}</option>`).join('')}
            </select>
        </td>
        <td class="py-3 px-4">
            <input type="number" name="quantity[]" required min="1" step="0.01"
                class="w-full px-3 py-2 bg-white border border-slate-300 rounded-lg focus:ring-2 focus:ring-emerald-500/20 focus:border-emerald-500 transition-all duration-200 text-sm quantity-input"
                placeholder="0">
        </td>
        <td class="py-3 px-4">
            <input type="number" name="unit_cost[]" min="0" step="0.01"
                class="w-full px-3 py-2 bg-white border border-slate-300 rounded-lg focus:ring-2 focus:ring-emerald-500/20 focus:border-emerald-500 transition-all duration-200 text-sm unit-cost-input"
                placeholder="0.00">
        </td>
        <td class="py-3 px-4">
            <div class="text-sm font-semibold text-slate-700 item-total">₱0.00</div>
        </td>
        <td class="py-3 pl-4">
            <button type="button" class="remove-item-btn w-8 h-8 bg-red-500 hover:bg-red-600 text-white rounded-lg flex items-center justify-center shadow-sm hover:shadow-md transition-all duration-200 hover:scale-105">
                <i class="fas fa-trash text-xs"></i>
            </button>
        </td>
    `;
    
    itemsTableBody.appendChild(row);
    updateItemsDisplay();
    
    // Add event listeners for calculations
    const quantityInput = row.querySelector('.quantity-input');
    const unitCostInput = row.querySelector('.unit-cost-input');
    const removeBtn = row.querySelector('.remove-item-btn');
    
    [quantityInput, unitCostInput].forEach(input => {
        input.addEventListener('input', updateItemTotal);
    });
    
    removeBtn.addEventListener('click', () => removeItemRow(row));
}

function removeItemRow(row) {
    row.remove();
    updateItemsDisplay();
    updateSummary();
}

function updateItemTotal(event) {
    const row = event.target.closest('tr');
    const quantity = parseFloat(row.querySelector('.quantity-input').value) || 0;
    const unitCost = parseFloat(row.querySelector('.unit-cost-input').value) || 0;
    const total = quantity * unitCost;
    
    row.querySelector('.item-total').textContent = `₱${total.toFixed(2)}`;
    updateSummary();
}

function updateItemsDisplay() {
    const hasItems = itemsTableBody.children.length > 0;
    noItemsMessage.style.display = hasItems ? 'none' : 'block';
    itemsSummary.style.display = hasItems ? 'block' : 'none';
}

function updateSummary() {
    const rows = itemsTableBody.querySelectorAll('tr');
    let totalItems = 0;
    let totalQuantity = 0;
    let grandTotal = 0;
    
    rows.forEach(row => {
        const quantity = parseFloat(row.querySelector('.quantity-input').value) || 0;
        const unitCost = parseFloat(row.querySelector('.unit-cost-input').value) || 0;
        
        if (quantity > 0) {
            totalItems++;
            totalQuantity += quantity;
            grandTotal += (quantity * unitCost);
        }
    });
    
    modal.querySelector('#total-items').textContent = totalItems;
    modal.querySelector('#total-quantity').textContent = totalQuantity.toFixed(2);
    modal.querySelector('#grand-total').textContent = grandTotal.toFixed(2);
}

export async function openStockReceiveModal() {
    // Set default date to today
    const today = new Date().toISOString().split('T')[0];
    modal.querySelector('input[name="receive_date"]').value = today;
    
    // Reset form and items
    stockReceiveForm.reset();
    itemsTableBody.innerHTML = '';
    items = [];
    itemCounter = 0;
    updateItemsDisplay();
    
    // Load dropdown data
    await initializeDropdowns();
    
    modal.classList.remove('hidden');
}

function closeModal() {
    modal.classList.add('hidden');
    // Reset form
    stockReceiveForm.reset();
    itemsTableBody.innerHTML = '';
    items = [];
    itemCounter = 0;
    updateItemsDisplay();
}

async function handleFormSubmit(e) {
    e.preventDefault();
    
    // Validate items
    if (itemsTableBody.children.length === 0) {
        showNotification('Please add at least one item', 'error');
        return;
    }
    
    // Collect form data
    const formData = new FormData(stockReceiveForm);
    const receiptData = {
        supplier_id: formData.get('supplier_id'),
        warehouse_id: formData.get('warehouse_id'),
        receive_date: formData.get('receive_date'),
        reference: formData.get('reference') || '',
        notes: formData.get('notes') || '',
        items: []
    };
    
    // Collect items data
    const productIds = formData.getAll('product_id[]');
    const quantities = formData.getAll('quantity[]');
    const unitCosts = formData.getAll('unit_cost[]');
    
    for (let i = 0; i < productIds.length; i++) {
        if (productIds[i] && quantities[i] && parseFloat(quantities[i]) > 0) {
            receiptData.items.push({
                product_id: productIds[i],
                quantity: parseFloat(quantities[i]),
                unit_cost: parseFloat(unitCosts[i]) || 0
            });
        }
    }
    
    if (receiptData.items.length === 0) {
        showNotification('Please add valid items with quantities', 'error');
        return;
    }
    
    // Show loading state
    const loadingOverlay = modal.querySelector('#modal-loading');
    loadingOverlay.classList.remove('hidden');
    
    try {
        const response = await StockInApiService.createOrderAndReceiveStock(receiptData);
        
        if (response.status === 'success') {
            showNotification('Stock receipt created successfully!', 'success');
            closeModal();
            initializeStockReceives();
        } else {
            showNotification(response.message || 'Operation failed', 'error');
        }
    } catch (error) {
        console.error('Error saving stock receipt:', error);
        showNotification('Error saving stock receipt: ' + (error.response?.data?.message || error.message), 'error');
    } finally {
        loadingOverlay.classList.add('hidden');
    }
}

// Event listeners
modalCloseButtons.forEach(btn => {
    btn.addEventListener('click', closeModal);
});

addItemBtn.addEventListener('click', addItemRow);

stockReceiveForm.addEventListener('submit', handleFormSubmit);

modal.addEventListener('click', (e) => {
    if (e.target === modal) closeModal();
});

// Simple notification function
function showNotification(message, type = 'info') {
    const notification = document.createElement('div');
    notification.className = `fixed top-4 right-4 px-6 py-4 rounded-2xl shadow-2xl z-50 transform translate-x-full transition-transform duration-300 ${
        type === 'success' ? 'bg-emerald-500 text-white' :
        type === 'error' ? 'bg-red-500 text-white' :
        'bg-blue-500 text-white'
    }`;
    notification.innerHTML = `
        <div class="flex items-center gap-3">
            <i class="fas ${type === 'success' ? 'fa-check-circle' : type === 'error' ? 'fa-exclamation-circle' : 'fa-info-circle'}"></i>
            <span class="font-medium">${message}</span>
        </div>
    `;
    
    document.body.appendChild(notification);
    
    setTimeout(() => {
        notification.style.transform = 'translateX(0)';
    }, 100);
    
    setTimeout(() => {
        notification.style.transform = 'translateX(100%)';
        setTimeout(() => {
            if (document.body.contains(notification)) {
                document.body.removeChild(notification);
            }
        }, 300);
    }, 4000);
}