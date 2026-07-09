// purchaseReturnsUtils.js - Complete Purchase Returns Management
import PurchaseReturnsApiService from '../../api/purchaseReturnsApiService.js';
import { openPurchaseReturnModal } from './purchaseReturnModal.js';

const RETURNS_PER_PAGE = 10;
let currentPage = 1;
let allReturns = [];
let filteredReturns = [];
let currentReturnDetails = null;

const elements = {
    returnsTable: document.querySelector('#returns-table tbody'),
    searchInput: document.querySelector('#search-returns'),
    supplierFilter: document.querySelector('#supplier-filter'),
    newReturnBtn: document.querySelector('#new-return-btn'),
    exportBtn: document.querySelector('#export-returns'),
    printAllBtn: document.querySelector('#print-all-returns'),
    totalReturnsCount: document.querySelector('#total-returns-count'),
    monthlyReturnsCount: document.querySelector('#monthly-returns-count'),
    totalReturnValue: document.querySelector('#total-return-value'),
    monthlyPercentage: document.querySelector('#monthly-percentage'),
    viewModal: document.querySelector('#view-return-modal'),
    modalContent: document.querySelector('#return-modal-content')
};

function renderReturnRow(returnItem) {
    const returnDate = new Date(returnItem.return_date);
    const itemCount = returnItem.item_count || 0;
    const totalAmount = parseFloat(returnItem.total_amount || 0);

    return `
        <tr class="group bg-white border-b border-gray-100 transition-all duration-300 hover:shadow-lg hover:shadow-red-100 hover:border-red-200">
            <!-- Return ID Column -->
            <td class="px-4 lg:px-8 py-6">
                <div class="flex items-center space-x-3">
                    <div class="w-10 h-10 bg-gradient-to-br from-red-400 to-red-600 rounded-xl flex items-center justify-center shadow-md group-hover:shadow-lg group-hover:scale-105 transition-all duration-300">
                        <i class="fas fa-undo text-white text-sm"></i>
                    </div>
                    <div>
                        <div class="text-sm font-bold text-gray-900 group-hover:text-red-700 transition-colors duration-200">
                            ${returnItem.purchase_return_id.substring(0, 8).toUpperCase()}
                        </div>
                        <div class="text-xs text-gray-500">Return ID</div>
                    </div>
                </div>
            </td>
            
            <!-- Supplier Column -->
            <td class="px-4 lg:px-8 py-6">
                <div class="text-sm font-bold text-gray-900">${returnItem.supplier_name}</div>
                <div class="text-xs text-gray-500">${returnItem.location_name}</div>
            </td>
            
            <!-- Original Receipt Column -->
            <td class="px-4 lg:px-8 py-6">
                <div class="text-sm font-bold text-gray-900">${returnItem.supplier_receipt || 'N/A'}</div>
                <div class="text-xs text-gray-500">Receipt</div>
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
            
            <!-- Total Amount Column -->
            <td class="px-4 lg:px-8 py-6">
                <div class="text-sm font-bold text-red-600">
                    ₱${totalAmount.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                </div>
                <div class="text-xs text-gray-500">return value</div>
            </td>
            
            <!-- Return Date Column -->
            <td class="px-4 lg:px-8 py-6">
                <div class="text-sm">
                    <div class="font-medium text-gray-900">
                        ${returnDate.toLocaleDateString('en-US', { 
                            month: 'short', 
                            day: 'numeric', 
                            year: 'numeric' 
                        })}
                    </div>
                    <div class="text-xs text-gray-500">
                        ${returnDate.toLocaleTimeString('en-US', { 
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
                            data-id="${returnItem.purchase_return_id}" 
                            title="View Details">
                        <i class="fas fa-eye text-xs"></i>
                    </button>
                    
                    <!-- Print Button -->
                    <button class="print-single-btn w-8 h-8 bg-green-500 hover:bg-green-600 text-white rounded-lg flex items-center justify-center shadow-sm hover:shadow-md transition-all duration-200 hover:scale-105" 
                            data-id="${returnItem.purchase_return_id}" 
                            title="Print Return">
                        <i class="fas fa-print text-xs"></i>
                    </button>
                    
                    <!-- Export Button -->
                    <button class="export-btn w-8 h-8 bg-emerald-500 hover:bg-emerald-600 text-white rounded-lg flex items-center justify-center shadow-sm hover:shadow-md transition-all duration-200 hover:scale-105" 
                            data-id="${returnItem.purchase_return_id}" 
                            title="Export Return">
                        <i class="fas fa-download text-xs"></i>
                    </button>
                </div>
            </td>
        </tr>
    `;
}

