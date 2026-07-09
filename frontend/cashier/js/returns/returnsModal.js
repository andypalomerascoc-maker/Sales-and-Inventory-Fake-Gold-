// returnsModal.js
import ReturnsApiService from './returnsApiService.js';
import AuthService from '../../../login/api/authService.js';
import { showNotification } from './returnsUtils.js';
import { initializeReturns } from './returnsUtils.js';

const modal = document.createElement('div');
modal.id = 'process-return-modal';
modal.className = 'fixed inset-0 bg-black/50 backdrop-blur-sm flex items-center justify-center z-50 hidden p-4';
modal.innerHTML = `
    <div class="bg-gray-800/95 backdrop-blur-xl rounded-3xl w-full max-w-6xl max-h-[95vh] overflow-hidden shadow-2xl shadow-black/50 border border-gray-600/30">
        <!-- Modal Header -->
        <div class="relative bg-gradient-to-r from-gray-700 via-gray-800 to-gray-900 px-8 py-6 border-b border-gray-600">
            <div class="absolute inset-0 bg-[url('data:image/svg+xml,%3Csvg width="60" height="60" viewBox="0 0 60 60" xmlns="http://www.w3.org/2000/svg"%3E%3Cg fill="none" fill-rule="evenodd"%3E%3Cg fill="%23ffffff" fill-opacity="0.05"%3E%3Ccircle cx="7" cy="7" r="7"/%3E%3C/g%3E%3C/g%3E%3C/svg%3E')]"></div>
            
            <div class="relative flex justify-between items-center">
                <div class="flex items-center gap-4">
                    <div class="w-12 h-12 bg-blue-500/20 backdrop-blur-sm rounded-2xl flex items-center justify-center border border-blue-400/30">
                        <i class="fas fa-undo text-blue-400 text-xl"></i>
                    </div>
                    <div>
                        <h3 class="text-2xl font-bold text-white mb-1">Process Return</h3>
                        <p class="text-gray-300 text-sm">Process product returns and refunds</p>
                    </div>
                </div>
                <button class="modal-close w-10 h-10 bg-white/10 hover:bg-white/20 backdrop-blur-sm rounded-xl flex items-center justify-center text-gray-300 hover:text-white transition-all duration-200 hover:scale-105 border border-white/10">
                    <i class="fas fa-times text-lg"></i>
                </button>
            </div>
        </div>
        
        <!-- Modal Content -->
        <div class="overflow-y-auto max-h-[calc(95vh-120px)] bg-gray-800">
            <!-- Step 1: Receipt Search -->
            <div id="step-receipt-search" class="p-8">
                <div class="bg-gray-700/80 backdrop-blur-sm rounded-2xl p-6 border border-gray-600/50 shadow-lg">
                    <h4 class="text-lg font-bold text-white mb-4 flex items-center gap-2">
                        <i class="fas fa-receipt text-blue-400"></i>
                        Find Receipt for Return
                    </h4>
                    
                    <div class="space-y-4">
                        <div>
                            <label class="block text-sm font-semibold text-gray-300 mb-2">Receipt Number</label>
                            <div class="flex gap-3">
                                <input type="text" id="receipt-number-input" placeholder="Enter receipt number..." 
                                    class="flex-1 px-4 py-3 bg-gray-600 border border-gray-500 rounded-xl focus:ring-4 focus:ring-blue-500/20 focus:border-blue-400 transition-all duration-200 placeholder-gray-400 text-white">
                                <button id="find-receipt-btn" class="px-6 py-3 bg-gradient-to-r from-blue-500 to-blue-600 hover:from-blue-600 hover:to-blue-700 text-white font-bold rounded-xl transition-all duration-300 flex items-center gap-2 shadow-lg shadow-blue-500/25">
                                    <i class="fas fa-search"></i>
                                    Find Receipt
                                </button>
                            </div>
                            <p class="text-sm text-gray-400 mt-2">Enter the receipt number to find the original sale for return processing.</p>
                        </div>
                    </div>
                </div>
                
                <!-- Receipt Search Results -->
                <div id="receipt-results" class="hidden mt-6">
                    <!-- Will be populated by JavaScript -->
                </div>
            </div>
            
            <!-- Step 2: Select Return Items -->
            <div id="step-select-items" class="p-8 hidden">
                <div class="bg-gray-700/80 backdrop-blur-sm rounded-2xl p-6 border border-gray-600/50 shadow-lg">
                    <div class="flex justify-between items-center mb-4">
                        <h4 class="text-lg font-bold text-white flex items-center gap-2">
                            <i class="fas fa-list text-blue-400"></i>
                            Select Items to Return
                        </h4>
                        <button id="back-to-search" class="px-4 py-2 bg-gray-600 hover:bg-gray-500 text-gray-300 hover:text-white rounded-lg font-medium transition-all duration-200 border border-gray-500">
                            <i class="fas fa-arrow-left mr-2"></i>Back
                        </button>
                    </div>
                    
                    <!-- Original Sale Info -->
                    <div id="original-sale-info" class="bg-gray-600/50 border border-gray-500/50 rounded-xl p-4 mb-6">
                        <!-- Will be populated by JavaScript -->
                    </div>

                    <!-- Return Details Section -->
                    <div class="my-6">
                        <h4 class="text-lg font-bold text-white mb-4 flex items-center gap-2">
                            <i class="fas fa-clipboard-list text-purple-400"></i>
                            Return Details
                        </h4>
                        
                        <!-- Reason for Return -->
                        <div class="mb-4">
                            <label class="block text-sm font-medium text-gray-300 mb-2">
                                Reason for Return *
                            </label>
                            <textarea id="return-reason" rows="4" placeholder="Enter the reason for this return..." 
                                class="w-full px-4 py-3 bg-gray-600 border border-gray-500 rounded-xl focus:ring-2 focus:ring-blue-500/50 focus:border-blue-400 transition-all duration-200 placeholder-gray-400 text-white resize-none" 
                                required></textarea>
                        </div>
                    </div>
                    
                    <!-- Return Items Selection -->
                    <div class="space-y-4">
                        <div class="overflow-x-auto bg-gray-700/50 rounded-xl border border-gray-600/50">
                            <table class="w-full text-sm">
                                <thead class="bg-gray-700/70">
                                    <tr class="border-b border-gray-600">
                                        <th class="text-left py-3 px-4 font-semibold text-gray-300">Select</th>
                                        <th class="text-left py-3 px-4 font-semibold text-gray-300">Product</th>
                                        <th class="text-center py-3 px-4 font-semibold text-gray-300">Original Qty</th>
                                        <th class="text-center py-3 px-4 font-semibold text-gray-300">Returned</th>
                                        <th class="text-center py-3 px-4 font-semibold text-gray-300">Returnable</th>
                                        <th class="text-center py-3 px-4 font-semibold text-gray-300">Return Qty</th>
                                        <th class="text-right py-3 px-4 font-semibold text-gray-300">Unit Price</th>
                                        <th class="text-center py-3 px-4 font-semibold text-gray-300">Stock Action</th>
                                        <th class="text-right py-3 px-4 font-semibold text-gray-300">Total</th>
                                    </tr>
                                </thead>
                                <tbody id="return-items-table">
                                    <!-- Will be populated by JavaScript -->
                                </tbody>
                            </table>
                        </div>
                        
                        <!-- Return Summary -->
                        <div class="bg-gray-700/50 border border-gray-600/50 rounded-xl p-4 mt-6">
                            <div class="flex justify-between items-center">
                                <div>
                                    <p class="text-sm font-semibold text-gray-300">Return Summary</p>
                                    <p class="text-xs text-gray-400">Selected items for return</p>
                                </div>
                                <div class="text-right">
                                    <p class="text-lg font-bold text-blue-400" id="return-total">₱0.00</p>
                                    <p class="text-sm text-gray-400" id="return-items-count">0 items</p>
                                </div>
                            </div>
                        </div>
                      
                        <!-- Action Buttons -->
                        <div class="flex justify-end gap-4 pt-4">
                            <button class="modal-close px-6 py-3 bg-gray-600 hover:bg-gray-500 text-gray-300 hover:text-white font-semibold rounded-xl transition-all duration-200 border border-gray-500">
                                Cancel
                            </button>
                            <button id="process-return-final" class="px-8 py-3 bg-gradient-to-r from-blue-500 to-blue-600 hover:from-blue-600 hover:to-blue-700 text-white font-bold rounded-xl shadow-lg shadow-blue-500/25 hover:shadow-blue-500/40 transition-all duration-300 disabled:opacity-50 disabled:cursor-not-allowed disabled:shadow-none" disabled>
                                <i class="fas fa-check mr-2"></i>Process Return
                            </button>
                        </div>
                    </div>
                </div>
            </div>
            
            <!-- Loading Overlay -->
            <div id="modal-loading" class="hidden absolute inset-0 bg-gray-800/90 backdrop-blur-sm flex items-center justify-center z-10">
                <div class="text-center">
                    <div class="w-16 h-16 bg-gradient-to-br from-blue-400 to-blue-600 rounded-2xl flex items-center justify-center mx-auto mb-4 animate-pulse shadow-lg shadow-blue-500/25">
                        <i class="fas fa-spinner animate-spin text-white text-xl"></i>
                    </div>
                    <p class="text-gray-300 font-semibold">Processing...</p>
                </div>
            </div>
        </div>
    </div>
`;


