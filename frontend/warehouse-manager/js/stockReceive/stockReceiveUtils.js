// Updated stockReceiveUtils.js - Direct Print Implementation
import StockReceiveApiService from './stockReceiveApiService.js';

const RECEIPTS_PER_PAGE = 10;
let currentPage = 1;
let allReceipts = [];
let currentReceiptDetails = null;

const elements = {
    receiptsTable: document.querySelector('#receipts-table tbody'),
    searchInput: document.querySelector('#search-receipts'),
    filterDate: document.querySelector('#filter-date'),
    exportBtn: document.querySelector('#export-receipts'),
    printAllBtn: document.querySelector('#print-all-receipts'),
    totalCount: document.querySelector('#total-receipts-count'),
    todayCount: document.querySelector('#today-receipts-count'),
    monthCount: document.querySelector('#month-receipts-count'),
    totalValue: document.querySelector('#total-value-amount'),
    todayPercentage: document.querySelector('#today-percentage'),
    monthPercentage: document.querySelector('#month-percentage'),
    viewModal: document.querySelector('#view-receipt-modal'),
    modalContent: document.querySelector('#modal-content')
};

function renderReceiptRow(receipt) {
    const receiptDate = new Date(receipt.receive_date);
    const isToday = receiptDate.toDateString() === new Date().toDateString();
    const formattedDate = receiptDate.toLocaleDateString('en-US', { 
        month: 'short', 
        day: 'numeric', 
        year: 'numeric' 
    });

    console.log('receiptData: ', formatTime(receipt.receive_date))
    
    return `
        <tr class="group bg-white border-b border-gray-100 transition-all duration-300 hover:shadow-lg hover:shadow-emerald-100 hover:border-emerald-200">
            <!-- Receipt # Column -->
            <td class="px-4 lg:px-8 py-6">
                <div class="flex items-center space-x-3">
                    <div class="relative flex-shrink-0">
                        <div class="w-10 h-10 bg-gradient-to-br from-emerald-400 to-teal-500 rounded-lg flex items-center justify-center shadow-md group-hover:shadow-lg group-hover:scale-105 transition-all duration-300">
                            <i class="fas fa-receipt text-white text-sm"></i>
                        </div>
                        ${isToday ? `<div class="absolute -top-1 -right-1 w-3 h-3 bg-green-400 rounded-full border border-white animate-pulse"></div>` : ''}
                    </div>
                    <div>
                        <div class="text-sm font-bold text-gray-900 group-hover:text-emerald-700 transition-colors duration-200">
                            ${receipt.supplier_receipt || 'N/A'}
                        </div>
                    </div>
                </div>
            </td>
            
            <!-- Supplier Column -->
            <td class="px-4 lg:px-8 py-6">
                <div class="text-sm space-y-1">
                    <div class="font-semibold text-gray-900 group-hover:text-emerald-700 transition-colors duration-200">
                        ${receipt.supplier_name || 'Unknown Supplier'}
                    </div>
                    ${receipt.contact_person ? `
                        <div class="text-xs text-gray-500">
                            Contact: ${receipt.contact_person}
                        </div>
                    ` : ''}
                </div>
            </td>
            
            <!-- Total Amount Column -->
            <td class="px-4 lg:px-8 py-6">
                <div class="text-right">
                    <div class="text-lg font-bold text-gray-900 group-hover:text-emerald-700 transition-colors duration-200">
                        ₱${parseFloat(receipt.total_amount || 0).toLocaleString('en-US', { minimumFractionDigits: 2 })}
                    </div>
                    <div class="text-xs text-gray-500">
                        ${receipt.item_count || 0} item(s)
                    </div>
                </div>
            </td>
            
            <!-- Location Column -->
            <td class="px-4 lg:px-8 py-6">
                <div class="flex items-center space-x-2">
                    <div class="w-8 h-8 bg-gradient-to-br from-blue-400 to-blue-500 rounded-lg flex items-center justify-center">
                        <i class="fas fa-map-marker-alt text-white text-xs"></i>
                    </div>
                    <div>
                        <div class="text-sm font-medium text-gray-900">
                            ${receipt.location_name || 'Unknown Location'}
                        </div>
                        ${receipt.location_type ? `
                            <div class="text-xs text-blue-600 font-medium capitalize">
                                ${receipt.location_type}
                            </div>
                        ` : ''}
                    </div>
                </div>
            </td>
            
            <!-- Date Column -->
            <td class="px-4 lg:px-8 py-6">
                <div class="text-sm space-y-1">
                    <div class="font-semibold text-gray-900">
                        ${formattedDate}
                    </div>
                    ${isToday ? `
                        <span class="inline-flex items-center px-2 py-1 rounded-full text-xs font-medium bg-green-100 text-green-800 border border-green-200">
                            <div class="w-2 h-2 bg-green-400 rounded-full mr-1 animate-pulse"></div>
                            Today
                        </span>
                    ` : ''}
                    <div class="text-xs text-gray-500">
                        ${formatTime(receipt.created_at) || 'N/A'}
                    </div>
                </div>
            </td>
            
            <!-- Actions Column -->
            <td class="px-4 lg:px-8 py-6">
                <div class="flex items-center space-x-2 opacity-60 group-hover:opacity-100 transition-opacity duration-300">
                    <button class="view-btn w-8 h-8 bg-blue-500 hover:bg-blue-600 text-white rounded-lg flex items-center justify-center shadow-sm hover:shadow-md transition-all duration-200 hover:scale-105" 
                            data-id="${receipt.receive_id}" 
                            title="View Details">
                        <i class="fas fa-eye text-xs"></i>
                    </button>
                    <button class="print-single-btn w-8 h-8 bg-green-500 hover:bg-green-600 text-white rounded-lg flex items-center justify-center shadow-sm hover:shadow-md transition-all duration-200 hover:scale-105" 
                            data-id="${receipt.receive_id}" 
                            title="Print Receipt">
                        <i class="fas fa-print text-xs"></i>
                    </button>
                </div>
            </td>
        </tr>
    `;
}

