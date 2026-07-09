// stockTransferUtils.js - Stock Transfer Management Utilities
import StockTransferApiService from '../../api/stockTransferApiService.js';

const TRANSFERS_PER_PAGE = 10;
let currentPage = 1;
let allTransfers = [];
let currentTransferDetails = null;

const elements = {
    transfersTable: document.querySelector('#transfers-table tbody'),
    searchInput: document.querySelector('#search-transfers'),
    filterDate: document.querySelector('#filter-date'),
    exportBtn: document.querySelector('#export-transfers'),
    printAllBtn: document.querySelector('#print-all-transfers'),
    totalCount: document.querySelector('#total-transfers-count'),
    todayCount: document.querySelector('#today-transfers-count'),
    monthCount: document.querySelector('#month-transfers-count'),
    totalValue: document.querySelector('#total-value-amount'),
    todayPercentage: document.querySelector('#today-percentage'),
    monthPercentage: document.querySelector('#month-percentage'),
    viewModal: document.querySelector('#view-transfer-modal'),
    modalContent: document.querySelector('#modal-content')
};

function renderTransferRow(transfer) {
    const transferDate = new Date(transfer.created_at);
    const isToday = transferDate.toDateString() === new Date().toDateString();
    const formattedDate = transferDate.toLocaleDateString('en-US', { 
        month: 'short', 
        day: 'numeric', 
        year: 'numeric' 
    });

    return `
        <tr class="group bg-white border-b border-gray-100 transition-all duration-300 hover:shadow-lg hover:shadow-blue-100 hover:border-blue-200">
            <!-- Transfer ID Column -->
            <td class="px-4 lg:px-8 py-6">
                <div class="flex items-center space-x-3">
                    <div class="relative flex-shrink-0">
                        <div class="w-10 h-10 bg-gradient-to-br from-blue-400 to-indigo-500 rounded-lg flex items-center justify-center shadow-md group-hover:shadow-lg group-hover:scale-105 transition-all duration-300">
                            <i class="fas fa-exchange-alt text-white text-sm"></i>
                        </div>
                        ${isToday ? `<div class="absolute -top-1 -right-1 w-3 h-3 bg-green-400 rounded-full border border-white animate-pulse"></div>` : ''}
                    </div>
                    <div>
                        <div class="text-sm font-semibold text-gray-900 group-hover:text-blue-700 transition-colors duration-200">
                            ${transfer.from_location_name || 'Unknown Location'}
                        </div>
                        ${transfer.from_location_type ? `
                            <div class="text-xs text-red-600 font-medium capitalize">
                                ${transfer.from_location_type}
                            </div>
                        ` : ''}
                    </div>
                </div>
            </td>
            
            <!-- To Location Column -->
            <td class="px-4 lg:px-8 py-6">
                <div class="flex items-center space-x-2">
                    <div class="w-8 h-8 bg-gradient-to-br from-green-400 to-green-500 rounded-lg flex items-center justify-center">
                        <i class="fas fa-map-marker-alt text-white text-xs"></i>
                    </div>
                    <div>
                        <div class="text-sm font-semibold text-gray-900 group-hover:text-blue-700 transition-colors duration-200">
                            ${transfer.to_location_name || 'Unknown Location'}
                        </div>
                        ${transfer.to_location_type ? `
                            <div class="text-xs text-green-600 font-medium capitalize">
                                ${transfer.to_location_type}
                            </div>
                        ` : ''}
                    </div>
                </div>
            </td>
            
            <!-- Items Column -->
            <td class="px-4 lg:px-8 py-6">
                <div class="text-center">
                    <div class="text-lg font-bold text-gray-900 group-hover:text-blue-700 transition-colors duration-200">
                        ${transfer.item_count || 0}
                    </div>
                    <div class="text-xs text-gray-500">
                        item(s)
                    </div>
                </div>
            </td>
            
            <!-- Total Amount Column -->
            <td class="px-4 lg:px-8 py-6">
                <div class="text-right">
                    <div class="text-lg font-bold text-gray-900 group-hover:text-blue-700 transition-colors duration-200">
                        ₱${parseFloat(transfer.total_amount || 0).toLocaleString('en-US', { minimumFractionDigits: 2 })}
                    </div>
                </div>
            </td>
            
            <!-- Transfer Date Column -->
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
                        ${formatTime(transfer.created_at) || 'N/A'}
                    </div>
                </div>
            </td>
            
            <!-- Actions Column -->
            <td class="px-4 lg:px-8 py-6">
                <div class="flex items-center space-x-2 opacity-60 group-hover:opacity-100 transition-opacity duration-300">
                    <button class="view-btn w-8 h-8 bg-blue-500 hover:bg-blue-600 text-white rounded-lg flex items-center justify-center shadow-sm hover:shadow-md transition-all duration-200 hover:scale-105" 
                            data-id="${transfer.transfer_id}" 
                            title="View Details">
                        <i class="fas fa-eye text-xs"></i>
                    </button>
                    <button class="print-single-btn w-8 h-8 bg-green-500 hover:bg-green-600 text-white rounded-lg flex items-center justify-center shadow-sm hover:shadow-md transition-all duration-200 hover:scale-105" 
                            data-id="${transfer.transfer_id}" 
                            title="Print Transfer">
                        <i class="fas fa-print text-xs"></i>
                    </button>
                </div>
            </td>
        </tr>
    `;
}