document.body.appendChild(modal);

// Modal elements - Fixed element selection
const elements = {
    modal: modal,
    receiptNumberInput: modal.querySelector('#receipt-number-input'),
    findReceiptBtn: modal.querySelector('#find-receipt-btn'),
    receiptResults: modal.querySelector('#receipt-results'),
    stepReceiptSearch: modal.querySelector('#step-receipt-search'),
    stepSelectItems: modal.querySelector('#step-select-items'),
    backToSearchBtn: modal.querySelector('#back-to-search'),
    originalSaleInfo: modal.querySelector('#original-sale-info'),
    returnItemsTable: modal.querySelector('#return-items-table'),
    returnTotal: modal.querySelector('#return-total'),
    returnItemsCount: modal.querySelector('#return-items-count'),
    processReturnFinal: modal.querySelector('#process-return-final'),
    modalLoading: modal.querySelector('#modal-loading'),
    returnReason: modal.querySelector('#return-reason'),
    returnNotes: modal.querySelector('#return-notes'),
    modalCloseButtons: modal.querySelectorAll('.modal-close')
};

// Modal state
let currentReceipt = null;
let currentSale = null;
let selectedItems = [];

// Utility functions
function formatCurrency(amount) {
    return new Intl.NumberFormat('en-PH', {
        style: 'currency',
        currency: 'PHP'
    }).format(amount || 0);
}

