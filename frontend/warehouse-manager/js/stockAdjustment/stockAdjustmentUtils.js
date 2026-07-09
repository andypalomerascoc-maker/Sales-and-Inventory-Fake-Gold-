// stockAdjustmentUtils.js - Complete with View and Print Functionality
import StockAdjustmentApiService from '../../api/stockAdjustmentApiService.js';
import { openStockAdjustmentModal } from './stockAdjustmentModal.js';

const ADJUSTMENTS_PER_PAGE = 10;
let currentPage = 1;
let allAdjustments = [];
let filteredAdjustments = [];
let currentAdjustmentDetails = null;

const elements = {
    adjustmentsTable: document.querySelector('#adjustments-table tbody'),
    searchInput: document.querySelector('#search-adjustments'),
    typeFilter: document.querySelector('#type-filter'),
    newAdjustmentBtn: document.querySelector('#new-adjustment-btn'),
    exportBtn: document.querySelector('#export-adjustments'),
    totalAdjustmentsCount: document.querySelector('#total-adjustments-count'),
    additionsCount: document.querySelector('#additions-count'),
    deductionsCount: document.querySelector('#deductions-count'),
    totalAdjustmentValue: document.querySelector('#total-adjustment-value'),
    additionsPercentage: document.querySelector('#additions-percentage'),
    deductionsPercentage: document.querySelector('#deductions-percentage'),
    viewModal: document.querySelector('#view-adjustment-modal'),
    modalContent: document.querySelector('#modal-content')
};

function renderAdjustmentRow(adjustment) {
    console.log("Data: ", adjustment)
    const adjustmentDate = new Date(adjustment.created_at);
    const hasIncreases = adjustment.adjustment_items?.some(item => item.quantity_change > 0) || false;
    const hasDecreases = adjustment.adjustment_items?.some(item => item.quantity_change < 0) || false;
    
    let adjustmentType = 'mixed';
    let typeClass = 'bg-blue-100 text-blue-800';
    let typeIcon = 'fas fa-exchange-alt';
    let typeText = 'Mixed';
    
    if (hasIncreases && !hasDecreases) {
        adjustmentType = 'addition';
        typeClass = 'bg-green-100 text-green-800';
        typeIcon = 'fas fa-plus-circle';
        typeText = 'Stock Addition';
    } else if (!hasIncreases && hasDecreases) {
        adjustmentType = 'deduction';
        typeClass = 'bg-red-100 text-red-800';
        typeIcon = 'fas fa-minus-circle';
        typeText = 'Stock Deduction';
    }
    
    const totalValue = Math.abs(parseFloat(adjustment.total_adjustment_value || 0));
    const itemCount = adjustment.total_items || 0;
    
    return `
        <tr class="group bg-white border-b border-gray-100 transition-all duration-300 hover:shadow-lg hover:shadow-orange-100 hover:border-orange-200">
            <!-- Warehouse Column -->
            <td class="px-4 lg:px-8 py-6">
                <div class="flex items-center space-x-3">
                    <div class="w-10 h-10 bg-gradient-to-br from-orange-400 to-orange-600 rounded-xl flex items-center justify-center shadow-md group-hover:shadow-lg group-hover:scale-105 transition-all duration-300">
                        <i class="fas fa-warehouse text-white text-sm"></i>
                    </div>
                    <div>
                        <div class="text-sm font-bold text-gray-900 group-hover:text-orange-700 transition-colors duration-200">
                            ${adjustment.location_name}
                        </div>
                        <div class="text-xs text-gray-500">${adjustment.category_name}</div>
                    </div>
                </div>
            </td>
            
            <!-- Type Column -->
            <td class="px-4 lg:px-8 py-6">
                <span class="inline-flex items-center px-3 py-1 rounded-full text-xs font-semibold ${typeClass} border border-opacity-20">
                    <i class="${typeIcon} mr-1"></i>
                    ${typeText}
                </span>
            </td>
            
            <!-- Items Column -->
            <td class="px-4 lg:px-8 py-6">
                <div class="flex items-center space-x-2">
                    <div class="w-8 h-8 bg-blue-50 rounded-lg flex items-center justify-center">
                        <i class="fas fa-boxes text-blue-600 text-xs"></i>
                    </div>
                    <div>
                        <div class="text-sm font-bold text-gray-900">${itemCount}</div>
                        <div class="text-xs text-gray-500">items</div>
                    </div>
                </div>
            </td>
            
            <!-- Total Value Column -->
            <td class="px-4 lg:px-8 py-6">
                <div class="text-sm font-bold ${totalValue > 0 ? 'text-orange-600' : 'text-gray-900'}">
                    ₱${totalValue.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                </div>
                <div class="text-xs text-gray-500">${totalValue > 0 ? 'impact value' : 'no impact'}</div>
            </td>
            
            <!-- Date Column -->
            <td class="px-4 lg:px-8 py-6">
                <div class="text-sm">
                    <div class="font-medium text-gray-900">
                        ${adjustmentDate.toLocaleDateString('en-US', { 
                            month: 'short', 
                            day: 'numeric', 
                            year: 'numeric' 
                        })}
                    </div>
                    <div class="text-xs text-gray-500">
                        ${adjustmentDate.toLocaleTimeString('en-US', { 
                            hour: '2-digit', 
                            minute: '2-digit' 
                        })}
                    </div>
                </div>
            </td>
            
            <!-- Actions Column -->
            <td class="px-4 lg:px-8 py-6">
                <div class="flex items-center space-x-2 opacity-60 group-hover:opacity-100 transition-opacity duration-300">
                    <!-- View Details Button -->
                    <button class="view-btn w-8 h-8 bg-blue-500 hover:bg-blue-600 text-white rounded-lg flex items-center justify-center shadow-sm hover:shadow-md transition-all duration-200 hover:scale-105" 
                            data-id="${adjustment.adjustment_id}" 
                            title="View Details">
                        <i class="fas fa-eye text-xs"></i>
                    </button>
                    
                    <!-- Print Button -->
                    <button class="print-single-btn w-8 h-8 bg-green-500 hover:bg-green-600 text-white rounded-lg flex items-center justify-center shadow-sm hover:shadow-md transition-all duration-200 hover:scale-105" 
                            data-id="${adjustment.adjustment_id}" 
                            title="Print Adjustment">
                        <i class="fas fa-print text-xs"></i>
                    </button>
                    
                    <!-- Export Button -->
                    <button class="export-btn w-8 h-8 bg-emerald-500 hover:bg-emerald-600 text-white rounded-lg flex items-center justify-center shadow-sm hover:shadow-md transition-all duration-200 hover:scale-105" 
                            data-id="${adjustment.adjustment_id}" 
                            title="Export Adjustment">
                        <i class="fas fa-download text-xs"></i>
                    </button>
                </div>
            </td>
        </tr>
    `;
}

