// poUtils.js
import AuthService from '../../../login/api/authService.js';
import POApiService from './POApiService.js';

const ITEMS_PER_PAGE = 5;
let currentPage = 1;
let allPurchaseOrders = [];
let filteredPurchaseOrders = [];
let currentSupplierFilter = null;
let currentDateFilter = null;
let userDetail = null; // Initialize as null
let locationId = null; // Initialize as null

const elements = {
    poTable: document.querySelector('#po-table tbody'),
    searchInput: document.querySelector('#search-pos'),
    supplierFilter: document.querySelector('#supplier-filter'),
    dateFilter: document.querySelector('#filter-date'),
    exportBtn: document.querySelector('#export-pos'),
    clearFiltersBtn: document.querySelector('#clear-filters-btn'),
    todayPOs: document.querySelector('#today-pos'),
    pendingApproval: document.querySelector('#pending-approval'),
    monthlyValue: document.querySelector('#monthly-value'),
};

function renderPurchaseOrderRow(po) {
    const orderDate = new Date(po.order_date);
    const createdDate = new Date(po.created_at);
    const isToday = orderDate.toDateString() === new Date().toDateString();
    const daysSinceOrder = Math.floor((new Date() - orderDate) / (1000 * 60 * 60 * 24));
    const isOverdue = daysSinceOrder > 7 && po.received_items < po.items_count;
    
    // Determine status
    let status, statusClass, statusIcon;
    if (po.received_items >= po.items_count) {
        status = 'Completed';
        statusClass = 'bg-green-100 text-green-800 border-green-200';
        statusIcon = 'fa-check-circle text-green-400';
    } else if (isOverdue) {
        status = 'Overdue';
        statusClass = 'bg-red-100 text-red-800 border-red-200';
        statusIcon = 'fa-exclamation-triangle text-red-400';
    } else {
        status = 'Pending';
        statusClass = 'bg-yellow-100 text-yellow-800 border-yellow-200';
        statusIcon = 'fa-clock text-yellow-400';
    }

    return `
        <tr class="group bg-white border-b border-gray-100 transition-all duration-300 hover:shadow-lg hover:shadow-emerald-100 hover:border-emerald-200">
            <!-- Supplier Column -->
            <td class="px-4 lg:px-8 py-6">
                <div class="flex items-center space-x-4">
                    <div class="relative flex-shrink-0">
                        <div class="w-12 h-12 bg-gradient-to-br from-emerald-400 to-teal-500 rounded-xl flex items-center justify-center shadow-md group-hover:shadow-lg group-hover:scale-105 transition-all duration-300">
                            <i class="fas fa-truck text-white text-lg"></i>
                        </div>
                        ${isToday ? '<div class="absolute -top-1 -right-1 w-4 h-4 bg-blue-400 rounded-full border-2 border-white shadow-sm"></div>' : ''}
                    </div>
                    <div class="flex-1 min-w-0">
                        <div class="text-sm font-bold text-gray-900 group-hover:text-emerald-700 transition-colors duration-200 truncate">
                            ${po.supplier_name}
                        </div>
                    </div>
                </div>
            </td>
            
            <!-- Items Column -->
            <td class="px-4 lg:px-8 py-6">
                <div class="flex items-center space-x-3">
                    <div class="w-10 h-10 bg-gradient-to-br from-purple-400 to-purple-500 rounded-lg flex items-center justify-center shadow-sm">
                        <i class="fas fa-boxes text-white text-sm"></i>
                    </div>
                    <div class="flex-1">
                        <div class="text-sm font-bold text-gray-900">
                            ${po.items_count} items
                        </div>
                        <div class="text-xs text-gray-500">
                            ${po.received_items}/${po.items_count} received
                        </div>
                        <div class="w-full bg-gray-200 rounded-full h-1.5 mt-1">
                            <div class="bg-emerald-500 h-1.5 rounded-full" style="width: ${po.items_count > 0 ? (po.received_items / po.items_count * 100) : 0}%"></div>
                        </div>
                    </div>
                </div>
            </td>
            
            <!-- Total Value Column -->
            <td class="px-4 lg:px-8 py-6">
                <div class="text-sm">
                    <div class="font-bold text-gray-900">₱${parseFloat(po.total_amount).toLocaleString('en-US', {minimumFractionDigits: 2})}</div>
                    <div class="text-xs text-gray-500 mt-1">Total amount</div>
                </div>
            </td>
            
            <!-- Order Date Column -->
            <td class="px-4 lg:px-8 py-6">
                <div class="text-sm">
                    <div class="font-medium text-gray-900">${formatDate(po.order_date)}</div>
                    <div class="text-xs text-gray-500 mt-1">${formatTime(po.created_at)}</div>
                    ${isToday ? '<div class="text-xs text-blue-600 font-semibold mt-1">Today</div>' : ''}
                </div>
            </td>
            
            <!-- Status Column -->
            <td class="px-4 lg:px-8 py-6">
                <span class="inline-flex items-center px-3 py-1 rounded-full text-xs font-semibold ${statusClass} shadow-sm">
                    <div class="w-2 h-2 ${status === 'Completed' ? 'bg-green-400' : status === 'Overdue' ? 'bg-red-400' : 'bg-yellow-400'} rounded-full mr-2 ${status !== 'Completed' ? 'animate-pulse' : ''}"></div>
                    ${status}
                </span>
                ${isOverdue ? '<div class="text-xs text-red-500 mt-1">Past due date</div>' : ''}
            </td>
            
            <!-- Actions Column -->
            <td class="px-4 lg:px-8 py-6">
                <div class="flex items-center space-x-2 opacity-60 group-hover:opacity-100 transition-opacity duration-300">
                    <!-- View Details Button -->
                    <button class="view-details-btn w-8 h-8 bg-blue-500 hover:bg-blue-600 text-white rounded-lg flex items-center justify-center shadow-sm hover:shadow-md transition-all duration-200 hover:scale-105" 
                            data-id="${po.order_id}" 
                            title="View PO Details">
                        <i class="fas fa-eye text-xs"></i>
                    </button>
                    
                    <!-- Print Button -->
                    <button class="print-po-btn w-8 h-8 bg-green-500 hover:bg-green-600 text-white rounded-lg flex items-center justify-center shadow-sm hover:shadow-md transition-all duration-200 hover:scale-105" 
                            data-id="${po.order_id}" 
                            title="Print PO">
                        <i class="fas fa-print text-xs"></i>
                    </button>
                    
                    <!-- Receive Items Button -->
                    ${po.received_items < po.items_count ? `
                        <button class="receive-items-btn w-8 h-8 bg-orange-500 hover:bg-orange-600 text-white rounded-lg flex items-center justify-center shadow-sm hover:shadow-md transition-all duration-200 hover:scale-105" 
                                data-id="${po.order_id}" 
                                title="Receive Items">
                            <i class="fas fa-box-open text-xs"></i>
                        </button>
                    ` : ''}
                </div>
            </td>
        </tr>
    `;
}