function formatDate(dateString) {
    return new Date(dateString).toLocaleDateString('en-PH', {
        year: 'numeric',
        month: 'short',
        day: 'numeric',
        hour: '2-digit',
        minute: '2-digit'
    });
}

async function getCurrentUserId() {
    try {
        const user = await AuthService.getCurrentUser();
        return user ? user.user_id : null;
    } catch (error) {
        console.error('Error getting current user:', error);
        return null;
    }
}

// Modal functions
export function openProcessReturnModal() {
    elements.modal.classList.remove('hidden');
    document.body.style.overflow = 'hidden';
    
    resetModalState();
    showStep('receipt-search');
    
    // Focus on receipt input after modal opens
    setTimeout(() => {
        if (elements.receiptNumberInput) {
            elements.receiptNumberInput.focus();
        }
    }, 300);
}

function closeModal() {
    elements.modal.classList.add('hidden');
    document.body.style.overflow = 'auto';
    resetModalState();
}


function resetModalState() {
    currentReceipt = null;
    currentSale = null;
    selectedItems = [];
    
    if (elements.receiptNumberInput) elements.receiptNumberInput.value = '';
    if (elements.receiptResults) elements.receiptResults.classList.add('hidden');
    if (elements.returnReason) elements.returnReason.value = '';
    // Removed returnNotes reference
    
    updateReturnSummary();
}

function showStep(step) {
    elements.stepReceiptSearch.classList.add('hidden');
    elements.stepSelectItems.classList.add('hidden');
    
    if (step === 'receipt-search') {
        elements.stepReceiptSearch.classList.remove('hidden');
    } else if (step === 'select-items') {
        elements.stepSelectItems.classList.remove('hidden');
    }
}

