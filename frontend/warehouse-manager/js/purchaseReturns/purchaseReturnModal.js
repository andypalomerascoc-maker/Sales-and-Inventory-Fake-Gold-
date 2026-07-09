// purchaseReturnModal.js
import PurchaseReturnsApiService from '../../api/purchaseReturnsApiService.js';
import AuthService from '../../../login/api/authService.js';
import { initializePurchaseReturns } from './purchaseReturnsUtils.js';

let currentStep = 1;
let selectedReceipt = null;
let returnItems = [];
let allLocations = [];
let searchResults = [];

const userDetail = await AuthService.getCurrentUser();

const modal = document.createElement('div');
modal.className = 'fixed inset-0 bg-black/50 backdrop-blur-sm flex items-center justify-center z-50 hidden p-4 animate-in fade-in duration-300';
modal.innerHTML = `
    <div class="relative bg-white/95 backdrop-blur-xl rounded-3xl w-full max-w-7xl max-h-[95vh] overflow-hidden shadow-2xl shadow-black/20 border border-white/20 animate-in zoom-in-95 slide-in-from-bottom-4 duration-500">
        <!-- Modal Header -->
        <div class="relative bg-gradient-to-r from-red-500 via-red-600 to-pink-600 px-8 py-6">
            <!-- Background Pattern -->
            <div class="absolute inset-0 bg-[url('data:image/svg+xml,%3Csvg width="60" height="60" viewBox="0 0 60 60" xmlns="http://www.w3.org/2000/svg"%3E%3Cg fill="none" fill-rule="evenodd"%3E%3Cg fill="%23ffffff" fill-opacity="0.1"%3E%3Ccircle cx="7" cy="7" r="7"/%3E%3C/g%3E%3C/g%3E%3C/svg%3E')] opacity-30"></div>
            
            <div class="relative flex justify-between items-center">
                <div class="flex items-center gap-4">
                    <div class="w-12 h-12 bg-white/20 backdrop-blur-sm rounded-2xl flex items-center justify-center">
                        <i class="fas fa-undo text-white text-xl"></i>
                    </div>
                    <div>
                        <h3 class="text-2xl font-bold text-white mb-1">Purchase Return</h3>
                        <p class="text-red-100 text-sm">Return products to supplier from original receipt</p>
                    </div>
                </div>
                <button class="return-modal-close w-10 h-10 bg-white/20 hover:bg-white/30 backdrop-blur-sm rounded-xl flex items-center justify-center text-white hover:text-white transition-all duration-200 hover:scale-105">
                    <i class="fas fa-times text-lg"></i>
                </button>
            </div>

            <!-- Step Indicator -->
            <div class="relative mt-6">
                <div class="flex items-center justify-center space-x-4">
                    <div class="return-step-indicator flex items-center" data-step="1">
                        <div class="w-8 h-8 rounded-full bg-white/20 flex items-center justify-center text-white font-bold text-sm">
                            <i class="fas fa-search"></i>
                        </div>
                        <span class="ml-2 text-white/80 font-medium">Find Receipt</span>
                    </div>
                    <div class="w-8 h-0.5 bg-white/30"></div>
                    <div class="return-step-indicator flex items-center" data-step="2">
                        <div class="w-8 h-8 rounded-full bg-white/20 flex items-center justify-center text-white font-bold text-sm">
                            <i class="fas fa-boxes"></i>
                        </div>
                        <span class="ml-2 text-white/80 font-medium">Select Products</span>
                    </div>
                </div>
            </div>
        </div>
        
        <!-- Modal Content -->
       <div class="overflow-y-auto bg-slate-50/50" style="max-height: calc(95vh - 180px">
            <!-- Step 1: Find Receipt -->
            <div id="return-step-1" class="step-content p-8 mb-20">
                <div class="text-center mb-8">
                    <h4 class="text-2xl font-bold text-gray-900 mb-2">Find Supplier Receipt</h4>
                    <p class="text-gray-600">Search for the original receipt to create a return</p>
                </div>
                
                <!-- Search Form -->
                <div class="max-w-4xl mx-auto bg-white rounded-2xl shadow-lg p-8 mb-8">
                    <div class="grid gap-6">
                        <div>
                            <label class="block text-sm font-semibold text-gray-700 mb-3">
                                <i class="fas fa-receipt text-red-500 mr-2"></i>
                                Receipt Number
                            </label>
                            <input type="text" id="receipt-search" placeholder="Enter receipt number..." class="w-full px-4 py-3 bg-gray-50 border border-gray-200 rounded-xl focus:ring-2 focus:ring-red-500 focus:border-red-500 transition-all duration-300">
                        </div>
                    </div>
                    
                    <div class="flex justify-center mt-6">
                        <button id="search-receipts-btn" class="bg-gradient-to-r from-red-500 to-red-600 hover:from-red-600 hover:to-red-700 text-white px-8 py-3 rounded-xl font-semibold shadow-lg transition-all duration-300 hover:scale-105 flex items-center space-x-2">
                            <i class="fas fa-search"></i>
                            <span>Search Receipts</span>
                        </button>
                    </div>
                </div>
                
                <!-- Search Results -->
                <div id="receipt-results" class="max-w-6xl mx-auto bg-white rounded-2xl shadow-lg overflow-hidden hidden">
                    <div class="bg-gradient-to-r from-gray-50 to-gray-100 px-6 py-4 border-b">
                        <h5 class="text-lg font-bold text-gray-900">Search Results</h5>
                    </div>
                    <div class="overflow-x-auto">
                        <table class="w-full">
                            <thead class="bg-gray-50">
                                <tr>
                                    <th class="px-6 py-4 text-left text-sm font-semibold text-gray-700">Receipt #</th>
                                    <th class="px-6 py-4 text-left text-sm font-semibold text-gray-700">Supplier</th>
                                    <th class="px-6 py-4 text-left text-sm font-semibold text-gray-700">Date</th>
                                    <th class="px-6 py-4 text-left text-sm font-semibold text-gray-700">Total Amount</th>
                                    <th class="px-6 py-4 text-left text-sm font-semibold text-gray-700">Available for Return</th>
                                    <th class="px-6 py-4 text-center text-sm font-semibold text-gray-700">Action</th>
                                </tr>
                            </thead>
                            <tbody id="receipt-results-body" class="divide-y divide-gray-100">
                                <!-- Results will be populated here -->
                            </tbody>
                        </table>
                    </div>
                </div>
            </div>

            <!-- Step 2: Select Products to Return -->
            <div id="return-step-2" class="step-content p-8 hidden mb-20">
                <div class="mb-8">
                    <div class="flex items-center justify-between mb-4">
                        <div>
                            <h4 class="text-2xl font-bold text-gray-900 mb-2">Select Products to Return</h4>
                            <p class="text-gray-600">Choose quantities and provide return reasons</p>
                        </div>
                    </div>
                    
                    <!-- Receipt Info Banner -->
                    <div class="bg-gradient-to-r from-red-50 to-pink-50 rounded-xl p-4 mb-6 border border-red-200">
                        <div class="flex items-center gap-3">
                            <div class="w-10 h-10 bg-red-500 rounded-lg flex items-center justify-center">
                                <i class="fas fa-info-circle text-white"></i>
                            </div>
                            <div>
                                <p class="font-semibold text-red-800">Returning Products From:</p>
                                <p class="text-sm text-red-600">
                                    <i class="fas fa-receipt mr-1"></i>
                                    <span id="selected-receipt-number">Receipt #</span>
                                    <i class="fas fa-truck ml-3 mr-1"></i>
                                    <span id="selected-supplier-name">Supplier</span>
                                    <i class="fas fa-calendar ml-3 mr-1"></i>
                                    <span id="selected-receipt-date">Date</span>
                                </p>
                            </div>
                        </div>
                    </div>
                </div>

                <div class="bg-white rounded-2xl shadow-lg overflow-hidden">
                    <div class="overflow-x-auto">
                        <table id="return-products-table" class="w-full">
                            <thead class="bg-gradient-to-r from-red-50 to-pink-50">
                                <tr>
                                    <th class="px-6 py-4 text-left text-sm font-semibold text-gray-700 uppercase tracking-wider">Product</th>
                                    <th class="px-6 py-4 text-center text-sm font-semibold text-gray-700 uppercase tracking-wider">Original Qty</th>
                                    <th class="px-6 py-4 text-center text-sm font-semibold text-gray-700 uppercase tracking-wider">Already Returned</th>
                                    <th class="px-6 py-4 text-center text-sm font-semibold text-gray-700 uppercase tracking-wider">Available</th>
                                    <th class="px-6 py-4 text-center text-sm font-semibold text-gray-700 uppercase tracking-wider bg-yellow-100">Return Qty</th>
                                    <th class="px-6 py-4 text-right text-sm font-semibold text-gray-700 uppercase tracking-wider">Unit Cost</th>
                                    <th class="px-6 py-4 text-right text-sm font-semibold text-gray-700 uppercase tracking-wider">Return Value</th>
                                </tr>
                            </thead>
                            <tbody id="return-products-body" class="divide-y divide-gray-100">
                                <!-- Products will be populated here -->
                            </tbody>
                        </table>
                    </div>
                </div>

                <!-- Return Reason -->
                <div class="bg-white rounded-2xl shadow-lg p-6 my-6">
                    <label class="block text-sm font-semibold text-gray-700 mb-3">
                        <i class="fas fa-comment-alt text-orange-500 mr-2"></i>
                        Overall Return Reason (Optional)
                    </label>
                    <textarea id="return-reason" rows="3" placeholder="Enter the general reason for this return..." class="w-full px-4 py-3 bg-gray-50 border border-gray-200 rounded-xl focus:ring-2 focus:ring-red-500 focus:border-red-500 transition-all duration-300 resize-none"></textarea>
                </div>

                <!-- Return Summary -->
                <div id="return-summary" class="mt-8 bg-white rounded-2xl p-6 shadow-lg">
                    <h5 class="text-lg font-bold text-gray-900 mb-4">Return Summary</h5>
                    <div class="grid grid-cols-1 md:grid-cols-3 gap-6">
                        <div class="text-center">
                            <div class="w-12 h-12 bg-red-100 rounded-xl flex items-center justify-center mx-auto mb-2">
                                <i class="fas fa-boxes text-red-600"></i>
                            </div>
                            <p class="text-2xl font-bold text-gray-900" id="return-total-items">0</p>
                            <p class="text-sm text-gray-600">Items to Return</p>
                        </div>
                        <div class="text-center">
                            <div class="w-12 h-12 bg-blue-100 rounded-xl flex items-center justify-center mx-auto mb-2">
                                <i class="fas fa-sort-numeric-up text-blue-600"></i>
                            </div>
                            <p class="text-2xl font-bold text-blue-600" id="return-total-quantity">0</p>
                            <p class="text-sm text-gray-600">Total Quantity</p>
                        </div>
                        <div class="text-center">
                            <div class="w-12 h-12 bg-green-100 rounded-xl flex items-center justify-center mx-auto mb-2">
                                <i class="fas fa-coins text-green-600"></i>
                            </div>
                            <p class="text-2xl font-bold text-green-600" id="return-total-value">₱0</p>
                            <p class="text-sm text-gray-600">Total Return Value</p>
                        </div>
                    </div>
                </div>
            </div>
        </div>
        
        <!-- Modal Actions -->
        <div class="px-8 py-6 bg-white border-t border-gray-200 sticky bottom-0 z-10">
            <div class="flex items-center justify-between">
                <div class="flex items-center gap-4">
                    <button id="return-prev-step-btn" class="px-6 py-3 bg-gray-200 hover:bg-gray-300 text-gray-700 font-semibold rounded-xl transition-all duration-200 hidden">
                        <i class="fas fa-chevron-left mr-2"></i>Previous
                    </button>
                </div>
                
                <div class="flex items-center gap-4">
                    <button class="return-modal-close px-6 py-3 bg-slate-200 hover:bg-slate-300 text-slate-700 font-semibold rounded-xl transition-all duration-200">
                        <i class="fas fa-times mr-2"></i>Cancel
                    </button>
                    <button id="return-next-step-btn" class="px-8 py-3 bg-gradient-to-r from-red-500 to-red-600 hover:from-red-600 hover:to-red-700 text-white font-bold rounded-xl shadow-lg transition-all duration-300 opacity-50 hidden" disabled>
                        Next<i class="fas fa-chevron-right ml-2"></i>
                    </button>
                    <button id="create-return-btn" class="px-8 py-3 bg-gradient-to-r from-green-500 to-green-600 hover:from-green-600 hover:to-green-700 text-white font-bold rounded-xl shadow-lg transition-all duration-300 hidden">
                        <i class="fas fa-save mr-2"></i>Create Return
                    </button>
                </div>
            </div>
        </div>
        
        <!-- Loading Overlay -->
        <div id="return-modal-loading" class="hidden absolute inset-0 bg-white/80 backdrop-blur-sm flex items-center justify-center z-10">
            <div class="text-center">
                <div class="w-16 h-16 bg-gradient-to-br from-red-400 to-red-600 rounded-2xl flex items-center justify-center mx-auto mb-4 animate-pulse">
                    <i class="fas fa-spinner animate-spin text-white text-xl"></i>
                </div>
                <p class="text-slate-600 font-semibold">Processing return...</p>
            </div>
        </div>
    </div>
`;
document.body.appendChild(modal);