export function renderReceipts(receipts) {
    allReceipts = receipts || [];
    const startIndex = (currentPage - 1) * RECEIPTS_PER_PAGE;
    const endIndex = startIndex + RECEIPTS_PER_PAGE;
    const receiptsToDisplay = allReceipts.slice(startIndex, endIndex);
    
    elements.receiptsTable.innerHTML = '';
    
    if (receiptsToDisplay.length === 0) {
        elements.receiptsTable.innerHTML = `
            <tr>
                <td colspan="6" class="px-4 lg:px-8 py-20">
                    <div class="flex flex-col items-center justify-center text-center max-w-md mx-auto">
                        <!-- Empty State Icon -->
                        <div class="relative mb-8">
                            <div class="w-24 h-24 bg-gradient-to-br from-gray-100 to-gray-200 rounded-full flex items-center justify-center shadow-lg">
                                <i class="fas fa-boxes text-4xl text-gray-400"></i>
                            </div>
                            <div class="absolute -top-2 -right-2 w-8 h-8 bg-emerald-500 rounded-full flex items-center justify-center shadow-md">
                                <i class="fas fa-plus text-white text-sm"></i>
                            </div>
                        </div>
                        
                        <!-- Empty State Content -->
                        <h3 class="text-xl font-bold text-gray-900 mb-3">No Stock Receipts Found</h3>
                        <p class="text-gray-500 mb-6 max-w-sm leading-relaxed">
                            ${elements.searchInput?.value || elements.filterDate?.value ? 
                                "Your search didn't match any receipts. Try different filters." :
                                "You haven't received any stock yet. Start by receiving inventory from your suppliers."
                            }
                        </p>
                        
                        <!-- Action Buttons -->
                        ${elements.searchInput?.value || elements.filterDate?.value ? `
                            <button id="clear-filters-btn" class="px-4 py-2 bg-gray-100 hover:bg-gray-200 text-gray-700 rounded-lg font-medium transition-all duration-200 hover:scale-105 flex items-center space-x-2">
                                <i class="fas fa-times text-sm"></i>
                                <span>Clear Filters</span>
                            </button>
                        ` : ''}
                    </div>
                </td>
            </tr>
        `;
        
        document.querySelector('#clear-filters-btn')?.addEventListener('click', () => {
            if (elements.searchInput) elements.searchInput.value = '';
            if (elements.filterDate) elements.filterDate.value = '';
            initializeStockReceives();
        });
        
        return;
    }
    
    receiptsToDisplay.forEach(receipt => {
        elements.receiptsTable.innerHTML += renderReceiptRow(receipt);
    });
    
    updatePaginationUI(allReceipts.length);
    updateStats(allReceipts);
}

