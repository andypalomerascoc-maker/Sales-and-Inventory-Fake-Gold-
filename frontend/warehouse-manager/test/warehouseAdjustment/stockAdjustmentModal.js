// stockAdjustmentModal.js
import StockAdjustmentApiService from './stockAdjustmentApiService.js';
import InventoryApiService from '../inventory/inventoryApiService.js'
import LoginApiService from '../../../login/js/loginApiService.js';
import { initializeStockAdjustments } from './stockAdjustmentUtils.js';

const modal = document.createElement('div');
modal.className = 'fixed inset-0 bg-black/50 backdrop-blur-sm flex items-center justify-center z-50 hidden p-4 animate-in fade-in duration-300';
modal.innerHTML = `
    <div class="relative bg-white/95 backdrop-blur-xl rounded-3xl w-full max-w-5xl max-h-[95vh] overflow-hidden shadow-2xl shadow-black/20 border border-white/20 animate-in zoom-in-95 slide-in-from-bottom-4 duration-500">
        <!-- Modal Header -->
        <div class="relative bg-gradient-to-r from-amber-500 via-orange-500 to-red-500 px-8 py-6">
            <!-- Background Pattern -->
            <div class="absolute inset-0 bg-[url('data:image/svg+xml,%3Csvg width="60" height="60" viewBox="0 0 60 60" xmlns="http://www.w3.org/2000/svg"%3E%3Cg fill="none" fill-rule="evenodd"%3E%3Cg fill="%23ffffff" fill-opacity="0.1"%3E%3Ccircle cx="7" cy="7" r="7"/%3E%3C/g%3E%3C/g%3E%3C/svg%3E')] opacity-30"></div>
            
            <div class="relative flex justify-between items-center">
                <div class="flex items-center gap-4">
                    <div class="w-12 h-12 bg-white/20 backdrop-blur-sm rounded-2xl flex items-center justify-center">
                        <i class="fas fa-balance-scale text-white text-xl"></i>
                    </div>
                    <div>
                        <h3 class="text-2xl font-bold text-white mb-1">Stock Adjustment</h3>
                        <p class="text-orange-100 text-sm">Adjust inventory levels for various reasons</p>
                    </div>
                </div>
                <button class="modal-close w-10 h-10 bg-white/20 hover:bg-white/30 backdrop-blur-sm rounded-xl flex items-center justify-center text-white hover:text-white transition-all duration-200 hover:scale-105">
                    <i class="fas fa-times text-lg"></i>
                </button>
            </div>
        </div>
        
        <!-- Modal Content -->
        <div class="overflow-y-auto max-h-[calc(95vh-120px)] bg-slate-50/50">
            <form id="stock-adjustment-form" class="p-8">
                <div class="space-y-6">
                    <!-- Adjustment Reason -->
                    <div class="bg-white/80 backdrop-blur-sm rounded-2xl p-6 border border-white/50 shadow-lg">
                        <label class="block text-sm font-bold text-slate-700 mb-4">
                            <i class="fas fa-exclamation-triangle text-amber-500 mr-2"></i>Adjustment Information
                        </label>
                        
                        <div class="grid grid-cols-1 gap-4">
                            <div>
                                <label class="block text-sm font-semibold text-slate-700 mb-2">Reason for Adjustment *</label>
                                <select name="reason" required 
                                    class="w-full px-4 py-3 bg-white border border-slate-300 rounded-xl focus:ring-4 focus:ring-amber-500/20 focus:border-amber-500 transition-all duration-200">
                                    <option value="">Select reason...</option>
                                    <option value="spoilage">Spoilage - Products damaged or expired</option>
                                    <option value="shrinkage">Shrinkage - Products lost or stolen</option>
                                    <option value="consumption">Consumption - Products used internally</option>
                                    <option value="manual">Manual Count - Physical inventory correction</option>
                                </select>
                                <p id="reason-error" class="text-red-500 text-sm mt-2 hidden"></p>
                            </div>
                        </div>
                    </div>

                    <!-- Product Selection -->
                    <div class="bg-white/80 backdrop-blur-sm rounded-2xl p-6 border border-white/50 shadow-lg">
                        <div class="flex items-center justify-between mb-4">
                            <label class="block text-sm font-bold text-slate-700">
                                <i class="fas fa-boxes text-blue-500 mr-2"></i>Products to Adjust
                            </label>
                            <button type="button" id="add-product-item" class="px-4 py-2 bg-gradient-to-r from-blue-500 to-blue-600 hover:from-blue-600 hover:to-blue-700 text-white rounded-xl font-semibold transition-all duration-200 hover:scale-105 flex items-center gap-2">
                                <i class="fas fa-plus text-sm"></i>
                                <span>Add Product</span>
                            </button>
                        </div>
                        
                        <div id="products-container" class="space-y-4">
                            <!-- Product items will be added here dynamically -->
                        </div>
                        
                        <div id="no-products-message" class="text-center py-8 text-gray-500">
                            <i class="fas fa-box-open text-4xl text-gray-300 mb-4"></i>
                            <p class="text-lg font-medium">No products selected</p>
                            <p class="text-sm">Click "Add Product" to start adjusting inventory</p>
                        </div>
                    </div>

                    <!-- Summary -->
                    <div id="adjustment-summary" class="bg-white/80 backdrop-blur-sm rounded-2xl p-6 border border-white/50 shadow-lg hidden">
                        <label class="block text-sm font-bold text-slate-700 mb-4">
                            <i class="fas fa-chart-line text-green-500 mr-2"></i>Adjustment Summary
                        </label>
                        
                        <div class="grid grid-cols-1 md:grid-cols-3 gap-4">
                            <div class="bg-gradient-to-br from-blue-50 to-blue-100 rounded-xl p-4">
                                <div class="flex items-center gap-3">
                                    <i class="fas fa-boxes text-blue-600 text-lg"></i>
                                    <div>
                                        <p class="text-sm font-medium text-blue-700">Total Products</p>
                                        <p id="summary-total-products" class="text-2xl font-bold text-blue-900">0</p>
                                    </div>
                                </div>
                            </div>
                            
                            <div class="bg-gradient-to-br from-green-50 to-green-100 rounded-xl p-4">
                                <div class="flex items-center gap-3">
                                    <i class="fas fa-arrow-up text-green-600 text-lg"></i>
                                    <div>
                                        <p class="text-sm font-medium text-green-700">Stock Added</p>
                                        <p id="summary-stock-added" class="text-2xl font-bold text-green-900">0</p>
                                    </div>
                                </div>
                            </div>
                            
                            <div class="bg-gradient-to-br from-red-50 to-red-100 rounded-xl p-4">
                                <div class="flex items-center gap-3">
                                    <i class="fas fa-arrow-down text-red-600 text-lg"></i>
                                    <div>
                                        <p class="text-sm font-medium text-red-700">Stock Reduced</p>
                                        <p id="summary-stock-reduced" class="text-2xl font-bold text-red-900">0</p>
                                    </div>
                                </div>
                            </div>
                        </div>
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
                        <button type="submit" class="px-8 py-3 bg-gradient-to-r from-orange-500 to-orange-600 hover:from-orange-600 hover:to-orange-700 text-white font-bold rounded-xl shadow-lg shadow-orange-500/25 hover:shadow-orange-500/40 transition-all duration-300 hover:scale-[1.02]">
                            <i class="fas fa-balance-scale mr-2"></i>Apply Adjustment
                        </button>
                    </div>
                </div>
            </form>
        </div>
        
        <!-- Loading Overlay -->
        <div id="modal-loading" class="hidden absolute inset-0 bg-white/80 backdrop-blur-sm flex items-center justify-center z-10">
            <div class="text-center">
                <div class="w-16 h-16 bg-gradient-to-br from-orange-400 to-orange-600 rounded-2xl flex items-center justify-center mx-auto mb-4 animate-pulse">
                    <i class="fas fa-spinner animate-spin text-white text-xl"></i>
                </div>
                <p class="text-slate-600 font-semibold">Processing adjustment...</p>
            </div>
        </div>
    </div>
`;
document.body.appendChild(modal);