export function renderPurchaseReturns(returns) {
    filteredReturns = returns || [];
    const startIndex = (currentPage - 1) * RETURNS_PER_PAGE;
    const endIndex = startIndex + RETURNS_PER_PAGE;
    const returnsToDisplay = filteredReturns.slice(startIndex, endIndex);
    
    elements.returnsTable.innerHTML = '';
    
    if (returnsToDisplay.length === 0) {
        elements.returnsTable.innerHTML = `
            <tr>
                <td colspan="7" class="px-4 lg:px-8 py-20">
                    <div class="flex flex-col items-center justify-center text-center max-w-md mx-auto">
                        <!-- Empty State Icon -->
                        <div class="relative mb-8">
                            <div class="w-24 h-24 bg-gradient-to-br from-gray-100 to-gray-200 rounded-full flex items-center justify-center shadow-lg">
                                <i class="fas fa-undo text-4xl text-gray-400"></i>
                            </div>
                            <div class="absolute -top-2 -right-2 w-8 h-8 bg-red-500 rounded-full flex items-center justify-center shadow-md">
                                <i class="fas fa-plus text-white text-sm"></i>
                            </div>
                        </div>
                        
                        <!-- Empty State Content -->
                        <h3 class="text-xl font-bold text-gray-900 mb-3">No Purchase Returns Found</h3>
                        <p class="text-gray-500 mb-6 max-w-sm leading-relaxed">
                            ${elements.searchInput?.value || elements.supplierFilter?.value ? 
                                "Your filters didn't match any returns. Try different criteria or create a new return." :
                                "You haven't created any purchase returns yet. Start by returning products to suppliers."
                            }
                        </p>
                        
                        <!-- Action Buttons -->
                        <div class="flex flex-col sm:flex-row items-center gap-3">
                            <button id="empty-state-add-btn" class="px-6 py-3 bg-gradient-to-r from-red-500 to-red-600 hover:from-red-600 hover:to-red-700 text-white rounded-xl font-semibold shadow-lg shadow-red-500/25 hover:shadow-red-500/40 transition-all duration-300 hover:scale-105 flex items-center space-x-2">
                                <i class="fas fa-plus"></i>
                                <span>New Purchase Return</span>
                            </button>
                            ${(elements.searchInput?.value || elements.supplierFilter?.value) ? `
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
            openPurchaseReturnModal();
        });
        
        document.querySelector('#clear-filters-btn')?.addEventListener('click', () => {
            elements.searchInput.value = '';
            elements.supplierFilter.value = '';
            filterPurchaseReturns();
        });
        
        return;
    }
    
    returnsToDisplay.forEach(returnItem => {
        elements.returnsTable.innerHTML += renderReturnRow(returnItem);
    });
    
    updatePaginationUI(filteredReturns.length);
    updateStatsCards(allReturns);
}

function updatePaginationUI(totalReturns) {
    const totalPages = Math.ceil(totalReturns / RETURNS_PER_PAGE);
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
                <button class="page-prev ${currentPage === 1 ? 'opacity-50 cursor-not-allowed' : 'hover:bg-gray-100'} w-10 h-10 flex items-center justify-center rounded-lg transition-all duration-200 text-gray-600 hover:text-red-600" ${currentPage === 1 ? 'disabled' : ''}>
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
                                'bg-gradient-to-r from-red-500 to-red-600 text-white shadow-lg shadow-red-500/25' : 
                                'text-gray-600 hover:bg-gray-100 hover:text-red-600'
                            } w-10 h-10 flex items-center justify-center rounded-lg font-medium text-sm transition-all duration-200" 
                            data-page="${page}">
                                ${page}
                            </button>
                        `;
                    }).join('')}
                </div>
                
                <button class="page-next ${currentPage === totalPages ? 'opacity-50 cursor-not-allowed' : 'hover:bg-gray-100'} w-10 h-10 flex items-center justify-center rounded-lg transition-all duration-200 text-gray-600 hover:text-red-600" ${currentPage === totalPages ? 'disabled' : ''}>
                    <i class="fas fa-chevron-right"></i>
                </button>
            </div>
            
            <div class="text-sm text-gray-500">
                Showing ${((currentPage - 1) * RETURNS_PER_PAGE) + 1} to ${Math.min(currentPage * RETURNS_PER_PAGE, totalReturns)} of ${totalReturns} returns
            </div>
        </nav>
    `;
}