export function renderPurchaseOrders(purchaseOrders) {
    allPurchaseOrders = purchaseOrders || [];
    
    // Apply filters
    let displayOrders = [...allPurchaseOrders];
    
    // Apply supplier filter
    if (currentSupplierFilter) {
        displayOrders = displayOrders.filter(po => po.supplier_id == currentSupplierFilter);
    }
    
    // Apply date filter
    if (currentDateFilter) {
        displayOrders = displayOrders.filter(po => {
            const orderDate = new Date(po.order_date).toDateString();
            const filterDate = new Date(currentDateFilter).toDateString();
            return orderDate === filterDate;
        });
    }
    
    // Apply search filter
    const searchTerm = elements.searchInput?.value?.trim().toLowerCase();
    if (searchTerm) {
        displayOrders = displayOrders.filter(po => 
            po.supplier_name?.toLowerCase().includes(searchTerm) ||
            po.order_id?.toLowerCase().includes(searchTerm) ||
            po.created_by_name?.toLowerCase().includes(searchTerm)
        );
    }
    
    filteredPurchaseOrders = displayOrders;
    
    const startIndex = (currentPage - 1) * ITEMS_PER_PAGE;
    const endIndex = startIndex + ITEMS_PER_PAGE;
    const itemsToDisplay = filteredPurchaseOrders.slice(startIndex, endIndex);
    
    elements.poTable.innerHTML = '';
    
    if (itemsToDisplay.length === 0) {
        renderEmptyState();
        return;
    }
    
    itemsToDisplay.forEach(po => {
        elements.poTable.innerHTML += renderPurchaseOrderRow(po);
    });
    
    updatePaginationUI(filteredPurchaseOrders.length);
    updateStats(filteredPurchaseOrders);
}

function renderEmptyState() {
    const hasFilters = currentSupplierFilter || currentDateFilter || elements.searchInput?.value?.trim();
    
    elements.poTable.innerHTML = `
        <tr>
            <td colspan="6" class="px-4 lg:px-8 py-20">
                <div class="flex flex-col items-center justify-center text-center max-w-md mx-auto">
                    <div class="relative mb-8">
                        <div class="w-24 h-24 bg-gradient-to-br from-gray-100 to-gray-200 rounded-full flex items-center justify-center shadow-lg">
                            <i class="fas ${hasFilters ? 'fa-filter' : 'fa-file-invoice-dollar'} text-4xl text-gray-400"></i>
                        </div>
                        <div class="absolute -top-2 -right-2 w-8 h-8 bg-emerald-500 rounded-full flex items-center justify-center shadow-md">
                            <i class="fas ${hasFilters ? 'fa-times' : 'fa-plus'} text-white text-sm"></i>
                        </div>
                    </div>
                    
                    <h3 class="text-xl font-bold text-gray-900 mb-3">
                        ${hasFilters ? 'No Matching Purchase Orders Found' : 'No Purchase Orders Found'}
                    </h3>
                    <p class="text-gray-500 mb-6 max-w-sm leading-relaxed">
                        ${hasFilters ? 
                            "No purchase orders match your current filters. Try adjusting your search terms or date selection." :
                            "You haven't created any purchase orders yet. Start by creating your first PO to track supplier orders."
                        }
                    </p>
                    
                    <div class="flex flex-col sm:flex-row items-center gap-3">
                        ${hasFilters ? `
                            <button id="clear-all-filters-btn" class="px-6 py-3 bg-gradient-to-r from-blue-500 to-blue-600 hover:from-blue-600 hover:to-blue-700 text-white rounded-xl font-semibold shadow-lg shadow-blue-500/25 hover:shadow-blue-500/40 transition-all duration-300 hover:scale-105 flex items-center space-x-2">
                                <i class="fas fa-times"></i>
                                <span>Clear All Filters</span>
                            </button>
                        ` : ''}
                        <a href="createPo.html" class="px-6 py-3 bg-gradient-to-r from-emerald-500 to-emerald-600 hover:from-emerald-600 hover:to-emerald-700 text-white rounded-xl font-semibold shadow-lg shadow-emerald-500/25 hover:shadow-emerald-500/40 transition-all duration-300 hover:scale-105 flex items-center space-x-2">
                            <i class="fas fa-plus"></i>
                            <span>Create Purchase Order</span>
                        </a>
                    </div>
                </div>
            </td>
        </tr>
    `;
    
    document.querySelector('#clear-all-filters-btn')?.addEventListener('click', () => {
        clearAllFilters();
    });
}

