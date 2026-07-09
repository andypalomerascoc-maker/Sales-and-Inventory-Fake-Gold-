// returnsUtils.js
import ReturnsApiService from './returnsApiService.js';
import { openProcessReturnModal } from './returnsModal.js';

const RETURNS_PER_PAGE = 10;
let currentPage = 1;
let allReturns = [];

const elements = {
    returnsTable: document.querySelector('#returns-table tbody'),
    searchInput: document.querySelector('#search-returns'),
    dateFilter: document.querySelector('#date-filter'),
    totalCount: document.querySelector('#total-returns-count'),
    todayCount: document.querySelector('#today-returns-count'),
    todayAmount: document.querySelector('#today-returns-amount'),
    totalValue: document.querySelector('#total-returns-value'),
    averageReturn: document.querySelector('#average-return-amount')
};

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

function renderReturnRow(returnItem) {
    const returnDate = new Date(returnItem.return_date);
    const isToday = returnDate.toDateString() === new Date().toDateString();
    
    return `
        <tr class="group bg-gray-600 border-b border-gray-500 transition-all duration-300 hover:bg-gray-500">
            <!-- Return Details Column -->
            <td class="px-4 lg:px-8 py-6">
                <div class="flex items-center space-x-4">
                    <!-- Return Icon -->
                    <div class="relative flex-shrink-0">
                        <div class="w-12 h-12 bg-red-600 rounded flex items-center justify-center group-hover:bg-red-500 transition-colors duration-200">
                            <i class="fas fa-undo text-white text-lg"></i>
                        </div>
                        ${isToday ? `
                            <div class="absolute -top-1 -right-1 w-4 h-4 bg-blue-400 rounded-full border-2 border-gray-600"></div>
                        ` : ''}
                    </div>
                    
                    <!-- Return Info -->
                    <div class="flex-1 min-w-0">
                        <div class="flex items-center gap-2">
                            ${returnItem.receipt_number ? `
                                <span class="inline-flex items-center px-2 py-1 rounded text-xs font-medium bg-red-100 text-red-800">
                                    ${returnItem.receipt_number}
                                </span>
                            ` : ''}
                        </div>
                        <div class="text-xs text-gray-400 mt-1">
                            <i class="fas fa-calendar mr-1"></i>
                            ${formatDate(returnItem.return_date)}
                        </div>
                    </div>
                </div>
            </td>
            
            <!-- Original Sale Column -->
            <td class="px-4 lg:px-8 py-6">
                <div class="max-w-xs">
                    <p class="text-sm font-medium text-gray-300 group-hover:text-white transition-colors duration-200">
                        ${returnItem.original_sale_code || 'N/A'}
                    </p>
                    <div class="mt-1 flex items-center text-xs text-blue-400">
                        <i class="fas fa-store mr-1"></i>
                        <span>${returnItem.counter_name || 'N/A'}</span>
                    </div>
                </div>
            </td>
            
            <!-- Items Column -->
            <td class="px-4 lg:px-8 py-6">
                <div class="text-center">
                    <span class="inline-flex items-center justify-center w-10 h-10 bg-orange-600 text-white rounded text-sm font-bold">
                        ${returnItem.total_items || 0}
                    </span>
                    <div class="text-xs text-gray-400 mt-1">items</div>
                </div>
            </td>
            
            <!-- Return Value Column -->
            <td class="px-4 lg:px-8 py-6">
                <div class="text-right">
                    <div class="text-lg font-bold text-red-400">
                        ${formatCurrency(returnItem.total_amount)}
                    </div>
                    <div class="text-xs text-gray-400">
                        Return value
                    </div>
                </div>
            </td>
            
            <!-- Processed By Column -->
            <td class="px-4 lg:px-8 py-6">
                <div class="flex items-center space-x-2">
                    <div class="w-8 h-8 bg-purple-600 rounded flex items-center justify-center">
                        <i class="fas fa-user text-white text-sm"></i>
                    </div>
                    <div class="flex-1 min-w-0">
                        <div class="text-sm font-medium text-gray-300 truncate">
                            ${returnItem.processed_by}
                        </div>
                    </div>
                </div>
            </td>
            
            <!-- Actions Column -->
            <td class="px-4 lg:px-8 py-6">
                <div class="flex items-center space-x-2 opacity-70 group-hover:opacity-100 transition-opacity duration-300">
                    <button class="view-return-btn w-8 h-8 bg-blue-600 hover:bg-blue-700 text-white rounded flex items-center justify-center shadow-sm hover:shadow-md transition-all duration-200 hover:scale-105" 
                            data-id="${returnItem.return_id}"
                            title="View Details">
                        <i class="fas fa-eye text-xs"></i>
                    </button>
                </div>
            </td>
        </tr>
    `;
}