function showModalLoading(show) {
    if (show) {
        elements.modalLoading.classList.remove('hidden');
    } else {
        elements.modalLoading.classList.add('hidden');
    }
}

// Receipt search functions
async function findReceiptByNumber() {
    const receiptNumber = elements.receiptNumberInput?.value?.trim();
    
    if (!receiptNumber) {
        showNotification('Please enter a receipt number', 'error');
        return;
    }
    
    try {
        showModalLoading(true);
        
        console.log('Searching for receipt:', receiptNumber); // Debug log
        
        const response = await ReturnsApiService.getReceiptByNumber(receiptNumber);
        
        console.log('Receipt search response:', response); // Debug log
        
        if (response.status === 'success') {
            currentReceipt = response.data.receipt_info;
            displayReceiptResults(response.data);
        } else {
            showNotification(response.message || 'Receipt not found', 'error');
            elements.receiptResults.classList.add('hidden');
        }
    } catch (error) {
        console.error('Error finding receipt:', error);
        showNotification('Error searching for receipt: ' + (error.message || 'Unknown error'), 'error');
        elements.receiptResults.classList.add('hidden');
    } finally {
        showModalLoading(false);
    }
}

function displayReceiptResults(receiptData) {
    const receipt = receiptData.receipt_info;
    const items = receiptData.original_items;
    
    elements.receiptResults.innerHTML = `
        <div class="bg-gray-700/80 backdrop-blur-sm rounded-2xl p-6 border border-gray-600/50 shadow-lg">
            <h4 class="text-lg font-bold text-white mb-4 flex items-center gap-2">
                <i class="fas fa-check-circle text-green-400"></i>
                Receipt Found
            </h4>
            
            <div class="grid grid-cols-1 lg:grid-cols-2 gap-6 mb-6">
                <!-- Receipt Information -->
                <div class="bg-gray-600/50 rounded-xl p-4 border border-gray-500/30">
                    <h5 class="font-semibold text-white mb-3">Receipt Information</h5>
                    <div class="space-y-2 text-sm">
                        <div class="flex justify-between">
                            <span class="text-gray-400">Receipt:</span>
                            <span class="font-medium text-white">${receipt.receipt_number}</span>
                        </div>
                        <div class="flex justify-between">
                            <span class="text-gray-400">Sale Code:</span>
                            <span class="font-medium text-white">${receipt.sale_code}</span>
                        </div>
                        <div class="flex justify-between">
                            <span class="text-gray-400">Date:</span>
                            <span class="text-gray-300">${formatDate(receipt.receipt_date)}</span>
                        </div>
                        <div class="flex justify-between">
                            <span class="text-gray-400">Amount:</span>
                            <span class="font-bold text-green-400">${formatCurrency(receipt.receipt_amount)}</span>
                        </div>
                    </div>
                </div>
                
                <!-- Store Information -->
                <div class="bg-gray-600/50 rounded-xl p-4 border border-gray-500/30">
                    <h5 class="font-semibold text-white mb-3">Store Information</h5>
                    <div class="space-y-2 text-sm">
                        <div class="flex justify-between">
                            <span class="text-gray-400">Store:</span>
                            <span class="font-medium text-white">${receipt.store_name}</span>
                        </div>
                        <div class="flex justify-between">
                            <span class="text-gray-400">Counter:</span>
                            <span class="text-gray-300">${receipt.counter_name}</span>
                        </div>
                        <div class="flex justify-between">
                            <span class="text-gray-400">Cashier:</span>
                            <span class="text-gray-300">${receipt.sold_by}</span>
                        </div>
                        <div class="flex justify-between">
                            <span class="text-gray-400">Items:</span>
                            <span class="font-medium text-white">${items.length}</span>
                        </div>
                    </div>
                </div>
            </div>
            
            <div class="flex justify-end gap-4">
                <button id="cancel-receipt" class="px-4 py-2 bg-gray-600 hover:bg-gray-500 text-gray-300 hover:text-white rounded-lg font-medium transition-all duration-200 border border-gray-500">
                    Search Another
                </button>
                <button id="proceed-to-items" class="px-6 py-3 bg-gradient-to-r from-green-500 to-green-600 hover:from-green-600 hover:to-green-700 text-white font-bold rounded-xl shadow-lg shadow-green-500/25 hover:shadow-green-500/40 transition-all duration-300">
                    <i class="fas fa-arrow-right mr-2"></i>Select Items to Return
                </button>
            </div>
        </div>
    `;
    
    elements.receiptResults.classList.remove('hidden');
    
    // Add event listeners for new buttons
    const cancelReceiptBtn = modal.querySelector('#cancel-receipt');
    const proceedToItemsBtn = modal.querySelector('#proceed-to-items');
    
    if (cancelReceiptBtn) {
        cancelReceiptBtn.addEventListener('click', () => {
            elements.receiptResults.classList.add('hidden');
            currentReceipt = null;
        });
    }
    
    if (proceedToItemsBtn) {
        proceedToItemsBtn.addEventListener('click', () => {
            proceedToItemSelection(receiptData);
        });
    }
}