export function renderAdjustments(adjustments) {
    filteredAdjustments = adjustments || [];
    const startIndex = (currentPage - 1) * ADJUSTMENTS_PER_PAGE;
    const endIndex = startIndex + ADJUSTMENTS_PER_PAGE;
    const adjustmentsToDisplay = filteredAdjustments.slice(startIndex, endIndex);
    
    elements.adjustmentsTable.innerHTML = '';
    
    if (adjustmentsToDisplay.length === 0) {
        elements.adjustmentsTable.innerHTML = `
            <tr>
                <td colspan="6" class="px-4 lg:px-8 py-20">
                    <div class="flex flex-col items-center justify-center text-center max-w-md mx-auto">
                        <!-- Empty State Icon -->
                        <div class="relative mb-8">
                            <div class="w-24 h-24 bg-gradient-to-br from-gray-100 to-gray-200 rounded-full flex items-center justify-center shadow-lg">
                                <i class="fas fa-balance-scale text-4xl text-gray-400"></i>
                            </div>
                            <div class="absolute -top-2 -right-2 w-8 h-8 bg-orange-500 rounded-full flex items-center justify-center shadow-md">
                                <i class="fas fa-plus text-white text-sm"></i>
                            </div>
                        </div>
                        
                        <!-- Empty State Content -->
                        <h3 class="text-xl font-bold text-gray-900 mb-3">No Stock Adjustments Found</h3>
                        <p class="text-gray-500 mb-6 max-w-sm leading-relaxed">
                            ${elements.searchInput?.value || elements.typeFilter?.value ? 
                                "Your filters didn't match any adjustments. Try different criteria or create a new adjustment." :
                                "You haven't made any stock adjustments yet. Start managing your inventory by creating your first adjustment."
                            }
                        </p>
                        
                        <!-- Action Buttons -->
                        <div class="flex flex-col sm:flex-row items-center gap-3">
                            <button id="empty-state-add-btn" class="px-6 py-3 bg-gradient-to-r from-admin-orange-500 to-admin-orange-600 hover:from-admin-orange-600 hover:to-admin-orange-700 text-white rounded-xl font-semibold shadow-lg shadow-orange-500/25 hover:shadow-orange-500/40 transition-all duration-300 hover:scale-105 flex items-center space-x-2">
                                <i class="fas fa-plus"></i>
                                <span>New Stock Adjustment</span>
                            </button>
                            ${(elements.searchInput?.value || elements.typeFilter?.value) ? `
                                <button id="clear-filters-btn" class="px-4 py-2 bg-gray-100 hover:bg-gray-200 text-gray-700 rounded-lg font-medium transition-all duration-200 hover:scale-105 flex items-center space-x-2">
                                    <i class="fas fa-times text-sm"></i>
                                    <span>Clear Filters</span>
                                </button>
                            ` : ''}
                        </div>
                    </div>
                </td>
            </tr>
        `;
        
        document.querySelector('#empty-state-add-btn')?.addEventListener('click', () => {
            openStockAdjustmentModal();
        });
        
        document.querySelector('#clear-filters-btn')?.addEventListener('click', () => {
            elements.searchInput.value = '';
            elements.typeFilter.value = '';
            filterAdjustments();
        });
        
        return;
    }
    
    adjustmentsToDisplay.forEach(adjustment => {
        elements.adjustmentsTable.innerHTML += renderAdjustmentRow(adjustment);
    });
    
    updatePaginationUI(filteredAdjustments.length);
    updateStatsCards(allAdjustments);
}

function updatePaginationUI(totalAdjustments) {
    const totalPages = Math.ceil(totalAdjustments / ADJUSTMENTS_PER_PAGE);
    const paginationContainer = document.querySelector('#pagination-container');
    
    if (!paginationContainer || totalPages <= 1) {
        if (paginationContainer) paginationContainer.innerHTML = '';
        return;
    }
    
    // Generate page numbers with smart truncation
    let pages = [];
    if (totalPages <= 7) {
        pages = Array.from({ length: totalPages }, (_, i) => i + 1);
    } else {
        if (currentPage <= 4) {
            pages = [1, 2, 3, 4, 5, '...', totalPages];
        } else if (currentPage >= totalPages - 3) {
            pages = [1, '...', totalPages - 4, totalPages - 3, totalPages - 2, totalPages - 1, totalPages];
        } else {
            pages = [1, '...', currentPage - 1, currentPage, currentPage + 1, '...', totalPages];
        }
    }
    
    paginationContainer.innerHTML = `
        <nav class="flex items-center justify-between">
            <div class="flex items-center space-x-2">
                <button class="page-prev ${currentPage === 1 ? 'opacity-50 cursor-not-allowed' : 'hover:bg-gray-100'} w-10 h-10 flex items-center justify-center rounded-lg transition-all duration-200 text-gray-600 hover:text-admin-orange-600" ${currentPage === 1 ? 'disabled' : ''}>
                    <i class="fas fa-chevron-left"></i>
                </button>
                
                <div class="flex items-center space-x-1">
                    ${pages.map(page => {
                        if (page === '...') {
                            return `<span class="px-3 py-1 text-gray-400">...</span>`;
                        }
                        
                        const isActive = currentPage === page;
                        return `
                            <button class="page-btn ${isActive ? 
                                'bg-gradient-to-r from-admin-orange-500 to-admin-orange-600 text-white shadow-lg shadow-orange-500/25' : 
                                'text-gray-600 hover:bg-gray-100 hover:text-admin-orange-600'
                            } w-10 h-10 flex items-center justify-center rounded-lg font-medium text-sm transition-all duration-200" 
                            data-page="${page}">
                                ${page}
                            </button>
                        `;
                    }).join('')}
                </div>
                
                <button class="page-next ${currentPage === totalPages ? 'opacity-50 cursor-not-allowed' : 'hover:bg-gray-100'} w-10 h-10 flex items-center justify-center rounded-lg transition-all duration-200 text-gray-600 hover:text-admin-orange-600" ${currentPage === totalPages ? 'disabled' : ''}>
                    <i class="fas fa-chevron-right"></i>
                </button>
            </div>
            
            <div class="text-sm text-gray-500">
                Showing ${((currentPage - 1) * ADJUSTMENTS_PER_PAGE) + 1} to ${Math.min(currentPage * ADJUSTMENTS_PER_PAGE, totalAdjustments)} of ${totalAdjustments} adjustments
            </div>
        </nav>
    `;
}