function updatePaginationUI(totalReceipts) {
    const totalPages = Math.ceil(totalReceipts / RECEIPTS_PER_PAGE);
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
        <div class="px-6 py-4 border-t border-gray-200">
            <nav class="flex items-center justify-between">
                <div class="flex items-center space-x-2">
                    <button class="page-prev ${currentPage === 1 ? 'opacity-50 cursor-not-allowed' : 'hover:bg-gray-100'} w-10 h-10 flex items-center justify-center rounded-lg transition-all duration-200 text-gray-600 hover:text-emerald-600" ${currentPage === 1 ? 'disabled' : ''}>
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
                                    'bg-gradient-to-r from-emerald-500 to-emerald-600 text-white shadow-lg shadow-emerald-500/25' : 
                                    'text-gray-600 hover:bg-gray-100 hover:text-emerald-600'
                                } w-10 h-10 flex items-center justify-center rounded-lg font-medium text-sm transition-all duration-200" 
                                data-page="${page}">
                                    ${page}
                                </button>
                            `;
                        }).join('')}
                    </div>
                    
                    <button class="page-next ${currentPage === totalPages ? 'opacity-50 cursor-not-allowed' : 'hover:bg-gray-100'} w-10 h-10 flex items-center justify-center rounded-lg transition-all duration-200 text-gray-600 hover:text-emerald-600" ${currentPage === totalPages ? 'disabled' : ''}>
                        <i class="fas fa-chevron-right"></i>
                    </button>
                </div>
                
                <div class="text-sm text-gray-500">
                    Showing ${((currentPage - 1) * RECEIPTS_PER_PAGE) + 1} to ${Math.min(currentPage * RECEIPTS_PER_PAGE, totalReceipts)} of ${totalReceipts} receipts
                </div>
            </nav>
        </div>
    `;
}

function updateStats(receipts) {
    const total = receipts.length;
    const today = new Date().toDateString();
    const currentMonth = new Date().getMonth();
    const currentYear = new Date().getFullYear();
    
    const todayReceipts = receipts.filter(r => new Date(r.receive_date).toDateString() === today).length;
    const monthReceipts = receipts.filter(r => {
        const date = new Date(r.receive_date);
        return date.getMonth() === currentMonth && date.getFullYear() === currentYear;
    }).length;
    
    const totalValue = receipts.reduce((sum, r) => sum + parseFloat(r.total_amount || 0), 0);
    
    const todayPercentage = total > 0 ? ((todayReceipts / total) * 100).toFixed(1) : 0;
    const monthPercentage = total > 0 ? ((monthReceipts / total) * 100).toFixed(1) : 0;
    
    animateCounter(elements.totalCount, total);
    animateCounter(elements.todayCount, todayReceipts);
    animateCounter(elements.monthCount, monthReceipts);
    
    if (elements.totalValue) {
        elements.totalValue.textContent = `₱${totalValue.toLocaleString('en-US', { minimumFractionDigits: 2 })}`;
    }
    if (elements.todayPercentage) {
        elements.todayPercentage.textContent = `${todayPercentage}% of total`;
    }
    if (elements.monthPercentage) {
        elements.monthPercentage.textContent = `${monthPercentage}% of total`;
    }
}

function animateCounter(element, targetValue) {
    if (!element) return;
    
    const currentValue = parseInt(element.textContent) || 0;
    
    if (currentValue === targetValue) {
        element.textContent = targetValue;
        return;
    }
    
    const increment = targetValue > currentValue ? 1 : -1;
    const duration = 1000;
    const steps = Math.abs(targetValue - currentValue);
    const stepDuration = steps > 0 ? duration / steps : 0;
    
    let current = currentValue;
    const timer = setInterval(() => {
        current += increment;
        element.textContent = current;
        
        if ((increment > 0 && current >= targetValue) || (increment < 0 && current <= targetValue)) {
            current = targetValue;
            element.textContent = current;
            clearInterval(timer);
        }
    }, stepDuration);
}

export async function searchReceipts(searchTerm) {
    try {
        if (searchTerm.trim() === '') {
            initializeStockReceives();
            return;
        }
        
        const filteredReceipts = allReceipts.filter(receipt => 
            (receipt.supplier_receipt && receipt.supplier_receipt.toLowerCase().includes(searchTerm.toLowerCase())) ||
            (receipt.supplier_name && receipt.supplier_name.toLowerCase().includes(searchTerm.toLowerCase())) ||
            (receipt.location_name && receipt.location_name.toLowerCase().includes(searchTerm.toLowerCase())) ||
            (receipt.order_id && receipt.order_id.toString().includes(searchTerm))
        );
        
        currentPage = 1;
        renderReceipts(filteredReceipts);
    } catch (error) {
        console.error('Error searching receipts:', error);
        showNotification('Error searching receipts', 'error');
    }
}

export async function filterByDate(dateValue) {
    try {
        if (!dateValue) {
            initializeStockReceives();
            return;
        }
        
        const filteredReceipts = allReceipts.filter(receipt => 
            receipt.receive_date && receipt.receive_date.startsWith(dateValue)
        );
        
        currentPage = 1;
        renderReceipts(filteredReceipts);
    } catch (error) {
        console.error('Error filtering by date:', error);
        showNotification('Error filtering receipts', 'error');
    }
}

// View receipt details in modal
async function viewReceiptDetails(receiveId) {
    try {
        showLoadingModal();
        
        const response = await StockReceiveApiService.getStockReceiveDetails(receiveId);
        
        if (response.status === 'success' && response.data) {
            currentReceiptDetails = response.data;
            renderReceiptDetailsModal(response.data);
            elements.viewModal.classList.remove('hidden');
        } else {
            showNotification('Receipt not found', 'error');
        }
    } catch (error) {
        console.error('Error fetching receipt details:', error);
        showNotification('Error loading receipt details', 'error');
    }
}

