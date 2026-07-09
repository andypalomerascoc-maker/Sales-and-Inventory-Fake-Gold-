// stockAdjustmentModal.js - Updated to use Categories instead of Sections
import StockAdjustmentApiService from '../../api/stockAdjustmentApiService.js';
import AuthService from '../../../login/api/authService.js';
import { initializeStockAdjustments } from './stockAdjustmentUtils.js';

let currentStep = 1;
let selectedLocationId = null;
let selectedCategoryId = null;
let stockProducts = [];
let currentRowIndex = 0;
let currentCellIndex = 1;
let hasChanges = false;
let isEditing = false;
let allLocations = [];
let allCategories = [];
const userDetail = await AuthService.getCurrentUser();

const modal = document.createElement('div');
modal.className = 'fixed inset-0 bg-black/50 backdrop-blur-sm flex items-center justify-center z-50 hidden p-4 animate-in fade-in duration-300';
modal.innerHTML = `
    <div class="relative bg-white/95 backdrop-blur-xl rounded-3xl w-full max-w-7xl max-h-[95vh] overflow-hidden shadow-2xl shadow-black/20 border border-white/20 animate-in zoom-in-95 slide-in-from-bottom-4 duration-500">
        <!-- Modal Header -->
        <div class="relative bg-gradient-to-r from-admin-orange-500 via-admin-orange-600 to-red-600 px-8 py-6">
            <div class="absolute inset-0 bg-[url('data:image/svg+xml,%3Csvg width="60" height="60" viewBox="0 0 60 60" xmlns="http://www.w3.org/2000/svg"%3E%3Cg fill="none" fill-rule="evenodd"%3E%3Cg fill="%23ffffff" fill-opacity="0.1"%3E%3Ccircle cx="7" cy="7" r="7"/%3E%3C/g%3E%3C/g%3E%3C/svg%3E')] opacity-30"></div>
            
            <div class="relative flex justify-between items-center">
                <div class="flex items-center gap-4">
                    <div class="w-12 h-12 bg-white/20 backdrop-blur-sm rounded-2xl flex items-center justify-center">
                        <i class="fas fa-balance-scale text-white text-xl"></i>
                    </div>
                    <div>
                        <h3 class="text-2xl font-bold text-white mb-1">Stock Adjustment</h3>
                        <p class="text-orange-100 text-sm">Adjust inventory quantities for warehouse stock</p>
                    </div>
                </div>
                <button class="modal-close w-10 h-10 bg-white/20 hover:bg-white/30 backdrop-blur-sm rounded-xl flex items-center justify-center text-white hover:text-white transition-all duration-200 hover:scale-105">
                    <i class="fas fa-times text-lg"></i>
                </button>
            </div>

            <!-- Step Indicator -->
            <div class="relative mt-6">
                <div class="flex items-center justify-center space-x-4">
                    <div class="step-indicator flex items-center" data-step="1">
                        <div class="w-8 h-8 rounded-full bg-white/20 flex items-center justify-center text-white font-bold text-sm">
                            <i class="fas fa-map-marker-alt"></i>
                        </div>
                        <span class="ml-2 text-white/80 font-medium">Location & Category</span>
                    </div>
                    <div class="w-8 h-0.5 bg-white/30"></div>
                    <div class="step-indicator flex items-center" data-step="2">
                        <div class="w-8 h-8 rounded-full bg-white/20 flex items-center justify-center text-white font-bold text-sm">
                            <i class="fas fa-boxes"></i>
                        </div>
                        <span class="ml-2 text-white/80 font-medium">Adjust Stock</span>
                    </div>
                </div>
            </div>
        </div>
        
        <!-- Modal Content -->
        <div class="overflow-y-auto max-h-[calc(95vh-180px)] bg-slate-50/50">
            <!-- Step 1: Location & Category Selection -->
            <div id="step-1" class="step-content p-8">
                <div class="text-center mb-8">
                    <h4 class="text-2xl font-bold text-gray-900 mb-2">Select Location & Category</h4>
                    <p class="text-gray-600">Choose the warehouse location and product category to adjust stock</p>
                </div>
                
                <div class="max-w-2xl mx-auto bg-white rounded-2xl shadow-lg p-8">
                    <div class="space-y-6">
                        <!-- Location Selection -->
                        <div>
                            <label for="location-select" class="block text-sm font-semibold text-gray-700 mb-3">
                                <i class="fas fa-warehouse text-orange-500 mr-2"></i>
                                Warehouse Location
                            </label>
                            <div class="relative">
                                <select id="location-select" class="w-full px-4 py-3 bg-gray-50 border border-gray-200 rounded-xl focus:ring-2 focus:ring-admin-orange-500 focus:border-admin-orange-500 transition-all duration-300 appearance-none cursor-pointer">
                                    <option value="">Select a location...</option>
                                </select>
                                <div class="absolute inset-y-0 right-0 flex items-center px-3 pointer-events-none">
                                    <i class="fas fa-chevron-down text-gray-400"></i>
                                </div>
                            </div>
                            <p class="text-xs text-gray-500 mt-2">Choose the warehouse where you want to adjust inventory</p>
                        </div>

                        <!-- Category Selection -->
                        <div>
                            <label for="category-select" class="block text-sm font-semibold text-gray-700 mb-3">
                                <i class="fas fa-tags text-blue-500 mr-2"></i>
                                Product Category
                            </label>
                            <div class="relative">
                                <select id="category-select" class="w-full px-4 py-3 bg-gray-50 border border-gray-200 rounded-xl focus:ring-2 focus:ring-admin-orange-500 focus:border-admin-orange-500 transition-all duration-300 appearance-none cursor-pointer" disabled>
                                    <option value="">Select a category...</option>
                                </select>
                                <div class="absolute inset-y-0 right-0 flex items-center px-3 pointer-events-none">
                                    <i class="fas fa-chevron-down text-gray-400"></i>
                                </div>
                            </div>
                            <p class="text-xs text-gray-500 mt-2">Select the product category to adjust</p>
                        </div>
                    </div>
                </div>
            </div>

            <!-- Step 2: Stock Adjustment Table -->
            <div id="step-2" class="step-content p-8 hidden">
                <div class="mb-8">
                    <div class="flex items-center justify-between mb-4">
                        <div>
                            <h4 class="text-2xl font-bold text-gray-900 mb-2">Adjust Stock Quantities</h4>
                            <p class="text-gray-600">Use keyboard navigation: Arrow keys to move, Enter to edit, Tab to next field</p>
                        </div>
                        <div class="flex items-center gap-4">
                            <div class="bg-white rounded-xl p-4 shadow-md">
                                <div class="flex items-center gap-2 text-sm text-gray-600">
                                    <div class="w-3 h-3 bg-green-400 rounded-full"></div>
                                    <span>Increase</span>
                                    <div class="w-3 h-3 bg-red-400 rounded-full ml-4"></div>
                                    <span>Decrease</span>
                                    <div class="w-3 h-3 bg-gray-400 rounded-full ml-4"></div>
                                    <span>No Change</span>
                                </div>
                            </div>
                        </div>
                    </div>
                    
                    <!-- Location & Category Info Banner -->
                    <div class="bg-gradient-to-r from-orange-50 to-red-50 rounded-xl p-4 mb-6 border border-orange-200">
                        <div class="flex items-center gap-3">
                            <div class="w-10 h-10 bg-orange-500 rounded-lg flex items-center justify-center">
                                <i class="fas fa-info-circle text-white"></i>
                            </div>
                            <div>
                                <p class="font-semibold text-orange-800">Adjusting Stock For:</p>
                                <p class="text-sm text-orange-600">
                                    <i class="fas fa-warehouse mr-1"></i>
                                    <span id="current-location-name"></span>
                                    <i class="fas fa-tags ml-3 mr-1"></i>
                                    <span id="current-category-name"></span>
                                </p>
                            </div>
                        </div>
                    </div>
                    
                    <!-- Keyboard Instructions -->
                    <div class="bg-blue-50 border border-blue-200 rounded-xl p-4 mb-6">
                        <div class="flex items-start gap-3">
                            <i class="fas fa-keyboard text-blue-600 mt-1"></i>
                            <div class="text-sm text-blue-800">
                                <p class="font-semibold mb-2">Keyboard Navigation:</p>
                                <div class="grid grid-cols-1 md:grid-cols-2 gap-2">
                                    <p><kbd class="bg-white px-2 py-1 rounded shadow">↑↓</kbd> Navigate rows</p>
                                    <p><kbd class="bg-white px-2 py-1 rounded shadow">←→</kbd> Navigate columns</p>
                                    <p><kbd class="bg-white px-2 py-1 rounded shadow">Enter</kbd> Edit quantity/reason</p>
                                    <p><kbd class="bg-white px-2 py-1 rounded shadow">Esc</kbd> Cancel edit</p>
                                </div>
                            </div>
                        </div>
                    </div>
                </div>

                <div class="bg-white rounded-2xl shadow-lg overflow-hidden">
                    <div class="overflow-x-auto">
                        <table id="stock-adjustment-table" class="w-full" tabindex="0">
                            <thead class="bg-gradient-to-r from-orange-50 to-red-50">
                                <tr>
                                    <th class="px-6 py-4 text-left text-sm font-semibold text-gray-700 uppercase tracking-wider">Product Code</th>
                                    <th class="px-6 py-4 text-left text-sm font-semibold text-gray-700 uppercase tracking-wider">Product Name</th>
                                    <th class="px-6 py-4 text-center text-sm font-semibold text-gray-700 uppercase tracking-wider">Old Qty</th>
                                    <th class="px-6 py-4 text-center text-sm font-semibold text-gray-700 uppercase tracking-wider bg-yellow-100">New Qty</th>
                                    <th class="px-6 py-4 text-center text-sm font-semibold text-gray-700 uppercase tracking-wider">Change</th>
                                    <th class="px-6 py-4 text-left text-sm font-semibold text-gray-700 uppercase tracking-wider">Reason</th>
                                    <th class="px-6 py-4 text-right text-sm font-semibold text-gray-700 uppercase tracking-wider">Unit Price</th>
                                    <th class="px-6 py-4 text-right text-sm font-semibold text-gray-700 uppercase tracking-wider">Total Impact</th>
                                </tr>
                            </thead>
                            <tbody id="stock-table-body" class="divide-y divide-gray-100">
                                <!-- Dynamic content -->
                            </tbody>
                        </table>
                    </div>
                </div>

                <!-- Summary Card -->
                <div id="adjustment-summary" class="mt-8 bg-white rounded-2xl p-6 shadow-lg">
                    <h5 class="text-lg font-bold text-gray-900 mb-4">Adjustment Summary</h5>
                    <div class="grid grid-cols-1 md:grid-cols-4 gap-6">
                        <div class="text-center">
                            <div class="w-12 h-12 bg-blue-100 rounded-xl flex items-center justify-center mx-auto mb-2">
                                <i class="fas fa-boxes text-blue-600"></i>
                            </div>
                            <p class="text-2xl font-bold text-gray-900" id="total-items">0</p>
                            <p class="text-sm text-gray-600">Items Modified</p>
                        </div>
                        <div class="text-center">
                            <div class="w-12 h-12 bg-green-100 rounded-xl flex items-center justify-center mx-auto mb-2">
                                <i class="fas fa-plus text-green-600"></i>
                            </div>
                            <p class="text-2xl font-bold text-green-600" id="total-increases">0</p>
                            <p class="text-sm text-gray-600">Stock Increases</p>
                        </div>
                        <div class="text-center">
                            <div class="w-12 h-12 bg-red-100 rounded-xl flex items-center justify-center mx-auto mb-2">
                                <i class="fas fa-minus text-red-600"></i>
                            </div>
                            <p class="text-2xl font-bold text-red-600" id="total-decreases">0</p>
                            <p class="text-sm text-gray-600">Stock Decreases</p>
                        </div>
                        <div class="text-center">
                            <div class="w-12 h-12 bg-orange-100 rounded-xl flex items-center justify-center mx-auto mb-2">
                                <i class="fas fa-coins text-orange-600"></i>
                            </div>
                            <p class="text-2xl font-bold text-orange-600" id="total-value-impact">₱0</p>
                            <p class="text-sm text-gray-600">Total Impact</p>
                        </div>
                    </div>
                </div>
            </div>
        </div>
        
        <!-- Modal Actions -->
        <div class="px-8 py-6 bg-white border-t border-gray-200">
            <div class="flex items-center justify-between">
                <div class="flex items-center gap-4">
                    <button id="prev-step-btn" class="px-6 py-3 bg-gray-200 hover:bg-gray-300 text-gray-700 font-semibold rounded-xl transition-all duration-200 hidden">
                        <i class="fas fa-chevron-left mr-2"></i>Previous
                    </button>
                </div>
                
                <div class="flex items-center gap-4">
                    <button class="modal-close px-6 py-3 bg-slate-200 hover:bg-slate-300 text-slate-700 font-semibold rounded-xl transition-all duration-200">
                        <i class="fas fa-times mr-2"></i>Cancel
                    </button>
                    <button id="next-step-btn" class="px-8 py-3 bg-gradient-to-r from-admin-orange-500 to-admin-orange-600 hover:from-admin-orange-600 hover:to-admin-orange-700 text-white font-bold rounded-xl shadow-lg shadow-orange-500/25 hover:shadow-orange-500/40 transition-all duration-300 opacity-50" disabled>
                        Next<i class="fas fa-chevron-right ml-2"></i>
                    </button>
                    <button id="save-adjustment-btn" class="px-8 py-3 bg-gradient-to-r from-green-500 to-green-600 hover:from-green-600 hover:to-green-700 text-white font-bold rounded-xl shadow-lg shadow-green-500/25 hover:shadow-green-500/40 transition-all duration-300 hidden">
                        <i class="fas fa-save mr-2"></i>Save Adjustment
                    </button>
                </div>
            </div>
        </div>
        
        <!-- Loading Overlay -->
        <div id="modal-loading" class="hidden absolute inset-0 bg-white/80 backdrop-blur-sm flex items-center justify-center z-10">
            <div class="text-center">
                <div class="w-16 h-16 bg-gradient-to-br from-admin-orange-400 to-admin-orange-600 rounded-2xl flex items-center justify-center mx-auto mb-4 animate-pulse">
                    <i class="fas fa-spinner animate-spin text-white text-xl"></i>
                </div>
                <p class="text-slate-600 font-semibold">Processing adjustment...</p>
            </div>
        </div>
    </div>
`;
document.body.appendChild(modal);