// Initialize event listeners
initializeModalEventListeners();

function initializeModalEventListeners() {
    const modalCloseButtons = modal.querySelectorAll('.return-modal-close');
    const prevStepBtn = modal.querySelector('#return-prev-step-btn');
    const nextStepBtn = modal.querySelector('#return-next-step-btn');
    const createReturnBtn = modal.querySelector('#create-return-btn');
    const searchBtn = modal.querySelector('#search-receipts-btn');

    modalCloseButtons.forEach(btn => {
        btn.addEventListener('click', closeModal);
    });

    prevStepBtn.addEventListener('click', previousStep);
    nextStepBtn.addEventListener('click', nextStep);
    createReturnBtn.addEventListener('click', createPurchaseReturn);
    searchBtn.addEventListener('click', searchReceipts);

    modal.addEventListener('click', (e) => {
        if (e.target === modal) closeModal();
    });
}

export async function openPurchaseReturnModal() {
    currentStep = 1;
    selectedReceipt = null;
    returnItems = [];
    searchResults = [];
    
    document.body.style.overflow = 'hidden';
    modal.classList.remove('hidden');
    
    updateStepIndicators();
    showStep(1);
    await loadDropdownData();
}

function closeModal() {
    modal.classList.add('hidden');
    document.body.style.overflow = 'auto';
    
    // Reset state
    currentStep = 1;
    selectedReceipt = null;
    returnItems = [];
    searchResults = [];
}

