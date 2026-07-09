// stockUtils.js
import StockApiService from '../../api/stockApiService.js';

const STOCK_PER_PAGE = 10;
let currentPage = 1;
let allStockData = [];
let allLocations = [];
let allCategory = [];
let currentFilters = {
    location: '',
    category: '',
    stockLevel: ''
};

const elements = {
    stockTable: document.querySelector('#stock-table tbody'),
    searchInput: document.querySelector('#search-stock'),
    locationFilter: document.querySelector('#location-filter'),
    categoryFilter: document.querySelector('#category-filter'),
    stockFilter: document.querySelector('#stock-filter'),
    clearFiltersBtn: document.querySelector('#clear-filters-btn'),
    printAllBtn: document.querySelector('#print-all-btn'),
    exportBtn: document.querySelector('#export-stock-btn'),
    totalCount: document.querySelector('#total-products-count'),
    inStockCount: document.querySelector('#in-stock-count'),
    lowStockCount: document.querySelector('#low-stock-count'),
    outOfStockCount: document.querySelector('#out-of-stock-count'),
    inStockPercentage: document.querySelector('#in-stock-percentage'),
    lowStockPercentage: document.querySelector('#low-stock-percentage'),
    outOfStockPercentage: document.querySelector('#out-of-stock-percentage')
};

function determineStockStatus(product) {
    const quantity = parseInt(product.total_stock_quantity) || parseInt(product.stock_quantity) || 0;
    const minLevel = parseInt(product.min_stock_level) || 0;
    
    if (quantity === 0) {
        return { status: 'out-of-stock', label: 'Out of Stock', class: 'bg-red-100 text-red-800 border-red-200' };
    } else if (quantity <= minLevel) {
        return { status: 'low-stock', label: 'Low Stock', class: 'bg-yellow-100 text-yellow-800 border-yellow-200' };
    } else {
        return { status: 'in-stock', label: 'In Stock', class: 'bg-green-100 text-green-800 border-green-200' };
    }
}