initializeModalEventListeners();

function initializeModalEventListeners() {
    const modalCloseButtons = modal.querySelectorAll('.modal-close');
    const prevStepBtn = modal.querySelector('#prev-step-btn');
    const nextStepBtn = modal.querySelector('#next-step-btn');
    const saveAdjustmentBtn = modal.querySelector('#save-adjustment-btn');
    const locationSelect = modal.querySelector('#location-select');
    const categorySelect = modal.querySelector('#category-select');

    modalCloseButtons.forEach(btn => {
        btn.addEventListener('click', closeModal);
    });

    prevStepBtn.addEventListener('click', previousStep);
    nextStepBtn.addEventListener('click', nextStep);
    saveAdjustmentBtn.addEventListener('click', saveStockAdjustment);

    locationSelect.addEventListener('change', async (e) => {
        selectedLocationId = e.target.value;
        await handleLocationChange();
    });

    categorySelect.addEventListener('change', (e) => {
        selectedCategoryId = e.target.value;
        handleCategoryChange();
    });

    modal.addEventListener('click', (e) => {
        if (e.target === modal) closeModal();
    });

    document.addEventListener('keydown', handleKeyNavigation);
}

async function handleLocationChange() {
    const categorySelect = modal.querySelector('#category-select');
    
    selectedCategoryId = null;
    categorySelect.innerHTML = '<option value="">Select a category...</option>';
    categorySelect.disabled = true;
    
    const nextBtn = modal.querySelector('#next-step-btn');
    nextBtn.disabled = true;
    nextBtn.classList.add('opacity-50');
    
    if (selectedLocationId) {
        try {
            const response = await StockAdjustmentApiService.getCategoriesWithStockByLocation(selectedLocationId);
            if (response.status === 'success') {
                allCategories = response.data;
                
                allCategories.forEach(category => {
                    const option = document.createElement('option');
                    option.value = category.category_id;
                    option.textContent = category.category_name;
                    categorySelect.appendChild(option);
                });
                
                categorySelect.disabled = false;
            } else {
                showNotification('Failed to load categories: ' + response.message, 'error');
            }
        } catch (error) {
            console.error('Error loading categories:', error);
            showNotification('Error loading categories', 'error');
        }
    }
}