function updateStatsCards(adjustments) {
    let totalAdjustments = 0;
    let totalAdditions = 0;
    let totalDeductions = 0;
    let totalValue = 0;

    adjustments.forEach(adjustment => {
        totalAdjustments++;

        // Ensure value is numeric
        const adjustmentValue = Number(adjustment.total_adjustment_value) || 0;
        totalValue += Math.abs(adjustmentValue);

        console.log("quantity type: ", adjustment);

        if (adjustment.adjustment_items) {
            adjustment.adjustment_items.forEach(item => {
                const quantityChange = Number(item.quantity_change) || 0; // Force to number
                if (quantityChange > 0) {
                    totalAdditions += quantityChange;
                } else if (quantityChange < 0) {
                    totalDeductions += Math.abs(quantityChange);
                }
            });
        }
    });

    const totalItems = totalAdditions + totalDeductions;
    const additionsPercentage = totalItems > 0 ? ((totalAdditions / totalItems) * 100).toFixed(1) : 0;
    const deductionsPercentage = totalItems > 0 ? ((totalDeductions / totalItems) * 100).toFixed(1) : 0;
    console.log("Stats: ", totalAdditions);

    // Animate counter updates
    animateCounter(elements.totalAdjustmentsCount, totalAdjustments);
    animateCounter(elements.additionsCount, totalAdditions);
    animateCounter(elements.deductionsCount, totalDeductions);
    animateCounter(elements.totalAdjustmentValue, totalValue, '₱');

    if (elements.additionsPercentage) elements.additionsPercentage.textContent = `${additionsPercentage}%`;
    if (elements.deductionsPercentage) elements.deductionsPercentage.textContent = `${deductionsPercentage}%`;
}

function animateCounter(element, targetValue, prefix = '') {
    if (!element) return;
    
    const startValue = 0;
    const duration = 1000; // 1 second
    const steps = 20;
    const stepValue = (targetValue - startValue) / steps;
    const stepTime = duration / steps;
    
    let currentValue = startValue;
    let step = 0;
    
    const timer = setInterval(() => {
        currentValue += stepValue;
        step++;
        
        if (step >= steps) {
            currentValue = targetValue;
            clearInterval(timer);
        }
        
        if (prefix === '₱') {
            element.textContent = `${prefix}${Math.round(currentValue).toLocaleString('en-US')}`;
        } else {
            element.textContent = `${prefix}${Math.round(currentValue)}`;
        }
    }, stepTime);
}

// View adjustment details in modal
async function viewAdjustmentDetails(adjustmentId) {
    try {
        showLoadingModal();
        
        const response = await StockAdjustmentApiService.getStockAdjustmentById(adjustmentId);
        console.log("Stock Adjustment Details: ", response)
        
        if (response.status === 'success' && response.data) {
            currentAdjustmentDetails = response.data;
            renderAdjustmentDetailsModal(response.data);
            elements.viewModal?.classList.remove('hidden');
        } else {
            showNotification('Adjustment not found', 'error');
        }
    } catch (error) {
        console.error('Error fetching adjustment details:', error);
        showNotification('Error loading adjustment details', 'error');
    }
}

function showLoadingModal() {
    if (elements.modalContent) {
        elements.modalContent.innerHTML = `
            <div class="flex items-center justify-center py-20">
                <div class="text-center">
                    <div class="w-12 h-12 border-4 border-orange-200 border-t-orange-500 rounded-full animate-spin mx-auto mb-4"></div>
                    <p class="text-gray-600 font-medium">Loading adjustment details...</p>
                </div>
            </div>
        `;
    }
}