function updateStepIndicators() {
    const indicators = modal.querySelectorAll('.return-step-indicator');
    
    indicators.forEach((indicator, index) => {
        const stepNumber = index + 1;
        const circle = indicator.querySelector('div');
        
        if (stepNumber === currentStep) {
            circle.classList.add('bg-white', 'text-red-600');
            circle.classList.remove('bg-white/20', 'text-white');
        } else if (stepNumber < currentStep) {
            circle.classList.add('bg-green-400', 'text-white');
            circle.classList.remove('bg-white/20', 'bg-white', 'text-red-600');
            circle.innerHTML = '<i class="fas fa-check"></i>';
        } else {
            circle.classList.add('bg-white/20', 'text-white');
            circle.classList.remove('bg-white', 'text-red-600', 'bg-green-400');
        }
    });
}

function showStep(step) {
    // Hide all steps
    modal.querySelectorAll('.step-content').forEach(content => {
        content.classList.add('hidden');
    });
    
    // Show current step
    modal.querySelector(`#return-step-${step}`).classList.remove('hidden');
    
    // Update buttons
    const prevBtn = modal.querySelector('#return-prev-step-btn');
    const nextBtn = modal.querySelector('#return-next-step-btn');
    const createBtn = modal.querySelector('#create-return-btn');
    
    prevBtn.classList.toggle('hidden', step === 1);
    
    if (step === 2) {
        nextBtn.classList.add('hidden');
        createBtn.classList.remove('hidden');
    } else {
        nextBtn.classList.remove('hidden');
        createBtn.classList.add('hidden');
    }
}