function updateStatsCards(returns) {
    let totalReturns = returns.length;
    let monthlyReturns = 0;
    let pendingReturns = 0; // This would need status field in backend
    let totalValue = 0;

    const currentMonth = new Date().getMonth();
    const currentYear = new Date().getFullYear();

    returns.forEach(returnItem => {
        const returnValue = parseFloat(returnItem.total_amount || 0);
        totalValue += returnValue;

        const returnDate = new Date(returnItem.return_date);
        if (returnDate.getMonth() === currentMonth && returnDate.getFullYear() === currentYear) {
            monthlyReturns++;
        }

        // For pending returns, you'd check status field if available
        // For now, assume all are processed
    });

    const monthlyPercentage = totalReturns > 0 ? ((monthlyReturns / totalReturns) * 100).toFixed(1) : 0;

    // Animate counter updates
    animateCounter(elements.totalReturnsCount, totalReturns);
    animateCounter(elements.monthlyReturnsCount, monthlyReturns);
    animateCounter(elements.totalReturnValue, totalValue, '₱');

    if (elements.monthlyPercentage) elements.monthlyPercentage.textContent = `${monthlyPercentage}%`;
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

// View return details in modal
async function viewReturnDetails(returnId) {
    try {
        showLoadingModal();
        
        const response = await PurchaseReturnsApiService.getPurchaseReturnDetails(returnId);
        
        if (response.status === 'success' && response.data) {
            currentReturnDetails = response.data;
            renderReturnDetailsModal(response.data);
            elements.viewModal?.classList.remove('hidden');
        } else {
            showNotification('Return not found', 'error');
        }
    } catch (error) {
        console.error('Error fetching return details:', error);
        showNotification('Error loading return details', 'error');
    }
}

function showLoadingModal() {
    if (elements.modalContent) {
        elements.modalContent.innerHTML = `
            <div class="flex items-center justify-center py-20">
                <div class="text-center">
                    <div class="w-12 h-12 border-4 border-red-200 border-t-red-500 rounded-full animate-spin mx-auto mb-4"></div>
                    <p class="text-gray-600 font-medium">Loading return details...</p>
                </div>
            </div>
        `;
    }
}

function renderReturnDetailsModal(returnData) {
    if (!elements.modalContent) return;
    
    const returnDate = new Date(returnData.return_date);
    const totalAmount = parseFloat(returnData.total_amount || 0);
    
    elements.modalContent.innerHTML = `
        <div class="p-8 space-y-8">
            <!-- Return Header Info -->
            <div class="bg-gradient-to-r from-gray-50 to-gray-100 rounded-2xl p-6">
                <div class="grid grid-cols-1 md:grid-cols-3 gap-6">
                    <!-- Return Information -->
                    <div class="space-y-4">
                        <h3 class="text-lg font-bold text-gray-900 border-b border-gray-200 pb-2">Return Information</h3>
                        <div class="space-y-2">
                            <div>
                                <span class="text-sm text-gray-600">Return ID:</span>
                                <span class="text-sm font-semibold text-gray-900 ml-2">${returnData.purchase_return_id.substring(0, 12).toUpperCase()}</span>
                            </div>
                            <div>
                                <span class="text-sm text-gray-600">Date:</span>
                                <span class="text-sm font-semibold text-gray-900 ml-2">${returnDate.toLocaleDateString('en-US', { 
                                    weekday: 'long',
                                    year: 'numeric',
                                    month: 'long',
                                    day: 'numeric'
                                })} ${returnDate.toLocaleTimeString('en-US')}</span>
                            </div>
                            <div>
                                <span class="text-sm text-gray-600">Original Receipt:</span>
                                <span class="text-sm font-semibold text-gray-900 ml-2">${returnData.supplier_receipt || 'N/A'}</span>
                            </div>
                        </div>
                    </div>

                    <!-- Supplier Information -->
                    <div class="space-y-4">
                        <h3 class="text-lg font-bold text-gray-900 border-b border-gray-200 pb-2">Supplier Information</h3>
                        <div class="space-y-2">
                            <div>
                                <span class="text-sm text-gray-600">Supplier:</span>
                                <span class="text-sm font-semibold text-gray-900 ml-2">${returnData.supplier_name || 'Unknown'}</span>
                            </div>
                            ${returnData.contact_person ? `
                                <div>
                                    <span class="text-sm text-gray-600">Contact:</span>
                                    <span class="text-sm font-semibold text-gray-900 ml-2">${returnData.contact_person}</span>
                                </div>
                            ` : ''}
                            ${returnData.supplier_phone ? `
                                <div>
                                    <span class="text-sm text-gray-600">Phone:</span>
                                    <span class="text-sm font-semibold text-gray-900 ml-2">${returnData.supplier_phone}</span>
                                </div>
                            ` : ''}
                            <div>
                                <span class="text-sm text-gray-600">Location:</span>
                                <span class="text-sm font-semibold text-gray-900 ml-2">${returnData.location_name || 'Unknown'}</span>
                            </div>
                        </div>
                    </div>

                    <!-- Summary & Staff -->
                    <div class="space-y-4">
                        <h3 class="text-lg font-bold text-gray-900 border-b border-gray-200 pb-2">Summary</h3>
                        <div class="space-y-2">
                            <div>
                                <span class="text-sm text-gray-600">Returned By:</span>
                                <span class="text-sm font-semibold text-gray-900 ml-2">${returnData.returned_by_name || 'Unknown'}</span>
                            </div>
                            <div>
                                <span class="text-sm text-gray-600">Total Items:</span>
                                <span class="text-sm font-semibold text-gray-900 ml-2">${returnData.item_count || 0}</span>
                            </div>
                            ${returnData.reason ? `
                                <div class="pt-2">
                                    <span class="text-sm text-gray-600">Reason:</span>
                                    <p class="text-sm text-gray-900 mt-1 p-2 bg-gray-50 rounded">${returnData.reason}</p>
                                </div>
                            ` : ''}
                            <div class="pt-2 border-t border-gray-200">
                                <span class="text-lg font-bold text-red-600">Total Return: ₱${totalAmount.toLocaleString('en-US', { minimumFractionDigits: 2 })}</span>
                            </div>
                        </div>
                    </div>
                </div>
            </div>

            <!-- Items Table -->
            <div class="space-y-4">
                <div class="flex items-center justify-between">
                    <h3 class="text-xl font-bold text-gray-900">Returned Items</h3>
                    <span class="bg-red-100 text-red-800 px-3 py-1 rounded-full text-sm font-medium">
                        ${returnData.items ? returnData.items.length : 0} items
                    </span>
                </div>

                <div class="overflow-x-auto">
                    <table class="w-full border border-gray-200 rounded-lg">
                        <thead class="bg-gray-50">
                            <tr>
                                <th class="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider border-b">#</th>
                                <th class="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider border-b">Product</th>
                                <th class="px-4 py-3 text-right text-xs font-medium text-gray-500 uppercase tracking-wider border-b">Return Qty</th>
                                <th class="px-4 py-3 text-right text-xs font-medium text-gray-500 uppercase tracking-wider border-b">Unit Cost</th>
                                <th class="px-4 py-3 text-right text-xs font-medium text-gray-500 uppercase tracking-wider border-b">Total Cost</th>
                            </tr>
                        </thead>
                        <tbody class="bg-white divide-y divide-gray-200">
                            ${returnData.items && returnData.items.length > 0 ? returnData.items.map((item, index) => `
                                <tr class="hover:bg-gray-50 transition-colors">
                                    <td class="px-4 py-4 text-sm text-gray-900 font-medium">${index + 1}</td>
                                    <td class="px-4 py-4">
                                        <div>
                                            <div class="text-sm font-semibold text-gray-900">${item.product_name || 'Unknown Product'}</div>
                                            ${item.brand_name ? `<div class="text-xs text-gray-500">Brand: ${item.brand_name}</div>` : ''}
                                            ${item.barcode ? `<div class="text-xs text-gray-500">Barcode: ${item.barcode}</div>` : ''}
                                            ${item.unit_name ? `<div class="text-xs text-gray-500">Unit: ${item.unit_name}</div>` : ''}
                                        </div>
                                    </td>
                                    <td class="px-4 py-4 text-sm text-gray-900 text-right font-medium">
                                        ${parseFloat(item.quantity_return || 0).toLocaleString('en-US')}
                                    </td>
                                    <td class="px-4 py-4 text-sm text-gray-900 text-right">
                                        ₱${parseFloat(item.unit_cost || 0).toLocaleString('en-US', { minimumFractionDigits: 2 })}
                                    </td>
                                    <td class="px-4 py-4 text-sm text-red-600 text-right font-semibold">
                                        ₱${parseFloat(item.total_cost || 0).toLocaleString('en-US', { minimumFractionDigits: 2 })}
                                    </td>
                                </tr>
                            `).join('') : `
                                <tr>
                                    <td colspan="5" class="px-4 py-8 text-center text-gray-500">
                                        No items found for this return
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

// Print Functions
function formatDate(dateString) {
    if (!dateString) return 'N/A';
    
    const date = new Date(dateString);
    return new Intl.DateTimeFormat('en-US', {
        year: 'numeric',
        month: 'short',
        day: 'numeric'
    }).format(date);
}

async function printSingleReturnDirectly(returnId) {
    try {
        showNotification('Loading return for printing...', 'info');
        
        const response = await PurchaseReturnsApiService.getPurchaseReturnDetails(returnId);
        
        if (response.status === 'success' && response.data) {
            const printContent = generateSingleReturnPrintContent(response.data);
            openPrintWindow(printContent);
        } else {
            showNotification('Return not found', 'error');
        }
    } catch (error) {
        console.error('Error fetching return for printing:', error);
        showNotification('Error loading return for printing', 'error');
    }
}

function openPrintWindow(printContent) {
    const printWindow = window.open('', '_blank', 'width=1000,height=800');
    
    if (printWindow) {
        printWindow.document.write(printContent);
        printWindow.document.close();
        
        printWindow.addEventListener('beforeunload', function() {
            printWindow.close();
        });
        
    } else {
        showNotification('Please allow popups to print', 'warning');
    }
}

function generateAllReturnsPrintContent() {
    const currentDate = new Date().toLocaleDateString('en-US', {
        weekday: 'long',
        year: 'numeric',
        month: 'long',
        day: 'numeric'
    });

    const totalValue = allReturns.reduce((sum, returnItem) => sum + parseFloat(returnItem.total_amount || 0), 0);

    return `
        <!DOCTYPE html>
        <html>
        <head>
            <meta charset="utf-8">
            <script src="https://cdn.tailwindcss.com"></script>
            <title>Purchase Returns Report</title>
            <style>
                @media print {
                    @page { margin: 0.5in; size: A4; }
                    body { margin: 0; padding: 0; }
                    .avoid-break { page-break-inside: avoid; }
                    thead { display: table-header-group; }
                    tr { page-break-inside: avoid; }
                }
                body { font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif; color: #000; }
            </style>
        </head>
        <body class="bg-white text-black">
            <div class="max-w-6xl mx-auto">
                <div class="border-b-2 border-black pb-6 mb-8 avoid-break text-center">
                    <h1 class="text-3xl font-bold text-black mb-2">PURCHASE RETURNS REPORT</h1>
                    <p class="text-lg text-black">Generated on ${currentDate}</p>
                    <div class="mt-4 flex justify-center space-x-8">
                        <div class="text-center">
                            <div class="text-2xl font-bold text-black">${allReturns.length}</div>
                            <div class="text-sm text-black">Total Returns</div>
                        </div>
                        <div class="text-center">
                            <div class="text-2xl font-bold text-black">₱${totalValue.toLocaleString('en-US', { minimumFractionDigits: 2 })}</div>
                            <div class="text-sm text-black">Total Return Value</div>
                        </div>
                    </div>
                </div>

                <table class="w-full border-collapse border border-black">
                    <thead>
                        <tr class="border border-black">
                            <th class="border border-black p-3 text-left font-bold text-black bg-white">#</th>
                            <th class="border border-black p-3 text-left font-bold text-black bg-white">RETURN ID</th>
                            <th class="border border-black p-3 text-left font-bold text-black bg-white">SUPPLIER</th>
                            <th class="border border-black p-3 text-left font-bold text-black bg-white">RECEIPT</th>
                            <th class="border border-black p-3 text-left font-bold text-black bg-white">DATE</th>
                            <th class="border border-black p-3 text-right font-bold text-black bg-white">ITEMS</th>
                            <th class="border border-black p-3 text-right font-bold text-black bg-white">AMOUNT</th>
                            <th class="border border-black p-3 text-left font-bold text-black bg-white">RETURNED BY</th>
                        </tr>
                    </thead>
                    <tbody>
                        ${allReturns.map((returnItem, index) => `
                            <tr class="border border-black ${index % 2 === 0 ? 'bg-white' : 'bg-gray-50'}">
                                <td class="border border-black p-3 text-sm font-semibold text-black">${index + 1}</td>
                                <td class="border border-black p-3 text-sm font-bold text-black">${returnItem.purchase_return_id.substring(0, 8).toUpperCase()}</td>
                                <td class="border border-black p-3 text-sm text-black">${returnItem.supplier_name || 'Unknown'}</td>
                                <td class="border border-black p-3 text-sm text-black">${returnItem.supplier_receipt || 'N/A'}</td>
                                <td class="border border-black p-3 text-sm text-black">${formatDate(returnItem.return_date)}</td>
                                <td class="border border-black p-3 text-sm text-right font-semibold text-black">${returnItem.item_count || 0}</td>
                                <td class="border border-black p-3 text-sm text-right font-bold text-black">₱${parseFloat(returnItem.total_amount || 0).toLocaleString('en-US', { minimumFractionDigits: 2 })}</td>
                                <td class="border border-black p-3 text-sm text-black">${returnItem.returned_by_name || 'Unknown'}</td>
                            </tr>`
                        ).join('')}
                    </tbody>
                    <tfoot>
                        <tr class="border border-black font-bold">
                            <td colspan="6" class="border border-black p-3 text-right font-bold text-black text-lg bg-white">TOTAL RETURN VALUE:</td>
                            <td class="border border-black p-3 text-right font-bold text-black text-lg bg-white">₱${totalValue.toLocaleString('en-US', { minimumFractionDigits: 2 })}</td>
                            <td class="border border-black p-3 bg-white"></td>
                        </tr>
                    </tfoot>
                </table>

                <div class="text-center text-sm text-black border-t border-black pt-4 mt-8 avoid-break">
                    <p class="font-bold text-black">This is an official purchase returns report</p>
                    <p class="text-black">Generated on ${formatDate(new Date().toISOString())} • Printed from Purchase Returns Management System</p>
                    <p class="text-black mt-2">Report contains ${allReturns.length} return(s) with a total value of ₱${totalValue.toLocaleString('en-US', { minimumFractionDigits: 2 })}</p>
                </div>
            </div>
            
            <script>
                window.onload = function() { window.print(); };
                window.onafterprint = function() { window.close(); };
            </script>
        </body>
        </html>
    `;
}

function generateSingleReturnPrintContent(returnData) {
    if (!returnData) return '';

    const returnDate = new Date(returnData.return_date);
    const totalAmount = parseFloat(returnData.total_amount || 0);
    
    return `
        <!DOCTYPE html>
        <html>
        <head>
            <meta charset="utf-8">
            <script src="https://cdn.tailwindcss.com"></script>
            <title>Purchase Return #${returnData.purchase_return_id}</title>
            <style>
                @media print {
                    @page { margin: 0.5in; size: A4; }
                    body { margin: 0; padding: 0; }
                    .avoid-break { page-break-inside: avoid; }
                    thead { display: table-header-group; }
                    tr { page-break-inside: avoid; }
                }
                body { font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif; color: #000; }
            </style>
        </head>
        <body class="bg-white text-black">
            <div class="max-w-4xl mx-auto">
                <div class="text-center border-b-2 border-black pb-6 mb-8 avoid-break">
                    <h1 class="text-3xl font-bold text-black mb-2">PURCHASE RETURN</h1>
                    <h2 class="text-xl text-black mb-4">Return to Supplier</h2>
                    <p class="text-lg text-black">Return Date: ${returnDate.toLocaleDateString('en-US', {
                        weekday: 'long',
                        year: 'numeric',
                        month: 'long',
                        day: 'numeric'
                    })}</p>
                </div>

                <div class="grid grid-cols-2 gap-8 mb-8 avoid-break">
                    <div class="border border-black p-4">
                        <h3 class="font-bold text-black text-lg mb-3 border-b border-black pb-2">RETURN INFORMATION</h3>
                        <div class="space-y-2">
                            <div class="text-sm"><span class="font-bold text-black">Return ID:</span> ${returnData.purchase_return_id.substring(0, 12).toUpperCase()}</div>
                            <div class="text-sm"><span class="font-bold text-black">Date:</span> ${returnDate.toLocaleDateString('en-US')} ${returnDate.toLocaleTimeString('en-US')}</div>
                            <div class="text-sm"><span class="font-bold text-black">Original Receipt:</span> ${returnData.supplier_receipt || 'N/A'}</div>
                            <div class="text-sm"><span class="font-bold text-black">Returned By:</span> ${returnData.returned_by_name || 'Unknown'}</div>
                        </div>
                    </div>

                    <div class="border border-black p-4">
                        <h3 class="font-bold text-black text-lg mb-3 border-b border-black pb-2">SUPPLIER INFORMATION</h3>
                        <div class="space-y-2">
                            <div class="text-sm"><span class="font-bold text-black">Supplier:</span> ${returnData.supplier_name || 'Unknown'}</div>
                            ${returnData.contact_person ? `<div class="text-sm"><span class="font-bold text-black">Contact:</span> ${returnData.contact_person}</div>` : ''}
                            ${returnData.supplier_phone ? `<div class="text-sm"><span class="font-bold text-black">Phone:</span> ${returnData.supplier_phone}</div>` : ''}
                            <div class="text-sm"><span class="font-bold text-black">Location:</span> ${returnData.location_name || 'Unknown'}</div>
                            <div class="text-sm"><span class="font-bold text-black">Total Items:</span> ${returnData.item_count || 0}</div>
                        </div>
                    </div>
                </div>

                <div class="mb-8">
                    <h3 class="font-bold text-black text-lg mb-4 border-b border-black pb-2">RETURNED ITEMS</h3>
                    <table class="w-full border-collapse border border-black">
                        <thead>
                            <tr class="border border-black">
                                <th class="border border-black p-3 text-left font-bold text-black bg-white">#</th>
                                <th class="border border-black p-3 text-left font-bold text-black bg-white">PRODUCT</th>
                                <th class="border border-black p-3 text-center font-bold text-black bg-white">QUANTITY</th>
                                <th class="border border-black p-3 text-right font-bold text-black bg-white">UNIT COST</th>
                                <th class="border border-black p-3 text-right font-bold text-black bg-white">TOTAL COST</th>
                            </tr>
                        </thead>
                        <tbody>
                            ${returnData.items && returnData.items.length > 0 ? returnData.items.map((item, index) => `
                                <tr class="border border-black ${index % 2 === 0 ? 'bg-white' : 'bg-gray-50'}">
                                    <td class="border border-black p-3 text-sm font-semibold text-black">${index + 1}</td>
                                    <td class="border border-black p-3 text-sm text-black">
                                        <div class="font-bold text-black">${item.product_name || 'Unknown Product'}</div>
                                        ${item.brand_name ? `<div class="text-xs text-black">Brand: ${item.brand_name}</div>` : ''}
                                        ${item.barcode ? `<div class="text-xs text-black">Barcode: ${item.barcode}</div>` : ''}
                                    </td>
                                    <td class="border border-black p-3 text-sm text-center font-semibold text-black">
                                        ${parseFloat(item.quantity_return || 0).toLocaleString('en-US')}
                                    </td>
                                    <td class="border border-black p-3 text-sm text-right font-semibold text-black">
                                        ₱${parseFloat(item.unit_cost || 0).toLocaleString('en-US', { minimumFractionDigits: 2 })}
                                    </td>
                                    <td class="border border-black p-3 text-sm text-right font-bold text-black">
                                        ₱${parseFloat(item.total_cost || 0).toLocaleString('en-US', { minimumFractionDigits: 2 })}
                                    </td>
                                </tr>
                            `).join('') : `
                                <tr class="border border-black">
                                    <td colspan="5" class="border border-black p-8 text-center text-black">
                                        No items found for this return
                                    </td>
                                </tr>
                            `}
                        </tbody>
                        <tfoot>
                            <tr class="border border-black font-bold">
                                <td colspan="4" class="border border-black p-3 text-right font-bold text-black text-lg bg-white">TOTAL RETURN:</td>
                                <td class="border border-black p-3 text-right font-bold text-black text-lg bg-white">
                                    ₱${totalAmount.toLocaleString('en-US', { minimumFractionDigits: 2 })}
                                </td>
                            </tr>
                        </tfoot>
                    </table>
                </div>

                ${returnData.reason ? `
                    <div class="mb-8 border border-black p-4">
                        <h3 class="font-bold text-black text-lg mb-3">RETURN REASON</h3>
                        <p class="text-black">${returnData.reason}</p>
                    </div>
                ` : ''}

                <div class="border-t border-black pt-6 text-center text-sm text-black avoid-break">
                    <p class="font-bold text-black">Official Purchase Return Record</p>
                    <p class="text-black mt-2">This return was processed by the Purchase Returns Management System</p>
                </div>
            </div>
            
            <script>
                window.onload = function() { window.print(); };
                window.onafterprint = function() { window.close(); };
            </script>
        </body>
        </html>
    `;
}

function printAllReturnsDirectly() {
    if (allReturns.length === 0) {
        showNotification('No returns to print', 'error');
        return;
    }

    try {
        showNotification('Loading returns for printing...', 'info');
        const printContent = generateAllReturnsPrintContent();
        openPrintWindow(printContent);
    } catch (error) {
        console.error('Error printing returns:', error);
        showNotification('Error printing returns', 'error');
    }
}

export function filterPurchaseReturns() {
    const searchTerm = elements.searchInput.value.toLowerCase().trim();
    const supplierFilter = elements.supplierFilter.value;
    
    let filtered = allReturns.filter(returnItem => {
        const matchesSearch = !searchTerm || 
            returnItem.supplier_name.toLowerCase().includes(searchTerm) ||
            returnItem.supplier_receipt?.toLowerCase().includes(searchTerm) ||
            returnItem.purchase_return_id.toLowerCase().includes(searchTerm);
        
        const matchesSupplier = !supplierFilter || returnItem.supplier_id === supplierFilter;
        
        return matchesSearch && matchesSupplier;
    });
    
    currentPage = 1;
    renderPurchaseReturns(filtered);
}

export async function initializePurchaseReturns() {
    try {
        const response = await PurchaseReturnsApiService.getAllPurchaseReturns();
        if (response.status === 'success') {
            allReturns = response.data;
            currentPage = 1;
            renderPurchaseReturns(allReturns);
            await loadSupplierFilter();
        } else {
            console.error('Error loading purchase returns:', response.message);
            showNotification('Error loading purchase returns', 'error');
        }
    } catch (error) {
        console.error('Error initializing purchase returns:', error);
        showNotification('Error loading purchase returns', 'error');
    }
}

async function loadSupplierFilter() {
    try {
        const response = await PurchaseReturnsApiService.getAllSuppliers();
        if (response.status === 'success') {
            const suppliers = response.data;
            if (elements.supplierFilter) {
                elements.supplierFilter.innerHTML = '<option value="">All Suppliers</option>';
                suppliers.forEach(supplier => {
                    const option = document.createElement('option');
                    option.value = supplier.supplier_id;
                    option.textContent = supplier.supplier_name;
                    elements.supplierFilter.appendChild(option);
                });
            }
        }
    } catch (error) {
        console.error('Error loading suppliers:', error);
    }
}

async function exportReturn(returnId) {
    try {
        const returnItem = allReturns.find(ret => ret.purchase_return_id === returnId);
        if (!returnItem) {
            showNotification('Return not found', 'error');
            return;
        }

        // Get detailed return data
        const response = await PurchaseReturnsApiService.getPurchaseReturnDetails(returnId);
        if (response.status !== 'success' || !response.data) {
            showNotification('Error fetching return details', 'error');
            return;
        }

        const returnData = response.data;
        
        let csvContent = "Product Name,Barcode,Brand,Quantity Returned,Unit Cost,Total Cost\n";
        
        if (returnData.items) {
            returnData.items.forEach(item => {
                csvContent += `"${item.product_name}","${item.barcode || 'N/A'}","${item.brand_name || 'N/A'}","${item.quantity_return}","₱${parseFloat(item.unit_cost || 0).toFixed(2)}","₱${parseFloat(item.total_cost || 0).toFixed(2)}"\n`;
            });
        }

        const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
        const link = document.createElement('a');
        const url = URL.createObjectURL(blob);
        link.setAttribute('href', url);
        link.setAttribute('download', `purchase_return_${returnData.supplier_name}_${new Date(returnData.return_date).toISOString().split('T')[0]}.csv`);
        link.style.visibility = 'hidden';
        document.body.appendChild(link);
        link.click();
        document.body.removeChild(link);
        
        showNotification('Return exported successfully!', 'success');
    } catch (error) {
        console.error('Error exporting return:', error);
        showNotification('Error exporting return', 'error');
    }
}

export async function exportAllReturns() {
    try {
        if (allReturns.length === 0) {
            showNotification('No returns to export', 'warning');
            return;
        }

        let csvContent = "Return Date,Return ID,Supplier,Original Receipt,Items Count,Total Amount,Returned By\n";
        
        allReturns.forEach(returnItem => {
            const returnDate = new Date(returnItem.return_date).toLocaleDateString();
            const totalAmount = parseFloat(returnItem.total_amount || 0);
            
            csvContent += `"${returnDate}","${returnItem.purchase_return_id.substring(0, 12).toUpperCase()}","${returnItem.supplier_name}","${returnItem.supplier_receipt || 'N/A'}","${returnItem.item_count || 0}","₱${totalAmount.toFixed(2)}","${returnItem.returned_by_name || 'N/A'}"\n`;
        });

        const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
        const link = document.createElement('a');
        const url = URL.createObjectURL(blob);
        link.setAttribute('href', url);
        link.setAttribute('download', `all_purchase_returns_${new Date().toISOString().split('T')[0]}.csv`);
        link.style.visibility = 'hidden';
        document.body.appendChild(link);
        link.click();
        document.body.removeChild(link);
        
        showNotification('All returns exported successfully!', 'success');
    } catch (error) {
        console.error('Error exporting returns:', error);
        showNotification('Error exporting returns', 'error');
    }
}

export function setupEventListeners() {
    // Search functionality with debounce
    let searchTimeout;
    if (elements.searchInput) {
        elements.searchInput.addEventListener('input', (e) => {
            clearTimeout(searchTimeout);
            searchTimeout = setTimeout(() => {
                filterPurchaseReturns();
            }, 300);
        });
    }

    // Supplier filter
    if (elements.supplierFilter) {
        elements.supplierFilter.addEventListener('change', () => {
            filterPurchaseReturns();
        });
    }

    // New return button
    if (elements.newReturnBtn) {
        elements.newReturnBtn.addEventListener('click', () => {
            openPurchaseReturnModal();
        });
    }

    // Export button
    if (elements.exportBtn) {
        elements.exportBtn.addEventListener('click', () => {
            exportAllReturns();
        });
    }

    // Print all button
    if (elements.printAllBtn) {
        elements.printAllBtn.addEventListener('click', printAllReturnsDirectly);
    }

    // Modal close events
    document.querySelector('#close-return-modal-btn')?.addEventListener('click', () => {
        if (elements.viewModal) {
            elements.viewModal.classList.add('hidden');
        }
    });

    // Print return from modal
    document.querySelector('#print-return-btn')?.addEventListener('click', () => {
        if (currentReturnDetails) {
            const printContent = generateSingleReturnPrintContent(currentReturnDetails);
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
    if (elements.returnsTable) {
        elements.returnsTable.addEventListener('click', (e) => {
            const viewBtn = e.target.closest('.view-btn');
            const exportBtn = e.target.closest('.export-btn');
            const printBtn = e.target.closest('.print-single-btn');
            
            if (viewBtn) {
                e.preventDefault();
                const returnId = viewBtn.dataset.id;
                viewReturnDetails(returnId);
            }
            
            if (exportBtn) {
                e.preventDefault();
                const returnId = exportBtn.dataset.id;
                exportReturn(returnId);
            }

            if (printBtn) {
                e.preventDefault();
                const returnId = printBtn.dataset.id;
                printSingleReturnDirectly(returnId);
            }

        });
    }

    // Event delegation for dynamic pagination buttons
    document.addEventListener('click', (e) => {
        const pageBtn = e.target.closest('.page-btn');
        const prevBtn = e.target.closest('.page-prev');
        const nextBtn = e.target.closest('.page-next');
        
        if (pageBtn && !pageBtn.disabled) {
            const page = parseInt(pageBtn.dataset.page);
            if (page && page !== currentPage) {
                currentPage = page;
                renderPurchaseReturns(filteredReturns);
                window.scrollTo({ top: 0, behavior: 'smooth' });
            }
        }
        
        if (prevBtn && !prevBtn.disabled && currentPage > 1) {
            currentPage--;
            renderPurchaseReturns(filteredReturns);
            window.scrollTo({ top: 0, behavior: 'smooth' });
        }
        
        if (nextBtn && !nextBtn.disabled && currentPage < Math.ceil(filteredReturns.length / RETURNS_PER_PAGE)) {
            currentPage++;
            renderPurchaseReturns(filteredReturns);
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