function renderAdjustmentDetailsModal(adjustment) {
    if (!elements.modalContent) return;
    
    const adjustmentDate = new Date(adjustment.created_at);
    const hasIncreases = adjustment.adjustment_items?.some(item => item.quantity_change > 0) || false;
    const hasDecreases = adjustment.adjustment_items?.some(item => item.quantity_change < 0) || false;
    
    let adjustmentType = 'Mixed Adjustment';
    let typeClass = 'bg-blue-100 text-blue-800';
    let typeIcon = 'fas fa-exchange-alt';
    
    if (hasIncreases && !hasDecreases) {
        adjustmentType = 'Stock Addition';
        typeClass = 'bg-green-100 text-green-800';
        typeIcon = 'fas fa-plus-circle';
    } else if (!hasIncreases && hasDecreases) {
        adjustmentType = 'Stock Deduction';
        typeClass = 'bg-red-100 text-red-800';
        typeIcon = 'fas fa-minus-circle';
    }
    
    elements.modalContent.innerHTML = `
        <div class="p-8 space-y-8">
            <!-- Adjustment Header Info -->
            <div class="bg-gradient-to-r from-gray-50 to-gray-100 rounded-2xl p-6">
                <div class="grid grid-cols-1 md:grid-cols-3 gap-6">
                    <!-- Adjustment Information -->
                    <div class="space-y-4">
                        <h3 class="text-lg font-bold text-gray-900 border-b border-gray-200 pb-2">Adjustment Information</h3>
                        <div class="space-y-2">
                            <div>
                                <span class="text-sm text-gray-600">Type:</span>
                                <span class="inline-flex items-center px-2 py-1 rounded-full text-xs font-semibold ${typeClass} ml-2">
                                    <i class="${typeIcon} mr-1"></i>
                                    ${adjustmentType}
                                </span>
                            </div>
                            <div>
                                <span class="text-sm text-gray-600">Date:</span>
                                <span class="text-sm font-semibold text-gray-900 ml-2">${adjustmentDate.toLocaleDateString('en-US', { 
                                    weekday: 'long',
                                    year: 'numeric',
                                    month: 'long',
                                    day: 'numeric'
                                })} ${adjustmentDate.toLocaleTimeString('en-US')}</span>
                            </div>
                        </div>
                    </div>

                    <!-- Location Information -->
                    <div class="space-y-4">
                        <h3 class="text-lg font-bold text-gray-900 border-b border-gray-200 pb-2">Location Information</h3>
                        <div class="space-y-2">
                            <div>
                                <span class="text-sm text-gray-600">Location:</span>
                                <span class="text-sm font-semibold text-gray-900 ml-2">${adjustment.location_name || 'Unknown'}</span>
                            </div>
                            <div>
                                <span class="text-sm text-gray-600">Category:</span>
                                <span class="text-sm font-semibold text-gray-900 ml-2">${adjustment.category_name || 'Unknown'}</span>
                            </div>
                            ${adjustment.location_type ? `
                                <div>
                                    <span class="text-sm text-gray-600">Type:</span>
                                    <span class="text-sm font-semibold text-gray-900 ml-2 capitalize">${adjustment.location_type}</span>
                                </div>
                            ` : ''}
                        </div>
                    </div>

                    <!-- Summary & Staff -->
                    <div class="space-y-4">
                        <h3 class="text-lg font-bold text-gray-900 border-b border-gray-200 pb-2">Summary & Staff</h3>
                        <div class="space-y-2">
                            <div>
                                <span class="text-sm text-gray-600">Adjusted By:</span>
                                <span class="text-sm font-semibold text-gray-900 ml-2">${adjustment.adjusted_by_name || 'Unknown'}</span>
                            </div>
                            <div>
                                <span class="text-sm text-gray-600">Total Items:</span>
                                <span class="text-sm font-semibold text-gray-900 ml-2">${adjustment.total_items || 0}</span>
                            </div>
                            <div class="pt-2 border-t border-gray-200">
                                <span class="text-lg font-bold text-orange-600">Total Impact: ₱${adjustment.absolute_value_impact}</span>
                            </div>
                        </div>
                    </div>
                </div>
            </div>

            <!-- Items Table -->
            <div class="space-y-4">
                <div class="flex items-center justify-between">
                    <h3 class="text-xl font-bold text-gray-900">Adjusted Items</h3>
                    <span class="bg-orange-100 text-orange-800 px-3 py-1 rounded-full text-sm font-medium">
                        ${adjustment.adjustment_items ? adjustment.adjustment_items.length : 0} items
                    </span>
                </div>

                <div class="overflow-x-auto">
                    <table class="w-full border border-gray-200 rounded-lg">
                        <thead class="bg-gray-50">
                            <tr>
                                <th class="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider border-b">#</th>
                                <th class="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider border-b">Product</th>
                                <th class="px-4 py-3 text-right text-xs font-medium text-gray-500 uppercase tracking-wider border-b">Old Qty</th>
                                <th class="px-4 py-3 text-right text-xs font-medium text-gray-500 uppercase tracking-wider border-b">New Qty</th>
                                <th class="px-4 py-3 text-right text-xs font-medium text-gray-500 uppercase tracking-wider border-b">Change</th>
                                <th class="px-4 py-3 text-right text-xs font-medium text-gray-500 uppercase tracking-wider border-b">Unit Price</th>
                                <th class="px-4 py-3 text-right text-xs font-medium text-gray-500 uppercase tracking-wider border-b">Impact</th>
                                <th class="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider border-b">Reason</th>
                            </tr>
                        </thead>
                        <tbody class="bg-white divide-y divide-gray-200">
                            ${adjustment.adjustment_items && adjustment.adjustment_items.length > 0 ? adjustment.adjustment_items.map((item, index) => `
                                <tr class="hover:bg-gray-50 transition-colors">
                                    <td class="px-4 py-4 text-sm text-gray-900 font-medium">${index + 1}</td>
                                    <td class="px-4 py-4">
                                        <div>
                                            <div class="text-sm font-semibold text-gray-900">${item.product_name || 'Unknown Product'}</div>
                                            ${item.brand_name ? `<div class="text-xs text-gray-500">Brand: ${item.brand_name}</div>` : ''}
                                            ${item.barcode ? `<div class="text-xs text-gray-500">Barcode: ${item.barcode}</div>` : ''}
                                        </div>
                                    </td>
                                    <td class="px-4 py-4 text-sm text-gray-900 text-right font-medium">
                                        ${parseFloat(item.old_quantity || 0).toLocaleString('en-US')}
                                    </td>
                                    <td class="px-4 py-4 text-sm text-gray-900 text-right font-medium">
                                        ${parseFloat(item.new_quantity || 0).toLocaleString('en-US')}
                                    </td>
                                    <td class="px-4 py-4 text-sm text-right font-semibold ${item.quantity_change > 0 ? 'text-green-600' : item.quantity_change < 0 ? 'text-red-600' : 'text-gray-900'}">
                                        ${item.quantity_change > 0 ? '+' : ''}${parseFloat(item.quantity_change || 0).toLocaleString('en-US')}
                                    </td>
                                    <td class="px-4 py-4 text-sm text-gray-900 text-right">
                                        ₱${parseFloat(item.unit_price || 0).toLocaleString('en-US', { minimumFractionDigits: 2 })}
                                    </td>
                                    <td class="px-4 py-4 text-sm text-right font-semibold ${item.quantity_change > 0 ? 'text-green-600' : item.quantity_change < 0 ? 'text-red-600' : 'text-gray-900'}">
                                        ₱${Math.abs(parseFloat(item.quantity_change || 0) * parseFloat(item.unit_price || 0)).toLocaleString('en-US', { minimumFractionDigits: 2 })}
                                    </td>
                                    <td class="px-4 py-4 text-sm text-gray-900">
                                        ${item.reason || 'No reason provided'}
                                    </td>
                                </tr>
                            `).join('') : `
                                <tr>
                                    <td colspan="8" class="px-4 py-8 text-center text-gray-500">
                                        No items found for this adjustment
                                    </td>
                                </tr>
                            `}
                        </tbody>
                    </table>
                </div>
            </div>
        </div>
    `;
}