function previousStep() {
    if (currentStep > 1) {
        currentStep--;
        updateStepIndicators();
        showStep(currentStep);
    }
}

function nextStep() {
    if (currentStep === 1 && selectedReceipt) {
        currentStep = 2;
        updateStepIndicators();
        showStep(2);
        loadReceiptProducts();
    }
}

async function loadDropdownData() {
    setTimeout(() => {
        modal.querySelector('#receipt-search').focus();
    }, 100);
}


async function searchReceipts() {
    const searchTerm = modal.querySelector('#receipt-search').value.trim();
    
    if (!searchTerm) {
        showNotification('Please enter a receipt number to search', 'warning');
        return;
    }
    
    const loadingOverlay = modal.querySelector('#return-modal-loading');
    loadingOverlay.classList.remove('hidden');
    
    try {
        const searchData = {
            search_term: searchTerm,
            page: 1,
            limit: 50
        };
        
        const response = await PurchaseReturnsApiService.searchSupplierReceipts(searchData);
        
        if (response.status === 'success') {
            searchResults = response.data;
            displaySearchResults();
        } else {
            showNotification('Error searching receipts: ' + response.message, 'error');
        }
    } catch (error) {
        console.error('Error searching receipts:', error);
        showNotification('Error searching receipts', 'error');
    } finally {
        loadingOverlay.classList.add('hidden');
    }
}