export function renderTransfers(transfers) {
    allTransfers = transfers || [];
    const startIndex = (currentPage - 1) * TRANSFERS_PER_PAGE;
    const endIndex = startIndex + TRANSFERS_PER_PAGE;
    const transfersToDisplay = allTransfers.slice(startIndex, endIndex);
    
    elements.transfersTable.innerHTML = '';
    
    if (transfersToDisplay.length === 0) {
        elements.transfersTable.innerHTML = `
            <tr>
                <td colspan="7" class="px-4 lg:px-8 py-20">
                    <div class="flex flex-col items-center justify-center text-center max-w-md mx-auto">
                        <!-- Empty State Icon -->
                        <div class="relative mb-8">
                            <div class="w-24 h-24 bg-gradient-to-br from-gray-100 to-gray-200 rounded-full flex items-center justify-center shadow-lg">
                                <i class="fas fa-exchange-alt text-4xl text-gray-400"></i>
                            </div>
                            <div class="absolute -top-2 -right-2 w-8 h-8 bg-blue-500 rounded-full flex items-center justify-center shadow-md">
                                <i class="fas fa-plus text-white text-sm"></i>
                            </div>
                        </div>
                        
                        <!-- Empty State Content -->
                        <h3 class="text-xl font-bold text-gray-900 mb-3">No Stock Transfers Found</h3>
                        <p class="text-gray-500 mb-6 max-w-sm leading-relaxed">
                            ${elements.searchInput?.value || elements.filterDate?.value ? 
                                "Your search didn't match any transfers. Try different filters." :
                                "You haven't made any stock transfers yet. Start by transferring inventory between locations."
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
            initializeStockTransfers();
        });
        
        return;
    }
    
    transfersToDisplay.forEach(transfer => {
        elements.transfersTable.innerHTML += renderTransferRow(transfer);
    });
    
    updatePaginationUI(allTransfers.length);
    updateStats(allTransfers);
}

function updatePaginationUI(totalTransfers) {
    const totalPages = Math.ceil(totalTransfers / TRANSFERS_PER_PAGE);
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
                    <button class="page-prev ${currentPage === 1 ? 'opacity-50 cursor-not-allowed' : 'hover:bg-gray-100'} w-10 h-10 flex items-center justify-center rounded-lg transition-all duration-200 text-gray-600 hover:text-blue-600" ${currentPage === 1 ? 'disabled' : ''}>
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
                                    'bg-gradient-to-r from-blue-500 to-blue-600 text-white shadow-lg shadow-blue-500/25' : 
                                    'text-gray-600 hover:bg-gray-100 hover:text-blue-600'
                                } w-10 h-10 flex items-center justify-center rounded-lg font-medium text-sm transition-all duration-200" 
                                data-page="${page}">
                                    ${page}
                                </button>
                            `;
                        }).join('')}
                    </div>
                    
                    <button class="page-next ${currentPage === totalPages ? 'opacity-50 cursor-not-allowed' : 'hover:bg-gray-100'} w-10 h-10 flex items-center justify-center rounded-lg transition-all duration-200 text-gray-600 hover:text-blue-600" ${currentPage === totalPages ? 'disabled' : ''}>
                        <i class="fas fa-chevron-right"></i>
                    </button>
                </div>
                
                <div class="text-sm text-gray-500">
                    Showing ${((currentPage - 1) * TRANSFERS_PER_PAGE) + 1} to ${Math.min(currentPage * TRANSFERS_PER_PAGE, totalTransfers)} of ${totalTransfers} transfers
                </div>
            </nav>
        </div>
    `;
}

function updateStats(transfers) {
    const total = transfers.length;
    const today = new Date().toDateString();
    const currentMonth = new Date().getMonth();
    const currentYear = new Date().getFullYear();
    
    const todayTransfers = transfers.filter(t => new Date(t.created_at).toDateString() === today).length;
    const monthTransfers = transfers.filter(t => {
        const date = new Date(t.created_at);
        return date.getMonth() === currentMonth && date.getFullYear() === currentYear;
    }).length;
    
    const totalValue = transfers.reduce((sum, t) => sum + parseFloat(t.total_amount || 0), 0);
    
    const todayPercentage = total > 0 ? ((todayTransfers / total) * 100).toFixed(1) : 0;
    const monthPercentage = total > 0 ? ((monthTransfers / total) * 100).toFixed(1) : 0;
    
    animateCounter(elements.totalCount, total);
    animateCounter(elements.todayCount, todayTransfers);
    animateCounter(elements.monthCount, monthTransfers);
    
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

export async function searchTransfers(searchTerm) {
    try {
        if (!searchTerm || searchTerm.trim() === '') {
            initializeStockTransfers();
            return;
        }
        
        const filteredTransfers = allTransfers.filter(transfer => 
            (transfer.transfer_id && transfer.transfer_id.toString().includes(searchTerm)) ||
            (transfer.from_location_name && transfer.from_location_name.toLowerCase().includes(searchTerm.toLowerCase())) ||
            (transfer.to_location_name && transfer.to_location_name.toLowerCase().includes(searchTerm.toLowerCase()))
        );
        
        currentPage = 1;
        renderTransfers(filteredTransfers);
    } catch (error) {
        console.error('Error searching transfers:', error);
        showNotification('Error searching transfers', 'error');
    }
}

export async function filterByDate(dateValue) {
    try {
        if (!dateValue) {
            initializeStockTransfers();
            return;
        }
        
        const filteredTransfers = allTransfers.filter(transfer => 
            transfer.created_at && transfer.created_at.startsWith(dateValue)
        );
        
        currentPage = 1;
        renderTransfers(filteredTransfers);
    } catch (error) {
        console.error('Error filtering by date:', error);
        showNotification('Error filtering transfers', 'error');
    }
}

// View transfer details in modal
async function viewTransferDetails(transferId) {
    try {
        showLoadingModal();
        
        const response = await StockTransferApiService.getStockTransferDetails(transferId);
        
        if (response.status === 'success' && response.data) {
            currentTransferDetails = response.data;
            renderTransferDetailsModal(response.data);
            elements.viewModal.classList.remove('hidden');
        } else {
            showNotification('Transfer not found', 'error');
        }
    } catch (error) {
        console.error('Error fetching transfer details:', error);
        showNotification('Error loading transfer details', 'error');
    }
}

function showLoadingModal() {
    elements.modalContent.innerHTML = `
        <div class="flex items-center justify-center py-20">
            <div class="text-center">
                <div class="w-12 h-12 border-4 border-blue-200 border-t-blue-500 rounded-full animate-spin mx-auto mb-4"></div>
                <p class="text-gray-600 font-medium">Loading transfer details...</p>
            </div>
        </div>
    `;
}

function renderTransferDetailsModal(transfer) {
    const transferDate = new Date(transfer.created_at);
    
    elements.modalContent.innerHTML = `
        <div class="p-8 space-y-8">
            <!-- Transfer Header Info -->
            <div class="bg-gradient-to-r from-gray-50 to-gray-100 rounded-2xl p-6">
                <div class="grid grid-cols-1 md:grid-cols-3 gap-6">
                    <!-- Transfer Information -->
                    <div class="space-y-4">
                        <h3 class="text-lg font-bold text-gray-900 border-b border-gray-200 pb-2">Transfer Information</h3>
                        <div class="space-y-2">
                            <div>
                                <span class="text-sm text-gray-600">Transfer ID:</span>
                                <span class="text-sm font-semibold text-gray-900 ml-2">#${transfer.transfer_id}</span>
                            </div>
                            <div>
                                <span class="text-sm text-gray-600">Transfer Date:</span>
                                <span class="text-sm font-semibold text-gray-900 ml-2">${transferDate.toLocaleDateString('en-US', { 
                                    weekday: 'long',
                                    year: 'numeric',
                                    month: 'long',
                                    day: 'numeric'
                                })}</span>
                            </div>
                            <div>
                                <span class="text-sm text-gray-600">Time:</span>
                                <span class="text-sm font-semibold text-gray-900 ml-2">${transferDate.toLocaleTimeString('en-US')}</span>
                            </div>
                        </div>
                    </div>

                    <!-- From Location Information -->
                    <div class="space-y-4">
                        <h3 class="text-lg font-bold text-gray-900 border-b border-gray-200 pb-2">From Location</h3>
                        <div class="space-y-2">
                            <div>
                                <span class="text-sm text-gray-600">Location:</span>
                                <span class="text-sm font-semibold text-gray-900 ml-2">${transfer.from_location_name || 'Unknown'}</span>
                            </div>
                            ${transfer.from_location_type ? `
                                <div>
                                    <span class="text-sm text-gray-600">Type:</span>
                                    <span class="text-sm font-semibold text-gray-900 ml-2 capitalize">${transfer.from_location_type}</span>
                                </div>
                            ` : ''}
                            ${transfer.from_location_address ? `
                                <div>
                                    <span class="text-sm text-gray-600">Address:</span>
                                    <span class="text-sm font-semibold text-gray-900 ml-2">${transfer.from_location_address}</span>
                                </div>
                            ` : ''}
                        </div>
                    </div>

                    <!-- To Location Information -->
                    <div class="space-y-4">
                        <h3 class="text-lg font-bold text-gray-900 border-b border-gray-200 pb-2">To Location</h3>
                        <div class="space-y-2">
                            <div>
                                <span class="text-sm text-gray-600">Location:</span>
                                <span class="text-sm font-semibold text-gray-900 ml-2">${transfer.to_location_name || 'Unknown'}</span>
                            </div>
                            ${transfer.to_location_type ? `
                                <div>
                                    <span class="text-sm text-gray-600">Type:</span>
                                    <span class="text-sm font-semibold text-gray-900 ml-2 capitalize">${transfer.to_location_type}</span>
                                </div>
                            ` : ''}
                            ${transfer.to_location_address ? `
                                <div>
                                    <span class="text-sm text-gray-600">Address:</span>
                                    <span class="text-sm font-semibold text-gray-900 ml-2">${transfer.to_location_address}</span>
                                </div>
                            ` : ''}
                            <div class="pt-2 border-t border-gray-200">
                                <span class="text-lg font-bold text-blue-600">Total: ₱${parseFloat(transfer.total_amount || 0).toLocaleString('en-US', { minimumFractionDigits: 2 })}</span>
                            </div>
                        </div>
                    </div>
                </div>
            </div>

            <!-- Items Table -->
            <div class="space-y-4">
                <div class="flex items-center justify-between">
                    <h3 class="text-xl font-bold text-gray-900">Transferred Items</h3>
                    <span class="bg-blue-100 text-blue-800 px-3 py-1 rounded-full text-sm font-medium">
                        ${transfer.items ? transfer.items.length : 0} items
                    </span>
                </div>

                <div class="overflow-x-auto">
                    <table class="w-full border border-gray-200 rounded-lg">
                        <thead class="bg-gray-50">
                            <tr>
                                <th class="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider border-b">#</th>
                                <th class="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider border-b">Product</th>
                                <th class="px-4 py-3 text-right text-xs font-medium text-gray-500 uppercase tracking-wider border-b">Quantity</th>
                                <th class="px-4 py-3 text-right text-xs font-medium text-gray-500 uppercase tracking-wider border-b">Unit Price</th>
                                <th class="px-4 py-3 text-right text-xs font-medium text-gray-500 uppercase tracking-wider border-b">Total</th>
                                <th class="px-4 py-3 text-center text-xs font-medium text-gray-500 uppercase tracking-wider border-b">Stock Status</th>
                            </tr>
                        </thead>
                        <tbody class="bg-white divide-y divide-gray-200">
                            ${transfer.items && transfer.items.length > 0 ? transfer.items.map((item, index) => `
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
                                        ${parseFloat(item.transfer_quantity || 0).toLocaleString('en-US')} ${item.unit_name || ''}
                                    </td>
                                    <td class="px-4 py-4 text-sm text-gray-900 text-right">
                                        ₱${parseFloat(item.unit_price || 0).toLocaleString('en-US', { minimumFractionDigits: 2 })}
                                    </td>
                                    <td class="px-4 py-4 text-sm font-semibold text-gray-900 text-right">
                                        ₱${parseFloat(item.total_price || 0).toLocaleString('en-US', { minimumFractionDigits: 2 })}
                                    </td>
                                    <td class="px-4 py-4 text-xs text-center">
                                        <div class="space-y-1">
                                            <div class="text-red-600 font-medium">From: ${item.from_location_stock || 0}</div>
                                            <div class="text-green-600 font-medium">To: ${item.to_location_stock || 0}</div>
                                        </div>
                                    </td>
                                </tr>
                            `).join('') : `
                                <tr>
                                    <td colspan="6" class="px-4 py-8 text-center text-gray-500">
                                        No items found for this transfer
                                    </td>
                                </tr>
                            `}
                        </tbody>
                        ${transfer.items && transfer.items.length > 0 ? `
                            <tfoot class="bg-gray-50">
                                <tr>
                                    <td colspan="4" class="px-4 py-4 text-right text-sm font-bold text-gray-900">Grand Total:</td>
                                    <td class="px-4 py-4 text-right text-lg font-bold text-blue-600">
                                        ₱${parseFloat(transfer.total_amount || 0).toLocaleString('en-US', { minimumFractionDigits: 2 })}
                                    </td>
                                    <td class="px-4 py-4"></td>
                                </tr>
                            </tfoot>
                        ` : ''}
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