// Direct Print Functions
function formatDate(dateString) {
    if (!dateString) return 'N/A';
    
    const date = new Date(dateString);
    return new Intl.DateTimeFormat('en-US', {
        year: 'numeric',
        month: 'short',
        day: 'numeric'
    }).format(date);
}

async function printSingleAdjustmentDirectly(adjustmentId) {
    try {
        // Show loading notification
        showNotification('Loading adjustment for printing...', 'info');
        
        const response = await StockAdjustmentApiService.getStockAdjustmentById(adjustmentId);
        
        if (response.status === 'success' && response.data) {
            const printContent = generateSingleAdjustmentPrintContent(response.data);
            openPrintWindow(printContent);
        } else {
            showNotification('Adjustment not found', 'error');
        }
    } catch (error) {
        console.error('Error fetching adjustment for printing:', error);
        showNotification('Error loading adjustment for printing', 'error');
    }
}

function openPrintWindow(printContent) {
    // Open print window
    const printWindow = window.open('', '_blank', 'width=1000,height=800');
    
    if (printWindow) {
        printWindow.document.write(printContent);
        printWindow.document.close();
        
        // Fallback for browsers that don't support onafterprint
        printWindow.addEventListener('beforeunload', function() {
            printWindow.close();
        });
        
    } else {
        showNotification('Please allow popups to print', 'warning');
    }
}

function generateAllAdjustmentsPrintContent() {
    const currentDate = new Date().toLocaleDateString('en-US', {
        weekday: 'long',
        year: 'numeric',
        month: 'long',
        day: 'numeric'
    });

    const totalValue = allAdjustments.reduce((sum, adjustment) => sum + Math.abs(parseFloat(adjustment.total_adjustment_value || 0)), 0);

    return `
        <!DOCTYPE html>
        <html>
        <head>
            <meta charset="utf-8">
            <script src="https://cdn.tailwindcss.com"></script>
            <title>Stock Adjustments Report</title>
            <style>
                @media print {
                    @page {
                        margin: 0.5in;
                        size: A4;
                    }
                    body {
                        margin: 0;
                        padding: 0;
                    }
                    .avoid-break {
                        page-break-inside: avoid;
                    }
                    thead {
                        display: table-header-group;
                    }
                    tr {
                        page-break-inside: avoid;
                    }
                }
                body {
                    font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif;
                    color: #000;
                }
            </style>
        </head>
        <body class="bg-white text-black">
            <div class="max-w-6xl mx-auto">
                <!-- Header Category -->
                <div class="border-b-2 border-black pb-6 mb-8 avoid-break text-center">
                    <h1 class="text-3xl font-bold text-black mb-2">STOCK ADJUSTMENTS REPORT</h1>
                    <p class="text-lg text-black">Generated on ${currentDate}</p>
                    <div class="mt-4 flex justify-center space-x-8">
                        <div class="text-center">
                            <div class="text-2xl font-bold text-black">${allAdjustments.length}</div>
                            <div class="text-sm text-black">Total Adjustments</div>
                        </div>
                        <div class="text-center">
                            <div class="text-2xl font-bold text-black">₱${totalValue.toLocaleString('en-US', { minimumFractionDigits: 2 })}</div>
                            <div class="text-sm text-black">Total Impact Value</div>
                        </div>
                    </div>
                </div>

                <!-- Adjustments Table -->
                <table class="w-full border-collapse border border-black">
                    <thead>
                        <tr class="border border-black">
                            <th class="border border-black p-3 text-left font-bold text-black bg-white">#</th>
                            <th class="border border-black p-3 text-left font-bold text-black bg-white">LOCATION</th>
                            <th class="border border-black p-3 text-left font-bold text-black bg-white">CATEGORY</th>
                            <th class="border border-black p-3 text-left font-bold text-black bg-white">TYPE</th>
                            <th class="border border-black p-3 text-left font-bold text-black bg-white">DATE</th>
                            <th class="border border-black p-3 text-right font-bold text-black bg-white">ITEMS</th>
                            <th class="border border-black p-3 text-right font-bold text-black bg-white">IMPACT VALUE</th>
                            <th class="border border-black p-3 text-left font-bold text-black bg-white">ADJUSTED BY</th>
                        </tr>
                    </thead>
                    <tbody>
                        ${allAdjustments.map((adjustment, index) => {
                            const hasIncreases = adjustment.adjustment_items?.some(item => item.quantity_change > 0) || false;
                            const hasDecreases = adjustment.adjustment_items?.some(item => item.quantity_change < 0) || false;
                            
                            let adjustmentType = 'Mixed';
                            if (hasIncreases && !hasDecreases) adjustmentType = 'Addition';
                            else if (!hasIncreases && hasDecreases) adjustmentType = 'Deduction';
                            
                            return `
                            <tr class="border border-black ${index % 2 === 0 ? 'bg-white' : 'bg-gray-50'}">
                                <td class="border border-black p-3 text-sm font-semibold text-black">${index + 1}</td>
                                <td class="border border-black p-3 text-sm font-bold text-black">${adjustment.location_name || 'Unknown'}</td>
                                <td class="border border-black p-3 text-sm text-black">${adjustment.category_name || 'Unknown'}</td>
                                <td class="border border-black p-3 text-sm text-black">${adjustmentType}</td>
                                <td class="border border-black p-3 text-sm text-black">${formatDate(adjustment.created_at)}</td>
                                <td class="border border-black p-3 text-sm text-right font-semibold text-black">${adjustment.total_items || 0}</td>
                                <td class="border border-black p-3 text-sm text-right font-bold text-black">₱${Math.abs(parseFloat(adjustment.total_adjustment_value || 0)).toLocaleString('en-US', { minimumFractionDigits: 2 })}</td>
                                <td class="border border-black p-3 text-sm text-black">${adjustment.adjusted_by_name || 'Unknown'}</td>
                            </tr>`;
                        }).join('')}
                    </tbody>
                    <tfoot>
                        <tr class="border border-black font-bold">
                            <td colspan="6" class="border border-black p-3 text-right font-bold text-black text-lg bg-white">TOTAL IMPACT VALUE:</td>
                            <td class="border border-black p-3 text-right font-bold text-black text-lg bg-white">₱${totalValue.toLocaleString('en-US', { minimumFractionDigits: 2 })}</td>
                            <td class="border border-black p-3 bg-white"></td>
                        </tr>
                    </tfoot>
                </table>

                <!-- Footer -->
                <div class="text-center text-sm text-black border-t border-black pt-4 mt-8 avoid-break">
                    <p class="font-bold text-black">This is an official stock adjustments report</p>
                    <p class="text-black">Generated on ${formatDate(new Date().toISOString())} • Printed from Stock Adjustment Management System</p>
                    <p class="text-black mt-2">Report contains ${allAdjustments.length} adjustment(s) with a total impact value of ₱${totalValue.toLocaleString('en-US', { minimumFractionDigits: 2 })}</p>
                </div>
            </div>
            
            <script>
                // Auto-print when page loads
                window.onload = function() {
                    window.print();
                };
                
                // Close window after printing (for most browsers)
                window.onafterprint = function() {
                    window.close();
                };
            </script>
        </body>
        </html>
    `;
}