export function renderReturns(returns) {
    allReturns = returns || [];
    const startIndex = (currentPage - 1) * RETURNS_PER_PAGE;
    const endIndex = startIndex + RETURNS_PER_PAGE;
    const returnsToDisplay = allReturns.slice(startIndex, endIndex);
    
    elements.returnsTable.innerHTML = '';
    
    if (returnsToDisplay.length === 0) {
        elements.returnsTable.innerHTML = `
            <tr>
                <td colspan="6" class="px-4 lg:px-8 py-20">
                    <div class="flex flex-col items-center justify-center text-center max-w-md mx-auto">
                        <!-- Empty State Content -->
                        <div class="w-16 h-16 bg-gray-700 rounded flex items-center justify-center mb-4">
                            <i class="fas fa-undo text-gray-400 text-2xl"></i>
                        </div>
                        <h3 class="text-xl font-bold text-white mb-3">No Returns Found</h3>
                        <p class="text-gray-400 mb-6 max-w-sm leading-relaxed">
                            ${elements.searchInput?.value || elements.dateFilter?.value ? 
                                "No returns match your current filters. Try adjusting your search criteria or date range." :
                                "No returns have been processed yet. Use the 'Process Return' button to handle product returns."
                            }
                        </p>
                        
                        <!-- Action Buttons -->
                        <div class="flex flex-col sm:flex-row items-center gap-3">
                            <button id="process-return-empty-state" class="px-6 py-3 bg-red-600 hover:bg-red-700 text-white rounded font-semibold shadow-lg hover:shadow-xl transition-all duration-300 hover:scale-105 flex items-center space-x-2">
                                <i class="fas fa-undo"></i>
                                <span>Process Return</span>
                            </button>
                            ${elements.searchInput?.value || elements.dateFilter?.value ? `
                                <button id="clear-filters-btn" class="px-4 py-2 bg-gray-600 hover:bg-gray-500 text-white rounded font-medium transition-all duration-200 hover:scale-105 flex items-center space-x-2">
                                    <i class="fas fa-times text-sm"></i>
                                    <span>Clear Filters</span>
                                </button>
                            ` : ''}
                        </div>
                    </div>
                </td>
            </tr>
        `;
        
        document.querySelector('#clear-filters-btn')?.addEventListener('click', () => {
            if (elements.searchInput) elements.searchInput.value = '';
            if (elements.dateFilter) elements.dateFilter.value = '';
            initializeReturns();
        });
        
        document.querySelector('#process-return-empty-state')?.addEventListener('click', () => {
            openProcessReturnModal();
        });
        
        return;
    }
    
    returnsToDisplay.forEach(returnItem => {
        elements.returnsTable.innerHTML += renderReturnRow(returnItem);
    });
    
    updatePaginationUI(allReturns.length);
    updateStats(allReturns);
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
        <div class="bg-gray-600 rounded px-6 py-4">
            <nav class="flex items-center justify-between">
                <div class="flex items-center space-x-2">
                    <button class="page-prev ${currentPage === 1 ? 'opacity-50 cursor-not-allowed' : 'hover:bg-gray-500'} w-10 h-10 flex items-center justify-center rounded transition-all duration-200 text-gray-300 hover:text-red-400" ${currentPage === 1 ? 'disabled' : ''}>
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
                                    'bg-red-600 text-white shadow-lg' : 
                                    'text-gray-300 hover:bg-gray-500 hover:text-red-400'
                                } w-10 h-10 flex items-center justify-center rounded font-medium text-sm transition-all duration-200" 
                                data-page="${page}">
                                    ${page}
                                </button>
                            `;
                        }).join('')}
                    </div>
                    
                    <button class="page-next ${currentPage === totalPages ? 'opacity-50 cursor-not-allowed' : 'hover:bg-gray-500'} w-10 h-10 flex items-center justify-center rounded transition-all duration-200 text-gray-300 hover:text-red-400" ${currentPage === totalPages ? 'disabled' : ''}>
                        <i class="fas fa-chevron-right"></i>
                    </button>
                </div>
                
                <div class="text-sm text-gray-400">
                    Showing ${((currentPage - 1) * RETURNS_PER_PAGE) + 1} to ${Math.min(currentPage * RETURNS_PER_PAGE, totalReturns)} of ${totalReturns} returns
                </div>
            </nav>
        </div>
    `;
}