function updatePaginationUI(totalItems) {
    const totalPages = Math.ceil(totalItems / ITEMS_PER_PAGE);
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
                    Showing ${((currentPage - 1) * ITEMS_PER_PAGE) + 1} to ${Math.min(currentPage * ITEMS_PER_PAGE, totalItems)} of ${totalItems} orders
                </div>
            </nav>
        </div>
    `;
}

function updateStats(purchaseOrders) {
    const today = new Date().toDateString();
    const currentMonth = new Date().getMonth();
    const currentYear = new Date().getFullYear();
    
    const todayCount = purchaseOrders.filter(po => 
        new Date(po.order_date).toDateString() === today
    ).length;
    
    const pendingCount = purchaseOrders.filter(po => 
        po.received_items < po.items_count
    ).length;
    
    const monthlyValue = purchaseOrders
        .filter(po => {
            const poDate = new Date(po.order_date);
            return poDate.getMonth() === currentMonth && poDate.getFullYear() === currentYear;
        })
        .reduce((sum, po) => sum + parseFloat(po.total_amount), 0);
    
    const overdueCount = purchaseOrders.filter(po => {
        const daysSinceOrder = Math.floor((new Date() - new Date(po.order_date)) / (1000 * 60 * 60 * 24));
        return daysSinceOrder > 7 && po.received_items < po.items_count;
    }).length;
    
    animateCounter(elements.todayPOs, todayCount);
    animateCounter(elements.pendingApproval, pendingCount);
    
    if (elements.monthlyValue) {
        elements.monthlyValue.textContent = `₱${monthlyValue.toLocaleString('en-US', {minimumFractionDigits: 2})}`;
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

export async function searchPurchaseOrders(searchTerm) {
    try {
        currentPage = 1;
        renderPurchaseOrders(allPurchaseOrders);
    } catch (error) {
        console.error('Error searching purchase orders:', error);
        showNotification('Error searching purchase orders', 'error');
    }
}

export async function filterBySupplier(supplierId) {
    try {
        currentSupplierFilter = supplierId || null;
        currentPage = 1;
        renderPurchaseOrders(allPurchaseOrders);
    } catch (error) {
        console.error('Error filtering by supplier:', error);
        showNotification('Error filtering by supplier', 'error');
    }
}

export async function filterByDate(date) {
    try {
        currentDateFilter = date || null;
        currentPage = 1;
        renderPurchaseOrders(allPurchaseOrders);
    } catch (error) {
        console.error('Error filtering by date:', error);
        showNotification('Error filtering by date', 'error');
    }
}

function clearAllFilters() {
    currentSupplierFilter = null;
    currentDateFilter = null;
    
    if (elements.supplierFilter) {
        elements.supplierFilter.value = '';
    }
    if (elements.dateFilter) {
        elements.dateFilter.value = '';
    }
    if (elements.searchInput) {
        elements.searchInput.value = '';
    }
    
    currentPage = 1;
    renderPurchaseOrders(allPurchaseOrders);
}


export async function initializeUtils() {
    try {
        userDetail = await AuthService.getCurrentUser();
        locationId = await POApiService.getMainWarehouse();
        return { userDetail, locationId };
    } catch (error) {
        console.error('Error initializing utils:', error);
        throw error;
    }
}

export async function initializePurchaseOrders() {
    try {
        const response = await POApiService.getPOList({});
        if (response.status === 'success') {
            currentPage = 1;
            renderPurchaseOrders(response.data);
        } else {
            console.error('Error loading purchase orders:', response.message);
            showNotification('Error loading purchase orders', 'error');
        }
    } catch (error) {
        console.error('Error initializing purchase orders:', error);
        showNotification('Error loading purchase orders', 'error');
    }
}

async function viewPODetails(orderId) {
    try {
        const response = await POApiService.getPOById({ order_id: orderId });
        if (response.status === 'success') {
            openPODetailsModal(response.data);
        } else {
            showNotification('Error loading PO details: ' + response.message, 'error');
        }
    } catch (error) {
        console.error('Error loading PO details:', error);
        showNotification('Error loading PO details', 'error');
    }
}


async function printPO(orderId) {
    try {
        // Show loading state
        showNotification('Loading purchase order...', 'info');
        
        const response = await POApiService.getPOById({ order_id: orderId });
        if (response.status === 'success') {
            printPODirectly(response.data);
        } else {
            showNotification('Error loading PO for printing: ' + response.message, 'error');
        }
    } catch (error) {
        console.error('Error loading PO for printing:', error);
        showNotification('Error loading PO for printing', 'error');
    }
}

function printPODirectly(poData) {
    const printContent = `
        <!DOCTYPE html>
        <html>
        <head>
            <meta charset="utf-8">
            <script src="https://cdn.tailwindcss.com"></script>
            <title>Purchase Order #${poData.order_id}</title>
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
                <!-- Header Section -->
                <div class="border-b border-black pb-6 mb-8 avoid-break">
                    <div class="flex justify-between items-start">
                        <div>
                            <h1 class="text-3xl font-bold text-black mb-2">PURCHASE ORDER</h1>
                            <div class="text-lg font-semibold text-black">Order #${poData.order_id}</div>
                        </div>
                        <div class="text-right">
                            <div class="text-sm text-black mb-1"><span class="font-semibold">Date:</span> ${formatDate(poData.order_date)}</div>
                            <div class="text-sm text-black"><span class="font-semibold">Created by:</span> ${poData.created_by_name}</div>
                        </div>
                    </div>
                </div>
                
                <!-- Information Section -->
                <div class="grid gap-8 mb-8 avoid-break">
                    <!-- Supplier Information -->
                    <div class="border border-black p-4">
                        <h3 class="font-bold text-black text-lg mb-3 border-b border-black pb-2">SUPPLIER INFORMATION</h3>
                        <div class="space-y-2">
                            <div class="text-sm"><span class="font-semibold text-black">Name:</span> ${poData.supplier_name}</div>
                            <div class="text-sm"><span class="font-semibold text-black">Contact Person:</span> ${poData.contact_person}</div>
                            <div class="text-sm"><span class="font-semibold text-black">Phone Number:</span> ${poData.phone}</div>
                            <div class="text-sm"><span class="font-semibold text-black">Email:</span> ${poData.email}</div>
                             <div class="text-sm"><span class="font-semibold text-black">Address:</span> ${poData.address}</div>
                        </div>
                    </div>
                </div>
                
                <!-- Order Items Table -->
                <div class="mb-8">
                    <h3 class="font-bold text-black text-lg mb-4 border-b border-black pb-2">ORDER ITEMS</h3>
                    <table class="w-full border-collapse border border-black">
                        <thead>
                            <tr class="border border-black">
                                <th class="border border-black p-3 text-left font-bold text-black bg-white">PRODUCT</th>
                                <th class="border border-black p-3 text-center font-bold text-black bg-white">QTY</th>
                                <th class="border border-black p-3 text-right font-bold text-black bg-white">UNIT COST</th>
                                <th class="border border-black p-3 text-right font-bold text-black bg-white">TOTAL COST</th>
                            </tr>
                        </thead>
                        <tbody>
                            ${poData.items.map(item => `
                                <tr class="border border-black">
                                    <td class="border border-black p-3">
                                        <div class="font-bold text-black">${item.product_name}</div>
                                        <div class="text-xs text-black">${item.barcode || 'No barcode'}</div>
                                    </td>
                                    <td class="border border-black p-3 text-center font-semibold text-black">${item.quantity}</td>
                                    <td class="border border-black p-3 text-right font-semibold text-black">₱${parseFloat(item.unit_cost).toFixed(2)}</td>
                                    <td class="border border-black p-3 text-right font-bold text-black">₱${parseFloat(item.total_cost).toFixed(2)}</td>
                                </tr>
                            `).join('')}
                        </tbody>
                        <tfoot>
                            <tr class="border border-black font-bold">
                                <td colspan="3" class="border border-black p-3 text-right font-bold text-black bg-white">TOTAL AMOUNT:</td>
                                <td class="border border-black p-3 text-right font-bold text-black text-lg bg-white">₱${parseFloat(poData.total_amount).toFixed(2)}</td>
                            </tr>
                        </tfoot>
                    </table>
                </div>
                
                <!-- Footer -->
                <div class="text-center text-sm text-black border-t border-black pt-4 avoid-break">
                    <p class="font-bold text-black">This is an official purchase order document</p>
                    <p class="text-black">Generated on ${formatDate(new Date().toISOString())} • Printed from POS System</p>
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
       console.error('Please allow popups to print', 'warning');
    }
}
function openPODetailsModal(poData) {
    // Create and show PO details modal
    const modal = createPODetailsModal(poData);
    document.body.appendChild(modal);
    modal.classList.remove('hidden');
    document.body.style.overflow = 'hidden';
}