async function proceedToItemSelection(receiptData) {
    try {
        showModalLoading(true);
        
        const response = await ReturnsApiService.getOriginalSaleForReturn(
            receiptData.receipt_info.sale_id, 
            null, 
            receiptData.receipt_info.receipt_number
        );
        
        if (response.status === 'success') {
            currentSale = response.data.sale_header;
            
            displayOriginalSaleInfo(response.data.sale_header);
            displayReturnableItems(response.data.returnable_items);
            
            showStep('select-items');
        } else {
            showNotification(response.message || 'Error loading sale items', 'error');
        }
    } catch (error) {
        console.error('Error loading sale items:', error);
        showNotification('Error loading sale items', 'error');
    } finally {
        showModalLoading(false);
    }
}

function displayOriginalSaleInfo(saleHeader) {
    elements.originalSaleInfo.innerHTML = `
        <div class="flex items-start">
            <i class="fas fa-info-circle text-blue-400 mt-1 mr-3"></i>
            <div class="flex-1">
                <h5 class="font-semibold text-white mb-2">Original Sale Information</h5>
                <div class="grid grid-cols-2 lg:grid-cols-4 gap-4 text-sm">
                    <div>
                        <span class="text-gray-400 font-medium">Sale Code:</span><br>
                        <span class="text-white">${saleHeader.sale_code}</span>
                    </div>
                    <div>
                        <span class="text-gray-400 font-medium">Date:</span><br>
                        <span class="text-gray-300">${formatDate(saleHeader.sale_date)}</span>
                    </div>
                    <div>
                        <span class="text-gray-400 font-medium">Items:</span><br>
                        <span class="text-white">${saleHeader.total_items}</span>
                    </div>
                    <div>
                        <span class="text-gray-400 font-medium">Amount:</span><br>
                        <span class="text-white font-bold">${formatCurrency(saleHeader.total_amount)}</span>
                    </div>
                </div>
            </div>
        </div>
    `;
}