let productItems = [];
let availableProducts = [];
let currentUser = null;

const modalCloseButtons = modal.querySelectorAll('.modal-close');
const adjustmentForm = modal.querySelector('#stock-adjustment-form');
const reasonError = modal.querySelector('#reason-error');
const addProductBtn = modal.querySelector('#add-product-item');
const productsContainer = modal.querySelector('#products-container');
const noProductsMessage = modal.querySelector('#no-products-message');
const adjustmentSummary = modal.querySelector('#adjustment-summary');

export async function openStockAdjustmentModal() {
    document.body.style.overflow = 'hidden';
    
    try {
        // Load current user and available products
        currentUser = await LoginApiService.getCurrentUser();
        const stockResponse = await InventoryApiService.getWarehouseStock(currentUser.user_id, currentUser.warehouse_id);
        
        if (stockResponse.status === 'success' && stockResponse.data && stockResponse.data.stock) {
            availableProducts = stockResponse.data.stock.filter(product => parseInt(product.quantity) > 0);
        } else {
            availableProducts = [];
        }
        
        // Reset form
        adjustmentForm.reset();
        productItems = [];
        reasonError.classList.add('hidden');
        updateProductsUI();
        updateSummary();
        
    } catch (error) {
        console.error('Error loading products:', error);
        showNotification('Failed to load available products', 'error');
        availableProducts = [];
    }
    
    modal.classList.remove('hidden');
}