function createPODetailsModal(poData) {
    const modal = document.createElement('div');
    modal.className = 'fixed inset-0 bg-black/50 backdrop-blur-sm flex items-center justify-center z-50 p-4';
    
    modal.innerHTML = `
        <div class="bg-white rounded-2xl w-full max-w-4xl max-h-[95vh] overflow-hidden shadow-2xl">
            <div class="bg-gradient-to-r from-emerald-500 to-teal-600 px-6 py-4">
                <div class="flex justify-between items-center">
                    <div>
                        <h3 class="text-xl font-bold text-white">Purchase Order Details</h3>
                        <p class="text-emerald-100 text-sm">Order #${poData.order_id.substr(-8)}</p>
                    </div>
                    <button class="close-modal w-8 h-8 bg-white/20 hover:bg-white/30 rounded-lg flex items-center justify-center text-white">
                        <i class="fas fa-times"></i>
                    </button>
                </div>
            </div>
            
            <div class="p-6 overflow-y-auto max-h-[calc(95vh-100px)]">
                <div class="grid grid-cols-1 md:grid-cols-2 gap-6 mb-6">
                    <div class="bg-gray-50 rounded-xl p-4">
                        <h4 class="font-bold text-gray-900 mb-3">Order Information</h4>
                        <div class="space-y-2 text-sm">
                            <div><span class="font-medium">Order ID:</span> ${poData.order_id}</div>
                            <div><span class="font-medium">Order Date:</span> ${formatDate(poData.order_date)}</div>
                            <div><span class="font-medium">Created By:</span> ${poData.created_by_name}</div>
                            <div><span class="font-medium">Total Amount:</span> ₱${parseFloat(poData.total_amount).toLocaleString()}</div>
                        </div>
                    </div>
                    
                    <div class="bg-gray-50 rounded-xl p-4">
                        <h4 class="font-bold text-gray-900 mb-3">Supplier Information</h4>
                        <div class="space-y-2 text-sm">
                            <div><span class="font-medium">Supplier:</span> ${poData.supplier_name}</div>
                            <div><span class="font-medium">Supplier ID:</span> ${poData.supplier_id}</div>
                        </div>
                    </div>
                </div>
                
                <div class="bg-gray-50 rounded-xl p-4">
                    <h4 class="font-bold text-gray-900 mb-4">Order Items</h4>
                    <div class="overflow-x-auto">
                        <table class="w-full">
                            <thead>
                                <tr class="border-b border-gray-200">
                                    <th class="text-left py-2 text-sm font-semibold text-gray-700">Product</th>
                                    <th class="text-right py-2 text-sm font-semibold text-gray-700">Qty</th>
                                    <th class="text-right py-2 text-sm font-semibold text-gray-700">Unit Cost</th>
                                    <th class="text-right py-2 text-sm font-semibold text-gray-700">Total</th>
                                </tr>
                            </thead>
                            <tbody>
                                ${poData.items.map(item => `
                                    <tr class="border-b border-gray-100">
                                        <td class="py-3">
                                            <div class="font-medium text-gray-900">${item.product_name}</div>
                                            <div class="text-xs text-gray-500">${item.barcode || 'No barcode'}</div>
                                        </td>
                                        <td class="text-right py-3 text-sm">${item.quantity}</td>
                                        <td class="text-right py-3 text-sm">₱${parseFloat(item.unit_cost).toFixed(2)}</td>
                                        <td class="text-right py-3 text-sm font-medium">₱${parseFloat(item.total_cost).toFixed(2)}</td>
                                    </tr>
                                `).join('')}
                            </tbody>
                        </table>
                    </div>
                </div>
            </div>
        </div>
    `;
    
    modal.querySelector('.close-modal').addEventListener('click', () => {
        modal.remove();
        document.body.style.overflow = 'auto';
    });
    
    modal.addEventListener('click', (e) => {
        if (e.target === modal) {
            modal.remove();
            document.body.style.overflow = 'auto';
        }
    });
    
    return modal;
}