function displaySearchResults() {
    const resultsContainer = modal.querySelector('#receipt-results');
    const resultsBody = modal.querySelector('#receipt-results-body');
    
    if (searchResults.length === 0) {
        resultsBody.innerHTML = `
            <tr>
                <td colspan="6" class="px-6 py-8 text-center text-gray-500">
                    No receipts found matching your search criteria
                </td>
            </tr>
        `;
    } else {
        resultsBody.innerHTML = searchResults.map(receipt => {
            const receiveDate = new Date(receipt.receive_date);
            const availableForReturn = parseFloat(receipt.available_for_return || 0);
            
            return `
                <tr class="hover:bg-gray-50">
                    <td class="px-6 py-4">
                        <div class="font-semibold text-gray-900">${receipt.supplier_receipt}</div>
                    </td>
                    <td class="px-6 py-4">
                        <div class="text-sm font-medium text-gray-900">${receipt.supplier_name}</div>
                        <div class="text-xs text-gray-500">${receipt.location_name}</div>
                    </td>
                    <td class="px-6 py-4 text-sm text-gray-900">
                        ${receiveDate.toLocaleDateString('en-US')}
                    </td>
                    <td class="px-6 py-4 text-sm text-gray-900">
                        ₱${parseFloat(receipt.total_amount || 0).toLocaleString('en-US', { minimumFractionDigits: 2 })}
                    </td>
                    <td class="px-6 py-4 text-sm">
                        <span class="${availableForReturn > 0 ? 'text-green-600 font-semibold' : 'text-red-600'}">
                            ₱${availableForReturn.toLocaleString('en-US', { minimumFractionDigits: 2 })}
                        </span>
                    </td>
                    <td class="px-6 py-4 text-center">
                        <button class="select-receipt-btn px-4 py-2 bg-red-500 hover:bg-red-600 text-white rounded-lg text-sm font-medium transition-all duration-200 ${availableForReturn <= 0 ? 'opacity-50 cursor-not-allowed' : ''}" 
                                data-receipt='${JSON.stringify(receipt)}'
                                ${availableForReturn <= 0 ? 'disabled' : ''}>
                            ${availableForReturn > 0 ? 'Select' : 'Fully Returned'}
                        </button>
                    </td>
                </tr>
            `;
        }).join('');
        
        // Add event listeners to select buttons
        resultsBody.querySelectorAll('.select-receipt-btn').forEach(btn => {
            if (!btn.disabled) {
                btn.addEventListener('click', (e) => {
                    const receiptData = JSON.parse(e.target.dataset.receipt);
                    selectReceipt(receiptData);
                });
            }
        });
    }
    
    resultsContainer.classList.remove('hidden');
}

function selectReceipt(receipt) {
    selectedReceipt = receipt;
    
    // Enable next button
    const nextBtn = modal.querySelector('#return-next-step-btn');
    nextBtn.disabled = false;
    nextBtn.classList.remove('opacity-50');
    
    // Highlight selected receipt
    modal.querySelectorAll('.select-receipt-btn').forEach(btn => {
        btn.classList.remove('bg-green-500', 'hover:bg-green-600');
        btn.classList.add('bg-red-500', 'hover:bg-red-600');
        btn.textContent = 'Select';
    });
    
    const selectedBtn = modal.querySelector(`[data-receipt='${JSON.stringify(receipt)}']`);
    if (selectedBtn) {
        selectedBtn.classList.remove('bg-red-500', 'hover:bg-red-600');
        selectedBtn.classList.add('bg-green-500', 'hover:bg-green-600');
        selectedBtn.textContent = 'Selected';
    }
    
    showNotification(`Receipt ${receipt.supplier_receipt} selected successfully!`, 'success');
}