function handleCategoryChange() {
    const nextBtn = modal.querySelector('#next-step-btn');
    
    if (selectedCategoryId) {
        const location = allLocations.find(loc => loc.location_id === selectedLocationId);
        const category = allCategories.find(cat => cat.category_id === selectedCategoryId);
        
        if (location && category) {
            nextBtn.disabled = false;
            nextBtn.classList.remove('opacity-50');
        }
    } else {
        nextBtn.disabled = true;
        nextBtn.classList.add('opacity-50');
    }
}

export async function openStockAdjustmentModal() {
    currentStep = 1;
    selectedLocationId = null;
    selectedCategoryId = null;
    stockProducts = [];
    currentRowIndex = 0;
    currentCellIndex = 1;
    hasChanges = false;
    isEditing = false;
    
    document.body.style.overflow = 'hidden';
    modal.classList.remove('hidden');
    
    updateStepIndicators();
    showStep(1);
    await loadLocations();
}

function closeModal() {
    if (hasChanges) {
        const confirmed = confirm('You have unsaved changes. Are you sure you want to close?');
        if (!confirmed) return;
    }
    
    modal.classList.add('hidden');
    document.body.style.overflow = 'auto';
    
    currentStep = 1;
    selectedLocationId = null;
    selectedCategoryId = null;
    stockProducts = [];
    currentRowIndex = 0;
    currentCellIndex = 1;
    hasChanges = false;
    isEditing = false;
}