// Setup event listeners for PO management
export function setupEventListeners() {
    // Search functionality with debounce
    let searchTimeout;
    if (elements.searchInput) {
        elements.searchInput.addEventListener('input', (e) => {
            clearTimeout(searchTimeout);
            searchTimeout = setTimeout(() => {
                searchPurchaseOrders(e.target.value.trim());
            }, 300);
        });
    }

    // Date filter
    if (elements.dateFilter) {
        elements.dateFilter.addEventListener('change', (e) => {
            filterByDate(e.target.value);
        });
    }

    // Clear filters button
    if (elements.clearFiltersBtn) {
        elements.clearFiltersBtn.addEventListener('click', () => {
            clearAllFilters();
        });
    }

    // Export functionality
    if (elements.exportBtn) {
        elements.exportBtn.addEventListener('click', exportPurchaseOrders);
    }

    // Table event delegation for action buttons
    if (elements.poTable) {
        elements.poTable.addEventListener('click', (e) => {
            const viewBtn = e.target.closest('.view-details-btn');
            const printBtn = e.target.closest('.print-po-btn');
            const receiveBtn = e.target.closest('.receive-items-btn');
            const moreBtn = e.target.closest('.more-options-btn');
            
            if (viewBtn) {
                e.preventDefault();
                const orderId = viewBtn.dataset.id;
                viewPODetails(orderId);
            }
            
            if (printBtn) {
                e.preventDefault();
                const orderId = printBtn.dataset.id;
                printPO(orderId);
            }
            
            if (receiveBtn) {
                e.preventDefault();
                const orderId = receiveBtn.dataset.id;
                openReceiveItemsModal(orderId);
            }
            
            if (moreBtn) {
                e.preventDefault();
                const orderId = moreBtn.dataset.id;
                openMoreOptionsMenu(orderId, e);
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
                renderPurchaseOrders(allPurchaseOrders);
                window.scrollTo({ top: 0, behavior: 'smooth' });
            }
        }
        
        if (prevBtn && !prevBtn.disabled && currentPage > 1) {
            currentPage--;
            renderPurchaseOrders(allPurchaseOrders);
            window.scrollTo({ top: 0, behavior: 'smooth' });
        }
        
        if (nextBtn && !nextBtn.disabled && currentPage < Math.ceil(filteredPurchaseOrders.length / ITEMS_PER_PAGE)) {
            currentPage++;
            renderPurchaseOrders(allPurchaseOrders);
            window.scrollTo({ top: 0, behavior: 'smooth' });
        }
    });
}

// Receive items modal
async function openReceiveItemsModal(orderId) {
    try {
        const response = await POApiService.getPOById({ order_id: orderId });
        if (response.status === 'success') {
            createReceiveItemsModal(response.data);
        } else {
            showNotification('Error loading PO details: ' + response.message, 'error');
        }
    } catch (error) {
        console.error('Error loading PO for receiving:', error);
        showNotification('Error loading PO details', 'error');
    }
}