function generateSingleAdjustmentPrintContent(adjustment) {
    if (!adjustment) return '';
    console.log("Adjustment data: ", adjustment)

    const adjustmentDate = new Date(adjustment.created_at);
    const hasIncreases = adjustment.adjustment_items?.some(item => item.quantity_change > 0) || false;
    const hasDecreases = adjustment.adjustment_items?.some(item => item.quantity_change < 0) || false;
    
    let adjustmentType = 'Mixed Adjustment';
    if (hasIncreases && !hasDecreases) adjustmentType = 'Stock Addition';
    else if (!hasIncreases && hasDecreases) adjustmentType = 'Stock Deduction';
    
    return `
        <!DOCTYPE html>
        <html>
        <head>
            <meta charset="utf-8">
            <script src="https://cdn.tailwindcss.com"></script>
            <title>Stock Adjustment #${adjustment.adjustment_id}</title>
            <style>
                @media print {
                    @page {
                        margin: 0.5in;
                        size: A4;
                    }
                    body {
                        margin: 0;
                        padding: 0;
                    }
                    .avoid-break {
                        page-break-inside: avoid;
                    }
                    thead {
                        display: table-header-group;
                    }
                    tr {
                        page-break-inside: avoid;
                    }
                }
                body {
                    font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif;
                    color: #000;
                }
            </style>
        </head>
        <body class="bg-white text-black">
            <div class="max-w-4xl mx-auto">
                <!-- Adjustment Header -->
                <div class="text-center border-b-2 border-black pb-6 mb-8 avoid-break">
                    <h1 class="text-3xl font-bold text-black mb-2">STOCK ADJUSTMENT</h1>
                    <h2 class="text-xl text-black mb-4">${adjustmentType}</h2>
                    <p class="text-lg text-black">Adjusted on ${adjustmentDate.toLocaleDateString('en-US', {
                        weekday: 'long',
                        year: 'numeric',
                        month: 'long',
                        day: 'numeric'
                    })}</p>
                </div>

                <!-- Adjustment Details -->
                <div class="grid grid-cols-2 gap-8 mb-8 avoid-break">
                    <div class="border border-black p-4">
                        <h3 class="font-bold text-black text-lg mb-3 border-b border-black pb-2">ADJUSTMENT INFORMATION</h3>
                        <div class="space-y-2">
                            <div class="text-sm"><span class="font-bold text-black">Type:</span> ${adjustmentType}</div>
                            <div class="text-sm"><span class="font-bold text-black">Date:</span> ${adjustmentDate.toLocaleDateString('en-US')} ${adjustmentDate.toLocaleTimeString('en-US')}</div>
                            <div class="text-sm"><span class="font-bold text-black">Adjusted By:</span> ${adjustment.adjusted_by_name || 'Unknown'}</div>
                        </div>
                    </div>

                    <div class="border border-black p-4">
                        <h3 class="font-bold text-black text-lg mb-3 border-b border-black pb-2">LOCATION INFORMATION</h3>
                        <div class="space-y-2">
                            <div class="text-sm"><span class="font-bold text-black">Location:</span> ${adjustment.location_name || 'Unknown'}</div>
                            <div class="text-sm"><span class="font-bold text-black">Category:</span> ${adjustment.category_name || 'Unknown'}</div>
                            ${adjustment.location_type ? `<div class="text-sm"><span class="font-bold text-black">Type:</span> ${adjustment.location_type}</div>` : ''}
                            <div class="text-sm"><span class="font-bold text-black">Total Items:</span> ${adjustment.total_items || 0}</div>
                        </div>
                    </div>
                </div>

                <!-- Items Table -->
                <div class="mb-8">
                    <h3 class="font-bold text-black text-lg mb-4 border-b border-black pb-2">ADJUSTED ITEMS</h3>
                    <table class="w-full border-collapse border border-black">
                        <thead>
                            <tr class="border border-black">
                                <th class="border border-black p-3 text-left font-bold text-black bg-white">#</th>
                                <th class="border border-black p-3 text-left font-bold text-black bg-white">PRODUCT</th>
                                <th class="border border-black p-3 text-center font-bold text-black bg-white">OLD QTY</th>
                                <th class="border border-black p-3 text-center font-bold text-black bg-white">NEW QTY</th>
                                <th class="border border-black p-3 text-center font-bold text-black bg-white">CHANGE</th>
                                <th class="border border-black p-3 text-right font-bold text-black bg-white">UNIT PRICE</th>
                                <th class="border border-black p-3 text-right font-bold text-black bg-white">IMPACT</th>
                                <th class="border border-black p-3 text-left font-bold text-black bg-white">REASON</th>
                            </tr>
                        </thead>
                        <tbody>
                            ${adjustment.adjustment_items && adjustment.adjustment_items.length > 0 ? adjustment.adjustment_items.map((item, index) => `
                                <tr class="border border-black ${index % 2 === 0 ? 'bg-white' : 'bg-gray-50'}">
                                    <td class="border border-black p-3 text-sm font-semibold text-black">${index + 1}</td>
                                    <td class="border border-black p-3 text-sm text-black">
                                        <div class="font-bold text-black">${item.product_name || 'Unknown Product'}</div>
                                        ${item.brand_name ? `<div class="text-xs text-black">Brand: ${item.brand_name}</div>` : ''}
                                        ${item.barcode ? `<div class="text-xs text-black">Barcode: ${item.barcode}</div>` : ''}
                                    </td>
                                    <td class="border border-black p-3 text-sm text-center font-semibold text-black">
                                        ${parseFloat(item.old_quantity || 0).toLocaleString('en-US')}
                                    </td>
                                    <td class="border border-black p-3 text-sm text-center font-semibold text-black">
                                        ${parseFloat(item.new_quantity || 0).toLocaleString('en-US')}
                                    </td>
                                    <td class="border border-black p-3 text-sm text-center font-bold text-black">
                                        ${item.quantity_change > 0 ? '+' : ''}${parseFloat(item.quantity_change || 0).toLocaleString('en-US')}
                                    </td>
                                    <td class="border border-black p-3 text-sm text-right font-semibold text-black">
                                        ₱${parseFloat(item.unit_price || 0).toLocaleString('en-US', { minimumFractionDigits: 2 })}
                                    </td>
                                    <td class="border border-black p-3 text-sm text-right font-bold text-black">
                                        ₱${Math.abs(parseFloat(item.quantity_change || 0) * parseFloat(item.unit_price || 0)).toLocaleString('en-US', { minimumFractionDigits: 2 })}
                                    </td>
                                    <td class="border border-black p-3 text-sm text-black">
                                        ${item.reason || 'No reason provided'}
                                    </td>
                                </tr>
                            `).join('') : `
                                <tr class="border border-black">
                                    <td colspan="8" class="border border-black p-8 text-center text-black">
                                        No items found for this adjustment
                                    </td>
                                </tr>
                            `}
                        </tbody>
                        <tfoot>
                            <tr class="border border-black font-bold">
                                <td colspan="6" class="border border-black p-3 text-right font-bold text-black text-lg bg-white">TOTAL IMPACT:</td>
                                <td class="border border-black p-3 text-right font-bold text-black text-lg bg-white">
                                    ₱${adjustment.absolute_value_impact}
                                </td>
                                <td class="border border-black p-3 bg-white"></td>
                            </tr>
                        </tfoot>
                    </table>
                </div>

                <!-- Adjustment Footer -->
                <div class="border-t border-black pt-6 text-center text-sm text-black avoid-break">
                    <p class="font-bold text-black">Official Stock Adjustment Record</p>
                    <p class="text-black mt-2">This adjustment was processed automatically by the Stock Adjustment Management System</p>
                </div>
            </div>
            
            <script>
                // Auto-print when page loads
                window.onload = function() {
                    window.print();
                };
                
                // Close window after printing (for most browsers)
                window.onafterprint = function() {
                    window.close();
                };
            </script>
        </body>
        </html>
    `;
}