async function loadReceiptProducts() {
    const loadingOverlay = modal.querySelector('#return-modal-loading');
    loadingOverlay.classList.remove('hidden');
    
    try {
        const response = await PurchaseReturnsApiService.getReceiptForReturn(selectedReceipt.receive_id);
        
        if (response.status === 'success') {
            const receiptData = response.data;
            
            // Update receipt info banner
            modal.querySelector('#selected-receipt-number').textContent = receiptData.supplier_receipt;
            modal.querySelector('#selected-supplier-name').textContent = receiptData.supplier_name;
            modal.querySelector('#selected-receipt-date').textContent = new Date(receiptData.receive_date).toLocaleDateString('en-US');
            
            // Populate return items
            returnItems = receiptData.items.map(item => ({
                ...item,
                return_quantity: 0,
                return_value: 0
            }));
            
            renderReturnProductsTable();
            updateReturnSummary();
        } else {
            showNotification('Error loading receipt details: ' + response.message, 'error');
        }
    } catch (error) {
        console.error('Error loading receipt products:', error);
        showNotification('Error loading receipt details', 'error');
    } finally {
        loadingOverlay.classList.add('hidden');
    }
}

function renderReturnProductsTable() {
    const tableBody = modal.querySelector('#return-products-body');
    
    if (returnItems.length === 0) {
        tableBody.innerHTML = `
            <tr>
                <td colspan="7" class="px-6 py-12 text-center">
                    <div class="flex flex-col items-center">
                        <i class="fas fa-box-open text-4xl text-gray-400 mb-4"></i>
                        <h3 class="text-lg font-semibold text-gray-900 mb-2">No Products Found</h3>
                        <p class="text-gray-500">No products found in this receipt.</p>
                    </div>
                </td>
            </tr>
        `;
        return;
    }
    
    tableBody.innerHTML = returnItems.map((item, index) => {
        const availableQty = item.available_qty || 0;
        const returnQty = item.return_quantity || 0;
        const unitCost = parseFloat(item.unit_cost || 0);
        const returnValue = returnQty * unitCost;
        
        return `
            <tr class="return-item-row hover:bg-gray-50 transition-colors duration-200" data-index="${index}">
                <td class="px-6 py-4">
                    <div>
                        <div class="text-sm font-medium text-gray-900">${item.product_name}</div>
                        <div class="text-xs text-gray-500">${item.brand_name || ''}</div>
                        ${item.barcode ? `<div class="text-xs text-gray-500">Barcode: ${item.barcode}</div>` : ''}
                    </div>
                </td>
                <td class="px-6 py-4 text-center">
                    <span class="text-sm font-medium text-gray-900">${item.quantity_receive}</span>
                </td>
                <td class="px-6 py-4 text-center">
                    <span class="text-sm font-medium text-red-600">${item.total_returned_qty || 0}</span>
                </td>
                <td class="px-6 py-4 text-center">
                    <span class="text-sm font-medium text-green-600">${availableQty}</span>
                </td>
                <td class="px-6 py-4 text-center">
                    <input type="number" 
                           class="return-qty-input w-20 px-2 py-1 text-center border border-gray-300 rounded focus:ring-2 focus:ring-red-500 focus:border-red-500" 
                           value="${returnQty}" 
                           min="0" 
                           max="${availableQty}"
                           data-index="${index}">
                </td>
                <td class="px-6 py-4 text-right">
                    <span class="text-sm font-medium text-gray-900">₱${unitCost.toFixed(2)}</span>
                </td>
                <td class="px-6 py-4 text-right">
                    <span class="text-sm font-bold text-red-600">₱${returnValue.toFixed(2)}</span>
                </td>
            </tr>
        `;
    }).join('');
    
    // Add event listeners to quantity inputs
    tableBody.querySelectorAll('.return-qty-input').forEach(input => {
        input.addEventListener('change', updateReturnQuantity);
        input.addEventListener('input', updateReturnQuantity);
    });
}

