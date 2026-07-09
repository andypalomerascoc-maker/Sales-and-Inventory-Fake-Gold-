// salesUtils.js
import SalesApiService from './salesApiService.js';
import { openSaleDetailsModal, showNotification } from './salesModal.js';
import { printReceipt } from './receiptService.js';

const SALES_PER_PAGE = 10;
let currentPage = 1;
let allSales = [];

const elements = {
    salesTable: document.querySelector('#sales-table tbody'),
    searchInput: document.querySelector('#search-sales'),
    dateFilter: document.querySelector('#date-filter'),
    totalCount: document.querySelector('#total-sales-count'),
    todayCount: document.querySelector('#today-sales-count'),
    todayAmount: document.querySelector('#today-sales-amount'),
    totalRevenue: document.querySelector('#total-revenue-amount'),
    averageSale: document.querySelector('#average-sale-amount')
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

function renderSaleRow(sale) {
    const saleDate = new Date(sale.sale_date);
    const isToday = saleDate.toDateString() === new Date().toDateString();
    
    return `
        <tr class="group bg-gray-600 border-b border-gray-500 transition-all duration-300 hover:bg-gray-500">
            <!-- Sale Details Column -->
            <td class="px-4 py-4">
                <div class="grid grid-cols-12 gap-4 items-center">
                    <!-- Sale Details Column Content -->
                    <div class="col-span-3">
                        <div class="flex items-center space-x-3">
                            <div class="relative flex-shrink-0">
                                <div class="w-10 h-10 bg-green-600 rounded flex items-center justify-center group-hover:bg-green-500 transition-colors duration-200">
                                    <i class="fas fa-shopping-cart text-white text-sm"></i>
                                </div>
                                ${isToday ? `
                                    <div class="absolute -top-1 -right-1 w-3 h-3 bg-blue-400 rounded-full border border-gray-600"></div>
                                ` : ''}
                            </div>
                            
                            <div class="flex-1 min-w-0">
                                <div class="flex items-center gap-2">
                                    <div class="text-sm font-bold text-white group-hover:text-green-300 transition-colors duration-200">
                                        ${sale.sale_code || sale.sale_id}
                                    </div>
                                    ${sale.receipt_number ? `
                                        <span class="inline-flex items-center px-2 py-1 rounded text-xs font-medium bg-green-100 text-green-800">
                                            ${sale.receipt_number}
                                        </span>
                                    ` : ''}
                                </div>
                                <div class="text-xs text-gray-400 mt-1">
                                    <i class="fas fa-calendar mr-1"></i>
                                    ${formatDate(sale.sale_date)}
                                </div>
                            </div>
                        </div>
                    </div>
                    
                    <!-- Store/Counter Column -->
                    <div class="col-span-2">
                        <div>
                            <p class="text-sm font-medium text-gray-300 group-hover:text-white transition-colors duration-200">
                                ${sale.store_name || 'N/A'}
                            </p>
                            ${sale.counter_name ? `
                                <div class="mt-1 flex items-center text-xs text-blue-400">
                                    <i class="fas fa-desktop mr-1"></i>
                                    <span>${sale.counter_name}</span>
                                </div>
                            ` : ''}
                        </div>
                    </div>
                    
                    <!-- Items Column -->
                    <div class="col-span-1 text-center">
                        <span class="inline-flex items-center justify-center w-8 h-8 bg-blue-600 text-white rounded text-sm font-bold">
                            ${sale.total_items || 0}
                        </span>
                        <div class="text-xs text-gray-400 mt-1">items</div>
                    </div>
                    
                    <!-- Total Column -->
                    <div class="col-span-2 text-right">
                        <div class="text-lg font-bold text-green-400">
                            ${formatCurrency(sale.total_amount)}
                        </div>
                        ${sale.subtotal && sale.subtotal !== sale.total_amount ? `
                            <div class="text-xs text-gray-400">
                                Subtotal: ${formatCurrency(sale.subtotal)}
                            </div>
                        ` : ''}
                    </div>
                    
                    <!-- Cashier Column -->
                    <div class="col-span-2">
                        <div class="flex items-center space-x-2">
                            <div class="w-8 h-8 bg-purple-600 rounded flex items-center justify-center">
                                <i class="fas fa-user text-white text-sm"></i>
                            </div>
                            <div class="flex-1 min-w-0">
                                <div class="text-sm font-medium text-gray-300 truncate">
                                    ${sale.cashier_name || 'Unknown'}
                                </div>
                            </div>
                        </div>
                    </div>
                    
                    <!-- Actions Column -->
                    <div class="col-span-2 text-center">
                        <div class="flex items-center justify-center space-x-2 opacity-70 group-hover:opacity-100 transition-opacity duration-300">
                            ${renderActionButtons(sale)}
                        </div>
                    </div>
                </div>
            </td>
        </tr>
    `;
}

function renderActionButtons(sale) {
    let buttons = '';
    
    // Print Receipt Button
    buttons += `
        <button class="print-receipt-btn w-8 h-8 bg-green-600 hover:bg-green-700 text-white rounded flex items-center justify-center shadow-sm hover:shadow-md transition-all duration-200 hover:scale-105" 
                data-id="${sale.sale_id}" 
                title="Print Receipt">
            <i class="fas fa-print text-xs"></i>
        </button>
    `;
    
    // View Details Button
    buttons += `
        <button class="view-sale-btn w-8 h-8 bg-blue-600 hover:bg-blue-700 text-white rounded flex items-center justify-center shadow-sm hover:shadow-md transition-all duration-200 hover:scale-105" 
                data-id="${sale.sale_id}"
                title="View Details">
            <i class="fas fa-eye text-xs"></i>
        </button>
    `;
    
    return buttons;
}

export function renderSales(sales) {
    allSales = sales || [];
    const startIndex = (currentPage - 1) * SALES_PER_PAGE;
    const endIndex = startIndex + SALES_PER_PAGE;
    const salesToDisplay = allSales.slice(startIndex, endIndex);
    
    elements.salesTable.innerHTML = '';
    
    if (salesToDisplay.length === 0) {
        elements.salesTable.innerHTML = `
             <tr>
                <td class="px-4 py-20">
                    <div class="flex flex-col items-center justify-center text-center max-w-md mx-auto">
                        <!-- Empty State Content -->
                        <div class="w-16 h-16 bg-gray-700 rounded flex items-center justify-center mb-4">
                            <i class="fas fa-shopping-cart text-gray-400 text-2xl"></i>
                        </div>
                        <h3 class="text-xl font-bold text-white mb-3">No Sales Found</h3>
                        <p class="text-gray-400 mb-6 max-w-sm leading-relaxed">
                            ${elements.searchInput?.value || elements.dateFilter?.value ? 
                                "No sales match your current filters. Try adjusting your search criteria or date range." :
                                "No sales have been recorded yet. Start selling products to see your sales data here."
                            }
                        </p>
                        
                        <!-- Action Buttons -->
                        <div class="flex flex-col sm:flex-row items-center gap-3">
                            <a href="pos.html" class="px-6 py-3 bg-green-600 hover:bg-green-700 text-white rounded font-semibold shadow-lg hover:shadow-xl transition-all duration-300 hover:scale-105 flex items-center space-x-2">
                                <i class="fas fa-cash-register"></i>
                                <span>Go to POS</span>
                            </a>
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
            initializeSales();
        });
        
        return;
    }
    
    salesToDisplay.forEach(sale => {
        elements.salesTable.innerHTML += renderSaleRow(sale);
    });
    
    updatePaginationUI(allSales.length);
    updateStats(allSales);
}

function updatePaginationUI(totalSales) {
    const totalPages = Math.ceil(totalSales / SALES_PER_PAGE);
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
                    <button class="page-prev ${currentPage === 1 ? 'opacity-50 cursor-not-allowed' : 'hover:bg-gray-500'} w-10 h-10 flex items-center justify-center rounded transition-all duration-200 text-gray-300 hover:text-green-400" ${currentPage === 1 ? 'disabled' : ''}>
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
                                    'bg-green-600 text-white shadow-lg' : 
                                    'text-gray-300 hover:bg-gray-500 hover:text-green-400'
                                } w-10 h-10 flex items-center justify-center rounded font-medium text-sm transition-all duration-200" 
                                data-page="${page}">
                                    ${page}
                                </button>
                            `;
                        }).join('')}
                    </div>
                    
                    <button class="page-next ${currentPage === totalPages ? 'opacity-50 cursor-not-allowed' : 'hover:bg-gray-500'} w-10 h-10 flex items-center justify-center rounded transition-all duration-200 text-gray-300 hover:text-green-400" ${currentPage === totalPages ? 'disabled' : ''}>
                        <i class="fas fa-chevron-right"></i>
                    </button>
                </div>
                
                <div class="text-sm text-gray-400">
                    Showing ${((currentPage - 1) * SALES_PER_PAGE) + 1} to ${Math.min(currentPage * SALES_PER_PAGE, totalSales)} of ${totalSales} sales
                </div>
            </nav>
        </div>
    `;
}

function updateStats(sales) {
    const total = sales.length;
    const today = new Date().toDateString();
    const todaySales = sales.filter(s => new Date(s.sale_date).toDateString() === today);
    
    const totalRevenue = sales.reduce((sum, sale) => sum + (parseFloat(sale.total_amount) || 0), 0);
    const todayRevenue = todaySales.reduce((sum, sale) => sum + (parseFloat(sale.total_amount) || 0), 0);
    const averageSale = total > 0 ? totalRevenue / total : 0;
    
    animateCounter(elements.totalCount, total);
    animateCounter(elements.todayCount, todaySales.length);
    
    if (elements.todayAmount) {
        elements.todayAmount.textContent = formatCurrency(todayRevenue);
    }
    if (elements.totalRevenue) {
        elements.totalRevenue.textContent = formatCurrency(totalRevenue);
    }
    if (elements.averageSale) {
        elements.averageSale.textContent = formatCurrency(averageSale);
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

export async function searchSales(searchTerm, dateFilter = null) {
    try {
        const response = await SalesApiService.searchSales(searchTerm, dateFilter);
        if (response.status === 'success') {
            currentPage = 1;
            renderSales(response.data.sales);
        }
    } catch (error) {
        console.error('Error searching sales:', error);
        showNotification('Error searching sales', 'error');
    }
}

export async function initializeSales() {
    try {
        const response = await SalesApiService.getAllSales();
        
        if (response.status === 'success') {
            currentPage = 1;
            renderSales(response.data.sales);
        } else {
            console.error('Error loading sales:', response.message);
            showNotification('Error loading sales', 'error');
        }
    } catch (error) {
        console.error('Error initializing sales:', error);
        showNotification('Error loading sales', 'error');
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
                searchSales(searchTerm, dateFilter);
            }, 300);
        });
    }
    
    // Date filter functionality
    if (elements.dateFilter) {
        elements.dateFilter.addEventListener('change', (e) => {
            const dateFilter = e.target.value;
            const searchTerm = elements.searchInput?.value.trim() || '';
            searchSales(searchTerm, dateFilter);
        });
        
        // Set default to today's date
        elements.dateFilter.value = new Date().toISOString().split('T')[0];
    }

    // Table event delegation
    if (elements.salesTable) {
        elements.salesTable.addEventListener('click', (e) => {
            const printBtn = e.target.closest('.print-receipt-btn');
            const viewBtn = e.target.closest('.view-sale-btn');
            
            if (printBtn) {
                e.preventDefault();
                const saleId = printBtn.dataset.id;
                printReceipt(saleId);
            }
            
            if (viewBtn) {
                e.preventDefault();
                const saleId = viewBtn.dataset.id;
                openSaleDetailsModal(saleId);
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
                renderSales(allSales);
                window.scrollTo({ top: 0, behavior: 'smooth' });
            }
        }
        
        if (prevBtn && !prevBtn.disabled && currentPage > 1) {
            currentPage--;
            renderSales(allSales);
            window.scrollTo({ top: 0, behavior: 'smooth' });
        }
        
        if (nextBtn && !nextBtn.disabled && currentPage < Math.ceil(allSales.length / SALES_PER_PAGE)) {
            currentPage++;
            renderSales(allSales);
            window.scrollTo({ top: 0, behavior: 'smooth' });
        }
    });

    // Export functionality
    const exportBtn = document.querySelector('#export-sales');
    if (exportBtn) {
        exportBtn.addEventListener('click', exportSales);
    }
}

function exportSales() {
    if (allSales.length === 0) {
        showNotification('No sales to export', 'error');
        return;
    }

    try {
        // Create CSV content
        const headers = ['Sale ID', 'Sale Code', 'Receipt Number', 'Date', 'Store', 'Counter', 'Cashier', 'Items', 'Subtotal', 'Total Amount'];
        const csvContent = [
            headers.join(','),
            ...allSales.map(sale => {
                return [
                    `"${sale.sale_id || ''}"`,
                    `"${sale.sale_code || ''}"`,
                    `"${sale.receipt_number || ''}"`,
                    `"${formatDate(sale.sale_date)}"`,
                    `"${sale.store_name || ''}"`,
                    `"${sale.counter_name || ''}"`,
                    `"${sale.cashier_name || ''}"`,
                    `"${sale.total_items || 0}"`,
                    `"${sale.subtotal || 0}"`,
                    `"${sale.total_amount || 0}"`
                ].join(',');
            })
        ].join('\n');

        // Create and download file
        const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
        const link = document.createElement('a');
        const url = URL.createObjectURL(blob);
        link.setAttribute('href', url);
        link.setAttribute('download', `sales_${new Date().toISOString().split('T')[0]}.csv`);
        link.style.visibility = 'hidden';
        document.body.appendChild(link);
        link.click();
        document.body.removeChild(link);
        
        showNotification('Sales exported successfully!', 'success');
    } catch (error) {
        console.error('Error exporting sales:', error);
        showNotification('Error exporting sales', 'error');
    }
}