function createReceiveItemsModal(poData) {
    const modal = document.createElement('div');
    modal.className = 'fixed inset-0 bg-black/50 backdrop-blur-sm flex items-center justify-center z-50 p-4';
    
    modal.innerHTML = `
        <div class="bg-white rounded-2xl w-full max-w-6xl max-h-[95vh] overflow-hidden shadow-2xl">
            <div class="bg-gradient-to-r from-orange-500 to-orange-600 px-6 py-4">
                <div class="flex justify-between items-center">
                    <div>
                        <h3 class="text-xl font-bold text-white">Receive Items</h3>
                        <p class="text-orange-100 text-sm">Order #${poData.order_id.substr(-8)} - ${poData.supplier_name}</p>
                    </div>
                    <button class="close-modal w-8 h-8 bg-white/20 hover:bg-white/30 rounded-lg flex items-center justify-center text-white">
                        <i class="fas fa-times"></i>
                    </button>
                </div>
            </div>
            
            <div class="p-6 overflow-y-auto max-h-[calc(95vh-100px)]">
                <form id="receive-items-form">
                    <div class="flex justify-between items-center mb-4">
                        <h4 class="font-bold text-gray-900">Items to Receive</h4>
                        <div class="text-sm text-gray-600 bg-gray-100 px-3 py-1 rounded-lg">
                            <i class="fas fa-info-circle mr-1"></i>
                            Click on unit cost to edit
                        </div>
                    </div>
                    
                    <div class="border border-gray-200 rounded-xl overflow-hidden">
                        <table class="w-full">
                            <thead class="bg-gray-50">
                                <tr>
                                    <th class="px-4 py-3 text-left text-xs font-semibold text-gray-700 uppercase">Product</th>
                                    <th class="px-4 py-3 text-center text-xs font-semibold text-gray-700 uppercase">Ordered</th>
                                    <th class="px-4 py-3 text-center text-xs font-semibold text-gray-700 uppercase">Received</th>
                                    <th class="px-4 py-3 text-center text-xs font-semibold text-gray-700 uppercase">Remaining</th>
                                    <th class="px-4 py-3 text-center text-xs font-semibold text-gray-700 uppercase">Receive Qty</th>
                                    <th class="px-4 py-3 text-center text-xs font-semibold text-gray-700 uppercase">Unit Cost</th>
                                    <th class="px-4 py-3 text-right text-xs font-semibold text-gray-700 uppercase">Total</th>
                                </tr>
                            </thead>
                            <tbody class="bg-white divide-y divide-gray-200" id="receive-items-tbody">
                                ${poData.items.map((item) => {
                                    const remaining = item.quantity - (item.received_quantity || 0);
                                    // Use product_id as the unique identifier, not array index
                                    return `
                                        <tr class="hover:bg-gray-50 transition-colors" data-product-id="${item.product_id}">
                                            <td class="px-4 py-3">
                                                <div class="flex items-center space-x-3">
                                                    <div class="w-8 h-8 bg-gradient-to-br from-blue-400 to-blue-500 rounded-lg flex items-center justify-center shadow-sm">
                                                        <i class="fas fa-box text-white text-xs"></i>
                                                    </div>
                                                    <div class="min-w-0">
                                                        <div class="text-sm font-medium text-gray-900 truncate">${item.product_name}</div>
                                                        <div class="text-xs text-gray-500">${item.barcode || 'No barcode'}</div>
                                                    </div>
                                                </div>
                                            </td>
                                            <td class="px-4 py-3 text-center">
                                                <span class="text-sm font-medium text-gray-900">${item.quantity}</span>
                                            </td>
                                            <td class="px-4 py-3 text-center">
                                                <span class="text-sm text-gray-600">${item.received_quantity || 0}</span>
                                            </td>
                                            <td class="px-4 py-3 text-center">
                                                <span class="text-sm font-medium text-orange-600">${remaining}</span>
                                            </td>
                                            <td class="px-4 py-3 text-center">
                                                <input type="number" 
                                                       name="quantity_receive" 
                                                       min="0" 
                                                       max="${remaining}" 
                                                       value="${remaining}" 
                                                       class="w-20 px-2 py-1 text-center border border-gray-300 rounded-lg focus:ring-2 focus:ring-orange-500 text-sm receive-qty-input"
                                                       data-product-id="${item.product_id}">
                                            </td>
                                            <td class="px-4 py-3 text-center">
                                                <div class="relative">
                                                    <input type="number" 
                                                           name="unit_cost" 
                                                           step="0.01" 
                                                           min="0"
                                                           value="${parseFloat(item.unit_cost).toFixed(2)}" 
                                                           class="w-24 px-2 py-1 text-center border border-gray-300 rounded-lg focus:ring-2 focus:ring-orange-500 text-sm cost-input"
                                                           data-original="${item.unit_cost}"
                                                           data-product-id="${item.product_id}">
                                                    <div class="cost-change-dot hidden absolute -top-1 -right-1 w-3 h-3 bg-green-400 rounded-full animate-pulse"></div>
                                                </div>
                                                <div class="text-xs text-gray-400 mt-1">Original: ₱${parseFloat(item.unit_cost).toFixed(2)}</div>
                                            </td>
                                            <td class="px-4 py-3 text-right">
                                                <div class="text-sm font-medium text-gray-900 total-cost">₱${(remaining * parseFloat(item.unit_cost)).toFixed(2)}</div>
                                            </td>
                                            <!-- Hidden fields for this product -->
                                            <input type="hidden" name="product_id" value="${item.product_id}">
                                            <input type="hidden" name="original_unit_cost" value="${item.unit_cost}">
                                        </tr>
                                        <tr class="price-change-row hidden bg-yellow-50" data-product-id="${item.product_id}">
                                            <td colspan="7" class="px-4 py-2">
                                                <div class="flex items-center justify-between text-sm">
                                                    <div class="flex items-center text-yellow-700">
                                                        <i class="fas fa-exclamation-triangle mr-2"></i>
                                                        <span class="font-medium">Price will be updated for ${item.product_name}</span>
                                                    </div>
                                                    <div class="text-yellow-600">
                                                        <span class="old-price">₱${parseFloat(item.unit_cost).toFixed(2)}</span>
                                                        <i class="fas fa-arrow-right mx-2"></i>
                                                        <span class="new-price font-medium">₱${parseFloat(item.unit_cost).toFixed(2)}</span>
                                                    </div>
                                                </div>
                                            </td>
                                        </tr>
                                    `;
                                }).join('')}
                            </tbody>
                            <tfoot class="bg-gray-50">
                                <tr>
                                    <td colspan="6" class="px-4 py-3 text-right font-semibold text-gray-900">Grand Total:</td>
                                    <td class="px-4 py-3 text-right font-bold text-lg text-gray-900" id="grand-total">
                                        ₱${poData.items.reduce((sum, item) => {
                                            const remaining = item.quantity - (item.received_quantity || 0);
                                            return sum + (remaining * parseFloat(item.unit_cost));
                                        }, 0).toFixed(2)}
                                    </td>
                                </tr>
                            </tfoot>
                        </table>
                    </div>
                    
                    <div class="flex justify-between items-center mt-6 pt-6 border-t border-gray-200">
                        <div class="text-sm text-gray-600">
                            <span id="items-to-receive-count">${poData.items.length}</span> items ready to receive
                        </div>
                        <div class="flex gap-3">
                            <button type="button" class="close-modal px-6 py-2 border border-gray-300 rounded-lg text-gray-700 hover:bg-gray-50 transition-colors">
                                Cancel
                            </button>
                            <button type="submit" class="px-6 py-2 bg-gradient-to-r from-orange-500 to-orange-600 hover:from-orange-600 hover:to-orange-700 text-white rounded-lg font-medium shadow-lg transition-all duration-200">
                                <i class="fas fa-check mr-2"></i>
                                Receive Items
                            </button>
                        </div>
                    </div>
                    
                    <input type="hidden" name="order_id" value="${poData.order_id}">
                    <input type="hidden" name="supplier_id" value="${poData.supplier_id}">
                </form>
            </div>
        </div>
    `;
    
    document.body.appendChild(modal);
    modal.classList.remove('hidden');
    document.body.style.overflow = 'hidden';
    
    // Calculate totals and handle interactions
    function updateTotals() {
        let grandTotal = 0;
        let itemsToReceive = 0;
        
        const rows = modal.querySelectorAll('tr[data-product-id]');
        rows.forEach(row => {
            if (row.classList.contains('price-change-row')) return;
            
            const productId = row.dataset.productId;
            const qtyInput = row.querySelector('input[name="quantity_receive"]');
            const costInput = row.querySelector('input[name="unit_cost"]');
            const totalCell = row.querySelector('.total-cost');
            
            const qty = parseInt(qtyInput.value) || 0;
            const cost = parseFloat(costInput.value) || 0;
            const total = qty * cost;
            
            totalCell.textContent = `₱${total.toFixed(2)}`;
            grandTotal += total;
            
            if (qty > 0) itemsToReceive++;
        });
        
        modal.querySelector('#grand-total').textContent = `₱${grandTotal.toFixed(2)}`;
        modal.querySelector('#items-to-receive-count').textContent = itemsToReceive;
    }
    
    // Cost change detection
    modal.querySelectorAll('.cost-input').forEach(input => {
        input.addEventListener('input', function() {
            const productId = this.dataset.productId;
            const originalCost = parseFloat(this.dataset.original);
            const newCost = parseFloat(this.value) || 0;
            const changeRow = modal.querySelector(`.price-change-row[data-product-id="${productId}"]`);
            const changeDot = this.parentElement.querySelector('.cost-change-dot');
            
            if (Math.abs(originalCost - newCost) > 0.01) {
                changeRow.classList.remove('hidden');
                changeDot.classList.remove('hidden');
                changeRow.querySelector('.new-price').textContent = `₱${newCost.toFixed(2)}`;
                
                if (newCost > originalCost) {
                    changeRow.className = `price-change-row bg-green-50`;
                    changeDot.className = 'cost-change-dot absolute -top-1 -right-1 w-3 h-3 bg-green-400 rounded-full animate-pulse';
                } else {
                    changeRow.className = `price-change-row bg-red-50`;
                    changeDot.className = 'cost-change-dot absolute -top-1 -right-1 w-3 h-3 bg-red-400 rounded-full animate-pulse';
                }
                changeRow.setAttribute('data-product-id', productId);
            } else {
                changeRow.classList.add('hidden');
                changeDot.classList.add('hidden');
            }
            
            updateTotals();
        });
    });
    
    modal.querySelectorAll('.receive-qty-input').forEach(input => {
        input.addEventListener('input', updateTotals);
    });
    
    // Close modal handlers
    modal.querySelectorAll('.close-modal').forEach(btn => {
        btn.addEventListener('click', () => {
            modal.remove();
            document.body.style.overflow = 'auto';
        });
    });
    
    // Form submission with proper data structure
    modal.querySelector('#receive-items-form').addEventListener('submit', async (e) => {
        e.preventDefault();
        
        // Build receive data with proper product IDs
        const receiveData = {
            order_id: poData.order_id,
            supplier_id: poData.supplier_id,
            location_id: locationId.data.location_id,
            received_by: userDetail.user_id,
            items: []
        };
        
        // Process each product row
        const rows = modal.querySelectorAll('tr[data-product-id]');
        rows.forEach(row => {
            if (row.classList.contains('price-change-row')) return;
            
            const productId = row.dataset.productId;
            const qtyInput = row.querySelector('input[name="quantity_receive"]');
            const costInput = row.querySelector('input[name="unit_cost"]');
            const originalCostInput = row.querySelector('input[name="original_unit_cost"]');
            
            const receiveQty = parseInt(qtyInput.value) || 0;
            
            if (receiveQty > 0) {
                const originalCost = parseFloat(originalCostInput.value);
                const updatedCost = parseFloat(costInput.value);
                
                const itemData = {
                    product_id: productId,
                    quantity_receive: receiveQty,
                    unit_cost: originalCost
                };
                
                // Add updated cost if different from original
                if (Math.abs(originalCost - updatedCost) > 0.01) {
                    itemData.updated_unit_cost = updatedCost;
                }
                
                receiveData.items.push(itemData);
            }
        });
        
        if (receiveData.items.length === 0) {
            showNotification('Please specify quantities to receive', 'warning');
            return;
        }
        
        // Show confirmation if prices are being updated
        const priceUpdates = receiveData.items.filter(item => item.updated_unit_cost);
        if (priceUpdates.length > 0) {
            const confirmMessage = `You are updating prices for ${priceUpdates.length} item(s). This will create new price records. Continue?`;
            if (!confirm(confirmMessage)) {
                return;
            }
        }
        
        try {
            const submitBtn = e.target.querySelector('button[type="submit"]');
            const originalText = submitBtn.innerHTML;
            submitBtn.innerHTML = '<i class="fas fa-spinner fa-spin mr-2"></i>Receiving Items...';
            submitBtn.disabled = true;
            
            console.log("Sending receive data:", receiveData);
            
            const response = await POApiService.receivePOItems(receiveData);
            console.log("Receive response:", response);
            
            if (response.status === 'success') {
                let successMessage = `Items received successfully! Receipt: ${response.data.supplier_receipt}`;
                if (response.data.price_updates_count > 0) {
                    successMessage += ` ${response.data.price_updates_count} price(s) updated.`;
                }
                showNotification(successMessage, 'success');
                modal.remove();
                document.body.style.overflow = 'auto';
                initializePurchaseOrders();
            } else {
                showNotification('Error: ' + response.message, 'error');
                submitBtn.innerHTML = originalText;
                submitBtn.disabled = false;
            }
        } catch (error) {
            console.error('Error receiving items:', error);
            showNotification('Error receiving items: ' + error.message, 'error');
            const submitBtn = e.target.querySelector('button[type="submit"]');
            submitBtn.innerHTML = '<i class="fas fa-check mr-2"></i>Receive Items';
            submitBtn.disabled = false;
        }
    });
    
    modal.addEventListener('click', (e) => {
        if (e.target === modal) {
            modal.remove();
            document.body.style.overflow = 'auto';
        }
    });
    
    updateTotals();
}