function updateStepIndicators() {
    const indicators = modal.querySelectorAll('.step-indicator');
    
    indicators.forEach((indicator, index) => {
        const stepNumber = index + 1;
        const circle = indicator.querySelector('div');
        
        if (stepNumber === currentStep) {
            circle.classList.add('bg-white', 'text-admin-orange-600');
            circle.classList.remove('bg-white/20', 'text-white');
        } else if (stepNumber < currentStep) {
            circle.classList.add('bg-green-400', 'text-white');
            circle.classList.remove('bg-white/20', 'bg-white', 'text-admin-orange-600');
            circle.innerHTML = '<i class="fas fa-check"></i>';
        } else {
            circle.classList.add('bg-white/20', 'text-white');
            circle.classList.remove('bg-white', 'text-admin-orange-600', 'bg-green-400');
        }
    });
}

function showStep(step) {
    modal.querySelectorAll('.step-content').forEach(content => {
        content.classList.add('hidden');
    });
    
    modal.querySelector(`#step-${step}`).classList.remove('hidden');
    
    const prevBtn = modal.querySelector('#prev-step-btn');
    const nextBtn = modal.querySelector('#next-step-btn');
    const saveBtn = modal.querySelector('#save-adjustment-btn');
    
    prevBtn.classList.toggle('hidden', step === 1);
    
    if (step === 2) {
        nextBtn.classList.add('hidden');
        saveBtn.classList.remove('hidden');
    } else {
        nextBtn.classList.remove('hidden');
        saveBtn.classList.add('hidden');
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
    if (currentStep === 1 && selectedLocationId && selectedCategoryId) {
        currentStep = 2;
        updateStepIndicators();
        showStep(2);
        loadStockProductsByCategory(selectedLocationId, selectedCategoryId);
        
        const location = allLocations.find(loc => loc.location_id === selectedLocationId);
        const category = allCategories.find(cat => cat.category_id === selectedCategoryId);
        
        if (location && category) {
            modal.querySelector('#current-location-name').textContent = location.location_name;
            modal.querySelector('#current-category-name').textContent = category.category_name;
        }
    }
}

async function loadLocations() {
    const loadingOverlay = modal.querySelector('#modal-loading');
    const locationSelect = modal.querySelector('#location-select');
    
    loadingOverlay.classList.remove('hidden');
    
    try {
        const response = await StockAdjustmentApiService.getAllLocations();
        if (response.status === 'success') {
            allLocations = response.data;
            
            locationSelect.innerHTML = '<option value="">Select a location...</option>';
            allLocations.forEach(location => {
                const option = document.createElement('option');
                option.value = location.location_id;
                option.textContent = `${location.location_name} (${location.location_type})`;
                locationSelect.appendChild(option);
            });
        } else {
            showNotification('Failed to load locations: ' + response.message, 'error');
        }
    } catch (error) {
        console.error('Error loading locations:', error);
        showNotification('Error loading locations', 'error');
    } finally {
        loadingOverlay.classList.add('hidden');
    }
}

async function loadStockProductsByCategory(locationId, categoryId) {
    const loadingOverlay = modal.querySelector('#modal-loading');
    loadingOverlay.classList.remove('hidden');
    
    try {
        const response = await StockAdjustmentApiService.getProductsByLocationAndCategory(locationId, categoryId);
        
        if (response.status === 'success') {
            stockProducts = [];
            
            if (response.data && response.data.length > 0) {
                response.data.forEach(product => {
                    let stockQuantity = parseInt(product.stock_quantity || 0);
                    let unitPrice = parseFloat(product.unit_price || product.selling_price || 0);
                    
                    stockProducts.push({
                        ...product,
                        old_quantity: stockQuantity,
                        new_quantity: stockQuantity,
                        quantity_change: 0,
                        reason: '',
                        unit_price: unitPrice,
                        total_price: 0
                    });
                });
            }
            
            renderStockTable();
            updateAdjustmentSummary();
            
            setTimeout(() => {
                const table = modal.querySelector('#stock-adjustment-table');
                table.focus();
                highlightCurrentCell();
            }, 100);
        } else {
            showNotification('Failed to load stock products: ' + response.message, 'error');
        }
    } catch (error) {
        console.error('Error loading stock products:', error);
        showNotification('Error loading stock products', 'error');
    } finally {
        loadingOverlay.classList.add('hidden');
    }
}

function renderStockTable() {
    const tableBody = modal.querySelector('#stock-table-body');
    
    if (stockProducts.length === 0) {
        tableBody.innerHTML = `
            <tr>
                <td colspan="8" class="px-6 py-12 text-center">
                    <div class="flex flex-col items-center">
                        <i class="fas fa-box-open text-4xl text-gray-400 mb-4"></i>
                        <h3 class="text-lg font-semibold text-gray-900 mb-2">No Products Found</h3>
                        <p class="text-gray-500">No products with stock found in this category.</p>
                    </div>
                </td>
            </tr>
        `;
        return;
    }
    
    tableBody.innerHTML = stockProducts.map((product, index) => {
        const quantityChange = product.new_quantity - product.old_quantity;
        const totalImpact = quantityChange * parseFloat(product.unit_price || 0);
        
        let changeClass = 'text-gray-600';
        let changeIcon = 'fas fa-minus';
        let changeText = '0';
        
        if (quantityChange > 0) {
            changeClass = 'text-green-600';
            changeIcon = 'fas fa-plus';
            changeText = `+${quantityChange}`;
        } else if (quantityChange < 0) {
            changeClass = 'text-red-600';
            changeIcon = 'fas fa-minus';
            changeText = quantityChange.toString();
        }
        
        return `
            <tr class="stock-row hover:bg-gray-50 transition-colors duration-200" data-row-index="${index}">
                <td class="px-6 py-4 text-sm font-medium text-gray-900">${product.barcode || 'N/A'}</td>
                <td class="px-6 py-4">
                    <div>
                        <div class="text-sm font-medium text-gray-900">${product.product_name}</div>
                        <div class="text-xs text-gray-500">${product.brand_name || ''}</div>
                    </div>
                </td>
                <td class="px-6 py-4 text-center">
                    <span class="text-sm font-medium text-gray-900">${product.old_quantity}</span>
                </td>
                <td class="px-6 py-4 text-center new-qty-cell" data-col="new-qty" data-row="${index}">
                    <div class="inline-block min-w-[60px] px-2 py-1 bg-yellow-50 border border-yellow-200 rounded text-sm font-medium text-gray-900">
                        ${product.new_quantity}
                    </div>
                </td>
                <td class="px-6 py-4 text-center">
                    <div class="flex items-center justify-center">
                        <i class="${changeIcon} ${changeClass} mr-1"></i>
                        <span class="${changeClass} font-medium text-sm">${changeText}</span>
                    </div>
                </td>
                <td class="px-6 py-4 reason-cell" data-col="reason" data-row="${index}">
                    <div class="text-sm text-gray-900 min-h-[24px] px-2 py-1 ${quantityChange !== 0 ? 'bg-orange-50 border border-orange-200 rounded' : ''}">
                        ${product.reason || (quantityChange !== 0 ? 'Click to add reason' : '')}
                    </div>
                </td>
                <td class="px-6 py-4 text-right">
                    <span class="text-sm font-medium text-gray-900">₱${parseFloat(product.unit_price || 0).toFixed(2)}</span>
                </td>
                <td class="px-6 py-4 text-right">
                    <span class="text-sm font-bold ${totalImpact > 0 ? 'text-green-600' : totalImpact < 0 ? 'text-red-600' : 'text-gray-900'}">
                        ₱${totalImpact.toFixed(2)}
                    </span>
                </td>
            </tr>
        `;
    }).join('');
    
    currentRowIndex = 0;
    currentCellIndex = 0;
}

function highlightCurrentCell() {
    modal.querySelectorAll('.current-cell').forEach(cell => {
        cell.classList.remove('current-cell');
    });
    
    const currentRow = modal.querySelector(`[data-row-index="${currentRowIndex}"]`);
    if (!currentRow) return;
    
    let currentCell;
    if (currentCellIndex === 0) {
        currentCell = currentRow.querySelector('.new-qty-cell');
    } else if (currentCellIndex === 1) {
        currentCell = currentRow.querySelector('.reason-cell');
    }
    
    if (currentCell) {
        currentCell.classList.add('current-cell');
        if (!document.querySelector('style[data-highlight-css]')) {
            const style = document.createElement('style');
            style.setAttribute('data-highlight-css', '');
            style.textContent = `
                .current-cell {
                    background-color: #dbeafe !important;
                    border: 2px solid #3b82f6 !important;
                    border-radius: 6px !important;
                }
            `;
            document.head.appendChild(style);
        }
        currentCell.scrollIntoView({ behavior: 'smooth', block: 'center' });
    }
}

function handleKeyNavigation(e) {
    if (currentStep !== 2 || isEditing || stockProducts.length === 0) return;
    
    const maxRows = stockProducts.length - 1;
    const maxCols = 1;
    
    switch (e.key) {
        case 'ArrowUp':
            e.preventDefault();
            if (currentRowIndex > 0) {
                currentRowIndex--;
                highlightCurrentCell();
            }
            break;
            
        case 'ArrowDown':
            e.preventDefault();
            if (currentRowIndex < maxRows) {
                currentRowIndex++;
                highlightCurrentCell();
            }
            break;
            
        case 'ArrowLeft':
            e.preventDefault();
            if (currentCellIndex > 0) {
                currentCellIndex--;
                highlightCurrentCell();
            }
            break;
            
        case 'ArrowRight':
            e.preventDefault();
            if (currentCellIndex < maxCols) {
                currentCellIndex++;
                highlightCurrentCell();
            }
            break;
            
        case 'Tab':
            e.preventDefault();
            if (currentCellIndex === 0) {
                currentCellIndex = 1;
            } else {
                currentCellIndex = 0;
                if (currentRowIndex < maxRows) {
                    currentRowIndex++;
                }
            }
            highlightCurrentCell();
            break;
            
        case 'Enter':
            e.preventDefault();
            editCurrentCell();
            break;
            
        case 'Escape':
            e.preventDefault();
            if (isEditing) {
                cancelEdit();
            }
            break;
    }
}

function editCurrentCell() {
    const currentRow = modal.querySelector(`[data-row-index="${currentRowIndex}"]`);
    if (!currentRow) return;
    
    isEditing = true;
    
    if (currentCellIndex === 0) {
        editQuantity(currentRowIndex);
    } else if (currentCellIndex === 1) {
        editReason(currentRowIndex);
    }
}

function editQuantity(rowIndex) {
    const row = modal.querySelector(`[data-row-index="${rowIndex}"]`);
    const cell = row.querySelector('.new-qty-cell div');
    const currentValue = stockProducts[rowIndex].new_quantity;
    
    const input = document.createElement('input');
    input.type = 'number';
    input.value = currentValue;
    input.min = '0';
    input.className = 'w-full px-2 py-1 border border-blue-400 rounded text-sm font-medium text-center bg-white';
    input.style.minWidth = '80px';
    
    cell.innerHTML = '';
    cell.appendChild(input);
    input.focus();
    input.select();
    
    const saveEdit = () => {
        const newValue = parseInt(input.value) || 0;
        stockProducts[rowIndex].new_quantity = newValue;
        stockProducts[rowIndex].quantity_change = newValue - stockProducts[rowIndex].old_quantity;
        
        if (newValue !== stockProducts[rowIndex].old_quantity) {
            hasChanges = true;
        }
        
        isEditing = false;
        
        const savedRowIndex = currentRowIndex;
        const savedCellIndex = currentCellIndex;
        
        renderStockTable();
        updateAdjustmentSummary();
        
        currentRowIndex = savedRowIndex;
        currentCellIndex = savedCellIndex;
        highlightCurrentCell();
        
        if (stockProducts[rowIndex].quantity_change !== 0) {
            currentCellIndex = 1;
            highlightCurrentCell();
        }
    };
    
    const cancelEditQuantity = () => {
        isEditing = false;
        
        const savedRowIndex = currentRowIndex;
        const savedCellIndex = currentCellIndex;
        
        renderStockTable();
        
        currentRowIndex = savedRowIndex;
        currentCellIndex = savedCellIndex;
        highlightCurrentCell();
    };
    
    input.addEventListener('blur', saveEdit);
    input.addEventListener('keydown', (e) => {
        if (e.key === 'Enter') {
            e.preventDefault();
            saveEdit();
        } else if (e.key === 'Escape') {
            e.preventDefault();
            cancelEditQuantity();
        }
    });
}

function editReason(rowIndex) {
    const row = modal.querySelector(`[data-row-index="${rowIndex}"]`);
    const cell = row.querySelector('.reason-cell div');
    const currentValue = stockProducts[rowIndex].reason || '';
    
    const input = document.createElement('input');
    input.type = 'text';
    input.value = currentValue;
    input.className = 'w-full px-2 py-1 border border-blue-400 rounded text-sm bg-white';
    input.placeholder = 'Enter reason for adjustment...';
    
    cell.innerHTML = '';
    cell.appendChild(input);
    input.focus();
    
    const saveEdit = () => {
        stockProducts[rowIndex].reason = input.value.trim();
        isEditing = false;
        
        const savedRowIndex = currentRowIndex;
        const savedCellIndex = currentCellIndex;
        
        renderStockTable();
        
        const maxRows = stockProducts.length - 1;
        if (savedRowIndex < maxRows) {
            currentRowIndex = savedRowIndex + 1;
            currentCellIndex = 0;
        } else {
            currentRowIndex = savedRowIndex;
            currentCellIndex = savedCellIndex;
        }
        highlightCurrentCell();
    };
    
    const cancelEditReason = () => {
        isEditing = false;
        
        const savedRowIndex = currentRowIndex;
        const savedCellIndex = currentCellIndex;
        
        renderStockTable();
        
        currentRowIndex = savedRowIndex;
        currentCellIndex = savedCellIndex;
        highlightCurrentCell();
    };
    
    input.addEventListener('blur', saveEdit);
    input.addEventListener('keydown', (e) => {
        if (e.key === 'Enter') {
            e.preventDefault();
            saveEdit();
        } else if (e.key === 'Escape') {
            e.preventDefault();
            cancelEditReason();
        }
    });
}

function cancelEdit() {
    isEditing = false;
    
    const savedRowIndex = currentRowIndex;
    const savedCellIndex = currentCellIndex;
    
    renderStockTable();
    
    currentRowIndex = savedRowIndex;
    currentCellIndex = savedCellIndex;
    highlightCurrentCell();
}

function updateAdjustmentSummary() {
    let totalItems = 0;
    let totalIncreases = 0;
    let totalDecreases = 0;
    let totalValueImpact = 0;
    
    stockProducts.forEach(product => {
        if (product.quantity_change !== 0) {
            totalItems++;
            const impact = product.quantity_change * parseFloat(product.unit_price || 0);
            totalValueImpact += impact;
            
            if (product.quantity_change > 0) {
                totalIncreases += product.quantity_change;
            } else {
                totalDecreases += Math.abs(product.quantity_change);
            }
        }
    });
    
    modal.querySelector('#total-items').textContent = totalItems;
    modal.querySelector('#total-increases').textContent = totalIncreases;
    modal.querySelector('#total-decreases').textContent = totalDecreases;
    modal.querySelector('#total-value-impact').textContent = `₱${totalValueImpact.toFixed(2)}`;
}

async function saveStockAdjustment() {
    const adjustmentItems = stockProducts
        .filter(product => product.quantity_change !== 0)
        .map(product => ({
            product_id: product.product_id,
            old_quantity: product.old_quantity,
            new_quantity: product.new_quantity,
            unit_price: parseFloat(product.unit_price || 0),
            reason: product.reason || ''
        }));
    
    if (adjustmentItems.length === 0) {
        showNotification('No changes to save', 'warning');
        return;
    }
    
    const missingReasons = adjustmentItems.some(item => !item.reason.trim());
    if (missingReasons) {
        const confirmed = confirm('Some items are missing adjustment reasons. Continue anyway?');
        if (!confirmed) return;
    }
    
    const adjustmentData = {
        location_id: selectedLocationId,
        category_id: selectedCategoryId,
        adjusted_by: userDetail.user_id, 
        adjustment_items: adjustmentItems
    };
    
    const loadingOverlay = modal.querySelector('#modal-loading');
    loadingOverlay.classList.remove('hidden');
    
    try {
        const response = await StockAdjustmentApiService.createStockAdjustment(adjustmentData);
        
        if (response.status === 'success') {
            showNotification('Stock adjustment saved successfully!', 'success');
            closeModal();
            initializeStockAdjustments();
        } else {
            showNotification('Error saving adjustment: ' + response.message, 'error');
        }
    } catch (error) {
        console.error('Error saving stock adjustment:', error);
        showNotification('Error saving stock adjustment', 'error');
    } finally {
        loadingOverlay.classList.add('hidden');
    }
}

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