function displayReturnableItems(returnableItems) {
    elements.returnItemsTable.innerHTML = '';
    selectedItems = [];
    
    returnableItems.forEach((item, index) => {
        const row = document.createElement('tr');
        row.className = 'border-b border-gray-600 hover:bg-gray-600/30 transition-colors duration-200';
        row.innerHTML = `
            <td class="py-3 px-4">
                <input type="checkbox" class="item-checkbox w-4 h-4 text-blue-500 bg-gray-600 border-gray-500 rounded focus:ring-blue-500/50 focus:ring-2" 
                       data-index="${index}">
            </td>
            <td class="py-3 px-4">
                <div class="font-medium text-white">${item.product_name}</div>
                <div class="text-xs text-gray-400">${item.brand_name}</div>
                ${item.barcode ? `<div class="text-xs text-gray-500">${item.barcode}</div>` : ''}
            </td>
            <td class="py-3 px-4 text-center">
                <span class="inline-block bg-blue-500/20 text-blue-400 px-2 py-1 rounded-full text-xs font-medium border border-blue-500/30">
                    ${item.original_quantity}
                </span>
            </td>
            <td class="py-3 px-4 text-center">
                <span class="inline-block bg-gray-600/50 text-gray-300 px-2 py-1 rounded-full text-xs border border-gray-500/30">
                    ${item.returned_quantity || 0}
                </span>
            </td>
            <td class="py-3 px-4 text-center">
                <span class="inline-block bg-green-500/20 text-green-400 px-2 py-1 rounded-full text-xs font-medium border border-green-500/30">
                    ${item.returnable_quantity}
                </span>
            </td>
            <td class="py-3 px-4 text-center">
                <input type="number" class="return-qty-input w-16 px-2 py-1 bg-gray-600 border border-gray-500 rounded text-center text-sm text-white focus:ring-2 focus:ring-blue-500/50 focus:border-blue-400" 
                       min="0" max="${item.returnable_quantity}" value="0" 
                       data-index="${index}">
            </td>
            <td class="py-3 px-4 text-right text-gray-300">${formatCurrency(item.unit_price)}</td>
            <td class="py-3 px-4">
                <select class="stock-action w-full px-2 py-1 bg-gray-600 border border-gray-500 rounded text-sm text-white focus:ring-2 focus:ring-blue-500/50 focus:border-blue-400" 
                        data-index="${index}">
                    <option value="restock">Restock</option>
                    <option value="dispose">Dispose</option>
                </select>
            </td>
            <td class="py-3 px-4 text-right">
                <span class="item-total font-medium text-white">₱0.00</span>
            </td>
        `;
        
        elements.returnItemsTable.appendChild(row);
        
        selectedItems.push({
            ...item,
            selected: false,
            returnQuantity: 0,
            returnTotal: 0,
            stock_action: 'restock'
        });
    });
    
    setupItemEventListeners();
    updateReturnSummary();
}

function setupItemEventListeners() {
    // Item checkbox change
    elements.returnItemsTable.querySelectorAll('.item-checkbox').forEach(checkbox => {
        checkbox.addEventListener('change', handleItemSelection);
    });
    
    // Quantity change
    elements.returnItemsTable.querySelectorAll('.return-qty-input').forEach(input => {
        input.addEventListener('change', handleQuantityChange);
    });
    
    // Stock action change
    elements.returnItemsTable.querySelectorAll('.stock-action').forEach(select => {
        select.addEventListener('change', handleStockActionChange);
    });
}

function handleItemSelection(event) {
    const index = parseInt(event.target.dataset.index);
    const checkbox = event.target;
    const qtyInput = elements.returnItemsTable.querySelector(`.return-qty-input[data-index="${index}"]`);
    
    selectedItems[index].selected = checkbox.checked;
    
    if (checkbox.checked && selectedItems[index].returnQuantity === 0) {
        qtyInput.value = Math.min(1, selectedItems[index].returnable_quantity);
        selectedItems[index].returnQuantity = parseInt(qtyInput.value);
    } else if (!checkbox.checked) {
        qtyInput.value = 0;
        selectedItems[index].returnQuantity = 0;
    }
    
    updateItemTotal(index);
    updateReturnSummary();
}

function handleQuantityChange(event) {
    const index = parseInt(event.target.dataset.index);
    const qtyInput = event.target;
    const checkbox = elements.returnItemsTable.querySelector(`.item-checkbox[data-index="${index}"]`);
    
    const quantity = parseInt(qtyInput.value) || 0;
    const maxQuantity = selectedItems[index].returnable_quantity;
    
    if (quantity > maxQuantity) {
        qtyInput.value = maxQuantity;
        selectedItems[index].returnQuantity = maxQuantity;
    } else {
        selectedItems[index].returnQuantity = quantity;
    }
    
    checkbox.checked = selectedItems[index].returnQuantity > 0;
    selectedItems[index].selected = checkbox.checked;
    
    updateItemTotal(index);
    updateReturnSummary();
}

function handleStockActionChange(event) {
    const index = parseInt(event.target.dataset.index);
    selectedItems[index].stock_action = event.target.value;
}

function updateItemTotal(index) {
    const item = selectedItems[index];
    const total = item.returnQuantity * item.unit_price;
    item.returnTotal = total;
    
    const totalSpan = elements.returnItemsTable.querySelector(`tr:nth-child(${index + 1}) .item-total`);
    if (totalSpan) {
        totalSpan.textContent = formatCurrency(total);
    }
}