function openMoreOptionsMenu(orderId, event) {
    // Remove existing menu if any
    const existingMenu = document.querySelector('.po-more-options-menu');
    if (existingMenu) {
        existingMenu.remove();
    }
    
    const menu = document.createElement('div');
    menu.className = 'po-more-options-menu fixed bg-white rounded-lg shadow-2xl border border-gray-200 py-2 z-50';
    menu.style.left = event.pageX + 'px';
    menu.style.top = event.pageY + 'px';
    
    menu.innerHTML = `
        <button class="w-full text-left px-4 py-2 hover:bg-gray-100 flex items-center gap-2" data-action="duplicate">
            <i class="fas fa-copy text-blue-500"></i>
            <span>Duplicate Order</span>
        </button>
        <button class="w-full text-left px-4 py-2 hover:bg-gray-100 flex items-center gap-2" data-action="cancel">
            <i class="fas fa-ban text-red-500"></i>
            <span>Cancel Order</span>
        </button>
        <button class="w-full text-left px-4 py-2 hover:bg-gray-100 flex items-center gap-2" data-action="edit">
            <i class="fas fa-edit text-yellow-500"></i>
            <span>Edit Order</span>
        </button>
    `;
    
    document.body.appendChild(menu);
    
    // Position menu to stay within viewport
    const rect = menu.getBoundingClientRect();
    if (rect.right > window.innerWidth) {
        menu.style.left = (event.pageX - rect.width) + 'px';
    }
    if (rect.bottom > window.innerHeight) {
        menu.style.top = (event.pageY - rect.height) + 'px';
    }
    
    // Handle menu actions
    menu.addEventListener('click', (e) => {
        const action = e.target.closest('button')?.dataset.action;
        if (action) {
            handleMoreAction(action, orderId);
            menu.remove();
        }
    });
    
    // Close menu when clicking outside
    setTimeout(() => {
        document.addEventListener('click', function closeMenu(e) {
            if (!menu.contains(e.target)) {
                menu.remove();
                document.removeEventListener('click', closeMenu);
            }
        });
    }, 100);
}