function renderStockRow(stockItem) {
    const stockStatus = determineStockStatus(stockItem);
    const quantity = parseInt(stockItem.total_stock_quantity) || parseInt(stockItem.stock_quantity) || 0;
    const minLevel = parseInt(stockItem.min_stock_level) || 0;
    const maxLevel = parseInt(stockItem.max_stock_level) || 0;
    const unitPrice = parseFloat(stockItem.avg_unit_price.replace(/,/g, '')) || parseFloat(stockItem.unit_price.replace(/,/g, '')) || 0;
    const totalValue = parseFloat(stockItem.total_value.replace(/,/g, '')) || 0;
    
    // Calculate stock level percentage for progress bar
    const stockPercentage = maxLevel > 0 ? Math.min((quantity / maxLevel) * 100, 100) : 0;
    const progressColor = stockStatus.status === 'out-of-stock' ? 'bg-red-500' : 
                         stockStatus.status === 'low-stock' ? 'bg-yellow-500' : 'bg-green-500';
    
    // Handle location display for aggregated data
    const locationDisplay = stockItem.location_breakdown ? 
        `Multiple (${stockItem.locations_count})` : 
        (stockItem.location_name || 'All Locations');
    const locationTypeDisplay = stockItem.location_breakdown ? 
        'Various Types' : 
        (stockItem.location_type || 'All Types');
    
    return `
        <tr class="group bg-white border-b border-gray-100 transition-all duration-300 hover:shadow-lg hover:shadow-blue-100 hover:border-blue-200">
            <!-- Product Column -->
            <td class="px-4 lg:px-8 py-6">
                <div class="flex items-center space-x-4">
                    <div class="relative flex-shrink-0">
                        <div class="w-12 h-12 bg-gradient-to-br from-blue-400 to-indigo-500 rounded-xl flex items-center justify-center shadow-md group-hover:shadow-lg group-hover:scale-105 transition-all duration-300">
                            <i class="fas fa-box text-white text-lg"></i>
                        </div>
                        <div class="absolute -top-1 -right-1 w-4 h-4 ${stockStatus.status === 'out-of-stock' ? 'bg-red-400' : stockStatus.status === 'low-stock' ? 'bg-yellow-400' : 'bg-green-400'} rounded-full border-2 border-white shadow-sm"></div>
                    </div>
                    
                    <div class="flex-1 min-w-0">
                        <div class="text-sm font-bold text-gray-900 group-hover:text-blue-700 transition-colors duration-200 truncate">
                            ${stockItem.product_name.substring(0, 18) || 'Unknown Product'} ...
                        </div>
                        <div class="text-xs text-gray-500 mt-1">
                            ${stockItem.brand_name || 'No Brand'} | ${stockItem.category_name || 'No Category'}
                        </div>
                        ${stockItem.barcode ? `
                            <div class="text-xs text-gray-400 mt-1
                                <i class="fas fa-barcode mr-1"></i>
                                ${stockItem.barcode}
                            </div>
                        ` : ''}
                    </div>
                </div>
            </td>
            
            <!-- Location Column -->
            <td class="px-4 lg:px-8 py-6">
                <div class="flex items-center">
                    <div class="w-8 h-8 bg-gradient-to-br from-purple-100 to-purple-200 rounded-lg flex items-center justify-center mr-3">
                        <i class="fas ${stockItem.locations_count > 1 ? 'fa-map-marked-alt' : (locationTypeDisplay === 'Warehouse' ? 'fa-warehouse' : 'fa-store')} text-purple-600 text-sm"></i>
                    </div>
                    <div>
                        <div class="text-sm font-semibold text-gray-900">
                            ${locationDisplay}
                        </div>
                        <div class="text-xs text-gray-500">
                            ${locationTypeDisplay}
                        </div>
                        ${stockItem.location_breakdown ? `
                            <div class="text-xs text-gray-400 mt-1" title="${stockItem.location_breakdown}">
                                <i class="fas fa-info-circle mr-1"></i>
                                View breakdown
                            </div>
                        ` : ''}
                    </div>
                </div>
            </td>
            
            <!-- Current Stock Column -->
            <td class="px-4 lg:px-8 py-6">
                <div class="space-y-2">
                    <div class="flex items-center justify-between">
                        <span class="text-2xl font-bold ${stockStatus.status === 'out-of-stock' ? 'text-red-600' : stockStatus.status === 'low-stock' ? 'text-yellow-600' : 'text-green-600'}">
                            ${quantity.toLocaleString()}
                        </span>
                        <span class="text-sm text-gray-500">${stockItem.unit_name || 'units'}</span>
                    </div>
                    <div class="w-full bg-gray-200 rounded-full h-2">
                        <div class="${progressColor} h-2 rounded-full transition-all duration-300" style="width: ${stockPercentage}%"></div>
                    </div>
                    ${totalValue > 0 ? `
                        <div class="text-xs text-gray-500">
                            Value: ₱${totalValue.toLocaleString('en-PH', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                        </div>
                    ` : ''}
                </div>
            </td>
            
            <!-- Stock Levels Column -->
             <!-- <td class="px-4 lg:px-8 py-6">
                <div class="space-y-2 text-xs">
                    <div class="flex justify-between items-center">
                        <span class="text-gray-600">Min Level:</span>
                        <span class="font-semibold text-gray-900">${minLevel}</span>
                    </div>
                    <div class="flex justify-between items-center">
                        <span class="text-gray-600">Max Level:</span>
                        <span class="font-semibold text-gray-900">${maxLevel}</span>
                    </div>
                    ${unitPrice > 0 ? `
                        <div class="flex justify-between items-center border-t border-gray-100 pt-2 mt-2">
                            <span class="text-gray-600">Avg Price:</span>
                            <span class="font-semibold text-gray-900">₱${unitPrice.toFixed(2)}</span>
                        </div>
                    ` : ''}
                </div>
            </td> -->
            
            <!-- Status Column -->
            <td class="px-4 lg:px-8 py-6">
                <span class="inline-flex items-center px-3 py-1 rounded-full text-xs font-semibold ${stockStatus.class} shadow-sm">
                    <div class="w-2 h-2 ${stockStatus.status === 'out-of-stock' ? 'bg-red-400' : stockStatus.status === 'low-stock' ? 'bg-yellow-400' : 'bg-green-400'} rounded-full mr-2 ${stockStatus.status === 'in-stock' ? 'animate-pulse' : ''}"></div>
                    ${stockStatus.label}
                </span>
            </td>
            
            <!-- Actions Column -->
            <td class="px-4 lg:px-8 py-6">
                <div class="flex items-center space-x-2 opacity-60 group-hover:opacity-100 transition-opacity duration-300">
                    <button class="print-item-btn w-8 h-8 bg-purple-500 hover:bg-purple-600 text-white rounded-lg flex items-center justify-center shadow-sm hover:shadow-md transition-all duration-200 hover:scale-105" 
                            data-id="${stockItem.product_id}" 
                            title="Print Stock Summary">
                        <i class="fas fa-print text-xs"></i>
                    </button>
                    
                    <button class="view-details-btn w-8 h-8 bg-blue-500 hover:bg-blue-600 text-white rounded-lg flex items-center justify-center shadow-sm hover:shadow-md transition-all duration-200 hover:scale-105" 
                            data-id="${stockItem.product_id}"
                            title="View Details">
                        <i class="fas fa-eye text-xs"></i>
                    </button>
                </div>
            </td>
        </tr>
    `;
}

export function renderStockTable(stockData) {
    allStockData = stockData || [];
    const startIndex = (currentPage - 1) * STOCK_PER_PAGE;
    const endIndex = startIndex + STOCK_PER_PAGE;
    const stockToDisplay = allStockData.slice(startIndex, endIndex);
    
    elements.stockTable.innerHTML = '';
    
    if (stockToDisplay.length === 0) {
        elements.stockTable.innerHTML = `
            <tr>
                <td colspan="6" class="px-4 lg:px-8 py-20">
                    <div class="flex flex-col items-center justify-center text-center max-w-md mx-auto">
                        <div class="w-16 h-16 bg-gradient-to-br from-gray-100 to-gray-200 rounded-2xl flex items-center justify-center mb-4">
                            <i class="fas fa-boxes text-gray-400 text-2xl"></i>
                        </div>
                        <h3 class="text-xl font-bold text-gray-900 mb-3">No Stock Data Found</h3>
                        <p class="text-gray-500 mb-6 max-w-sm leading-relaxed">
                            ${elements.searchInput?.value || currentFilters.location || currentFilters.category || currentFilters.stockLevel ? 
                                "No stock data matches your current filters. Try adjusting your search or filter criteria." :
                                "No stock data is available at the moment. Stock levels will appear here once inventory is added."
                            }
                        </p>
                        
                        <div class="flex flex-col sm:flex-row items-center gap-3">
                            ${elements.searchInput?.value || currentFilters.location || currentFilters.category || currentFilters.stockLevel ? `
                                <button id="clear-filters-btn-inline" class="px-4 py-2 bg-gray-100 hover:bg-gray-200 text-gray-700 rounded-lg font-medium transition-all duration-200 hover:scale-105 flex items-center space-x-2">
                                    <i class="fas fa-times text-sm"></i>
                                    <span>Clear Filters</span>
                                </button>
                            ` : ''}
                            <button id="refresh-stock-btn" class="px-6 py-3 bg-gradient-to-r from-blue-500 to-blue-600 hover:from-blue-600 hover:to-blue-700 text-white rounded-xl font-semibold shadow-lg shadow-blue-500/25 hover:shadow-blue-500/40 transition-all duration-300 hover:scale-105 flex items-center space-x-2">
                                <i class="fas fa-refresh"></i>
                                <span>Refresh Data</span>
                            </button>
                        </div>
                    </div>
                </td>
            </tr>
        `;
        
        document.querySelector('#clear-filters-btn-inline')?.addEventListener('click', clearAllFilters);
        document.querySelector('#refresh-stock-btn')?.addEventListener('click', () => {
            initializeStock();
        });
        
        return;
    }
    
    stockToDisplay.forEach(stockItem => {
        elements.stockTable.innerHTML += renderStockRow(stockItem);
    });
    
    updatePaginationUI(allStockData.length);
    updateStockStats(allStockData);
}

// Enhanced search function with category support
export async function searchStock(searchTerm) {
    try {
        if (searchTerm.trim() === '') {
            applyFilters();
            return;
        }
        
        const filters = {
            ...currentFilters,
            location_id: currentFilters.location || undefined,
            category_id: currentFilters.category || undefined,
            stock_level: currentFilters.stockLevel || undefined
        };
        
        // Remove empty filters
        Object.keys(filters).forEach(key => {
            if (!filters[key]) delete filters[key];
        });
        
        const response = await StockApiService.searchStock(searchTerm, filters);
        console.log('Search stock response: ', response)
        if (response.status === 'success') {
            currentPage = 1;
            renderStockTable(response.data);
        } else {
            showNotification(response.message || 'Error searching stock', 'error');
        }
    } catch (error) {
        console.error('Error searching stock:', error);
        showNotification('Error searching stock data', 'error');
    }
}

// Enhanced filter application with category support
export async function applyFilters() {
    try {
        let stockData;
        
        // Build filter parameters
        const filterParams = {};
        if (currentFilters.location) {
            filterParams.location_id = currentFilters.location;
        }
        if (currentFilters.category) {
            filterParams.category_id = currentFilters.category;
        }
        if (currentFilters.stockLevel) {
            filterParams.stock_level = currentFilters.stockLevel;
        }
        
        // Get filtered data or all data if no filters
        if (Object.keys(filterParams).length > 0) {
            const response = await StockApiService.getFilteredStock(filterParams);
            stockData = response.status === 'success' ? response.data : [];
        } else {
            const response = await StockApiService.getAllStock();
            stockData = response.status === 'success' ? response.data : [];
        }
        
        currentPage = 1;
        renderStockTable(stockData);
        updateStatsWithFilters();
    } catch (error) {
        console.error('Error applying filters:', error);
        showNotification('Error filtering stock data', 'error');
    }
}

// Update stats based on current filters
async function updateStatsWithFilters() {
    try {
        const filterParams = {};
        if (currentFilters.location) filterParams.location_id = currentFilters.location;
        if (currentFilters.category) filterParams.category_id = currentFilters.category;
        
        const response = await StockApiService.getStockStatistics(
            filterParams.location_id, 
            filterParams.category_id
        );
        
        if (response.status === 'success') {
            const stats = response.data;
            animateCounter(elements.totalCount, stats.total_products);
            animateCounter(elements.inStockCount, stats.in_stock);
            animateCounter(elements.lowStockCount, stats.low_stock);
            animateCounter(elements.outOfStockCount, stats.out_of_stock);
            
            const total = stats.total_products;
            if (elements.inStockPercentage) {
                elements.inStockPercentage.textContent = total > 0 ? `${((stats.in_stock / total) * 100).toFixed(1)}%` : '0%';
            }
            if (elements.lowStockPercentage) {
                elements.lowStockPercentage.textContent = total > 0 ? `${((stats.low_stock / total) * 100).toFixed(1)}%` : '0%';
            }
            if (elements.outOfStockPercentage) {
                elements.outOfStockPercentage.textContent = total > 0 ? `${((stats.out_of_stock / total) * 100).toFixed(1)}%` : '0%';
            }
        }
    } catch (error) {
        console.error('Error updating filtered stats:', error);
    }
}

function clearAllFilters() {
    currentFilters = { location: '', category: '', stockLevel: '' };
    elements.locationFilter.value = '';
    elements.categoryFilter.value = '';
    elements.categoryFilter.disabled = true;
    elements.stockFilter.value = '';
    elements.searchInput.value = '';
    initializeStock();
}

// Load category when location changes
async function loadCategory(locationId) {
    try {
        if (!locationId) {
            elements.categoryFilter.innerHTML = '<option value="">All Category</option>';
            elements.categoryFilter.disabled = true;
            elements.categoryFilter.value = '';
            currentFilters.category = '';
            allCategory = [];
            return;
        }
        
        const response = await StockApiService.getCategoriesWithStockByLocation(locationId);
        console.log('Get section in location: ', response)
        if (response.status === 'success') {
            allCategory = response.data;
            populateCategoryFilter();
            elements.categoryFilter.disabled = false;
        } else {
            elements.categoryFilter.innerHTML = '<option value="">No category available</option>';
            elements.categoryFilter.disabled = true;
        }
    } catch (error) {
        console.error('Error loading category:', error);
        elements.categoryFilter.innerHTML = '<option value="">Error loading category</option>';
        elements.categoryFilter.disabled = true;
    }
}

function populateCategoryFilter() {
    if (!elements.categoryFilter) return;
    
    // Clear existing options except "All Category"
    elements.categoryFilter.innerHTML = '<option value="">All Category</option>';
    
    // Add category options
    allCategory.forEach(category => {
        const option = document.createElement('option');
        option.value = category.category_id;
        option.textContent = category.category_name;
        elements.categoryFilter.appendChild(option);
    });
}

export async function initializeStock() {
    try {
        showLoadingNotification('Loading stock data...');
        
        // Load locations for filter dropdown
        const locationsResponse = await StockApiService.getAllLocations();
        if (locationsResponse.status === 'success') {
            allLocations = locationsResponse.data;
            populateLocationFilter();
        }
        
        // Load stock data
        const response = await StockApiService.getAllStock();
        console.log('Initial stock data: ', response)
        if (response.status === 'success') {
            currentPage = 1;
            renderStockTable(response.data);
            hideLoadingNotification();
        } else {
            hideLoadingNotification();
            console.error('Error loading stock:', response.message);
            showNotification('Error loading stock data', 'error');
        }
    } catch (error) {
        hideLoadingNotification();
        console.error('Error initializing stock:', error);
        showNotification('Error loading stock data', 'error');
    }
}

function populateLocationFilter() {
    if (!elements.locationFilter) return;
    
    // Clear existing options except "All Locations"
    elements.locationFilter.innerHTML = '<option value="">All Locations</option>';
    
    // Add location options
    allLocations.forEach(location => {
        const option = document.createElement('option');
        option.value = location.location_id;
        option.textContent = `${location.location_name} (${location.location_type})`;
        elements.locationFilter.appendChild(option);
    });
}

export function setupEventListeners() {
    // Search functionality with debounce
    let searchTimeout;
    if (elements.searchInput) {
        elements.searchInput.addEventListener('input', (e) => {
            clearTimeout(searchTimeout);
            searchTimeout = setTimeout(() => {
                searchStock(e.target.value.trim());
            }, 300);
        });
    }

    // Location filter with category loading
    if (elements.locationFilter) {
        elements.locationFilter.addEventListener('change', (e) => {
            currentFilters.location = e.target.value;
            loadCategory(e.target.value);
            applyFilters();
        });
    }

    // Category filter
    if (elements.categoryFilter) {
        elements.categoryFilter.addEventListener('change', (e) => {
            currentFilters.category = e.target.value;
            applyFilters();
        });
    }

    // Stock level filter
    if (elements.stockFilter) {
        elements.stockFilter.addEventListener('change', (e) => {
            currentFilters.stockLevel = e.target.value;
            applyFilters();
        });
    }

    // Clear filters button
    if (elements.clearFiltersBtn) {
        elements.clearFiltersBtn.addEventListener('click', clearAllFilters);
    }

    // Print all button
    if (elements.printAllBtn) {
        elements.printAllBtn.addEventListener('click', printAllStock);
    }

    // Export button
    if (elements.exportBtn) {
        elements.exportBtn.addEventListener('click', exportStock);
    }

    // Table event delegation for row actions
    if (elements.stockTable) {
        elements.stockTable.addEventListener('click', (e) => {
            const printBtn = e.target.closest('.print-item-btn');
            const viewBtn = e.target.closest('.view-details-btn');
            
            if (printBtn) {
                e.preventDefault();
                const productId = printBtn.dataset.id;
                printStockItem(productId);
            }
            
            if (viewBtn) {
                e.preventDefault();
                const productId = viewBtn.dataset.id;
                viewStockDetails(productId);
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
                renderStockTable(allStockData);
                window.scrollTo({ top: 0, behavior: 'smooth' });
            }
        }
        
        if (prevBtn && !prevBtn.disabled && currentPage > 1) {
            currentPage--;
            renderStockTable(allStockData);
            window.scrollTo({ top: 0, behavior: 'smooth' });
        }
        
        if (nextBtn && !nextBtn.disabled && currentPage < Math.ceil(allStockData.length / STOCK_PER_PAGE)) {
            currentPage++;
            renderStockTable(allStockData);
            window.scrollTo({ top: 0, behavior: 'smooth' });
        }
    });
}

// Print functions remain similar but with enhanced filter support
async function printAllStock() {
    try {
        showLoadingNotification('Preparing stock report for printing...');
        
        const filters = {};
        if (currentFilters.location) filters.location_id = currentFilters.location;
        if (currentFilters.category) filters.category_id = currentFilters.category;
        if (currentFilters.stockLevel) filters.stock_level = currentFilters.stockLevel;
        
        const response = await StockApiService.getStockReport(filters);
        
        if (response.status === 'success' && response.data.length > 0) {
            const printContent = createPrintDocument(response.data, true, getPrintTitle());
            
            const printFrame = document.createElement('iframe');
            printFrame.style.position = 'absolute';
            printFrame.style.top = '-9999px';
            printFrame.style.left = '-9999px';
            printFrame.style.width = '0px';
            printFrame.style.height = '0px';
            
            document.body.appendChild(printFrame);
            
            printFrame.contentDocument.open();
            printFrame.contentDocument.write(printContent);
            printFrame.contentDocument.close();
            
            printFrame.onload = function() {
                setTimeout(() => {
                    printFrame.contentWindow.print();
                    setTimeout(() => {
                        document.body.removeChild(printFrame);
                    }, 1000);
                }, 500);
            };
            
            hideLoadingNotification();
        } else {
            hideLoadingNotification();
            showNotification('No data found for printing', 'error');
        }
    } catch (error) {
        hideLoadingNotification();
        console.error('Error printing all stock:', error);
        showNotification('Error preparing stock report', 'error');
    }
}

async function printStockItem(productId) {
    try {
        showLoadingNotification('Preparing print document...');
        
        const productData = allStockData.find(item => item.product_id === productId);
        
        if (productData) {
            const printContent = createPrintDocument([productData], false, `Stock Summary - ${productData.product_name}`);
            
            const printFrame = document.createElement('iframe');
            printFrame.style.position = 'absolute';
            printFrame.style.top = '-9999px';
            printFrame.style.left = '-9999px';
            printFrame.style.width = '0px';
            printFrame.style.height = '0px';
            
            document.body.appendChild(printFrame);
            
            printFrame.contentDocument.open();
            printFrame.contentDocument.write(printContent);
            printFrame.contentDocument.close();
            
            printFrame.onload = function() {
                setTimeout(() => {
                    printFrame.contentWindow.print();
                    setTimeout(() => {
                        document.body.removeChild(printFrame);
                    }, 1000);
                }, 500);
            };
            
            hideLoadingNotification();
        } else {
            hideLoadingNotification();
            showNotification('Product data not found for printing', 'error');
        }
    } catch (error) {
        hideLoadingNotification();
        console.error('Error printing stock item:', error);
        showNotification('Error preparing print document', 'error');
    }
}

function getPrintTitle() {
    let title = 'Stock Report';
    const filters = [];
    
    if (currentFilters.location) {
        const location = allLocations.find(loc => loc.location_id === currentFilters.location);
        if (location) filters.push(location.location_name);
    }
    
    if (currentFilters.stockLevel) {
        const levelLabels = {
            'in-stock': 'In Stock Items',
            'low-stock': 'Low Stock Items', 
            'out-of-stock': 'Out of Stock Items'
        };
        filters.push(levelLabels[currentFilters.stockLevel]);
    }
    
    if (filters.length > 0) {
        title += ` - ${filters.join(' / ')}`;
    }
    
    return title;
}

// Enhanced view details with aggregated data support
async function viewStockDetails(productId) {
    try {
        const stock = allStockData.find(item => item.product_id === productId);
        
        if (stock) {
            const stockStatus = determineStockStatus(stock);
            const quantity = parseInt(stock.total_stock_quantity) || 0;
            const avgPrice = parseFloat(stock.avg_unit_price.replace(/,/g, '')) || 0;
            const totalValue = parseFloat(stock.total_value.replace(/,/g, '')) || 0;
            
            const detailsModal = document.createElement('div');
            detailsModal.className = 'fixed inset-0 bg-black/50 backdrop-blur-sm flex items-center justify-center z-50 p-4';
            detailsModal.innerHTML = `
                <div class="bg-white rounded-2xl max-w-4xl w-full p-6 shadow-2xl max-h-[90vh] overflow-y-auto">
                    <div class="flex items-center justify-between mb-6">
                        <h3 class="text-xl font-bold text-gray-900 flex items-center gap-2">
                            Stock Details - ${stock.product_name}
                            <span class="inline-flex items-center px-2 py-1 rounded-full text-xs font-semibold ${stockStatus.class}">
                                ${stockStatus.label}
                            </span>
                        </h3>
                        <button class="close-details w-8 h-8 bg-gray-100 hover:bg-gray-200 rounded-lg flex items-center justify-center transition-colors duration-200">
                            <i class="fas fa-times text-gray-600"></i>
                        </button>
                    </div>
                    
                    <div class="grid grid-cols-1 md:grid-cols-2 gap-6">
                        <!-- Product Information -->
                        <div class="space-y-4">
                            <div class="bg-gray-50 p-4 rounded-lg">
                                <h4 class="font-semibold text-gray-900 mb-3">Product Information</h4>
                                
                                <div class="space-y-3">
                                    <div>
                                        <label class="text-sm font-semibold text-gray-600">Product Name</label>
                                        <p class="text-gray-900 font-medium">${stock.product_name}</p>
                                    </div>
                                    
                                    <div class="grid grid-cols-2 gap-4">
                                        <div>
                                            <label class="text-sm font-semibold text-gray-600">Brand</label>
                                            <p class="text-gray-900">${stock.brand_name || 'No Brand'}</p>
                                        </div>
                                        <div>
                                            <label class="text-sm font-semibold text-gray-600">Category</label>
                                            <p class="text-gray-900">${stock.category_name || 'No Category'}</p>
                                        </div>
                                    </div>
                                    
                                    ${stock.barcode ? `
                                        <div>
                                            <label class="text-sm font-semibold text-gray-600">Barcode</label>
                                            <p class="text-gray-900 font-mono bg-gray-100 p-2 rounded">${stock.barcode}</p>
                                        </div>
                                    ` : ''}
                                    
                                    ${stock.description ? `
                                        <div>
                                            <label class="text-sm font-semibold text-gray-600">Description</label>
                                            <p class="text-gray-900">${stock.description}</p>
                                        </div>
                                    ` : ''}
                                </div>
                            </div>
                        </div>
                        
                        <!-- Stock Summary -->
                        <div class="space-y-4">
                            <div class="bg-gray-50 p-4 rounded-lg">
                                <h4 class="font-semibold text-gray-900 mb-3">Stock Summary</h4>
                                
                                <div class="space-y-3">
                                    <div>
                                        <label class="text-sm font-semibold text-gray-600">Total Stock Across All Locations</label>
                                        <p class="text-2xl font-bold ${stockStatus.status === 'out-of-stock' ? 'text-red-600' : stockStatus.status === 'low-stock' ? 'text-yellow-600' : 'text-green-600'}">${quantity.toLocaleString()} ${stock.unit_name}</p>
                                    </div>
                                    
                                    <div>
                                        <label class="text-sm font-semibold text-gray-600">Number of Locations</label>
                                        <p class="text-gray-900 font-medium">${stock.locations_count || 1} location(s)</p>
                                    </div>
                                    
                                    <div class="grid grid-cols-2 gap-4">
                                        <div>
                                            <label class="text-sm font-semibold text-gray-600">Min Level</label>
                                            <p class="text-gray-900 font-medium">${stock.min_stock_level}</p>
                                        </div>
                                        <div>
                                            <label class="text-sm font-semibold text-gray-600">Max Level</label>
                                            <p class="text-gray-900 font-medium">${stock.max_stock_level}</p>
                                        </div>
                                    </div>
                                    
                                    ${avgPrice > 0 ? `
                                        <div>
                                            <label class="text-sm font-semibold text-gray-600">Average Unit Price</label>
                                            <p class="text-gray-900 font-medium">₱${avgPrice.toFixed(2)}</p>
                                        </div>
                                        
                                        <div>
                                            <label class="text-sm font-semibold text-gray-600">Total Value</label>
                                            <p class="text-gray-900 font-bold text-lg">₱${totalValue.toLocaleString('en-PH', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</p>
                                        </div>
                                    ` : ''}
                                </div>
                            </div>
                        </div>
                    </div>
                    
                    <!-- Location Breakdown -->
                    ${stock.location_breakdown ? `
                        <div class="mt-6 p-4 bg-blue-50 rounded-lg">
                            <h4 class="font-semibold text-gray-900 mb-3">Location Breakdown</h4>
                            <div class="text-sm text-gray-700">
                                ${stock.location_breakdown.split(', ').map(location => {
                                    const [name, qty] = location.split(':');
                                    return `<span class="inline-block bg-white px-2 py-1 rounded mr-2 mb-2">${name}: <strong>${qty}</strong> units</span>`;
                                }).join('')}
                            </div>
                        </div>
                    ` : ''}
                    
                    <div class="flex justify-end gap-3 mt-6 pt-4 border-t border-gray-200">
                        <button class="close-details px-4 py-2 bg-gray-100 hover:bg-gray-200 text-gray-700 rounded-lg font-medium transition-all duration-200">
                            Close
                        </button>
                        <button class="print-from-details px-4 py-2 bg-purple-500 hover:bg-purple-600 text-white rounded-lg font-medium transition-all duration-200 flex items-center gap-2" data-id="${productId}">
                            <i class="fas fa-print"></i>
                            Print Summary
                        </button>
                    </div>
                </div>
            `;
            
            document.body.appendChild(detailsModal);
            
            // Add event listeners
            detailsModal.querySelectorAll('.close-details').forEach(btn => {
                btn.addEventListener('click', () => {
                    document.body.removeChild(detailsModal);
                });
            });
            
            detailsModal.querySelector('.print-from-details')?.addEventListener('click', (e) => {
                const productId = e.target.dataset.id;
                document.body.removeChild(detailsModal);
                printStockItem(productId);
            });
            
            detailsModal.addEventListener('click', (e) => {
                if (e.target === detailsModal) {
                    document.body.removeChild(detailsModal);
                }
            });
        } else {
            showNotification('Product data not found', 'error');
        }
    } catch (error) {
        console.error('Error viewing stock details:', error);
        showNotification('Error loading stock details', 'error');
    }
}

// Utility functions for UI
function updatePaginationUI(totalStock) {
    const totalPages = Math.ceil(totalStock / STOCK_PER_PAGE);
    const paginationContainer = document.querySelector('#pagination-container');
    
    if (!paginationContainer || totalPages <= 1) {
        if (paginationContainer) paginationContainer.innerHTML = '';
        return;
    }
    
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
                    Showing ${((currentPage - 1) * STOCK_PER_PAGE) + 1} to ${Math.min(currentPage * STOCK_PER_PAGE, totalStock)} of ${totalStock} items
                </div>
            </nav>
        </div>
    `;
}

function updateStockStats(stockData) {
    const total = stockData.length;
    let inStock = 0;
    let lowStock = 0;
    let outOfStock = 0;
    
    stockData.forEach(item => {
        const status = determineStockStatus(item);
        switch (status.status) {
            case 'in-stock':
                inStock++;
                break;
            case 'low-stock':
                lowStock++;
                break;
            case 'out-of-stock':
                outOfStock++;
                break;
        }
    });
    
    const inStockPercentage = total > 0 ? ((inStock / total) * 100).toFixed(1) : 0;
    const lowStockPercentage = total > 0 ? ((lowStock / total) * 100).toFixed(1) : 0;
    const outOfStockPercentage = total > 0 ? ((outOfStock / total) * 100).toFixed(1) : 0;
    
    animateCounter(elements.totalCount, total);
    animateCounter(elements.inStockCount, inStock);
    animateCounter(elements.lowStockCount, lowStock);
    animateCounter(elements.outOfStockCount, outOfStock);
    
    if (elements.inStockPercentage) elements.inStockPercentage.textContent = `${inStockPercentage}%`;
    if (elements.lowStockPercentage) elements.lowStockPercentage.textContent = `${lowStockPercentage}%`;
    if (elements.outOfStockPercentage) elements.outOfStockPercentage.textContent = `${outOfStockPercentage}%`;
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

// Export functionality with enhanced filter support
function exportStock() {
    if (allStockData.length === 0) {
        showNotification('No stock data to export', 'error');
        return;
    }

    try {
        const headers = ['Product Name', 'Brand', 'Category', 'Total Stock', 'Unit', 'Locations Count', 'Min Level', 'Max Level', 'Avg Unit Price', 'Total Value', 'Status', 'Location Breakdown'];
        const csvContent = [
            headers.join(','),
            ...allStockData.map(stock => {
                const stockStatus = determineStockStatus(stock);
                const quantity = parseInt(stock.total_stock_quantity) || 0;
                const avgPrice = parseFloat(stock.avg_unit_price.replace(/,/g, '')) || 0;
                const totalValue = parseFloat(stock.total_value.replace(/,/g, '')) || 0;
                
                return [
                    `"${stock.product_name || ''}"`,
                    `"${stock.brand_name || ''}"`,
                    `"${stock.category_name || ''}"`,
                    `"${quantity}"`,
                    `"${stock.unit_name || ''}"`,
                    `"${stock.locations_count || 1}"`,
                    `"${stock.min_stock_level || 0}"`,
                    `"${stock.max_stock_level || 0}"`,
                    `"${avgPrice.toFixed(2)}"`,
                    `"${totalValue.toFixed(2)}"`,
                    `"${stockStatus.label}"`,
                    `"${stock.location_breakdown || 'Single Location'}"`
                ].join(',');
            })
        ].join('\n');

        const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
        const link = document.createElement('a');
        const url = URL.createObjectURL(blob);
        link.setAttribute('href', url);
        
        // Generate filename with filters
        let filename = 'stock_summary';
        const filterParts = [];
        
        if (currentFilters.location) {
            const location = allLocations.find(loc => loc.location_id === currentFilters.location);
            if (location) filterParts.push(location.location_name.replace(/[^a-z0-9]/gi, '_'));
        }
        
        if (currentFilters.category) {
            const category = allCategory.find(sec => sec.category_id === currentFilters.category);
            if (category) filterParts.push(category.category_name.replace(/[^a-z0-9]/gi, '_'));
        }
        
        if (currentFilters.stockLevel) {
            filterParts.push(currentFilters.stockLevel);
        }
        
        if (filterParts.length > 0) {
            filename += '_' + filterParts.join('_');
        }
        
        filename += `_${new Date().toISOString().split('T')[0]}.csv`;
        
        link.setAttribute('download', filename);
        link.style.visibility = 'hidden';
        document.body.appendChild(link);
        link.click();
        document.body.removeChild(link);
        
    } catch (error) {
        console.error('Error exporting stock:', error);
        showNotification('Error exporting stock data', 'error');
    }
}

// Enhanced print document creation
function createPrintDocument(stockData, isMultiple = false, title = 'Stock Report') {
    console.log('Check stock data: ', stockData)
    const currentDate = new Date().toLocaleDateString('en-PH', {
        year: 'numeric',
        month: 'long',
        day: 'numeric'
    });
    
    const currentTime = new Date().toLocaleTimeString('en-PH', {
        hour: '2-digit',
        minute: '2-digit'
    });

    let printContent = `
        <!DOCTYPE html>
        <html>
        <head>
            <meta charset="UTF-8">
            <title>${title}</title>
            <script src="https://cdn.tailwindcss.com"></script>
            <link rel="stylesheet" href="https://cdnjs.cloudflare.com/ajax/libs/font-awesome/6.0.0/css/all.min.css">
        </head>
        <body class="bg-white text-black font-sans">
            <div class="max-w-full mx-auto p-6">
    `;

    if (isMultiple) {
        // Multiple items report with enhanced summary
        printContent += `
            <div class="mb-6">
                <div class="flex justify-between items-start mb-4 border-b border-gray-400 pb-3">
                    <div>
                        <h1 class="text-xl font-bold text-black mb-1">${title}</h1>
                        ${stockData[0] && stockData[0].category_name && currentFilters.category && currentFilters.location ? `
                            <p class="text-sm font-semibold text-gray-700 mb-2">Category: ${stockData[0].category_name}</p>
                        ` : ''}
                        <p class="text-gray-700 text-sm">Generated on ${currentDate} at ${currentTime}</p>
                    </div>
                    <div class="text-right">
                        <p class="text-base font-semibold text-black">Total Products: ${stockData.length}</p>
                    </div>
                </div>
                
                <table class="w-full border-collapse border border-gray-400 text-sm">
                    <thead>
                        <tr class="bg-gray-100">
                            <th class="border border-gray-400 px-3 py-2 text-left font-bold text-black">Product</th>
                            <th class="border border-gray-400 px-3 py-2 text-left font-bold text-black">Locations</th>
                            <th class="border border-gray-400 px-3 py-2 text-center font-bold text-black">Total Stock</th>
                            <th class="border border-gray-400 px-3 py-2 text-center font-bold text-black">Min/Max</th>
                            <th class="border border-gray-400 px-3 py-2 text-center font-bold text-black">Status</th>
                            <th class="border border-gray-400 px-3 py-2 text-center font-bold text-black">Avg Price</th>
                            <th class="border border-gray-400 px-3 py-2 text-right font-bold text-black">Total Value</th>
                        </tr>
                    </thead>
                    <tbody>
        `;

        stockData.forEach((item, index) => {
            const stockStatus = determineStockStatus(item);
            const quantity = parseInt(item.total_stock_quantity) || 0;
            const minLevel = parseInt(item.min_stock_level) || 0;
            const maxLevel = parseInt(item.max_stock_level) || 0;
            const avgPrice = parseFloat(item.avg_unit_price.replace(/,/g, '')) || 0;
            const totalValue = parseFloat(item.total_value.replace(/,/g, '')) || 0;
            
            const statusColor = stockStatus.status === 'out-of-stock' ? 'bg-red-100 text-red-800' :
                              stockStatus.status === 'low-stock' ? 'bg-yellow-100 text-yellow-800' :
                              'bg-green-100 text-green-800';

            printContent += `
                <tr class="${index % 2 === 0 ? 'bg-white' : 'bg-gray-50'}">
                    <td class="border border-gray-400 px-3 py-2">
                        <div class="font-semibold text-black">${item.product_name || 'Unknown Product'}</div>
                        <div class="text-xs text-gray-700">${item.brand_name || 'No Brand'}</div>
                        ${item.barcode ? `<div class="text-xs text-gray-600 font-mono">${item.barcode}</div>` : ''}
                    </td>
                    <td class="border border-gray-400 px-3 py-2">
                        <div class="font-medium text-black">${item.locations_count || 1} Location(s)</div>
                        ${item.location_breakdown ? `<div class="text-xs text-gray-700">${item.location_breakdown}</div>` : ''}
                    </td>
                    <td class="border border-gray-400 px-3 py-2 text-center">
                        <div class="text-base font-bold ${stockStatus.status === 'out-of-stock' ? 'text-red-700' : stockStatus.status === 'low-stock' ? 'text-yellow-700' : 'text-green-700'}">${quantity.toLocaleString()}</div>
                        <div class="text-xs text-gray-700">${item.unit_name || 'units'}</div>
                    </td>
                    <td class="border border-gray-400 px-3 py-2 text-center">
                        <div class="text-xs">Min: <span class="font-semibold">${minLevel}</span></div>
                        <div class="text-xs">Max: <span class="font-semibold">${maxLevel}</span></div>
                    </td>
                    <td class="border border-gray-400 px-3 py-2 text-center">
                        <span class="inline-block px-2 py-1 rounded-full text-xs font-semibold ${statusColor}">
                            ${stockStatus.label}
                        </span>
                    </td>
                    <td class="border border-gray-400 px-3 py-2 text-center">
                        ${avgPrice > 0 ? `
                            <div class="font-semibold text-black">₱${avgPrice.toFixed(2)}</div>
                            <div class="text-xs text-gray-700">average</div>
                        ` : '<span class="text-gray-500 text-xs">₱0</span>'}
                    </td>
                    <td class="border border-gray-400 px-3 py-2 text-right">
                        ${totalValue > 0 ? `
                            <div class="font-semibold text-black">₱${totalValue.toLocaleString('en-PH', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</div>
                        ` : '<span class="text-gray-500 text-xs">₱0</span>'}
                    </td>
                </tr>
            `;
        });

        printContent += `
                    </tbody>
                </table>
                
                <!-- Enhanced Summary Section -->
                <div class="mt-6 p-4 bg-gray-50 rounded-lg border border-gray-200">
                    <h3 class="font-semibold text-black text-sm mb-2">Summary</h3>
                    <div class="grid grid-cols-4 gap-4 text-xs">
                        <div class="text-center">
                            <div class="font-bold text-green-700">${stockData.filter(item => determineStockStatus(item).status === 'in-stock').length}</div>
                            <div class="text-gray-700">In Stock</div>
                        </div>
                        <div class="text-center">
                            <div class="font-bold text-yellow-700">${stockData.filter(item => determineStockStatus(item).status === 'low-stock').length}</div>
                            <div class="text-gray-700">Low Stock</div>
                        </div>
                        <div class="text-center">
                            <div class="font-bold text-red-700">${stockData.filter(item => determineStockStatus(item).status === 'out-of-stock').length}</div>
                            <div class="text-gray-700">Out of Stock</div>
                        </div>
                        <div class="text-center">
                            <div class="font-bold text-blue-700">₱${stockData.reduce((total, item) => {
                                const totalValue = parseFloat(item.total_value.replace(/,/g, '')) || 0;
                                return total + totalValue;
                            }, 0).toLocaleString('en-PH', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</div>
                            <div class="text-gray-700">Total Value</div>
                        </div>
                    </div>
                </div>
            </div>
        `;
    } else {
        // Single item detailed summary
        const item = stockData[0];
        const stockStatus = determineStockStatus(item);
        const quantity = parseInt(item.total_stock_quantity) || 0;
        const minLevel = parseInt(item.min_stock_level) || 0;
        const maxLevel = parseInt(item.max_stock_level) || 0;
        const avgPrice = parseFloat(item.avg_unit_price.replace(/,/g, '')) || 0;
        const totalValue = parseFloat(item.total_value.replace(/,/g, '')) || 0;
        
        const statusColor = stockStatus.status === 'out-of-stock' ? 'bg-red-100 text-red-800 border-red-300' :
                          stockStatus.status === 'low-stock' ? 'bg-yellow-100 text-yellow-800 border-yellow-300' :
                          'bg-green-100 text-green-800 border-green-300';

        printContent += `
            <!-- Stock Summary Header -->
            <div class="text-center mb-6 border-b-2 border-gray-300 pb-4">
                <h1 class="text-2xl font-bold text-black mb-2">STOCK SUMMARY</h1>
                <p class="text-gray-700 text-sm">Generated on ${currentDate} at ${currentTime}</p>
            </div>
            
            <!-- Main Content Grid -->
            <div class="grid grid-cols-1 md:grid-cols-2 gap-8 mb-8">
                <!-- Left Column - Product Information -->
                <div class="space-y-4">
                    <div class="bg-gray-50 p-4 rounded-lg border border-gray-200">
                        <h3 class="font-bold text-black text-sm mb-3 uppercase tracking-wide">Product Information</h3>
                        
                        <div class="space-y-3">
                            <div>
                                <label class="block text-xs font-semibold text-gray-600 mb-1 uppercase tracking-wide">Product Name</label>
                                <div class="text-base font-semibold text-black border-b border-gray-300 pb-2">
                                    ${item.product_name || 'Unknown Product'}
                                </div>
                            </div>
                            
                            <div class="grid grid-cols-2 gap-4">
                                <div>
                                    <label class="block text-xs font-semibold text-gray-600 mb-1 uppercase tracking-wide">Brand</label>
                                    <div class="text-sm text-black">${item.brand_name || 'No Brand'}</div>
                                </div>
                                <div>
                                    <label class="block text-xs font-semibold text-gray-600 mb-1 uppercase tracking-wide">Category</label>
                                    <div class="text-sm text-black">${item.category_name || 'No Category'}</div>
                                </div>
                            </div>
                            
                            ${item.barcode ? `
                                <div>
                                    <label class="block text-xs font-semibold text-gray-600 mb-1 uppercase tracking-wide">Barcode</label>
                                    <div class="text-sm font-mono text-black bg-gray-100 p-2 rounded border">
                                        ${item.barcode}
                                    </div>
                                </div>
                            ` : ''}
                        </div>
                    </div>
                </div>
                
                <!-- Right Column - Stock Information -->
                <div class="space-y-4">
                    <div class="bg-gray-50 p-4 rounded-lg border border-gray-200">
                        <h3 class="font-bold text-black text-sm mb-3 uppercase tracking-wide">Stock Summary</h3>
                        
                        <div class="space-y-3">
                            <div>
                                <label class="block text-xs font-semibold text-gray-600 mb-1 uppercase tracking-wide">Locations</label>
                                <div class="text-sm text-black">
                                    ${item.locations_count || 1} Location(s)
                                </div>
                                ${item.location_breakdown ? `
                                    <div class="text-xs text-gray-600 mt-1">${item.location_breakdown}</div>
                                ` : ''}
                            </div>
                            
                            <div>
                                <label class="block text-xs font-semibold text-gray-600 mb-1 uppercase tracking-wide">Total Stock</label>
                                <div class="text-xl font-bold ${stockStatus.status === 'out-of-stock' ? 'text-red-700' : stockStatus.status === 'low-stock' ? 'text-yellow-700' : 'text-green-700'}">
                                    ${quantity.toLocaleString()} ${item.unit_name || 'units'}
                                </div>
                            </div>
                            
                            <div class="grid grid-cols-2 gap-4">
                                <div>
                                    <label class="block text-xs font-semibold text-gray-600 mb-1 uppercase tracking-wide">Min Level</label>
                                    <div class="text-sm font-semibold text-black">${minLevel}</div>
                                </div>
                                <div>
                                    <label class="block text-xs font-semibold text-gray-600 mb-1 uppercase tracking-wide">Max Level</label>
                                    <div class="text-sm font-semibold text-black">${maxLevel}</div>
                                </div>
                            </div>
                        </div>
                    </div>

                    <!-- Pricing Information -->
                    <div class="bg-gray-50 p-4 rounded-lg border border-gray-200">
                        <h3 class="font-bold text-black text-sm mb-3 uppercase tracking-wide">Pricing Information</h3>
                        
                        <div class="space-y-3">
                            <div>
                                <label class="block text-xs font-semibold text-gray-600 mb-1 uppercase tracking-wide">Average Price</label>
                                <div class="text-lg font-bold text-black">
                                    ${avgPrice > 0 ? `₱${avgPrice.toFixed(2)}` : '₱0'}
                                </div>
                            </div>
                            
                            <div>
                                <label class="block text-xs font-semibold text-gray-600 mb-1 uppercase tracking-wide">Total Value</label>
                                <div class="text-xl font-bold text-blue-700">
                                    ${totalValue > 0 ? `₱${totalValue.toLocaleString('en-PH', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}` : 'N/A'}
                                </div>
                            </div>
                            
                            ${avgPrice > 0 ? `
                                <div class="text-xs text-gray-700">
                                    Calculated: ${quantity.toLocaleString()} units × ₱${avgPrice.toFixed(2)} avg = ₱${totalValue.toLocaleString('en-PH', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                                </div>
                            ` : ''}
                        </div>
                    </div>
                </div>
            </div>
            
            <!-- Status Badge -->
            <div class="text-center mb-6">
                <span class="inline-block px-6 py-3 rounded-lg text-lg font-bold border-2 ${statusColor}">
                    <i class="fas ${stockStatus.status === 'out-of-stock' ? 'fa-exclamation-circle' : stockStatus.status === 'low-stock' ? 'fa-exclamation-triangle' : 'fa-check-circle'} mr-2"></i>
                    ${stockStatus.label}
                </span>
            </div>
            
            <!-- Additional Notes -->
            <div class="bg-gray-50 p-4 rounded-lg border border-gray-200">
                <h3 class="font-bold text-black text-sm mb-2 uppercase tracking-wide">Additional Information</h3>
                <p class="text-xs text-gray-700">
                    This stock summary was generated automatically with aggregated data from multiple locations. For detailed location-specific data, please generate individual location reports.
                </p>
            </div>
        `;
    }

    printContent += `
            </div>
        </body>
        </html>
    `;

    return printContent;
}

// Notification functions
function showNotification(message, type = 'info') {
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

function showLoadingNotification(message) {
    const notification = document.createElement('div');
    notification.id = 'loading-notification';
    notification.className = 'fixed top-4 right-4 px-6 py-4 rounded-2xl shadow-2xl z-50 bg-blue-500 text-white transform translate-x-full transition-transform duration-300';
    notification.innerHTML = `
        <div class="flex items-center gap-3">
            <div class="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin"></div>
            <span class="font-medium">${message}</span>
        </div>
    `;
    
    document.body.appendChild(notification);
    
    setTimeout(() => {
        notification.style.transform = 'translateX(0)';
    }, 100);
}

function hideLoadingNotification() {
    const notification = document.getElementById('loading-notification');
    if (notification) {
        notification.style.transform = 'translateX(100%)';
        setTimeout(() => {
            if (document.body.contains(notification)) {
                document.body.removeChild(notification);
            }
        }, 300);
    }
}