function updateReturnQuantity(e) {
    const index = parseInt(e.target.dataset.index);
    const newQuantity = parseInt(e.target.value) || 0;
    const maxQuantity = returnItems[index].available_qty || 0;
    
    // Validate quantity
    if (newQuantity > maxQuantity) {
        e.target.value = maxQuantity;
        showNotification(`Maximum available quantity is ${maxQuantity}`, 'warning');
        returnItems[index].return_quantity = maxQuantity;
    } else if (newQuantity < 0) {
        e.target.value = 0;
        returnItems[index].return_quantity = 0;
    } else {
        returnItems[index].return_quantity = newQuantity;
    }
    
    // Update return value
    const unitCost = parseFloat(returnItems[index].unit_cost || 0);
    returnItems[index].return_value = returnItems[index].return_quantity * unitCost;
    
    // Update the display
    const row = e.target.closest('tr');
    const returnValueCell = row.querySelector('td:last-child span');
    returnValueCell.textContent = `₱${returnItems[index].return_value.toFixed(2)}`;
    
    updateReturnSummary();
}

function updateReturnSummary() {
    let totalItems = 0;
    let totalQuantity = 0;
    let totalValue = 0;
    
    returnItems.forEach(item => {
        if (item.return_quantity > 0) {
            totalItems++;
            totalQuantity += item.return_quantity;
            totalValue += item.return_value;
        }
    });
    
    modal.querySelector('#return-total-items').textContent = totalItems;
    modal.querySelector('#return-total-quantity').textContent = totalQuantity;
    modal.querySelector('#return-total-value').textContent = `₱${totalValue.toFixed(2)}`;
    
    // Enable/disable create button based on selections
    const createBtn = modal.querySelector('#create-return-btn');
    if (totalItems > 0) {
        createBtn.disabled = false;
        createBtn.classList.remove('opacity-50');
    } else {
        createBtn.disabled = true;
        createBtn.classList.add('opacity-50');
    }
}

async function createPurchaseReturn() {
    // Get items with return quantities > 0
    const itemsToReturn = returnItems.filter(item => item.return_quantity > 0);
    
    if (itemsToReturn.length === 0) {
        showNotification('Please select at least one item to return', 'warning');
        return;
    }
    
    const returnReason = modal.querySelector('#return-reason').value.trim();
    
    // Automatically set return date to today
    const today = new Date();
    const returnDate = today.getFullYear() + '-' + 
                      String(today.getMonth() + 1).padStart(2, '0') + '-' + 
                      String(today.getDate()).padStart(2, '0');
    
    const returnData = {
        receive_id: selectedReceipt.receive_id,
        supplier_id: selectedReceipt.supplier_id,
        location_id: selectedReceipt.location_id,
        returned_by: userDetail.user_id,
        return_date: returnDate,
        reason: returnReason,
        return_items: itemsToReturn.map(item => ({
            product_id: item.product_id,
            quantity_return: item.return_quantity,
            unit_cost: parseFloat(item.unit_cost || 0)
        }))
    };
    
    const loadingOverlay = modal.querySelector('#return-modal-loading');
    loadingOverlay.classList.remove('hidden');
    
    try {
        const response = await PurchaseReturnsApiService.createPurchaseReturn(returnData);
        
        if (response.status === 'success') {
            showNotification('Purchase return created successfully!', 'success');
            closeModal();
            initializePurchaseReturns(); // Refresh the main page
        } else {
            showNotification('Error creating return: ' + response.message, 'error');
        }
    } catch (error) {
        console.error('Error creating purchase return:', error);
        showNotification('Error creating purchase return', 'error');
    } finally {
        loadingOverlay.classList.add('hidden');
    }
}

// Simple notification function
function showNotification(message, type = 'info') {
    const notification = document.createElement('div');
    notification.className = `fixed top-4 right-4 px-6 py-4 rounded-2xl shadow-2xl z-50 transform translate-x-full transition-transform duration-300 ${
        type === 'success' ? 'bg-emerald-500 text-white' :
        type === 'error' ? 'bg-red-500 text-white' :
        type === 'warning' ? 'bg-amber-500 text-white' :
        'bg-blue-500 text-white'
    }`;
    notification.innerHTML = `
        <div class="flex items-center gap-3">
            <i class="fas ${
                type === 'success' ? 'fa-check-circle' : 
                type === 'error' ? 'fa-exclamation-circle' : 
                type === 'warning' ? 'fa-exclamation-triangle' :
                'fa-info-circle'
            }"></i>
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