function closeModal() {
    modal.classList.add('hidden');
    document.body.style.overflow = 'auto';
    productItems = [];
    updateProductsUI();
}

function addProductItem() {
    if (availableProducts.length === 0) {
        showNotification('No products available for adjustment', 'error');
        return;
    }
    
    const itemId = Date.now() + Math.random();
    const productItem = {
        id: itemId,
        product_id: '',
        quantity: '',
        current_stock: 0,
        product_name: '',
        unit_name: 'units'
    };
    
    productItems.push(productItem);
    updateProductsUI();
}

function removeProductItem(itemId) {
    productItems = productItems.filter(item => item.id !== itemId);
    updateProductsUI();
    updateSummary();
}

function updateProductsUI() {
    const hasProducts = productItems.length > 0;
    
    if (hasProducts) {
        noProductsMessage.classList.add('hidden');
        adjustmentSummary.classList.remove('hidden');
    } else {
        noProductsMessage.classList.remove('hidden');
        adjustmentSummary.classList.add('hidden');
    }
    
    productsContainer.innerHTML = productItems.map(item => `
        <div class="bg-gradient-to-r from-slate-50 to-slate-100 rounded-xl p-4 border border-slate-200 shadow-sm" data-item-id="${item.id}">
            <div class="grid grid-cols-1 md:grid-cols-4 gap-4 items-end">
                <!-- Product Selection -->
                <div class="md:col-span-2">
                    <label class="block text-sm font-semibold text-slate-700 mb-2">Product *</label>
                    <select class="product-select w-full px-4 py-3 bg-white border border-slate-300 rounded-xl focus:ring-4 focus:ring-blue-500/20 focus:border-blue-500 transition-all duration-200" required>
                        <option value="">Select product...</option>
                        ${availableProducts.map(product => `
                            <option value="${product.product_id}" 
                                    data-current-stock="${product.quantity}"
                                    data-product-name="${product.product_name}"
                                    data-unit-name="${product.unit_name || 'units'}"
                                    ${item.product_id === product.product_id ? 'selected' : ''}>
                                ${product.product_name} (Stock: ${parseInt(product.quantity).toLocaleString()})
                            </option>
                        `).join('')}
                    </select>
                    ${item.current_stock > 0 ? `
                        <p class="text-xs text-blue-600 mt-1">
                            <i class="fas fa-info-circle mr-1"></i>
                            Current stock: ${parseInt(item.current_stock).toLocaleString()} ${item.unit_name}
                        </p>
                    ` : ''}
                </div>
                
                <!-- Quantity Input -->
                <div>
                    <label class="block text-sm font-semibold text-slate-700 mb-2">Quantity *</label>
                    <input type="number" class="quantity-input w-full px-4 py-3 bg-white border border-slate-300 rounded-xl focus:ring-4 focus:ring-amber-500/20 focus:border-amber-500 transition-all duration-200" 
                           value="${item.quantity}" 
                           min="1" 
                           step="1" 
                           placeholder="0" 
                           required>
                    <p class="text-xs text-gray-500 mt-1">Units to adjust</p>
                </div>
                
                <!-- Remove Button -->
                <div>
                    <button type="button" class="remove-product-item w-full px-4 py-3 bg-red-100 hover:bg-red-200 text-red-700 rounded-xl font-semibold transition-all duration-200 hover:scale-105 flex items-center justify-center gap-2">
                        <i class="fas fa-trash text-sm"></i>
                        <span>Remove</span>
                    </button>
                </div>
            </div>
        </div>
    `).join('');
    
    // Attach event listeners to new elements
    attachProductItemListeners();
}

function attachProductItemListeners() {
    // Product selection change
    productsContainer.querySelectorAll('.product-select').forEach(select => {
        select.addEventListener('change', (e) => {
            const itemContainer = e.target.closest('[data-item-id]');
            const itemId = itemContainer.dataset.itemId;
            const selectedOption = e.target.selectedOptions[0];
            
            const item = productItems.find(item => item.id.toString() === itemId.toString());
            if (item) {
                item.product_id = e.target.value;
                item.current_stock = parseInt(selectedOption.dataset.currentStock || 0);
                item.product_name = selectedOption.dataset.productName || '';
                item.unit_name = selectedOption.dataset.unitName || 'units';
                
                // Update the UI to show current stock info
                updateProductsUI();
                updateSummary();
            }
        });
    });
    
    // Quantity input change
    productsContainer.querySelectorAll('.quantity-input').forEach(input => {
        input.addEventListener('input', (e) => {
            const itemContainer = e.target.closest('[data-item-id]');
            const itemId = itemContainer.dataset.itemId;
            
            const item = productItems.find(item => item.id.toString() === itemId.toString());
            if (item) {
                item.quantity = e.target.value;
                updateSummary();
            }
        });
        
        // Also add blur event to ensure value is captured
        input.addEventListener('blur', (e) => {
            const itemContainer = e.target.closest('[data-item-id]');
            const itemId = itemContainer.dataset.itemId;
            
            const item = productItems.find(item => item.id.toString() === itemId.toString());
            if (item) {
                item.quantity = e.target.value;
                updateSummary();
            }
        });
    });
    
    // Remove product item
    productsContainer.querySelectorAll('.remove-product-item').forEach(button => {
        button.addEventListener('click', (e) => {
            const itemContainer = e.target.closest('[data-item-id]');
            const itemId = itemContainer.dataset.itemId;
            removeProductItem(itemId);
        });
    });
}