async function printSingleTransferDirectly(transferId) {
    try {
        showNotification('Loading transfer for printing...', 'info');
        
        const response = await StockTransferApiService.getStockTransferDetails(transferId);
        
        if (response.status === 'success' && response.data) {
            const printContent = generateSingleTransferPrintContent(response.data);
            openPrintWindow(printContent);
        } else {
            showNotification('Transfer not found', 'error');
        }
    } catch (error) {
        console.error('Error fetching transfer for printing:', error);
        showNotification('Error loading transfer for printing', 'error');
    }
}

function openPrintWindow(printContent) {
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

function generateAllTransfersPrintContent() {
    const currentDate = new Date().toLocaleDateString('en-US', {
        weekday: 'long',
        year: 'numeric',
        month: 'long',
        day: 'numeric'
    });

    const totalValue = allTransfers.reduce((sum, transfer) => sum + parseFloat(transfer.total_amount || 0), 0);

    return `
        <!DOCTYPE html>
        <html>
        <head>
            <meta charset="utf-8">
            <script src="https://cdn.tailwindcss.com"></script>
            <title>Stock Transfers Report</title>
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
                    <h1 class="text-3xl font-bold text-black mb-2">STOCK TRANSFERS REPORT</h1>
                    <p class="text-lg text-black">Generated on ${currentDate}</p>
                    <div class="mt-4 flex justify-center space-x-8">
                        <div class="text-center">
                            <div class="text-2xl font-bold text-black">${allTransfers.length}</div>
                            <div class="text-sm text-black">Total Transfers</div>
                        </div>
                        <div class="text-center">
                            <div class="text-2xl font-bold text-black">₱${totalValue.toLocaleString('en-US', { minimumFractionDigits: 2 })}</div>
                            <div class="text-sm text-black">Total Value</div>
                        </div>
                    </div>
                </div>

                <!-- Transfers Table -->
                <table class="w-full border-collapse border border-black">
                    <thead>
                        <tr class="border border-black">
                            <th class="border border-black p-3 text-left font-bold text-black bg-white">#</th>
                            <th class="border border-black p-3 text-left font-bold text-black bg-white">TRANSFER ID</th>
                            <th class="border border-black p-3 text-left font-bold text-black bg-white">FROM LOCATION</th>
                            <th class="border border-black p-3 text-left font-bold text-black bg-white">TO LOCATION</th>
                            <th class="border border-black p-3 text-left font-bold text-black bg-white">DATE</th>
                            <th class="border border-black p-3 text-right font-bold text-black bg-white">ITEMS</th>
                            <th class="border border-black p-3 text-right font-bold text-black bg-white">AMOUNT</th>
                        </tr>
                    </thead>
                    <tbody>
                        ${allTransfers.map((transfer, index) => `
                            <tr class="border border-black ${index % 2 === 0 ? 'bg-white' : 'bg-gray-50'}">
                                <td class="border border-black p-3 text-sm font-semibold text-black">${index + 1}</td>
                                <td class="border border-black p-3 text-sm font-bold text-black">#${transfer.transfer_id}</td>
                                <td class="border border-black p-3 text-sm text-black">${transfer.from_location_name || 'Unknown'}</td>
                                <td class="border border-black p-3 text-sm text-black">${transfer.to_location_name || 'Unknown'}</td>
                                <td class="border border-black p-3 text-sm text-black">${formatDate(transfer.created_at)}</td>
                                <td class="border border-black p-3 text-sm text-right font-semibold text-black">${transfer.item_count || 0}</td>
                                <td class="border border-black p-3 text-sm text-right font-bold text-black">₱${parseFloat(transfer.total_amount || 0).toLocaleString('en-US', { minimumFractionDigits: 2 })}</td>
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
                    <p class="font-bold text-black">This is an official stock transfers report</p>
                    <p class="text-black">Generated on ${formatDate(new Date().toISOString())} • Printed from Stock Management System</p>
                    <p class="text-black mt-2">Report contains ${allTransfers.length} transfer(s) with a total value of ₱${totalValue.toLocaleString('en-US', { minimumFractionDigits: 2 })}</p>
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

function generateSingleTransferPrintContent(transfer) {
    if (!transfer) return '';

    const transferDate = new Date(transfer.created_at);
    
    return `
        <!DOCTYPE html>
        <html>
        <head>
            <meta charset="utf-8">
            <script src="https://cdn.tailwindcss.com"></script>
            <title>Stock Transfer #${transfer.transfer_id}</title>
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
                <!-- Transfer Header -->
                <div class="text-center border-b-2 border-black pb-6 mb-8 avoid-break">
                    <h1 class="text-3xl font-bold text-black mb-2">STOCK TRANSFER</h1>
                    <h2 class="text-xl text-black mb-4"># ${transfer.transfer_id}</h2>
                    <p class="text-lg text-black">Transferred on ${transferDate.toLocaleDateString('en-US', {
                        weekday: 'long',
                        year: 'numeric',
                        month: 'long',
                        day: 'numeric'
                    })}</p>
                </div>

                <!-- Transfer Details -->
                <div class="grid grid-cols-2 gap-8 mb-8 avoid-break">
                    <div class="border border-black p-4">
                        <h3 class="font-bold text-black text-lg mb-3 border-b border-black pb-2">FROM LOCATION</h3>
                        <div class="space-y-2">
                            <div class="text-sm"><span class="font-bold text-black">Name:</span> ${transfer.from_location_name || 'Unknown'}</div>
                            ${transfer.from_location_type ? `<div class="text-sm"><span class="font-bold text-black">Type:</span> ${transfer.from_location_type}</div>` : ''}
                            ${transfer.from_location_address ? `<div class="text-sm"><span class="font-bold text-black">Address:</span> ${transfer.from_location_address}</div>` : ''}
                        </div>
                    </div>

                    <div class="border border-black p-4">
                        <h3 class="font-bold text-black text-lg mb-3 border-b border-black pb-2">TO LOCATION</h3>
                        <div class="space-y-2">
                            <div class="text-sm"><span class="font-bold text-black">Name:</span> ${transfer.to_location_name || 'Unknown'}</div>
                            ${transfer.to_location_type ? `<div class="text-sm"><span class="font-bold text-black">Type:</span> ${transfer.to_location_type}</div>` : ''}
                            ${transfer.to_location_address ? `<div class="text-sm"><span class="font-bold text-black">Address:</span> ${transfer.to_location_address}</div>` : ''}
                            <div class="text-sm pt-2 border-t border-black"><span class="font-bold text-black">Transfer Date:</span> ${transferDate.toLocaleDateString('en-US')} ${transferDate.toLocaleTimeString('en-US')}</div>
                        </div>
                    </div>
                </div>

                <!-- Items Table -->
                <div class="mb-8">
                    <h3 class="font-bold text-black text-lg mb-4 border-b border-black pb-2">TRANSFERRED ITEMS</h3>
                    <table class="w-full border-collapse border border-black">
                        <thead>
                            <tr class="border border-black">
                                <th class="border border-black p-3 text-left font-bold text-black bg-white">#</th>
                                <th class="border border-black p-3 text-left font-bold text-black bg-white">PRODUCT</th>
                                <th class="border border-black p-3 text-center font-bold text-black bg-white">QUANTITY</th>
                                <th class="border border-black p-3 text-right font-bold text-black bg-white">UNIT PRICE</th>
                                <th class="border border-black p-3 text-right font-bold text-black bg-white">TOTAL PRICE</th>
                                <th class="border border-black p-3 text-center font-bold text-black bg-white">STOCK STATUS</th>
                            </tr>
                        </thead>
                        <tbody>
                            ${transfer.items && transfer.items.length > 0 ? transfer.items.map((item, index) => `
                                <tr class="border border-black ${index % 2 === 0 ? 'bg-white' : 'bg-gray-50'}">
                                    <td class="border border-black p-3 text-sm font-semibold text-black">${index + 1}</td>
                                    <td class="border border-black p-3 text-sm text-black">
                                        <div class="font-bold text-black">${item.product_name || 'Unknown Product'}</div>
                                        ${item.brand_name ? `<div class="text-xs text-black">Brand: ${item.brand_name}</div>` : ''}
                                        ${item.barcode ? `<div class="text-xs text-black">Barcode: ${item.barcode}</div>` : ''}
                                    </td>
                                    <td class="border border-black p-3 text-sm text-center font-semibold text-black">
                                        ${parseFloat(item.transfer_quantity || 0).toLocaleString('en-US')} ${item.unit_name || ''}
                                    </td>
                                    <td class="border border-black p-3 text-sm text-right font-semibold text-black">
                                        ₱${parseFloat(item.unit_price || 0).toLocaleString('en-US', { minimumFractionDigits: 2 })}
                                    </td>
                                    <td class="border border-black p-3 text-sm text-right font-bold text-black">
                                        ₱${parseFloat(item.total_price || 0).toLocaleString('en-US', { minimumFractionDigits: 2 })}
                                    </td>
                                    <td class="border border-black p-3 text-xs text-center text-black">
                                        <div>From: ${item.from_location_stock || 0}</div>
                                        <div>To: ${item.to_location_stock || 0}</div>
                                    </td>
                                </tr>
                            `).join('') : `
                                <tr class="border border-black">
                                    <td colspan="6" class="border border-black p-8 text-center text-black">
                                        No items found for this transfer
                                    </td>
                                </tr>
                            `}
                        </tbody>
                        <tfoot>
                            <tr class="border border-black font-bold">
                                <td colspan="4" class="border border-black p-3 text-right font-bold text-black text-lg bg-white">GRAND TOTAL:</td>
                                <td class="border border-black p-3 text-right font-bold text-black text-lg bg-white">
                                    ₱${parseFloat(transfer.total_amount || 0).toLocaleString('en-US', { minimumFractionDigits: 2 })}
                                </td>
                                <td class="border border-black p-3 bg-white"></td>
                            </tr>
                        </tfoot>
                    </table>
                </div>

                <!-- Transfer Footer -->
                <div class="border-t border-black pt-6 text-center text-sm text-black avoid-break">
                    <p class="font-bold text-black">Stock Transfer Completed Successfully</p>
                    <p class="text-black mt-2">This transfer was processed automatically by the Stock Transfer Management System</p>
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

function printAllTransfersDirectly() {
    if (allTransfers.length === 0) {
        showNotification('No transfers to print', 'error');
        return;
    }

    try {
        showNotification('Loading transfers for printing...', 'info');
        
        const printContent = generateAllTransfersPrintContent();
        openPrintWindow(printContent);
        
    } catch (error) {
        console.error('Error printing transfers:', error);
        showNotification('Error printing transfers', 'error');
    }
}

export async function initializeStockTransfers() {
    try {
        const response = await StockTransferApiService.getAllStockTransfers();
        if (response.status === 'success' && response.data) {
            currentPage = 1;
            renderTransfers(response.data || []);
        } else {
            console.error('Error loading stock transfers:', response.message);
            showNotification('Error loading stock transfers', 'error');
            renderTransfers([]);
        }
    } catch (error) {
        console.error('Error initializing stock transfers:', error);
        showNotification('Error loading stock transfers', 'error');
        renderTransfers([]);
    }
}

export function setupEventListeners() {
    // Search functionality with debounce
    let searchTimeout;
    if (elements.searchInput) {
        elements.searchInput.addEventListener('input', (e) => {
            clearTimeout(searchTimeout);
            searchTimeout = setTimeout(() => {
                searchTransfers(e.target.value.trim());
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
        elements.exportBtn.addEventListener('click', exportTransfers);
    }

    // Print all functionality
    if (elements.printAllBtn) {
        elements.printAllBtn.addEventListener('click', printAllTransfersDirectly);
    }

    // Modal close events
    document.querySelector('#close-modal-btn')?.addEventListener('click', () => {
        elements.viewModal.classList.add('hidden');
    });

    // Print transfer from modal
    document.querySelector('#print-transfer-btn')?.addEventListener('click', () => {
        if (currentTransferDetails) {
            const printContent = generateSingleTransferPrintContent(currentTransferDetails);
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
            const transferId = viewBtn.dataset.id;
            if (transferId) {
                viewTransferDetails(transferId);
            }
        }

        // Print single button
        const printBtn = e.target.closest('.print-single-btn');
        if (printBtn) {
            const transferId = printBtn.dataset.id;
            if (transferId) {
                printSingleTransferDirectly(transferId);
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
                renderTransfers(allTransfers);
                window.scrollTo({ top: 0, behavior: 'smooth' });
            }
        }
        
        if (prevBtn && !prevBtn.disabled && currentPage > 1) {
            currentPage--;
            renderTransfers(allTransfers);
            window.scrollTo({ top: 0, behavior: 'smooth' });
        }
        
        if (nextBtn && !nextBtn.disabled && currentPage < Math.ceil(allTransfers.length / TRANSFERS_PER_PAGE)) {
            currentPage++;
            renderTransfers(allTransfers);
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

function exportTransfers() {
    if (allTransfers.length === 0) {
        showNotification('No transfers to export', 'error');
        return;
    }

    try {
        // Create CSV content
        const headers = ['Transfer ID', 'From Location', 'To Location', 'Items Count', 'Total Amount', 'Transfer Date'];
        const csvContent = [
            headers.join(','),
            ...allTransfers.map(transfer => [
                `"${transfer.transfer_id || ''}"`,
                `"${transfer.from_location_name || ''}"`,
                `"${transfer.to_location_name || ''}"`,
                `"${transfer.item_count || 0}"`,
                `"${transfer.total_amount || 0}"`,
                `"${transfer.created_at || ''}"`
            ].join(','))
        ].join('\n');

        // Create and download file
        const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
        const link = document.createElement('a');
        const url = URL.createObjectURL(blob);
        link.setAttribute('href', url);
        link.setAttribute('download', `stock_transfers_${new Date().toISOString().split('T')[0]}.csv`);
        link.style.visibility = 'hidden';
        document.body.appendChild(link);
        link.click();
        document.body.removeChild(link);
        
        showNotification('Stock transfers exported successfully!', 'success');
    } catch (error) {
        console.error('Error exporting transfers:', error);
        showNotification('Error exporting transfers', 'error');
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