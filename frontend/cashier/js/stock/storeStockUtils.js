// storeStockUtils.js
import StoreApiService from '../../api/storeStockApiService.js';

const STOCK_PER_PAGE = 10;
let currentPage = 1;
let allStock = [];
let filteredStock = [];
let lowStockItems = [];
let counterAnimationId = null;

const elements = {
    stockTable: document.querySelector('#store-stock-table-body'),
    searchInput: document.querySelector('#search-store-stock'),
    refreshBtn: document.querySelector('#refresh-store-stock-btn'),
    exportBtn: document.querySelector('#export-store-stock-btn'),
    lowStockBtn: document.querySelector('#store-low-stock-alert-btn'),
    storeFilter: document.querySelector('#store-filter'),
    statusFilter: document.querySelector('#status-filter'), 
    totalItemsCount: document.querySelector('#total-items-count'),
    totalQuantityCount: document.querySelector('#total-quantity-count'),
    totalValueCount: document.querySelector('#total-value-count'),
    lowStockCount: document.querySelector('#low-stock-count'),
};

function getStockStatus(stockItem) {
    const quantity = parseInt(stockItem.quantity) || 0;
    const reorderPoint = parseInt(stockItem.reorder_point) || 50;
    const minStockLevel = parseInt(stockItem.min_stock_level) || 20;
    
    if (quantity <= minStockLevel) {
        return 'critical';
    } else if (quantity <= reorderPoint) {
        return 'warning';
    } else {
        return 'normal';
    }
}