function updateSummary() {
    const totalProducts = productItems.filter(item => item.product_id && item.quantity).length;
    const reason = adjustmentForm.querySelector('[name="reason"]').value;
    
    let stockAdded = 0;
    let stockReduced = 0;
    
    productItems.forEach(item => {
        if (item.product_id && item.quantity) {
            const qty = parseInt(item.quantity);
            const adjustmentType = getAdjustmentType(reason);
            
            if (adjustmentType === 'reduce' || (adjustmentType === 'manual' && qty < 0)) {
                stockReduced += Math.abs(qty);
            } else {
                stockAdded += qty;
            }
        }
    });
    
    document.getElementById('summary-total-products').textContent = totalProducts;
    document.getElementById('summary-stock-added').textContent = stockAdded.toLocaleString();
    document.getElementById('summary-stock-reduced').textContent = stockReduced.toLocaleString();
}

function getAdjustmentType(reason) {
    const reduceReasons = ['spoilage', 'shrinkage', 'consumption'];
    return reduceReasons.includes(reason) ? 'reduce' : 'manual';
}

async function handleFormSubmit(e) {
    e.preventDefault();
    
    const formData = new FormData(adjustmentForm);
    const formObject = Object.fromEntries(formData.entries());
    
    // Validate form
    if (!formObject.reason) {
        reasonError.textContent = 'Please select a reason for adjustment';
        reasonError.classList.remove('hidden');
        return;
    }
    
    // Get valid items (those with both product_id and quantity)
    const validItems = productItems.filter(item => 
        item.product_id && item.quantity && parseInt(item.quantity) > 0
    );
    
    if (validItems.length === 0) {
        showNotification('Please add at least one valid product to adjust', 'error');
        return;
    }
    
    // Validate product items more thoroughly
    for (let item of validItems) {
        const quantity = parseInt(item.quantity);
        
        if (quantity <= 0) {
            showNotification(`Quantity for ${item.product_name} must be greater than 0`, 'error');
            return;
        }
        
        const adjustmentType = getAdjustmentType(formObject.reason);
        if (adjustmentType === 'reduce' && quantity > parseInt(item.current_stock)) {
            showNotification(`Cannot reduce ${item.product_name} by ${quantity} - only ${item.current_stock} available`, 'error');
            return;
        }
    }
    
    // Show loading state
    const loadingOverlay = modal.querySelector('#modal-loading');
    loadingOverlay.classList.remove('hidden');
    
    try {
        const adjustmentData = {
            warehouse_id: currentUser.warehouse_id,
            adjusted_by: currentUser.user_id,
            reason: formObject.reason,
            items: validItems.map(item => ({
                product_id: item.product_id,
                quantity: parseInt(item.quantity),
                product_name: item.product_name,
                current_stock: item.current_stock
            }))
        };
        
        const response = await StockAdjustmentApiService.insertStockAdjustment(adjustmentData);
        
        if (response.status === 'success') {
            showNotification('Stock adjustment applied successfully!', 'success');
            closeModal();
            initializeStockAdjustments();
        } else {
            showNotification(response.message || 'Failed to apply adjustment', 'error');
        }
    } catch (error) {
        console.error('Error applying adjustment:', error);
        showNotification('Error applying adjustment: ' + (error.response?.data?.message || error.message), 'error');
    } finally {
        loadingOverlay.classList.add('hidden');
    }
}

// Event listeners
modalCloseButtons.forEach(btn => {
    btn.addEventListener('click', closeModal);
});

addProductBtn.addEventListener('click', addProductItem);

adjustmentForm.addEventListener('submit', handleFormSubmit);

// Update summary when reason changes
adjustmentForm.querySelector('[name="reason"]').addEventListener('change', updateSummary);

modal.addEventListener('click', (e) => {
    if (e.target === modal) closeModal();
});

// Simple notification function
export function showNotification(message, type = 'info') {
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