function updateReturnSummary() {
    const selectedReturnItems = selectedItems.filter(item => item.selected && item.returnQuantity > 0);
    const totalItems = selectedReturnItems.reduce((sum, item) => sum + item.returnQuantity, 0);
    const totalAmount = selectedReturnItems.reduce((sum, item) => sum + item.returnTotal, 0);
    
    elements.returnTotal.textContent = formatCurrency(totalAmount);
    elements.returnItemsCount.textContent = `${totalItems} items`;
    elements.processReturnFinal.disabled = selectedReturnItems.length === 0;
}

// Initialize event listeners when modal is created
async function processReturnFinal() {
    const selectedReturnItems = selectedItems.filter(item => item.selected && item.returnQuantity > 0);
    
    if (selectedReturnItems.length === 0) {
        showNotification('Please select items to return', 'error');
        return;
    }
    
    // Validate reason (changed from dropdown to textarea)
    const returnReason = elements.returnReason?.value?.trim();
    if (!returnReason) {
        showNotification('Please enter a reason for the return', 'error');
        return;
    }
    
    // Get user confirmation
    const totalAmount = selectedReturnItems.reduce((sum, item) => sum + item.returnTotal, 0);
    const confirmMessage = `Process return for ${selectedReturnItems.length} items worth ${formatCurrency(totalAmount)}?`;
    
    if (!confirm(confirmMessage)) {
        return;
    }
    
    try {
        showModalLoading(true);
        
        const currentUser = await AuthService.getCurrentUser(); 
        const stores = await ReturnsApiService.getStoreId();
         console.log("User")
        
        if (!currentUser) {
            showNotification('Unable to get required information for processing return', 'error');
            return;
        }
        
        // Prepare return data (removed notes concatenation)
        const returnData = {
            original_sale_id: currentSale.sale_id,
            receipt_id: currentReceipt.receipt_id,
            location_id: stores.data.location_id,
            counter_id: currentSale.counter_id,
            user_id: currentUser.user_id,
            reason: returnReason, // Now just the textarea value
            items: selectedReturnItems.map(item => ({
                product_id: item.product_id,
                sale_item_id: item.sale_item_id,
                quantity: item.returnQuantity,
                unit_price: item.unit_price,
                stock_action: item.stock_action
            }))
        };
        
        const response = await ReturnsApiService.createSalesReturn(returnData);
        
        if (response.status === 'success') {
            showNotification('Return processed successfully!', 'success');
            closeModal();
            initializeReturns();
        } else {
            showNotification(response.message || 'Failed to process return', 'error');
        }
    } catch (error) {
        console.error('Error processing return:', error);
        showNotification('Error processing return: ' + (error.message || 'Unknown error'), 'error');
    } finally {
        showModalLoading(false);
    }
}

function initializeEventListeners() {
    // Find receipt button click
    if (elements.findReceiptBtn) {
        elements.findReceiptBtn.addEventListener('click', (e) => {
            e.preventDefault();
            e.stopPropagation();
            console.log('Find receipt button clicked'); // Debug log
            findReceiptByNumber();
        });
    }

    // Enter key on receipt input
    if (elements.receiptNumberInput) {
        elements.receiptNumberInput.addEventListener('keypress', (e) => {
            if (e.key === 'Enter') {
                e.preventDefault();
                findReceiptByNumber();
            }
        });
    }

    // Back to search button
    if (elements.backToSearchBtn) {
        elements.backToSearchBtn.addEventListener('click', () => {
            showStep('receipt-search');
            resetModalState();
        });
    }

    // Process return final button
    if (elements.processReturnFinal) {
        elements.processReturnFinal.addEventListener('click', (e) => {
            e.preventDefault();
            processReturnFinal();
        });
    }

    // Modal close buttons
    elements.modalCloseButtons.forEach(btn => {
        btn.addEventListener('click', (e) => {
            e.preventDefault();
            closeModal();
        });
    });

    // Close modal when clicking outside
    elements.modal.addEventListener('click', (e) => {
        if (e.target === elements.modal) {
            closeModal();
        }
    });

    // Escape key to close modal
    document.addEventListener('keydown', (e) => {
        if (e.key === 'Escape' && !elements.modal.classList.contains('hidden')) {
            closeModal();
        }
    });
}

// Initialize the event listeners
initializeEventListeners();