function showLoadingModal() {
    elements.modalContent.innerHTML = `
        <div class="flex items-center justify-center py-20">
            <div class="text-center">
                <div class="w-12 h-12 border-4 border-emerald-200 border-t-emerald-500 rounded-full animate-spin mx-auto mb-4"></div>
                <p class="text-gray-600 font-medium">Loading receipt details...</p>
            </div>
        </div>
    `;
}

function renderReceiptDetailsModal(receipt) {
    const receiptDate = new Date(receipt.receive_date);
    const createdDate = new Date(receipt.created_at);
    
    elements.modalContent.innerHTML = `
        <div class="p-8 space-y-8">
            <!-- Receipt Header Info -->
            <div class="bg-gradient-to-r from-gray-50 to-gray-100 rounded-2xl p-6">
                <div class="grid grid-cols-1 md:grid-cols-3 gap-6">
                    <!-- Receipt Information -->
                    <div class="space-y-4">
                        <h3 class="text-lg font-bold text-gray-900 border-b border-gray-200 pb-2">Receipt Information</h3>
                        <div class="space-y-2">
                            <div>
                                <span class="text-sm text-gray-600">Receipt #:</span>
                                <span class="text-sm font-semibold text-gray-900 ml-2">${receipt.supplier_receipt || 'N/A'}</span>
                            </div>
                            <div>
                                <span class="text-sm text-gray-600">Receive Date:</span>
                                <span class="text-sm font-semibold text-gray-900 ml-2">${receiptDate.toLocaleDateString('en-US', { 
                                    weekday: 'long',
                                    year: 'numeric',
                                    month: 'long',
                                    day: 'numeric'
                                })}</span>
                            </div>
                            <div>
                                <span class="text-sm text-gray-600">Created:</span>
                                <span class="text-sm font-semibold text-gray-900 ml-2">${createdDate.toLocaleDateString('en-US')} ${createdDate.toLocaleTimeString('en-US')}</span>
                            </div>
                        </div>
                    </div>

                    <!-- Supplier Information -->
                    <div class="space-y-4">
                        <h3 class="text-lg font-bold text-gray-900 border-b border-gray-200 pb-2">Supplier Information</h3>
                        <div class="space-y-2">
                            <div>
                                <span class="text-sm text-gray-600">Supplier:</span>
                                <span class="text-sm font-semibold text-gray-900 ml-2">${receipt.supplier_name || 'Unknown'}</span>
                            </div>
                            ${receipt.contact_person ? `
                                <div>
                                    <span class="text-sm text-gray-600">Contact Person:</span>
                                    <span class="text-sm font-semibold text-gray-900 ml-2">${receipt.contact_person}</span>
                                </div>
                            ` : ''}
                            ${receipt.supplier_phone ? `
                                <div>
                                    <span class="text-sm text-gray-600">Phone:</span>
                                    <span class="text-sm font-semibold text-gray-900 ml-2">${receipt.supplier_phone}</span>
                                </div>
                            ` : ''}
                            ${receipt.supplier_email ? `
                                <div>
                                    <span class="text-sm text-gray-600">Email:</span>
                                    <span class="text-sm font-semibold text-gray-900 ml-2">${receipt.supplier_email}</span>
                                </div>
                            ` : ''}
                        </div>
                    </div>

                    <!-- Location & Total -->
                    <div class="space-y-4">
                        <h3 class="text-lg font-bold text-gray-900 border-b border-gray-200 pb-2">Location & Total</h3>
                        <div class="space-y-2">
                            <div>
                                <span class="text-sm text-gray-600">Location:</span>
                                <span class="text-sm font-semibold text-gray-900 ml-2">${receipt.location_name || 'Unknown'}</span>
                            </div>
                            ${receipt.location_type ? `
                                <div>
                                    <span class="text-sm text-gray-600">Type:</span>
                                    <span class="text-sm font-semibold text-gray-900 ml-2 capitalize">${receipt.location_type}</span>
                                </div>
                            ` : ''}
                            ${receipt.location_address ? `
                                <div>
                                    <span class="text-sm text-gray-600">Address:</span>
                                    <span class="text-sm font-semibold text-gray-900 ml-2">${receipt.location_address}</span>
                                </div>
                            ` : ''}
                            <div>
                                <span class="text-sm text-gray-600">Received By:</span>
                                <span class="text-sm font-semibold text-gray-900 ml-2">${receipt.received_by_name || 'Unknown'}</span>
                            </div>
                            <div class="pt-2 border-t border-gray-200">
                                <span class="text-lg font-bold text-emerald-600">Total: ₱${parseFloat(receipt.total_amount || 0).toLocaleString('en-US', { minimumFractionDigits: 2 })}</span>
                            </div>
                        </div>
                    </div>
                </div>
            </div>

            <!-- Items Table -->
            <div class="space-y-4">
                <div class="flex items-center justify-between">
                    <h3 class="text-xl font-bold text-gray-900">Received Items</h3>
                    <span class="bg-emerald-100 text-emerald-800 px-3 py-1 rounded-full text-sm font-medium">
                        ${receipt.items ? receipt.items.length : 0} items
                    </span>
                </div>

                <div class="overflow-x-auto">
                    <table class="w-full border border-gray-200 rounded-lg">
                        <thead class="bg-gray-50">
                            <tr>
                                <th class="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider border-b">#</th>
                                <th class="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider border-b">Product</th>
                                <th class="px-4 py-3 text-right text-xs font-medium text-gray-500 uppercase tracking-wider border-b">Quantity</th>
                                <th class="px-4 py-3 text-right text-xs font-medium text-gray-500 uppercase tracking-wider border-b">Unit Cost</th>
                                <th class="px-4 py-3 text-right text-xs font-medium text-gray-500 uppercase tracking-wider border-b">Total</th>
                            </tr>
                        </thead>
                        <tbody class="bg-white divide-y divide-gray-200">
                            ${receipt.items && receipt.items.length > 0 ? receipt.items.map((item, index) => `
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
                                        ${parseFloat(item.quantity_receive || 0).toLocaleString('en-US')} ${item.unit_name || ''}
                                    </td>
                                    <td class="px-4 py-4 text-sm text-gray-900 text-right">
                                        ₱${parseFloat(item.unit_cost || 0).toLocaleString('en-US', { minimumFractionDigits: 2 })}
                                    </td>
                                    <td class="px-4 py-4 text-sm font-semibold text-gray-900 text-right">
                                        ₱${parseFloat(item.total_cost || 0).toLocaleString('en-US', { minimumFractionDigits: 2 })}
                                    </td>
                                </tr>
                            `).join('') : `
                                <tr>
                                    <td colspan="5" class="px-4 py-8 text-center text-gray-500">
                                        No items found for this receipt
                                    </td>
                                </tr>
                            `}
                        </tbody>
                        ${receipt.items && receipt.items.length > 0 ? `
                            <tfoot class="bg-gray-50">
                                <tr>
                                    <td colspan="4" class="px-4 py-4 text-right text-sm font-bold text-gray-900">Grand Total:</td>
                                    <td class="px-4 py-4 text-right text-lg font-bold text-emerald-600">
                                        ₱${parseFloat(receipt.total_amount || 0).toLocaleString('en-US', { minimumFractionDigits: 2 })}
                                    </td>
                                </tr>
                            </tfoot>
                        ` : ''}
                    </table>
                </div>
            </div>
        </div>
    `;
}