function printAllAdjustmentsDirectly() {
    if (allAdjustments.length === 0) {
        showNotification('No adjustments to print', 'error');
        return;
    }

    try {
        // Show loading notification
        showNotification('Loading adjustments for printing...', 'info');
        
        const printContent = generateAllAdjustmentsPrintContent();
        openPrintWindow(printContent);
        
    } catch (error) {
        console.error('Error printing adjustments:', error);
        showNotification('Error printing adjustments', 'error');
    }
}

export function filterAdjustments() {
    const searchTerm = elements.searchInput.value.toLowerCase().trim();
    const typeFilter = elements.typeFilter.value;
    
    let filtered = allAdjustments.filter(adjustment => {
        const matchesSearch = !searchTerm || 
            adjustment.location_name.toLowerCase().includes(searchTerm) ||
            adjustment.category_name.toLowerCase().includes(searchTerm) ||
            (adjustment.adjusted_by_name && adjustment.adjusted_by_name.toLowerCase().includes(searchTerm));
        
        const matchesType = !typeFilter || 
            (typeFilter === 'add' && adjustment.adjustment_items?.some(item => item.quantity_change > 0)) ||
            (typeFilter === 'deduct' && adjustment.adjustment_items?.some(item => item.quantity_change < 0));
        
        return matchesSearch && matchesType;
    });
    
    currentPage = 1; // Reset to first page
    renderAdjustments(filtered);
}

export async function searchAdjustments(searchTerm) {
    try {
        // If search is empty, load all adjustments
        if (searchTerm.trim() === '') {
            initializeStockAdjustments();
            return;
        }
        
        // For now, we'll filter locally. You could implement server-side search if needed
        filterAdjustments();
    } catch (error) {
        console.error('Error searching adjustments:', error);
        showNotification('Error searching adjustments', 'error');
    }
}

export async function initializeStockAdjustments() {
    try {
        const response = await StockAdjustmentApiService.getAllStockAdjustments();
        if (response.status === 'success') {
            allAdjustments = response.data;
            currentPage = 1; // Reset to first page
            renderAdjustments(allAdjustments);
        } else {
            console.error('Error loading stock adjustments:', response.message);
            showNotification('Error loading stock adjustments', 'error');
        }
    } catch (error) {
        console.error('Error initializing stock adjustments:', error);
        showNotification('Error loading stock adjustments', 'error');
    }
}

async function exportAdjustment(adjustmentId) {
    console.log('Exporting adjustment:', adjustmentId);
    try {
        // Find the adjustment
        const adjustment = allAdjustments.find(adj => adj.adjustment_id === adjustmentId);
        if (!adjustment) {
            showNotification('Adjustment not found', 'error');
            return;
        }

        // Create CSV content
        let csvContent = "Product Code,Product Name,Old Quantity,New Quantity,Change,Reason,Unit Price,Total Impact\n";
        
        if (adjustment.adjustment_items) {
            adjustment.adjustment_items.forEach(item => {
                const change = item.quantity_change || 0;
                const totalImpact = Math.abs(change * parseFloat(item.unit_price || 0));
                csvContent += `"${item.barcode || 'N/A'}","${item.product_name}","${item.old_quantity}","${item.new_quantity}","${change}","${item.reason || ''}","₱${parseFloat(item.unit_price || 0).toFixed(2)}","₱${totalImpact.toFixed(2)}"\n`;
            });
        }

        // Create and download file
        const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
        const link = document.createElement('a');
        const url = URL.createObjectURL(blob);
        link.setAttribute('href', url);
        link.setAttribute('download', `stock_adjustment_${adjustment.location_name}_${new Date(adjustment.created_at).toISOString().split('T')[0]}.csv`);
        link.style.visibility = 'hidden';
        document.body.appendChild(link);
        link.click();
        document.body.removeChild(link);
        
        showNotification('Adjustment exported successfully!', 'success');
    } catch (error) {
        console.error('Error exporting adjustment:', error);
        showNotification('Error exporting adjustment', 'error');
    }
}