function renderStoreStockRow(stockItem) {
    const quantity = parseInt(stockItem.quantity) || 0;
    const unitPrice = parseFloat(stockItem.unit_price) || 0;
    const totalValue = quantity * unitPrice;
    const sellingPrice = parseFloat(stockItem.selling_price) || 0;
    const potentialValue = quantity * sellingPrice;
    
    // Determine stock status
    const reorderPoint = parseInt(stockItem.reorder_point) || 50;
    const minStockLevel = parseInt(stockItem.min_stock_level) || 20;
    
    let stockStatus, statusClass, statusText;
    
    if (quantity <= minStockLevel) {
        stockStatus = 'critical';
        statusClass = 'bg-red-100 text-red-800 border-red-200';
        statusText = 'Critical';
    } else if (quantity <= reorderPoint) {
        stockStatus = 'warning';
        statusClass = 'bg-yellow-100 text-yellow-800 border-yellow-200';
        statusText = 'Low Stock';
    } else {
        stockStatus = 'normal';
        statusClass = 'bg-green-100 text-green-800 border-green-200';
        statusText = 'In Stock';
    }

    return `
        <tr class="group bg-white border-b border-gray-100 transition-all duration-300 hover:shadow-lg hover:shadow-blue-100 hover:border-blue-200">
            <!-- Product Column -->
            <td class="px-4 lg:px-8 py-6">
                <div class="flex items-center space-x-4">
                    <!-- Product Icon -->
                    <div class="relative flex-shrink-0">
                        <div class="w-12 h-12 bg-gradient-to-br from-purple-400 to-pink-500 rounded-xl flex items-center justify-center shadow-md group-hover:shadow-lg group-hover:scale-105 transition-all duration-300">
                            <i class="fas fa-box-open text-white text-lg"></i>
                        </div>
                        <!-- Stock Status Indicator -->
                        <div class="absolute -top-1 -right-1 w-4 h-4 ${stockStatus === 'critical' ? 'bg-red-400' : stockStatus === 'warning' ? 'bg-yellow-400' : 'bg-green-400'} rounded-full border-2 border-white shadow-sm"></div>
                    </div>
                    
                    <!-- Product Info -->
                    <div class="flex-1 min-w-0">
                        <div class="text-sm font-bold text-gray-900 group-hover:text-purple-700 transition-colors duration-200 truncate">
                            ${stockItem.product_name}
                        </div>
                        ${stockItem.barcode ? `
                            <div class="text-xs text-gray-500 mt-1 truncate flex items-center">
                                <i class="fas fa-barcode text-purple-500 mr-1"></i>
                                ${stockItem.barcode}
                            </div>
                        ` : ''}
                        ${stockItem.brand_name ? `
                            <div class="text-xs text-gray-500 mt-1 truncate">
                                Brand: ${stockItem.brand_name}
                            </div>
                        ` : ''}
                    </div>
                </div>
            </td>
            
            <!-- Store Column -->
            <td class="px-4 lg:px-8 py-6">
                <div class="text-sm text-gray-700">
                    <div class="flex items-center">
                        <i class="fas fa-store text-purple-500 mr-2 text-xs"></i>
                        <span class="font-medium">${stockItem.store_name}</span>
                    </div>
                    ${stockItem.store_address ? `
                        <div class="text-xs text-gray-500 mt-1 truncate">
                            ${stockItem.store_address}
                        </div>
                    ` : ''}
                </div>
            </td>
            
            <!-- Quantity Column -->
            <td class="px-4 lg:px-8 py-6">
                <div class="text-sm font-bold text-gray-900">
                    <span class="text-lg">${quantity.toLocaleString()}</span>
                    ${stockItem.unit_name ? `
                        <span class="text-xs text-gray-500 ml-1">${stockItem.unit_name}</span>
                    ` : ''}
                </div>
            </td>
            
            <!-- Unit Price Column -->
            <td class="px-4 lg:px-8 py-6">
                <div class="text-sm font-bold text-gray-900">
                    ₱${unitPrice.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                </div>
                ${sellingPrice > 0 ? `
                    <div class="text-xs text-green-600">
                        Selling: ₱${sellingPrice.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                    </div>
                ` : ''}
            </td>
            
            <!-- Total Value Column -->
            <td class="px-4 lg:px-8 py-6">
                <div class="text-sm font-bold text-purple-700">
                    ₱${totalValue.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                </div>
                ${potentialValue > totalValue ? `
                    <div class="text-xs text-green-600">
                        Potential: ₱${potentialValue.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                    </div>
                ` : ''}
            </td>
            
            <!-- Status Column -->
            <td class="px-4 lg:px-8 py-6">
                <span class="inline-flex items-center px-3 py-1 rounded-full text-xs font-semibold ${statusClass} shadow-sm">
                    <div class="w-2 h-2 ${stockStatus === 'critical' ? 'bg-red-400' : stockStatus === 'warning' ? 'bg-yellow-400' : 'bg-green-400'} rounded-full mr-2 ${stockStatus === 'critical' ? 'animate-pulse' : ''}"></div>
                    ${statusText}
                </span>
                ${stockStatus !== 'normal' ? `
                    <div class="text-xs text-gray-500 mt-1">
                        Reorder at: ${reorderPoint}
                    </div>
                ` : ''}
            </td>
        </tr>
    `;
}

function applyFilters() {
    const searchTerm = elements.searchInput?.value?.trim().toLowerCase() || '';
    const storeId = elements.storeFilter?.value || '';
    const statusFilter = elements.statusFilter?.value || '';
    
    filteredStock = allStock.filter(item => {
        // Search filter
        const matchesSearch = !searchTerm || 
            item.product_name?.toLowerCase().includes(searchTerm) ||
            item.category_name?.toLowerCase().includes(searchTerm) ||
            item.store_name?.toLowerCase().includes(searchTerm) ||
            item.barcode?.toLowerCase().includes(searchTerm) ||
            item.brand_name?.toLowerCase().includes(searchTerm);
        
        // Store filter
        const matchesStore = !storeId || item.store_id == storeId;
        
        // Status filter
        const itemStatus = getStockStatus(item);
        const matchesStatus = !statusFilter || itemStatus === statusFilter;
        
        return matchesSearch && matchesStore && matchesStatus;
    });
    
    currentPage = 1;
    renderStoreStock(filteredStock);
}

export function renderStoreStock(stockData) {
    const stock = stockData || [];
    
    if (stockData !== undefined) {
        filteredStock = stock;
    }
    
    const startIndex = (currentPage - 1) * STOCK_PER_PAGE;
    const endIndex = startIndex + STOCK_PER_PAGE;
    const stockToDisplay = filteredStock.slice(startIndex, endIndex);
    
    elements.stockTable.innerHTML = '';
    
    if (stockToDisplay.length === 0) {
        elements.stockTable.innerHTML = `
            <tr>
                <td colspan="7" class="px-4 lg:px-8 py-20">
                    <div class="flex flex-col items-center justify-center text-center max-w-md mx-auto">
                        <!-- Empty State Icon -->
                        <div class="relative mb-8">
                            <div class="w-24 h-24 bg-gradient-to-br from-gray-100 to-gray-200 rounded-full flex items-center justify-center shadow-lg">
                                <i class="fas fa-store text-4xl text-gray-400"></i>
                            </div>
                            <div class="absolute -top-2 -right-2 w-8 h-8 bg-purple-500 rounded-full flex items-center justify-center shadow-md">
                                <i class="fas fa-search text-white text-sm"></i>
                            </div>
                        </div>
                        
                        <!-- Empty State Content -->
                        <h3 class="text-xl font-bold text-gray-900 mb-3">No Store Stock Found</h3>
                        <p class="text-gray-500 mb-6 max-w-sm leading-relaxed">
                            ${elements.searchInput?.value || elements.storeFilter?.value || elements.statusFilter?.value ? 
                                "Your search or filter didn't match any store stock items. Try different keywords or clear the filters." :
                                "No store stock items available at the moment. Check your store inventory."
                            }
                        </p>
                        
                        <!-- Action Buttons -->
                        <div class="flex flex-col sm:flex-row items-center gap-3">
                            <button id="empty-state-refresh-btn" class="px-6 py-3 bg-gradient-to-r from-purple-500 to-purple-600 hover:from-purple-600 hover:to-purple-700 text-white rounded-xl font-semibold shadow-lg shadow-purple-500/25 hover:shadow-purple-500/40 transition-all duration-300 hover:scale-105 flex items-center space-x-2">
                                <i class="fas fa-sync-alt"></i>
                                <span>Refresh Stock</span>
                            </button>
                            ${elements.searchInput?.value || elements.storeFilter?.value || elements.statusFilter?.value ? `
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
        
        document.querySelector('#empty-state-refresh-btn')?.addEventListener('click', () => {
            initializeStoreStock();
        });
        
        document.querySelector('#clear-filters-btn')?.addEventListener('click', () => {
            elements.searchInput.value = '';
            elements.storeFilter.value = '';
            elements.statusFilter.value = '';
            applyFilters();
        });
        
        return;
    }
    
    stockToDisplay.forEach(stockItem => {
        elements.stockTable.innerHTML += renderStoreStockRow(stockItem);
    });
    
    updatePaginationUI(filteredStock.length);
}

function updatePaginationUI(totalItems) {
    const totalPages = Math.ceil(totalItems / STOCK_PER_PAGE);
    const paginationContainer = document.querySelector('#store-stock-pagination');
    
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
                    <button class="store-page-prev ${currentPage === 1 ? 'opacity-50 cursor-not-allowed' : 'hover:bg-gray-100'} w-10 h-10 flex items-center justify-center rounded-lg transition-all duration-200 text-gray-600 hover:text-purple-600" ${currentPage === 1 ? 'disabled' : ''}>
                        <i class="fas fa-chevron-left"></i>
                    </button>
                    
                    <div class="flex items-center space-x-1">
                        ${pages.map(page => {
                            if (page === '...') {
                                return `<span class="px-3 py-1 text-gray-400">...</span>`;
                            }
                            
                            const isActive = currentPage === page;
                            return `
                                <button class="store-page-btn ${isActive ? 
                                    'bg-gradient-to-r from-purple-500 to-purple-600 text-white shadow-lg shadow-purple-500/25' : 
                                    'text-gray-600 hover:bg-gray-100 hover:text-purple-600'
                                } w-10 h-10 flex items-center justify-center rounded-lg font-medium text-sm transition-all duration-200" 
                                data-page="${page}">
                                    ${page}
                                </button>
                            `;
                        }).join('')}
                    </div>
                    
                    <button class="store-page-next ${currentPage === totalPages ? 'opacity-50 cursor-not-allowed' : 'hover:bg-gray-100'} w-10 h-10 flex items-center justify-center rounded-lg transition-all duration-200 text-gray-600 hover:text-purple-600" ${currentPage === totalPages ? 'disabled' : ''}>
                        <i class="fas fa-chevron-right"></i>
                    </button>
                </div>
                
                <div class="text-sm text-gray-500">
                    Showing ${((currentPage - 1) * STOCK_PER_PAGE) + 1} to ${Math.min(currentPage * STOCK_PER_PAGE, totalItems)} of ${totalItems} items
                </div>
            </nav>
        </div>
    `;
}

function updateStats(stockData) {
    const summary = stockData?.summary || {};
    const stock = stockData?.all_stock || [];
    
    const totalItems = summary.total_items || 0;
    const totalQuantity = summary.total_quantity || 0;
    const totalValue = summary.total_cost_value || 0;
    const totalStores = summary.total_stores || 0;
    const potentialProfit = summary.potential_profit || 0;
    
    animateCounter(elements.totalItemsCount, totalItems);
    animateCounter(elements.totalQuantityCount, totalQuantity);
    animateCounterWithCurrency(elements.totalValueCount, totalValue);
}

function animateCounter(element, targetValue) {
    if (!element) return;
    
    const currentValue = parseInt(element.textContent.replace(/[^0-9]/g, '')) || 0;
    if (Math.abs(currentValue - targetValue) < 0.01) return;
    
    const increment = (targetValue - currentValue) / 100;
    const duration = 1000;
    const stepDuration = 10;
    
    let current = currentValue;
    const timer = setInterval(() => {
        current += increment;
        element.textContent = Math.round(current).toLocaleString();
        
        if ((increment > 0 && current >= targetValue) || (increment < 0 && current <= targetValue)) {
            current = targetValue;
            element.textContent = Math.round(current).toLocaleString();
            clearInterval(timer);
        }
    }, stepDuration);
}

function animateCounterWithCurrency(element, targetValue) {
    if (!element) return;
    
    const currentValue = parseFloat(element.textContent.replace(/[^0-9.]/g, '')) || 0;
    if (Math.abs(currentValue - targetValue) < 0.01) return;
    
    const increment = (targetValue - currentValue) / 100;
    const duration = 1000;
    const stepDuration = 10;
    
    let current = currentValue;
    const timer = setInterval(() => {
        current += increment;
        element.textContent = `₱${current.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
        
        if (Math.abs(current - targetValue) <= Math.abs(increment)) {
            element.textContent = `₱${targetValue.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
            clearInterval(timer);
        }
    }, stepDuration);
}

export async function loadStoreLowStockAlerts() {
    try {
        const response = await StoreApiService.getStoreLowStockAlerts();
        if (response.status === 'success') {
            lowStockItems = response.data.alerts || [];
            const criticalCount = response.data.summary.critical_alerts || 0;
            const warningCount = response.data.summary.warning_alerts || 0;
            const totalAlerts = criticalCount + warningCount;
            
            animateCounter(elements.lowStockCount, totalAlerts);
            
            // Update button with alert count
            if (elements.lowStockBtn && totalAlerts > 0) {
                const badge = elements.lowStockBtn.querySelector('.alert-badge');
                if (badge) {
                    badge.textContent = totalAlerts;
                } else {
                    elements.lowStockBtn.innerHTML += `<span class="alert-badge absolute -top-2 -right-2 bg-red-500 text-white text-xs rounded-full w-5 h-5 flex items-center justify-center">${totalAlerts}</span>`;
                }
            }
        }
    } catch (error) {
        console.error('Error loading store low stock alerts:', error);
        showNotification('Failed to load low stock alerts', 'error');
    }
}

// Updated search function to use local filtering
export async function searchStoreStock(searchTerm, storeId = null) {
    try {
        if (searchTerm.trim() === '' && !storeId) {
            applyFilters();
            return;
        }
        
        applyFilters();
    } catch (error) {
        console.error('Error searching store stock:', error);
        showNotification('Error searching store stock', 'error');
    }
}

// Updated filter by store function
export async function filterByStore(storeId) {
    try {
        applyFilters();
    } catch (error) {
        console.error('Error filtering by store:', error);
        showNotification('Error filtering store stock', 'error');
    }
}

export async function initializeStoreStock() {
    try {
        const response = await StoreApiService.getAllStoreStock();
        console.log("Get all stock: ", response)
        if (response.status === 'success') {
            allStock = response.data.all_stock || [];
            currentPage = 1;
            applyFilters(); // Use applyFilters instead of renderStoreStock
            updateStats(response.data);
            loadStoreLowStockAlerts();
        } else {
            console.error('Error loading store stock:', response.message);
            showNotification('Error loading store stock', 'error');
        }
    } catch (error) {
        console.error('Error initializing store stock:', error);
        showNotification('Error loading store stock', 'error');
    }
}

export function showStoreLowStockModal() {
    if (lowStockItems.length === 0) {
        showNotification('No low stock alerts at the moment', 'info');
        return;
    }
    
    const modal = document.createElement('div');
    modal.className = 'fixed inset-0 bg-black/50 backdrop-blur-sm flex items-center justify-center z-50 p-4';
    modal.innerHTML = `
        <div class="bg-white rounded-3xl w-full max-w-4xl max-h-[90vh] overflow-hidden shadow-2xl">
            <div class="bg-gradient-to-r from-red-500 to-red-600 px-6 py-4">
                <div class="flex justify-between items-center">
                    <h3 class="text-xl font-bold text-white">Store Low Stock Alerts</h3>
                    <button class="close-modal text-white hover:text-red-200">
                        <i class="fas fa-times text-lg"></i>
                    </button>
                </div>
            </div>
            <div class="p-6 overflow-y-auto max-h-[calc(90vh-100px)]">
                <div class="grid gap-4">
                    ${lowStockItems.map(item => `
                        <div class="flex items-center justify-between p-4 bg-gray-50 rounded-xl">
                            <div>
                                <h4 class="font-semibold">${item.product_name}</h4>
                                <p class="text-sm text-gray-600">${item.store_name}</p>
                                <p class="text-sm ${item.stock_status === 'critical' ? 'text-red-600' : 'text-yellow-600'}">
                                    Current: ${item.quantity} | Reorder at: ${item.reorder_point || 'Not set'}
                                </p>
                            </div>
                            <span class="px-3 py-1 rounded-full text-xs font-semibold ${
                                item.stock_status === 'critical' ? 'bg-red-100 text-red-800' : 'bg-yellow-100 text-yellow-800'
                            }">
                                ${item.stock_status === 'critical' ? 'Critical' : 'Low Stock'}
                            </span>
                        </div>
                    `).join('')}
                </div>
            </div>
        </div>
    `;
    
    document.body.appendChild(modal);
    
    modal.querySelector('.close-modal').addEventListener('click', () => {
        document.body.removeChild(modal);
    });
    
    modal.addEventListener('click', (e) => {
        if (e.target === modal) {
            document.body.removeChild(modal);
        }
    });
}

export function exportStoreStock() {
    if (filteredStock.length === 0) {
        showNotification('No store stock items to export', 'error');
        return;
    }

    try {
        const headers = ['Product Name', 'Category', 'Store', 'Quantity', 'Unit Price', 'Total Value', 'Brand', 'Barcode', 'Last Updated'];
        const csvContent = [
            headers.join(','),
            ...filteredStock.map(item => [
                `"${item.product_name || ''}"`,
                `"${item.category_name || ''}"`,
                `"${item.store_name || ''}"`,
                `"${item.quantity || 0}"`,
                `"${item.unit_price || 0}"`,
                `"${(item.quantity * item.unit_price) || 0}"`,
                `"${item.brand_name || ''}"`,
                `"${item.barcode || ''}"`,
                `"${item.last_updated || ''}"`
            ].join(','))
        ].join('\n');

        const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
        const link = document.createElement('a');
        const url = URL.createObjectURL(blob);
        link.setAttribute('href', url);
        link.setAttribute('download', `store_stock_report_${new Date().toISOString().split('T')[0]}.csv`);
        link.style.visibility = 'hidden';
        document.body.appendChild(link);
        link.click();
        document.body.removeChild(link);
        
        showNotification('Store stock report exported successfully!', 'success');
    } catch (error) {
        console.error('Error exporting store stock:', error);
        showNotification('Error exporting store stock report', 'error');
    }
}

export function setupStoreStockEventListeners() {
    // Search functionality with debounce
    let searchTimeout;
    if (elements.searchInput) {
        elements.searchInput.addEventListener('input', (e) => {
            clearTimeout(searchTimeout);
            searchTimeout = setTimeout(() => {
                applyFilters();
            }, 300);
        });
    }

    // Store filter
    if (elements.storeFilter) {
        elements.storeFilter.addEventListener('change', (e) => {
            applyFilters();
        });
    }

    // Status filter - NEW EVENT LISTENER
    if (elements.statusFilter) {
        elements.statusFilter.addEventListener('change', (e) => {
            applyFilters();
        });
    }

    // Button event listeners
    if (elements.refreshBtn) {
        elements.refreshBtn.addEventListener('click', () => {
            elements.searchInput.value = '';
            elements.storeFilter.value = '';
            elements.statusFilter.value = '';
            initializeStoreStock();
        });
    }

    if (elements.exportBtn) {
        elements.exportBtn.addEventListener('click', exportStoreStock);
    }

    if (elements.lowStockBtn) {
        elements.lowStockBtn.addEventListener('click', showStoreLowStockModal);
    }

    // Pagination event delegation
    document.addEventListener('click', (e) => {
        const pageBtn = e.target.closest('.store-page-btn');
        const prevBtn = e.target.closest('.store-page-prev');
        const nextBtn = e.target.closest('.store-page-next');
        
        if (pageBtn && !pageBtn.disabled) {
            const page = parseInt(pageBtn.dataset.page);
            if (page && page !== currentPage) {
                currentPage = page;
                renderStoreStock(filteredStock);
                window.scrollTo({ top: 0, behavior: 'smooth' });
            }
        }
        
        if (prevBtn && !prevBtn.disabled && currentPage > 1) {
            currentPage--;
            renderStoreStock(filteredStock);
            window.scrollTo({ top: 0, behavior: 'smooth' });
        }
        
        if (nextBtn && !nextBtn.disabled && currentPage < Math.ceil(filteredStock.length / STOCK_PER_PAGE)) {
            currentPage++;
            renderStoreStock(filteredStock);
            window.scrollTo({ top: 0, behavior: 'smooth' });
        }
    });
}

function showNotification(message, type = 'info') {
    const notification = document.createElement('div');
    notification.className = `fixed top-4 right-4 px-6 py-4 rounded-2xl shadow-2xl z-50 transform translate-x-full transition-transform duration-300 ${
        type === 'success' ? 'bg-green-500 text-white' :
        type === 'error' ? 'bg-red-500 text-white' :
        'bg-purple-500 text-white'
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