function updateStats(returns) {
    const total = returns.length;
    const today = new Date().toDateString();
    const todayReturns = returns.filter(r => new Date(r.return_date).toDateString() === today);
    
    const totalValue = returns.reduce((sum, ret) => sum + (parseFloat(ret.total_amount) || 0), 0);
    const todayValue = todayReturns.reduce((sum, ret) => sum + (parseFloat(ret.total_amount) || 0), 0);
    const averageReturn = total > 0 ? totalValue / total : 0;
    
    animateCounter(elements.totalCount, total);
    animateCounter(elements.todayCount, todayReturns.length);
    
    if (elements.todayAmount) {
        elements.todayAmount.textContent = formatCurrency(todayValue);
    }
    if (elements.totalValue) {
        elements.totalValue.textContent = formatCurrency(totalValue);
    }
    if (elements.averageReturn) {
        elements.averageReturn.textContent = formatCurrency(averageReturn);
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

export async function searchReturns(searchTerm, dateFilter = null) {
    try {
        const response = await ReturnsApiService.searchReturns(searchTerm, dateFilter);
        if (response.status === 'success') {
            currentPage = 1;
            renderReturns(response.data.returns);
        }
    } catch (error) {
        console.error('Error searching returns:', error);
        showNotification('Error searching returns', 'error');
    }
}

export async function initializeReturns() {
    try {
        const response = await ReturnsApiService.getAllSalesReturns();
        
        if (response.status === 'success') {
            currentPage = 1;
            renderReturns(response.data.returns);
        } else {
            console.error('Error loading returns:', response.message);
            showNotification('Error loading returns', 'error');
        }
    } catch (error) {
        console.error('Error initializing returns:', error);
        showNotification('Error loading returns', 'error');
    }
}

async function viewReturnDetails(returnId) {
    try {
        const response = await ReturnsApiService.getSalesReturnById(returnId);
        if (response.status === 'success') {
            const returnData = response.data;
            
            // Create a details modal with dark theme
            const detailsModal = document.createElement('div');
            detailsModal.className = 'fixed inset-0 bg-black/50 backdrop-blur-sm flex items-center justify-center z-50 p-4';
            detailsModal.innerHTML = `
                <div class="bg-gray-700 rounded-lg max-w-4xl w-full max-h-[90vh] overflow-hidden shadow-2xl border border-gray-600">
                    <div class="bg-gray-800 px-6 py-4 border-b border-gray-600">
                        <div class="flex items-center justify-between">
                            <h3 class="text-xl font-bold text-white flex items-center gap-2">
                                <i class="fas fa-undo text-red-400"></i>
                                Return Details
                            </h3>
                            <button class="close-details w-8 h-8 bg-gray-600 hover:bg-gray-500 rounded flex items-center justify-center text-gray-300 hover:text-white">
                                <i class="fas fa-times"></i>
                            </button>
                        </div>
                    </div>
                    
                    <div class="p-6 overflow-y-auto max-h-[calc(90vh-80px)] bg-gray-700">
                        <div class="grid grid-cols-1 lg:grid-cols-2 gap-6 mb-6">
                            <!-- Return Information -->
                            <div class="bg-gray-600 rounded-lg p-4 border border-gray-500">
                                <h4 class="font-semibold text-white mb-3 flex items-center gap-2">
                                    <i class="fas fa-info-circle text-red-400"></i>
                                    Return Information
                                </h4>
                                <div class="space-y-2 text-sm">
                                    <div class="flex justify-between">
                                        <span class="text-gray-300">Return Date:</span>
                                        <span class="text-white">${formatDate(returnData.return_header.return_date)}</span>
                                    </div>
                                    <div class="flex justify-between">
                                        <span class="text-gray-300">Receipt:</span>
                                        <span class="font-medium text-white">${returnData.return_header.receipt_number || 'N/A'}</span>
                                    </div>
                                    <div class="flex justify-between">
                                        <span class="text-gray-300">Processed By:</span>
                                        <span class="text-white">${returnData.return_header.processed_by}</span>
                                    </div>
                                </div>
                            </div>
                            
                            <!-- Original Sale Information -->
                            <div class="bg-gray-600 rounded-lg p-4 border border-gray-500">
                                <h4 class="font-semibold text-white mb-3 flex items-center gap-2">
                                    <i class="fas fa-shopping-cart text-blue-400"></i>
                                    Original Sale
                                </h4>
                                <div class="space-y-2 text-sm">
                                    <div class="flex justify-between">
                                        <span class="text-gray-300">Sale Code:</span>
                                        <span class="font-medium text-white">${returnData.return_header.original_sale_code}</span>
                                    </div>
                                    <div class="flex justify-between">
                                        <span class="text-gray-300">Sale Date:</span>
                                        <span class="text-white">${formatDate(returnData.return_header.original_sale_date)}</span>
                                    </div>
                                    <div class="flex justify-between">
                                        <span class="text-gray-300">Counter:</span>
                                        <span class="text-white">${returnData.return_header.counter_name}</span>
                                    </div>
                                </div>
                            </div>
                        </div>
                        
                        <!-- Return Items Table -->
                        <div class="bg-gray-600 rounded-lg p-4 border border-gray-500">
                            <h4 class="font-semibold text-white mb-3 flex items-center gap-2">
                                <i class="fas fa-list text-purple-400"></i>
                                Returned Items (${returnData.items?.length || 0} items)
                            </h4>
                            <div class="overflow-x-auto">
                                <table class="w-full text-sm">
                                    <thead class="bg-gray-700">
                                        <tr class="border-b border-gray-500">
                                            <th class="text-left py-2 px-3 font-semibold text-gray-300">Product</th>
                                            <th class="text-center py-2 px-3 font-semibold text-gray-300">Qty</th>
                                            <th class="text-right py-2 px-3 font-semibold text-gray-300">Unit Price</th>
                                            <th class="text-right py-2 px-3 font-semibold text-gray-300">Total</th>
                                            <th class="text-center py-2 px-3 font-semibold text-gray-300">Action</th>
                                        </tr>
                                    </thead>
                                    <tbody>
                                        ${returnData.items?.map(item => `
                                            <tr class="border-b border-gray-500 hover:bg-gray-700/50">
                                                <td class="py-3 px-3">
                                                    <div class="font-medium text-white">${item.product_name}</div>
                                                    ${item.barcode ? `<div class="text-xs text-gray-400">${item.barcode}</div>` : ''}
                                                    ${item.brand_name ? `<div class="text-xs text-gray-400">${item.brand_name}</div>` : ''}
                                                </td>
                                                <td class="text-center py-3 px-3">
                                                    <span class="inline-block bg-red-600 text-white px-2 py-1 rounded text-xs font-medium">
                                                        ${item.quantity}
                                                    </span>
                                                </td>
                                                <td class="text-right py-3 px-3 text-gray-300">${formatCurrency(item.unit_price)}</td>
                                                <td class="text-right py-3 px-3 font-medium text-red-400">${formatCurrency(item.total_price)}</td>
                                                <td class="text-center py-3 px-3">
                                                    <span class="inline-block bg-blue-600 text-white px-2 py-1 rounded text-xs font-medium capitalize">
                                                        ${item.stock_action || 'restock'}
                                                    </span>
                                                </td>
                                            </tr>
                                        `).join('') || '<tr><td colspan="6" class="text-center py-4 text-gray-400">No items found</td></tr>'}
                                    </tbody>
                                </table>
                            </div>
                        </div>
                        
                        <!-- Return Totals -->
                        <div class="bg-gray-600 rounded-lg p-4 mt-6 border border-gray-500">
                            <div class="flex justify-between items-center text-lg">
                                <span class="font-semibold text-gray-300">Total Items Returned:</span>
                                <span class="font-bold text-red-400">${returnData.return_header.total_items || 0}</span>
                            </div>
                            <div class="flex justify-between items-center text-xl mt-2 pt-2 border-t border-gray-500">
                                <span class="font-bold text-gray-300">Total Return Value:</span>
                                <span class="font-bold text-red-400">${formatCurrency(returnData.return_header.total_amount)}</span>
                            </div>
                        </div>
                    </div>
                    
                    <div class="flex justify-end gap-3 p-6 border-t border-gray-600 bg-gray-800">
                        <button class="close-details px-4 py-2 bg-gray-600 hover:bg-gray-500 text-white rounded font-medium transition-all duration-200">
                            Close
                        </button>
                    </div>
                </div>
            `;
            
            document.body.appendChild(detailsModal);
            
            // Add event listeners for the details modal
            detailsModal.querySelectorAll('.close-details').forEach(btn => {
                btn.addEventListener('click', () => {
                    document.body.removeChild(detailsModal);
                });
            });
            
            // Close modal when clicking outside
            detailsModal.addEventListener('click', (e) => {
                if (e.target === detailsModal) {
                    document.body.removeChild(detailsModal);
                }
            });
        }
    } catch (error) {
        console.error('Error viewing return details:', error);
        showNotification('Error loading return details', 'error');
    }
}

function exportReturns() {
    if (allReturns.length === 0) {
        showNotification('No returns to export', 'error');
        return;
    }

    try {
        // Create CSV content
        const headers = ['Return ID', 'Return Date', 'Original Sale Code', 'Receipt Number', 'Counter', 'Items', 'Return Value', 'Processed By', 'Warehouse'];
        const csvContent = [
            headers.join(','),
            ...allReturns.map(ret => {
                return [
                    `"${ret.return_id || ''}"`,
                    `"${formatDate(ret.return_date)}"`,
                    `"${ret.original_sale_code || ''}"`,
                    `"${ret.receipt_number || ''}"`,
                    `"${ret.counter_name || ''}"`,
                    `"${ret.total_items || 0}"`,
                    `"${ret.total_amount || 0}"`,
                    `"${ret.processed_by || ''}"`,
                    `"${ret.warehouse_name || ''}"`
                ].join(',');
            })
        ].join('\n');

        // Create and download file
        const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
        const link = document.createElement('a');
        const url = URL.createObjectURL(blob);
        link.setAttribute('href', url);
        link.setAttribute('download', `returns_${new Date().toISOString().split('T')[0]}.csv`);
        link.style.visibility = 'hidden';
        document.body.appendChild(link);
        link.click();
        document.body.removeChild(link);
        
        showNotification('Returns exported successfully!', 'success');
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
                const searchTerm = e.target.value.trim();
                const dateFilter = elements.dateFilter?.value || null;
                if (searchTerm || dateFilter) {
                    searchReturns(searchTerm, dateFilter);
                } else {
                    initializeReturns();
                }
            }, 300);
        });
    }

    // Date filter functionality
    if (elements.dateFilter) {
        elements.dateFilter.addEventListener('change', (e) => {
            const dateFilter = e.target.value;
            const searchTerm = elements.searchInput?.value.trim() || '';
            if (dateFilter || searchTerm) {
                searchReturns(searchTerm, dateFilter);
            } else {
                initializeReturns();
            }
        });
        
        // Set default to today's date
        elements.dateFilter.value = new Date().toISOString().split('T')[0];
    }

    // Process return button
    const processReturnBtn = document.querySelector('#process-return-btn');
    if (processReturnBtn) {
        processReturnBtn.addEventListener('click', openProcessReturnModal);
    }

    // Table event delegation
    if (elements.returnsTable) {
        elements.returnsTable.addEventListener('click', (e) => {
            const viewBtn = e.target.closest('.view-return-btn');
            
            if (viewBtn) {
                e.preventDefault();
                const returnId = viewBtn.dataset.id;
                viewReturnDetails(returnId);
            }
        });
    }

    // Pagination event delegation
    document.addEventListener('click', (e) => {
        const pageBtn = e.target.closest('.page-btn');
        const prevBtn = e.target.closest('.page-prev');
        const nextBtn = e.target.closest('.page-next');
        
        if (pageBtn && !pageBtn.disabled) {
            const page = parseInt(pageBtn.dataset.page);
            if (page && page !== currentPage) {
                currentPage = page;
                renderReturns(allReturns);
                window.scrollTo({ top: 0, behavior: 'smooth' });
            }
        }
        
        if (prevBtn && !prevBtn.disabled && currentPage > 1) {
            currentPage--;
            renderReturns(allReturns);
            window.scrollTo({ top: 0, behavior: 'smooth' });
        }
        
        if (nextBtn && !nextBtn.disabled && currentPage < Math.ceil(allReturns.length / RETURNS_PER_PAGE)) {
            currentPage++;
            renderReturns(allReturns);
            window.scrollTo({ top: 0, behavior: 'smooth' });
        }
    });

    // Export functionality
    const exportBtn = document.querySelector('#export-returns');
    if (exportBtn) {
        exportBtn.addEventListener('click', exportReturns);
    }
}
// Notification function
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