// Direct Print Functions - Same as PO Utils
function formatDate(dateString) {
    if (!dateString) return 'N/A';
    
    const date = new Date(dateString);
    return new Intl.DateTimeFormat('en-US', {
        year: 'numeric',
        month: 'short',
        day: 'numeric'
    }).format(date);
}

async function printSingleReceiptDirectly(receiveId) {
    try {
        // Show loading notification
        showNotification('Loading receipt for printing...', 'info');
        
        const response = await StockReceiveApiService.getStockReceiveDetails(receiveId);
        
        if (response.status === 'success' && response.data) {
            const printContent = generateSingleReceiptPrintContent(response.data);
            openPrintWindow(printContent);
        } else {
            showNotification('Receipt not found', 'error');
        }
    } catch (error) {
        console.error('Error fetching receipt for printing:', error);
        showNotification('Error loading receipt for printing', 'error');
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

function generateAllReceiptsPrintContent() {
    const currentDate = new Date().toLocaleDateString('en-US', {
        weekday: 'long',
        year: 'numeric',
        month: 'long',
        day: 'numeric'
    });

    const totalValue = allReceipts.reduce((sum, receipt) => sum + parseFloat(receipt.total_amount || 0), 0);

    return `
        <!DOCTYPE html>
        <html>
        <head>
            <meta charset="utf-8">
            <script src="https://cdn.tailwindcss.com"></script>
            <title>Stock Receipts Report</title>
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
                <!-- Header Section -->
                <div class="border-b-2 border-black pb-6 mb-8 avoid-break text-center">
                    <h1 class="text-3xl font-bold text-black mb-2">STOCK RECEIPTS REPORT</h1>
                    <p class="text-lg text-black">Generated on ${currentDate}</p>
                    <div class="mt-4 flex justify-center space-x-8">
                        <div class="text-center">
                            <div class="text-2xl font-bold text-black">${allReceipts.length}</div>
                            <div class="text-sm text-black">Total Receipts</div>
                        </div>
                        <div class="text-center">
                            <div class="text-2xl font-bold text-black">₱${totalValue.toLocaleString('en-US', { minimumFractionDigits: 2 })}</div>
                            <div class="text-sm text-black">Total Value</div>
                        </div>
                    </div>
                </div>

                <!-- Receipts Table -->
                <table class="w-full border-collapse border border-black">
                    <thead>
                        <tr class="border border-black">
                            <th class="border border-black p-3 text-left font-bold text-black bg-white">#</th>
                            <th class="border border-black p-3 text-left font-bold text-black bg-white">RECEIPT #</th>
                            <th class="border border-black p-3 text-left font-bold text-black bg-white">SUPPLIER</th>
                            <th class="border border-black p-3 text-left font-bold text-black bg-white">LOCATION</th>
                            <th class="border border-black p-3 text-left font-bold text-black bg-white">DATE</th>
                            <th class="border border-black p-3 text-right font-bold text-black bg-white">ITEMS</th>
                            <th class="border border-black p-3 text-right font-bold text-black bg-white">AMOUNT</th>
                        </tr>
                    </thead>
                    <tbody>
                        ${allReceipts.map((receipt, index) => `
                            <tr class="border border-black ${index % 2 === 0 ? 'bg-white' : 'bg-gray-50'}">
                                <td class="border border-black p-3 text-sm font-semibold text-black">${index + 1}</td>
                                <td class="border border-black p-3 text-sm font-bold text-black">${receipt.supplier_receipt || 'N/A'}</td>
                                <td class="border border-black p-3 text-sm text-black">${receipt.supplier_name || 'Unknown'}</td>
                                <td class="border border-black p-3 text-sm text-black">${receipt.location_name || 'Unknown'}</td>
                                <td class="border border-black p-3 text-sm text-black">${formatDate(receipt.receive_date)}</td>
                                <td class="border border-black p-3 text-sm text-right font-semibold text-black">${receipt.item_count || 0}</td>
                                <td class="border border-black p-3 text-sm text-right font-bold text-black">₱${parseFloat(receipt.total_amount || 0).toLocaleString('en-US', { minimumFractionDigits: 2 })}</td>
                            </tr>
                        `).join('')}
                    </tbody>
                    <tfoot>
                        <tr class="border border-black font-bold">
                            <td colspan="6" class="border border-black p-3 text-right font-bold text-black text-lg bg-white">TOTAL AMOUNT:</td>
                            <td class="border border-black p-3 text-right font-bold text-black text-lg bg-white">₱${totalValue.toLocaleString('en-US', { minimumFractionDigits: 2 })}</td>
                        </tr>
                    </tfoot>
                </table>

                <!-- Footer -->
                <div class="text-center text-sm text-black border-t border-black pt-4 mt-8 avoid-break">
                    <p class="font-bold text-black">This is an official stock receipts report</p>
                    <p class="text-black">Generated on ${formatDate(new Date().toISOString())} • Printed from Stock Management System</p>
                    <p class="text-black mt-2">Report contains ${allReceipts.length} receipt(s) with a total value of ₱${totalValue.toLocaleString('en-US', { minimumFractionDigits: 2 })}</p>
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

function generateSingleReceiptPrintContent(receipt) {
    if (!receipt) return '';

    const receiptDate = new Date(receipt.receive_date);
    
    return `
        <!DOCTYPE html>
        <html>
        <head>
            <meta charset="utf-8">
            <script src="https://cdn.tailwindcss.com"></script>
            <title>Stock Receipt #${receipt.supplier_receipt}</title>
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
                <!-- Receipt Header -->
                <div class="text-center border-b-2 border-black pb-6 mb-8 avoid-break">
                    <h1 class="text-3xl font-bold text-black mb-2">STOCK RECEIPT</h1>
                    <h2 class="text-xl text-black mb-4"># ${receipt.supplier_receipt || 'N/A'}</h2>
                    <p class="text-lg text-black">Received on ${receiptDate.toLocaleDateString('en-US', {
                        weekday: 'long',
                        year: 'numeric',
                        month: 'long',
                        day: 'numeric'
                    })}</p>
                </div>

                <!-- Receipt Details -->
                <div class="grid grid-cols-2 gap-8 mb-8 avoid-break">
                    <div class="border border-black p-4">
                        <h3 class="font-bold text-black text-lg mb-3 border-b border-black pb-2">SUPPLIER INFORMATION</h3>
                        <div class="space-y-2">
                            <div class="text-sm"><span class="font-bold text-black">Name:</span> ${receipt.supplier_name || 'Unknown'}</div>
                            ${receipt.contact_person ? `<div class="text-sm"><span class="font-bold text-black">Contact:</span> ${receipt.contact_person}</div>` : ''}
                            ${receipt.supplier_phone ? `<div class="text-sm"><span class="font-bold text-black">Phone:</span> ${receipt.supplier_phone}</div>` : ''}
                            ${receipt.supplier_email ? `<div class="text-sm"><span class="font-bold text-black">Email:</span> ${receipt.supplier_email}</div>` : ''}
                        </div>
                    </div>

                    <div class="border border-black p-4">
                        <h3 class="font-bold text-black text-lg mb-3 border-b border-black pb-2">RECEIPT INFORMATION</h3>
                        <div class="space-y-2">
                            <div class="text-sm"><span class="font-bold text-black">Receipt #:</span> ${receipt.supplier_receipt || 'N/A'}</div>
                            <div class="text-sm"><span class="font-bold text-black">Location:</span> ${receipt.location_name || 'Unknown'}</div>
                            <div class="text-sm"><span class="font-bold text-black">Received By:</span> ${receipt.received_by_name || 'Unknown'}</div>
                            <div class="text-sm"><span class="font-bold text-black">Date:</span> ${receiptDate.toLocaleDateString('en-US')} ${receiptDate.toLocaleTimeString('en-US')}</div>
                        </div>
                    </div>
                </div>

                <!-- Items Table -->
                <div class="mb-8">
                    <h3 class="font-bold text-black text-lg mb-4 border-b border-black pb-2">RECEIVED ITEMS</h3>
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
                            ${receipt.items && receipt.items.length > 0 ? receipt.items.map((item, index) => `
                                <tr class="border border-black ${index % 2 === 0 ? 'bg-white' : 'bg-gray-50'}">
                                    <td class="border border-black p-3 text-sm font-semibold text-black">${index + 1}</td>
                                    <td class="border border-black p-3 text-sm text-black">
                                        <div class="font-bold text-black">${item.product_name || 'Unknown Product'}</div>
                                        ${item.brand_name ? `<div class="text-xs text-black">Brand: ${item.brand_name}</div>` : ''}
                                        ${item.barcode ? `<div class="text-xs text-black">Barcode: ${item.barcode}</div>` : ''}
                                    </td>
                                    <td class="border border-black p-3 text-sm text-center font-semibold text-black">
                                        ${parseFloat(item.quantity_receive || 0).toLocaleString('en-US')} ${item.unit_name || ''}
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
                                        No items found for this receipt
                                    </td>
                                </tr>
                            `}
                        </tbody>
                        <tfoot>
                            <tr class="border border-black font-bold">
                                <td colspan="4" class="border border-black p-3 text-right font-bold text-black text-lg bg-white">GRAND TOTAL:</td>
                                <td class="border border-black p-3 text-right font-bold text-black text-lg bg-white">
                                    ₱${parseFloat(receipt.total_amount || 0).toLocaleString('en-US', { minimumFractionDigits: 2 })}
                                </td>
                            </tr>
                        </tfoot>
                    </table>
                </div>

                <!-- Receipt Footer -->
                <div class="border-t border-black pt-6 text-center text-sm text-black avoid-break">
                    <p class="font-bold text-black">Thank you for your business!</p>
                    <p class="text-black mt-2">This receipt was generated automatically by the Stock Receive Management System</p>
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

function printAllReceiptsDirectly() {
    if (allReceipts.length === 0) {
        showNotification('No receipts to print', 'error');
        return;
    }

    try {
        // Show loading notification
        showNotification('Loading receipts for printing...', 'info');
        
        const printContent = generateAllReceiptsPrintContent();
        openPrintWindow(printContent);
        
    } catch (error) {
        console.error('Error printing receipts:', error);
        showNotification('Error printing receipts', 'error');
    }
}

export async function initializeStockReceives() {
    try {
        const response = await StockReceiveApiService.getAllStockReceives();
        if (response.status === 'success' && response.data) {
            currentPage = 1;
            renderReceipts(response.data || []);
        } else {
            console.error('Error loading stock receives:', response.message);
            showNotification('Error loading stock receives', 'error');
            renderReceipts([]);
        }
    } catch (error) {
        console.error('Error initializing stock receives:', error);
        showNotification('Error loading stock receives', 'error');
        renderReceipts([]);
    }
}

export function setupEventListeners() {
    // Search functionality with debounce
    let searchTimeout;
    if (elements.searchInput) {
        elements.searchInput.addEventListener('input', (e) => {
            clearTimeout(searchTimeout);
            searchTimeout = setTimeout(() => {
                searchReceipts(e.target.value.trim());
            }, 300);
        });
    }

    // Date filter
    if (elements.filterDate) {
        elements.filterDate.addEventListener('change', (e) => {
            filterByDate(e.target.value);
        });
    }

    // Export functionality
    if (elements.exportBtn) {
        elements.exportBtn.addEventListener('click', exportReceipts);
    }

    // Print all functionality - Updated to use direct printing
    if (elements.printAllBtn) {
        elements.printAllBtn.addEventListener('click', printAllReceiptsDirectly);
    }

    // Modal close events
    document.querySelector('#close-modal-btn')?.addEventListener('click', () => {
        elements.viewModal.classList.add('hidden');
    });

    // Print receipt from modal - Updated to use direct printing
    document.querySelector('#print-receipt-btn')?.addEventListener('click', () => {
        if (currentReceiptDetails) {
            const printContent = generateSingleReceiptPrintContent(currentReceiptDetails);
            openPrintWindow(printContent);
            elements.viewModal.classList.add('hidden');
        }
    });

    // Close modals on backdrop click
    elements.viewModal?.addEventListener('click', (e) => {
        if (e.target === elements.viewModal) {
            elements.viewModal.classList.add('hidden');
        }
    });

    // Event delegation for dynamic buttons
    document.addEventListener('click', (e) => {
        // View button
        const viewBtn = e.target.closest('.view-btn');
        if (viewBtn) {
            const receiveId = viewBtn.dataset.id;
            if (receiveId) {
                viewReceiptDetails(receiveId);
            }
        }

        // Print single button - Updated to use direct printing
        const printBtn = e.target.closest('.print-single-btn');
        if (printBtn) {
            const receiveId = printBtn.dataset.id;
            if (receiveId) {
                printSingleReceiptDirectly(receiveId);
            }
        }

        // Pagination buttons
        const pageBtn = e.target.closest('.page-btn');
        const prevBtn = e.target.closest('.page-prev');
        const nextBtn = e.target.closest('.page-next');
        
        if (pageBtn && !pageBtn.disabled) {
            const page = parseInt(pageBtn.dataset.page);
            if (page && page !== currentPage) {
                currentPage = page;
                renderReceipts(allReceipts);
                window.scrollTo({ top: 0, behavior: 'smooth' });
            }
        }
        
        if (prevBtn && !prevBtn.disabled && currentPage > 1) {
            currentPage--;
            renderReceipts(allReceipts);
            window.scrollTo({ top: 0, behavior: 'smooth' });
        }
        
        if (nextBtn && !nextBtn.disabled && currentPage < Math.ceil(allReceipts.length / RECEIPTS_PER_PAGE)) {
            currentPage++;
            renderReceipts(allReceipts);
            window.scrollTo({ top: 0, behavior: 'smooth' });
        }
    });
}

function formatTime(dateString) {
    if (!dateString) return '';
    
    const date = new Date(dateString);
    return new Intl.DateTimeFormat('en-US', {
        hour: '2-digit',
        minute: '2-digit'
    }).format(date);
}

function exportReceipts() {
    if (allReceipts.length === 0) {
        showNotification('No receipts to export', 'error');
        return;
    }

    try {
        // Create CSV content
        const headers = ['Receipt #', 'Supplier', 'Total Amount', 'Location', 'Receive Date', 'Order ID', 'Items Count'];
        const csvContent = [
            headers.join(','),
            ...allReceipts.map(receipt => [
                `"${receipt.supplier_receipt || ''}"`,
                `"${receipt.supplier_name || ''}"`,
                `"${receipt.total_amount || 0}"`,
                `"${receipt.location_name || ''}"`,
                `"${receipt.receive_date || ''}"`,
                `"${receipt.order_id || 'Direct'}"`,
                `"${receipt.item_count || 0}"`
            ].join(','))
        ].join('\n');

        // Create and download file
        const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
        const link = document.createElement('a');
        const url = URL.createObjectURL(blob);
        link.setAttribute('href', url);
        link.setAttribute('download', `stock_receipts_${new Date().toISOString().split('T')[0]}.csv`);
        link.style.visibility = 'hidden';
        document.body.appendChild(link);
        link.click();
        document.body.removeChild(link);
        
        showNotification('Stock receipts exported successfully!', 'success');
    } catch (error) {
        console.error('Error exporting receipts:', error);
        showNotification('Error exporting receipts', 'error');
    }
}

// Notification function
function showNotification(message, type = 'info') {
    const notification = document.createElement('div');
    notification.className = `fixed top-4 right-4 px-6 py-4 rounded-2xl shadow-2xl z-50 transform translate-x-full transition-transform duration-300 ${
        type === 'success' ? 'bg-emerald-500 text-white' :
        type === 'error' ? 'bg-red-500 text-white' :
        type === 'warning' ? 'bg-yellow-500 text-white' :
        'bg-blue-500 text-white'
    }`;
    notification.innerHTML = `
        <div class="flex items-center gap-3">
            <i class="fas ${type === 'success' ? 'fa-check-circle' : type === 'error' ? 'fa-exclamation-circle' : type === 'warning' ? 'fa-exclamation-triangle' : 'fa-info-circle'}"></i>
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