function handleMoreAction(action, orderId) {
    switch (action) {
        case 'duplicate':
            // Implement duplicate functionality
            showNotification('Duplicate functionality coming soon', 'info');
            break;
        case 'cancel':
            if (confirm('Are you sure you want to cancel this purchase order?')) {
                showNotification('Cancel functionality coming soon', 'info');
            }
            break;
        case 'edit':
            // Implement edit functionality
            showNotification('Edit functionality coming soon', 'info');
            break;
    }
}


// Export purchase orders
function exportPurchaseOrders() {
    const dataToExport = filteredPurchaseOrders.length > 0 ? filteredPurchaseOrders : allPurchaseOrders;
    
    if (dataToExport.length === 0) {
        showNotification('No purchase orders to export', 'error');
        return;
    }

    try {
        // Create CSV content
        const headers = ['Order ID', 'Supplier', 'Items Count', 'Received Items', 'Total Amount', 'Order Date', 'Status', 'Created By'];
        const csvContent = [
            headers.join(','),
            ...dataToExport.map(po => {
                const daysSinceOrder = Math.floor((new Date() - new Date(po.order_date)) / (1000 * 60 * 60 * 24));
                const isOverdue = daysSinceOrder > 7 && po.received_items < po.items_count;
                const status = po.received_items >= po.items_count ? 'Completed' : 
                              isOverdue ? 'Overdue' : 'Pending';
                
                return [
                    `"${po.order_id || ''}"`,
                    `"${po.supplier_name || ''}"`,
                    `"${po.items_count || 0}"`,
                    `"${po.received_items || 0}"`,
                    `"${po.total_amount || 0}"`,
                    `"${formatDate(po.order_date)}"`,
                    `"${status}"`,
                    `"${po.created_by_name || ''}"`
                ].join(',');
            })
        ].join('\n');

        // Create and download file
        const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
        const link = document.createElement('a');
        const url = URL.createObjectURL(blob);
        link.setAttribute('href', url);
        
        const filterSuffix = currentSupplierFilter || currentDateFilter ? '_filtered' : '';
        link.setAttribute('download', `purchase_orders${filterSuffix}_${new Date().toISOString().split('T')[0]}.csv`);
        link.style.visibility = 'hidden';
        document.body.appendChild(link);
        link.click();
        document.body.removeChild(link);
        
        showNotification('Purchase orders exported successfully!', 'success');
    } catch (error) {
        console.error('Error exporting purchase orders:', error);
        showNotification('Error exporting purchase orders', 'error');
    }
}

// Utility functions
function formatDate(dateString) {
    if (!dateString) return 'N/A';
    
    const date = new Date(dateString);
    return new Intl.DateTimeFormat('en-US', {
        year: 'numeric',
        month: 'short',
        day: 'numeric'
    }).format(date);
}

function formatTime(dateString) {
    if (!dateString) return '';
    
    const date = new Date(dateString);
    return new Intl.DateTimeFormat('en-US', {
        hour: '2-digit',
        minute: '2-digit'
    }).format(date);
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
      