export async function exportAllAdjustments() {
    try {
        if (allAdjustments.length === 0) {
            showNotification('No adjustments to export', 'warning');
            return;
        }

        // Create CSV content
        let csvContent = "Date,Location,Category,Type,Items Count,Total Value,Adjusted By\n";
        
        allAdjustments.forEach(adjustment => {
            const adjustmentDate = new Date(adjustment.created_at).toLocaleDateString();
            const hasIncreases = adjustment.adjustment_items?.some(item => item.quantity_change > 0) || false;
            const hasDecreases = adjustment.adjustment_items?.some(item => item.quantity_change < 0) || false;
            
            let type = 'Mixed';
            if (hasIncreases && !hasDecreases) type = 'Stock Addition';
            else if (!hasIncreases && hasDecreases) type = 'Stock Deduction';
            
            const totalValue = Math.abs(parseFloat(adjustment.total_adjustment_value || 0));
            
            csvContent += `"${adjustmentDate}","${adjustment.location_name}","${adjustment.category_name}","${type}","${adjustment.total_items || 0}","₱${totalValue.toFixed(2)}","${adjustment.adjusted_by_name || 'N/A'}"\n`;
        });

        // Create and download file
        const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
        const link = document.createElement('a');
        const url = URL.createObjectURL(blob);
        link.setAttribute('href', url);
        link.setAttribute('download', `all_stock_adjustments_${new Date().toISOString().split('T')[0]}.csv`);
        link.style.visibility = 'hidden';
        document.body.appendChild(link);
        link.click();
        document.body.removeChild(link);
        
        showNotification('All adjustments exported successfully!', 'success');
    } catch (error) {
        console.error('Error exporting adjustments:', error);
        showNotification('Error exporting adjustments', 'error');
    }
}

export function setupEventListeners() {
    // Search functionality with debounce
    let searchTimeout;
    if (elements.searchInput) {
        elements.searchInput.addEventListener('input', (e) => {
            clearTimeout(searchTimeout);
            searchTimeout = setTimeout(() => {
                filterAdjustments();
            }, 300);
        });
    }

    // Type filter
    if (elements.typeFilter) {
        elements.typeFilter.addEventListener('change', () => {
            filterAdjustments();
        });
    }

    // New adjustment button
    if (elements.newAdjustmentBtn) {
        elements.newAdjustmentBtn.addEventListener('click', () => {
            openStockAdjustmentModal();
        });
    }

    // Export button
    if (elements.exportBtn) {
        elements.exportBtn.addEventListener('click', () => {
            exportAllAdjustments();
        });
    }

    // Print all functionality
    const printAllBtn = document.querySelector('#print-all-adjustments');
    if (printAllBtn) {
        printAllBtn.addEventListener('click', printAllAdjustmentsDirectly);
    }

    // Modal close events
    document.querySelector('#close-modal-btn')?.addEventListener('click', () => {
        if (elements.viewModal) {
            elements.viewModal.classList.add('hidden');
        }
    });

    // Print adjustment from modal
    document.querySelector('#print-adjustment-btn')?.addEventListener('click', () => {
        if (currentAdjustmentDetails) {
            const printContent = generateSingleAdjustmentPrintContent(currentAdjustmentDetails);
            openPrintWindow(printContent);
            if (elements.viewModal) {
                elements.viewModal.classList.add('hidden');
            }
        }
    });

    // Close modals on backdrop click
    elements.viewModal?.addEventListener('click', (e) => {
        if (e.target === elements.viewModal) {
            elements.viewModal.classList.add('hidden');
        }
    });

    // Table event delegation
    if (elements.adjustmentsTable) {
        elements.adjustmentsTable.addEventListener('click', (e) => {
            const viewBtn = e.target.closest('.view-btn');
            const exportBtn = e.target.closest('.export-btn');
            const printBtn = e.target.closest('.print-single-btn');
            
            if (viewBtn) {
                e.preventDefault();
                const adjustmentId = viewBtn.dataset.id;
                viewAdjustmentDetails(adjustmentId);
            }
            
            if (exportBtn) {
                e.preventDefault();
                const adjustmentId = exportBtn.dataset.id;
                exportAdjustment(adjustmentId);
            }

            if (printBtn) {
                e.preventDefault();
                const adjustmentId = printBtn.dataset.id;
                printSingleAdjustmentDirectly(adjustmentId);
            }
        });
    }

    // Event delegation for dynamic buttons
    document.addEventListener('click', (e) => {
        // Pagination buttons
        const pageBtn = e.target.closest('.page-btn');
        const prevBtn = e.target.closest('.page-prev');
        const nextBtn = e.target.closest('.page-next');
        
        if (pageBtn && !pageBtn.disabled) {
            const page = parseInt(pageBtn.dataset.page);
            if (page && page !== currentPage) {
                currentPage = page;
                renderAdjustments(filteredAdjustments);
                window.scrollTo({ top: 0, behavior: 'smooth' });
            }
        }
        
        if (prevBtn && !prevBtn.disabled && currentPage > 1) {
            currentPage--;
            renderAdjustments(filteredAdjustments);
            window.scrollTo({ top: 0, behavior: 'smooth' });
        }
        
        if (nextBtn && !nextBtn.disabled && currentPage < Math.ceil(filteredAdjustments.length / ADJUSTMENTS_PER_PAGE)) {
            currentPage++;
            renderAdjustments(filteredAdjustments);
            window.scrollTo({ top: 0, behavior: 'smooth' });
        }
    });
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