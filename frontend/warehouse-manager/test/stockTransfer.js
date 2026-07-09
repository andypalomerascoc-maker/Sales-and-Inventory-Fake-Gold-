// transferUtils.js - Refactored to use filter instead of tabs
import StockTransferApiService from './stockTransferApiService.js';
import LoginApiService from '../../../login/js/loginApiService.js';

const TRANSFERS_PER_PAGE = 10;
let currentPage = 1;
let allIncomingTransfers = [];
let allOutgoingTransfers = [];
let currentStatusFilter = '';
let currentDirectionFilter = 'all'; // 'all', 'incoming', or 'outgoing'
let currentUserWarehouseId = null;

const elements = {
    transfersTable: document.querySelector('#transfers-table tbody'),
    searchInput: document.querySelector('#search-transfers'),
    statusFilter: document.querySelector('#status-filter'),
    directionFilter: document.querySelector('#direction-filter'),
    createTransferBtn: document.querySelector('#create-transfer-btn'),
    refreshBtn: document.querySelector('#refresh-transfers'),
    
    // Stats elements
    totalTransfers: document.querySelector('#total-transfers'),
    pendingTransfers: document.querySelector('#pending-transfers'),
    inTransitTransfers: document.querySelector('#in-transit-transfers'),
    completedTransfers: document.querySelector('#completed-transfers'),
    
    // Count elements
    incomingCount: document.querySelector('#incoming-count'),
    outgoingCount: document.querySelector('#outgoing-count')
};

function getCurrentTransfers() {
    if (currentDirectionFilter === 'incoming') {
        return allIncomingTransfers;
    } else if (currentDirectionFilter === 'outgoing') {
        return allOutgoingTransfers;
    } else {
        // Return all transfers combined
        return [...allIncomingTransfers, ...allOutgoingTransfers];
    }
}

function getStatusBadge(status) {
    const statusConfig = {
        'pending': { 
            class: 'bg-yellow-100 text-yellow-800 border-yellow-200', 
            icon: 'fas fa-clock',
            text: 'Pending' 
        },
        'approved': { 
            class: 'bg-blue-100 text-blue-800 border-blue-200', 
            icon: 'fas fa-check',
            text: 'Approved' 
        },
        'in_transit': { 
            class: 'bg-purple-100 text-purple-800 border-purple-200', 
            icon: 'fas fa-truck',
            text: 'In Transit' 
        },
        'completed': { 
            class: 'bg-green-100 text-green-800 border-green-200', 
            icon: 'fas fa-check-circle',
            text: 'Completed' 
        },
        'cancelled': { 
            class: 'bg-red-100 text-red-800 border-red-200', 
            icon: 'fas fa-times-circle',
            text: 'Cancelled' 
        }
    };
    
    return statusConfig[status] || statusConfig['pending'];
}

function formatDate(dateString) {
    if (!dateString) return 'N/A';
    return new Date(dateString).toLocaleDateString('en-US', {
        year: 'numeric',
        month: 'short',
        day: 'numeric'
    });
}

function formatDateTime(dateString) {
    if (!dateString) return 'N/A';
    return new Date(dateString).toLocaleString('en-US', {
        year: 'numeric',
        month: 'short',
        day: 'numeric',
        hour: '2-digit',
        minute: '2-digit'
    });
}

function renderTransferRow(transfer) {
    const statusInfo = getStatusBadge(transfer.status);
    const transferId = transfer.transfer_id.substring(0, 8);
    
    // Determine if this is an incoming or outgoing transfer for the current user
    const isIncoming = transfer._transfer_type === 'incoming';
    const otherWarehouseName = isIncoming ? 
        (transfer.from_warehouse_name || 'Unknown Warehouse') : 
        (transfer.to_warehouse_name || 'Unknown Warehouse');
    const otherWarehouseType = isIncoming ? 
        (transfer.from_is_main ? 'Main Warehouse' : 'Sub Warehouse') : 
        (transfer.to_is_main ? 'Main Warehouse' : 'Sub Warehouse');
    const directionIcon = isIncoming ? 'fa-arrow-down text-blue-500' : 'fa-arrow-up text-purple-500';
    const directionText = isIncoming ? 'From' : 'To';
    const directionLabel = isIncoming ? 'Incoming' : 'Outgoing';
    
    return `
        <tr class="group bg-white border-b border-gray-100 transition-all duration-300 hover:shadow-lg hover:shadow-emerald-100 hover:border-emerald-200 hover:bg-emerald-50/30">
            <!-- Direction Column -->
            <td class="px-3 sm:px-4 lg:px-8 py-4 sm:py-6">
                <div class="flex items-center space-x-2">
                    <i class="fas ${directionIcon} text-sm sm:text-base"></i>
                    <div class="min-w-0 flex-1">
                        <div class="text-xs sm:text-sm font-semibold text-gray-900">
                            <span class="inline-flex items-center px-2 py-1 rounded-full text-xs font-medium ${isIncoming ? 'bg-blue-100 text-blue-800' : 'bg-purple-100 text-purple-800'}">
                                ${directionLabel}
                            </span>
                        </div>
                        <div class="text-xs text-gray-500 truncate mt-1">${directionText}: ${otherWarehouseType}</div>
                    </div>
                </div>
            </td>
            
            <!-- Location Column -->
            <td class="px-3 sm:px-4 lg:px-8 py-4 sm:py-6">
                <div class="text-xs sm:text-sm font-semibold text-gray-900 truncate" title="${otherWarehouseName}">
                    ${otherWarehouseName.substring(0, 20)}${otherWarehouseName.length > 20 ? '...' : ''}
                </div>
            </td>
            
            <!-- Items Summary Column -->
            <td class="px-3 sm:px-4 lg:px-8 py-4 sm:py-6">
                <div class="text-xs sm:text-sm">
                    <div class="font-semibold text-gray-900">${transfer.total_items || 0} item(s)</div>
                    <div class="text-xs text-gray-500">Qty: ${transfer.total_quantity || 0}</div>
                </div>
            </td>
            
            <!-- Transfer Date Column - Hidden on mobile -->
            <td class="hidden sm:table-cell px-4 lg:px-8 py-4 sm:py-6">
                <div class="text-xs sm:text-sm">
                    <div class="font-semibold text-gray-900">Requested</div>
                    <div class="text-xs text-gray-600">${formatDate(transfer.requested_date)}</div>
                    ${transfer.dispatched_date ? `
                        <div class="font-semibold text-gray-900 mt-1">Dispatched</div>
                        <div class="text-xs text-gray-600">${formatDate(transfer.dispatched_date)}</div>
                    ` : ''}
                    ${transfer.received_date ? `
                        <div class="font-semibold text-gray-900 mt-1">Received</div>
                        <div class="text-xs text-gray-600">${formatDate(transfer.received_date)}</div>
                    ` : ''}
                </div>
            </td>
            
            <!-- Status Column -->
            <td class="px-3 sm:px-4 lg:px-8 py-4 sm:py-6">
                <span class="inline-flex items-center px-2 sm:px-3 py-1 rounded-full text-xs font-semibold ${statusInfo.class} shadow-sm">
                    <i class="${statusInfo.icon} mr-1 sm:mr-2 text-xs"></i>
                    <span class="hidden sm:inline">${statusInfo.text}</span>
                    <span class="sm:hidden">${statusInfo.text.substring(0, 3)}</span>
                </span>
            </td>
            
            <!-- Created By Column - Hidden on mobile -->
            <td class="hidden md:table-cell px-4 lg:px-8 py-4 sm:py-6">
                <div class="text-xs sm:text-sm font-semibold text-gray-900 truncate max-w-[120px]" title="${transfer.created_by_name || 'Unknown'}">${transfer.created_by_name || 'Unknown'}</div>
            </td>
            
            <!-- Created At Column - Hidden on mobile -->
            <td class="hidden lg:table-cell px-8 py-6">
                <div class="text-sm text-gray-600">
                    ${formatDateTime(transfer.created_at)}
                </div>
            </td>
            
            <!-- Actions Column -->
            <td class="px-3 sm:px-4 lg:px-8 py-4 sm:py-6">
                <div class="flex items-center space-x-1 sm:space-x-2 opacity-60 group-hover:opacity-100 transition-opacity duration-300">
                    <!-- View Button -->
                    <button class="view-btn w-7 h-7 sm:w-8 sm:h-8 bg-blue-500 hover:bg-blue-600 text-white rounded-lg flex items-center justify-center shadow-sm hover:shadow-md transition-all duration-200 hover:scale-105" 
                            data-id="${transfer.transfer_id}" 
                            title="View Details">
                        <i class="fas fa-eye text-xs"></i>
                    </button>
                    
                    ${getActionButtons(transfer)}
                </div>
            </td>
        </tr>
    `;
}

function getActionButtons(transfer) {
    const buttonClass = "w-7 h-7 sm:w-8 sm:h-8 text-white rounded-lg flex items-center justify-center shadow-sm hover:shadow-md transition-all duration-200 hover:scale-105";
    const isIncoming = transfer._transfer_type === 'incoming';
    
    if (isIncoming) {
        // For incoming transfers - destination warehouse perspective
        if (transfer.status === 'in_transit') {
            return `
                <!-- Receive Button -->
                <button class="receive-btn ${buttonClass} bg-green-500 hover:bg-green-600" 
                        data-id="${transfer.transfer_id}" 
                        title="Receive Transfer">
                    <i class="fas fa-inbox text-xs"></i>
                </button>
            `;
        }
        return ''; // No actions for other statuses in incoming view
    } else {
        // For outgoing transfers - source warehouse perspective
        if (transfer.status === 'pending') {
            return `
                <!-- Approve Button -->
                <button class="approve-btn ${buttonClass} bg-green-500 hover:bg-green-600" 
                        data-id="${transfer.transfer_id}" 
                        title="Approve Transfer">
                    <i class="fas fa-check text-xs"></i>
                </button>
                
                <!-- Cancel Button -->
                <button class="cancel-btn ${buttonClass} bg-red-500 hover:bg-red-600" 
                        data-id="${transfer.transfer_id}" 
                        title="Cancel Transfer">
                    <i class="fas fa-times text-xs"></i>
                </button>
            `;
        } else if (transfer.status === 'approved') {
            return `
                <!-- Dispatch Button -->
                <button class="dispatch-btn ${buttonClass} bg-purple-500 hover:bg-purple-600" 
                        data-id="${transfer.transfer_id}" 
                        title="Dispatch Transfer">
                    <i class="fas fa-shipping-fast text-xs"></i>
                </button>
            `;
        }
        return '';
    }
}

function applyFilters(transfers) {
    let filtered = [...transfers];
    
    // Apply search filter
    const searchTerm = elements.searchInput?.value.toLowerCase().trim();
    if (searchTerm) {
        filtered = filtered.filter(transfer => {
            const isIncoming = transfer._transfer_type === 'incoming';
            const locationName = isIncoming ? 
                (transfer.from_warehouse_name || '') : 
                (transfer.to_warehouse_name || '');
            
            return transfer.transfer_id.toLowerCase().includes(searchTerm) ||
                   locationName.toLowerCase().includes(searchTerm) ||
                   (transfer.created_by_name || '').toLowerCase().includes(searchTerm);
        });
    }
    
    // Apply status filter
    if (currentStatusFilter) {
        filtered = filtered.filter(transfer => transfer.status === currentStatusFilter);
    }
    
    return filtered;
}

function updateStats(incomingTransfers, outgoingTransfers) {
    // Update count displays
    if (elements.incomingCount) elements.incomingCount.textContent = incomingTransfers.length;
    if (elements.outgoingCount) elements.outgoingCount.textContent = outgoingTransfers.length;
    
    // Update main stats based on current filter
    const currentTransfers = getCurrentTransfers();
    const stats = {
        total: currentTransfers.length,
        pending: currentTransfers.filter(t => t.status === 'pending').length,
        approved: currentTransfers.filter(t => t.status === 'approved').length,
        inTransit: currentTransfers.filter(t => t.status === 'in_transit').length,
        completed: currentTransfers.filter(t => t.status === 'completed').length,
        cancelled: currentTransfers.filter(t => t.status === 'cancelled').length
    };
    
    animateCounter(elements.totalTransfers, stats.total);
    animateCounter(elements.pendingTransfers, stats.pending);
    animateCounter(elements.inTransitTransfers, stats.inTransit);
    animateCounter(elements.completedTransfers, stats.completed);
}

function animateCounter(element, targetValue) {
    if (!element) return;
    
    const currentValue = parseInt(element.textContent) || 0;
    
    if (currentValue === targetValue) {
        element.textContent = targetValue;
        return;
    }
    
    const increment = targetValue > currentValue ? 1 : -1;
    const duration = 800;
    const steps = Math.abs(targetValue - currentValue);
    const stepDuration = steps > 0 ? Math.min(duration / steps, 100) : 0;
    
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

function renderTransfers() {
    const currentTransfers = getCurrentTransfers();
    
    // Apply filters
    const filteredTransfers = applyFilters(currentTransfers);
    
    // Paginate
    const startIndex = (currentPage - 1) * TRANSFERS_PER_PAGE;
    const endIndex = startIndex + TRANSFERS_PER_PAGE;
    const transfersToDisplay = filteredTransfers.slice(startIndex, endIndex);
    
    if (!elements.transfersTable) {
        console.error('Transfers table not found');
        return;
    }
    
    elements.transfersTable.innerHTML = '';
    
    if (transfersToDisplay.length === 0) {
        const directionText = currentDirectionFilter === 'all' ? 'transfers' : 
                            currentDirectionFilter === 'incoming' ? 'incoming transfers' : 'outgoing transfers';
        
        elements.transfersTable.innerHTML = `
            <tr>
                <td colspan="8" class="px-4 lg:px-8 py-12 sm:py-20">
                    <div class="flex flex-col items-center justify-center text-center max-w-md mx-auto">
                        <div class="relative mb-6 sm:mb-8">
                            <div class="w-16 h-16 sm:w-24 sm:h-24 bg-gradient-to-br from-gray-100 to-gray-200 rounded-full flex items-center justify-center shadow-lg">
                                <i class="fas fa-exchange-alt text-2xl sm:text-4xl text-gray-400"></i>
                            </div>
                            <div class="absolute -top-1 -right-1 sm:-top-2 sm:-right-2 w-6 h-6 sm:w-8 sm:h-8 bg-emerald-500 rounded-full flex items-center justify-center shadow-md">
                                <i class="fas fa-plus text-white text-xs sm:text-sm"></i>
                            </div>
                        </div>
                        
                        <h3 class="text-lg sm:text-xl font-bold text-gray-900 mb-2 sm:mb-3">
                            No ${directionText} Found
                        </h3>
                        <p class="text-sm sm:text-base text-gray-500 mb-4 sm:mb-6 max-w-sm leading-relaxed">
                            ${elements.searchInput?.value || currentStatusFilter ? 
                                `Your search didn't match any ${directionText}. Try different keywords or clear filters.` :
                                `No ${directionText} are available at the moment.`
                            }
                        </p>
                        
                        <div class="flex flex-col sm:flex-row items-center gap-3">
                            ${elements.searchInput?.value || currentStatusFilter ? `
                                <button id="clear-filters-btn" class="px-3 sm:px-4 py-2 bg-gray-100 hover:bg-gray-200 text-gray-700 rounded-lg font-medium transition-all duration-200 hover:scale-105 flex items-center space-x-2 text-sm">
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
            if (elements.statusFilter) elements.statusFilter.value = '';
            if (elements.directionFilter) elements.directionFilter.value = 'all';
            currentStatusFilter = '';
            currentDirectionFilter = 'all';
            initializeTransfers();
        });
        
        updatePaginationUI(0);
        return;
    }
    
    transfersToDisplay.forEach(transfer => {
        elements.transfersTable.innerHTML += renderTransferRow(transfer);
    });
    
    updatePaginationUI(filteredTransfers.length);
}

export function setTransfers(incomingTransfers, outgoingTransfers) {
    allIncomingTransfers = incomingTransfers || [];
    allOutgoingTransfers = outgoingTransfers || [];
    
    renderTransfers();
    updateStats(allIncomingTransfers, allOutgoingTransfers);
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
    
    const directionText = currentDirectionFilter === 'all' ? 'transfers' : 
                        currentDirectionFilter + ' transfers';
    
    paginationContainer.innerHTML = `
        <div class="bg-white border-t border-gray-200 px-3 sm:px-4 py-3 sm:px-6 rounded-b-2xl">
            <div class="flex flex-col sm:flex-row items-center justify-between gap-3 sm:gap-0">
                <div class="flex items-center order-2 sm:order-1">
                    <p class="text-xs sm:text-sm text-gray-700 text-center sm:text-left">
                        Showing <span class="font-medium">${((currentPage - 1) * TRANSFERS_PER_PAGE) + 1}</span> to 
                        <span class="font-medium">${Math.min(currentPage * TRANSFERS_PER_PAGE, totalTransfers)}</span> of 
                        <span class="font-medium">${totalTransfers}</span> ${directionText}
                    </p>
                </div>
                <div class="flex items-center space-x-1 sm:space-x-2 order-1 sm:order-2">
                    <button class="page-prev ${currentPage === 1 ? 'opacity-50 cursor-not-allowed' : 'hover:bg-gray-100'} w-8 h-8 sm:w-10 sm:h-10 flex items-center justify-center rounded-lg transition-all duration-200 text-gray-600 hover:text-emerald-600" ${currentPage === 1 ? 'disabled' : ''}>
                        <i class="fas fa-chevron-left text-xs sm:text-sm"></i>
                    </button>
                    
                    <div class="flex items-center space-x-1">
                        ${pages.map(page => {
                            if (page === '...') {
                                return `<span class="px-2 sm:px-3 py-1 text-gray-400 text-xs sm:text-sm">...</span>`;
                            }
                            
                            const isActive = currentPage === page;
                            return `
                                <button class="page-btn ${isActive ? 
                                    'bg-gradient-to-r from-emerald-500 to-emerald-600 text-white shadow-lg shadow-emerald-500/25' : 
                                    'text-gray-600 hover:bg-gray-100 hover:text-emerald-600'
                                } w-8 h-8 sm:w-10 sm:h-10 flex items-center justify-center rounded-lg font-medium text-xs sm:text-sm transition-all duration-200" 
                                data-page="${page}">
                                    ${page}
                                </button>
                            `;
                        }).join('')}
                    </div>
                    
                    <button class="page-next ${currentPage === totalPages ? 'opacity-50 cursor-not-allowed' : 'hover:bg-gray-100'} w-8 h-8 sm:w-10 sm:h-10 flex items-center justify-center rounded-lg transition-all duration-200 text-gray-600 hover:text-emerald-600" ${currentPage === totalPages ? 'disabled' : ''}>
                        <i class="fas fa-chevron-right text-xs sm:text-sm"></i>
                    </button>
                </div>
            </div>
        </div>
    `;
}

export async function initializeTransfers() {
    try {
        console.log('Initializing stock transfers...');
        
        // Show loading state
        showNotification('Loading transfers...', 'info');
        
        // Get user warehouse ID from current user data
        const currentUserData = LoginApiService.getCurrentUser();
        currentUserWarehouseId = currentUserData?.warehouse_id;
        
        if (!currentUserWarehouseId) {
            showNotification('Unable to determine user warehouse', 'error');
            return;
        }
        
        // Load transfers for the user's warehouse
        const response = await StockTransferApiService.getAllTransfersForWarehouse(currentUserWarehouseId);
        
        console.log('All transfers loaded:', response);
        
        if (response.status === 'success') {
            currentPage = 1;
            
            // Separate incoming and outgoing transfers
            const allTransfers = response.data.transfers || [];
            const incomingTransfers = allTransfers.filter(t => t._transfer_type === 'incoming');
            const outgoingTransfers = allTransfers.filter(t => t._transfer_type === 'outgoing');
            
            setTransfers(incomingTransfers, outgoingTransfers);
            
            showNotification('Transfers loaded successfully', 'success');
        } else {
            console.error('Error loading transfers:', response.message);
            showNotification('Error loading transfers: ' + response.message, 'error');
        }
    } catch (error) {
        console.error('Error initializing transfers:', error);
        showNotification('Error loading transfers', 'error');
    }
}

async function searchTransfers(searchTerm) {
    try {
        if (searchTerm.trim() === '') {
            renderTransfers();
            return;
        }
        
        currentPage = 1;
        renderTransfers();
    } catch (error) {
        console.error('Error searching transfers:', error);
        showNotification('Error searching transfers', 'error');
    }
}

export async function updateTransferStatus(transferId, status, itemsData = null) {
    try {
        const statusMessages = {
            'approved': 'approve this transfer', 
            'cancelled': 'cancel this transfer',
            'in_transit': 'dispatch this transfer',
            'completed': 'mark transfer as received'
        };
        
        const actionMessage = statusMessages[status] || `update status to ${status}`;
        
        // Show confirmation modal
        const userConfirmed = await showConfirmationModal(
            `Are you sure you want to ${actionMessage}?`,
            getStatusModalConfig(status)
        );
        
        if (!userConfirmed) return;
        
        showNotification('Updating transfer status...', 'info');
        
        let response;
        
        if (status === 'approved') {
            response = await StockTransferApiService.approveTransfer({
                transfer_id: transferId,
                approved_by: LoginApiService.getCurrentUser()?.user_id || 'system'
            });
        } else if (status === 'cancelled') {
            response = await StockTransferApiService.cancelTransfer(transferId);
        } else if (status === 'in_transit') {
            response = await StockTransferApiService.dispatchTransfer({
                transfer_id: transferId,
                dispatched_by: LoginApiService.getCurrentUser()?.user_id || 'system'
            });
        } else if (status === 'completed') {
            response = await StockTransferApiService.receiveTransfer({
                transfer_id: transferId,
                received_by: LoginApiService.getCurrentUser()?.user_id || 'system',
                received_items: itemsData
            });
        }
        
        if (response?.status === 'success') {
            const successMessages = {
                'approved': 'Transfer approved successfully',
                'cancelled': 'Transfer cancelled successfully', 
                'in_transit': 'Transfer dispatched successfully',
                'completed': 'Transfer received successfully'
            };
            
            showNotification(successMessages[status] || `Transfer ${status} successfully!`, 'success');
            initializeTransfers(); // Reload data
        } else {
            showNotification('Error updating transfer status: ' + (response?.message || 'Unknown error'), 'error');
        }
    } catch (error) {
        console.error('Error updating transfer status:', error);
        showNotification('Error updating transfer status', 'error');
    }
}

// Helper function to get modal configuration based on status
function getStatusModalConfig(status) {
    const configs = {
        'approved': {
            icon: 'fa-check-circle',
            iconColor: 'text-emerald-500',
            headerBg: 'bg-emerald-500',
            confirmText: 'Approve Transfer',
            confirmButton: 'bg-emerald-500 hover:bg-emerald-600'
        },
        'cancelled': {
            icon: 'fa-times-circle',
            iconColor: 'text-red-500',
            headerBg: 'bg-red-500',
            confirmText: 'Cancel Transfer',
            confirmButton: 'bg-red-500 hover:bg-red-600'
        },
        'in_transit': {
            icon: 'fa-truck',
            iconColor: 'text-purple-500',
            headerBg: 'bg-purple-500',
            confirmText: 'Dispatch Transfer',
            confirmButton: 'bg-purple-500 hover:bg-purple-600'
        },
        'completed': {
            icon: 'fa-check-double',
            iconColor: 'text-blue-500',
            headerBg: 'bg-blue-500',
            confirmText: 'Confirm Receipt',
            confirmButton: 'bg-blue-500 hover:bg-blue-600'
        }
    };
    
    return configs[status] || {
        icon: 'fa-question-circle',
        iconColor: 'text-gray-500',
        headerBg: 'bg-gray-500',
        confirmText: 'Confirm',
        confirmButton: 'bg-gray-500 hover:bg-gray-600'
    };
}

// Modern confirmation modal function
function showConfirmationModal(message, config = {}) {
    return new Promise((resolve) => {
        // Default configuration
        const {
            icon = 'fa-question-circle',
            iconColor = 'text-gray-500',
            headerBg = 'bg-gray-500',
            title = 'Please Confirm',
            confirmText = 'Confirm',
            cancelText = 'Cancel',
            confirmButton = 'bg-gray-500 hover:bg-gray-600'
        } = config;
        
        const modalHTML = `
            <div class="fixed inset-0 bg-black/70 backdrop-blur-md flex items-center justify-center z-50 p-4 animate-in fade-in-0 duration-300">
                <div class="relative bg-white/95 backdrop-blur-xl rounded-3xl w-full max-w-md overflow-hidden shadow-2xl shadow-black/20 border border-white/20 animate-in zoom-in-95 slide-in-from-bottom-4 duration-500">
                    <!-- Modal Header -->
                    <div class="relative ${headerBg} px-6 py-5">
                        <div class="absolute inset-0 bg-[url('data:image/svg+xml,%3Csvg width="60" height="60" viewBox="0 0 60 60" xmlns="http://www.w3.org/2000/svg"%3E%3Cg fill="none" fill-rule="evenodd"%3E%3Cg fill="%23ffffff" fill-opacity="0.1"%3E%3Ccircle cx="7" cy="7" r="7"/%3E%3C/g%3E%3C/g%3E%3C/svg%3E')] opacity-30"></div>
                        
                        <div class="relative flex justify-center items-center">
                            <div class="w-12 h-12 bg-white/20 backdrop-blur-sm rounded-2xl flex items-center justify-center">
                                <i class="fas ${icon} ${iconColor} text-xl"></i>
                            </div>
                        </div>
                    </div>
                    
                    <!-- Modal Content -->
                    <div class="p-6 bg-white/80 backdrop-blur-sm">
                        <h3 class="text-xl font-bold text-center text-gray-800 mb-2">${title}</h3>
                        <p class="text-gray-600 text-center">${message}</p>
                    </div>
                    
                    <!-- Modal Footer -->
                    <div class="flex justify-center gap-4 p-6 bg-gray-50/80 border-t border-gray-200">
                        <button class="cancel-btn px-6 py-2.5 bg-gray-200 hover:bg-gray-300 text-gray-700 font-medium rounded-xl transition-all duration-200 hover:scale-[1.02]">
                            ${cancelText}
                        </button>
                        <button class="confirm-btn px-6 py-2.5 ${confirmButton} text-white font-medium rounded-xl transition-all duration-200 hover:scale-[1.02]">
                            ${confirmText}
                        </button>
                    </div>
                </div>
            </div>
        `;
        
        // Create and add modal to DOM
        const modalContainer = document.createElement('div');
        modalContainer.innerHTML = modalHTML;
        document.body.appendChild(modalContainer);
        
        // Get buttons
        const confirmBtn = modalContainer.querySelector('.confirm-btn');
        const cancelBtn = modalContainer.querySelector('.cancel-btn');
        
        // Set up event listeners
        const cleanUp = () => {
            document.body.removeChild(modalContainer);
            confirmBtn.removeEventListener('click', confirmHandler);
            cancelBtn.removeEventListener('click', cancelHandler);
        };
        
        const confirmHandler = () => {
            cleanUp();
            resolve(true);
        };
        
        const cancelHandler = () => {
            cleanUp();
            resolve(false);
        };
        
        confirmBtn.addEventListener('click', confirmHandler);
        cancelBtn.addEventListener('click', cancelHandler);
        
        // Also close modal when clicking outside
        modalContainer.addEventListener('click', (e) => {
            if (e.target === modalContainer) {
                cancelHandler();
            }
        });
        
        // Add keyboard support (ESC to cancel, Enter to confirm)
        const keyHandler = (e) => {
            if (e.key === 'Escape') {
                cancelHandler();
                document.removeEventListener('keydown', keyHandler);
            } else if (e.key === 'Enter') {
                confirmHandler();
                document.removeEventListener('keydown', keyHandler);
            }
        };
        
        document.addEventListener('keydown', keyHandler);
        
        // Focus the confirm button for accessibility
        setTimeout(() => confirmBtn.focus(), 100);
    });
}

export function showReceiveModal(transfer) {
    // Create modal HTML for receiving items
    const modalHTML = `
        <div class="fixed inset-0 bg-black/70 backdrop-blur-md flex items-center justify-center z-50 p-4 animate-in fade-in-0 duration-300">
            <div class="relative bg-white/95 backdrop-blur-xl rounded-3xl w-full max-w-3xl max-h-[95vh] overflow-hidden shadow-2xl shadow-black/20 border border-white/20 animate-in zoom-in-95 slide-in-from-bottom-4 duration-500">
                <!-- Modal Header -->
                <div class="relative bg-gradient-to-r from-emerald-500 via-emerald-600 to-teal-600 px-8 py-6">
                    <!-- Background Pattern -->
                    <div class="absolute inset-0 bg-[url('data:image/svg+xml,%3Csvg width="60" height="60" viewBox="0 0 60 60" xmlns="http://www.w3.org/2000/svg"%3E%3Cg fill="none" fill-rule="evenodd"%3E%3Cg fill="%23ffffff" fill-opacity="0.1"%3E%3Ccircle cx="7" cy="7" r="7"/%3E%3C/g%3E%3C/g%3E%3C/svg%3E')] opacity-30"></div>
                    
                    <div class="relative flex justify-between items-center">
                        <div class="flex items-center gap-4">
                            <div class="w-12 h-12 bg-white/20 backdrop-blur-sm rounded-2xl flex items-center justify-center">
                                <i class="fas fa-truck-loading text-white text-xl"></i>
                            </div>
                            <div>
                                <h3 class="text-2xl font-bold text-white mb-1">Receive Transfer</h3>
                                <p class="text-emerald-100 text-sm">ID: ${transfer.transfer_id.substring(0, 8)}</p>
                            </div>
                        </div>
                        <button class="modal-close w-10 h-10 bg-white/20 hover:bg-white/30 backdrop-blur-sm rounded-xl flex items-center justify-center text-white hover:text-white transition-all duration-200 hover:scale-105">
                            <i class="fas fa-times text-lg"></i>
                        </button>
                    </div>
                </div>
                
                <!-- Modal Content -->
                <div class="overflow-y-auto max-h-[calc(95vh-180px)] bg-slate-50/50">
                    <div class="p-8">
                        <!-- Transfer Summary -->
                        <div class="mb-8 bg-white/80 backdrop-blur-sm rounded-2xl p-6 border border-white/50 shadow-lg">
                            <h4 class="text-lg font-semibold text-slate-800 mb-4 flex items-center gap-2">
                                <i class="fas fa-clipboard-list text-emerald-500"></i>
                                Transfer Summary
                            </h4>
                            <div class="grid grid-cols-1 md:grid-cols-2 gap-4">
                                <div class="flex flex-col">
                                    <span class="text-sm text-slate-500">From Warehouse</span>
                                    <span class="font-medium text-slate-800">${transfer.from_warehouse_name}</span>
                                </div>
                                <div class="flex flex-col">
                                    <span class="text-sm text-slate-500">Requested Date</span>
                                    <span class="font-medium text-slate-800">${formatDate(transfer.requested_date)}</span>
                                </div>
                                <div class="flex flex-col">
                                    <span class="text-sm text-slate-500">Status</span>
                                    <span class="font-medium">
                                        <span class="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium bg-blue-100 text-blue-800">
                                            ${transfer.status.replace('_', ' ').toUpperCase()}
                                        </span>
                                    </span>
                                </div>
                                <div class="flex flex-col">
                                    <span class="text-sm text-slate-500">Total Items</span>
                                    <span class="font-medium text-slate-800">${transfer.items?.length || 0} items</span>
                                </div>
                            </div>
                        </div>
                        
                        <!-- Items Form -->
                        <form id="receiveForm">
                            <h4 class="text-lg font-semibold text-slate-800 mb-4 flex items-center gap-2">
                                <i class="fas fa-boxes text-emerald-500"></i>
                                Received Quantities
                            </h4>
                            
                            <div class="space-y-4">
                                ${(transfer.items || []).map((item, index) => `
                                    <div class="bg-white/80 backdrop-blur-sm rounded-2xl p-5 border border-white/50 shadow-sm transition-all duration-200 hover:shadow-md">
                                        <div class="flex flex-col md:flex-row md:items-center justify-between gap-4">
                                            <div class="flex-1">
                                                <h5 class="font-semibold text-slate-800 mb-1">${item.product_name || 'Unknown Product'}</h5>
                                                <div class="flex flex-wrap gap-4 text-sm text-slate-500">
                                                    <span>Requested: <strong class="text-slate-700">${item.quantity || 0}</strong></span>
                                                </div>
                                            </div>
                                            <div class="flex-shrink-0">
                                                <div class="relative">
                                                    <input 
                                                        type="number" 
                                                        name="quantity_received_${item.transfer_item_id || index}"
                                                        data-item-id="${item.transfer_item_id || index}"
                                                        min="0" 
                                                        max="${item.quantity || 0}"
                                                        value="${item.quantity || 0}"
                                                        class="w-28 px-4 py-2.5 bg-white border border-slate-300 rounded-xl focus:ring-4 focus:ring-emerald-500/20 focus:border-emerald-500 transition-all duration-200 text-center font-medium text-slate-800"
                                                        required
                                                    >
                                                </div>
                                            </div>
                                        </div>
                                    </div>
                                `).join('')}
                            </div>
                        </form>
                    </div>
                </div>
                
                <!-- Modal Footer -->
                <div class="border-t border-slate-200 bg-white/80 backdrop-blur-sm px-8 py-6">
                    <div class="flex items-center justify-between">
                        <div class="flex items-center text-sm text-slate-500">
                            <i class="fas fa-info-circle text-xs text-blue-400 mr-1"></i>
                            Enter received quantities for all items
                        </div>
                        
                        <div class="flex items-center gap-3">
                            <button type="button" class="modal-close px-6 py-3 bg-slate-200 hover:bg-slate-300 text-slate-700 font-semibold rounded-xl transition-all duration-200 hover:scale-[1.02]">
                                <i class="fas fa-times mr-2"></i>Cancel
                            </button>
                            <button type="button" onclick="submitReceive()" class="px-8 py-3 bg-gradient-to-r from-emerald-500 to-emerald-600 hover:from-emerald-600 hover:to-emerald-700 text-white font-bold rounded-xl shadow-lg shadow-emerald-500/25 hover:shadow-emerald-500/40 transition-all duration-300 hover:scale-[1.02]">
                                <i class="fas fa-check-circle mr-2"></i>Confirm Receipt
                            </button>
                        </div>
                    </div>
                </div>
            </div>
        </div>
    `;
    
    // Add modal to DOM
    const modalContainer = document.createElement('div');
    modalContainer.innerHTML = modalHTML;
    document.body.appendChild(modalContainer);
    
    // Add event listeners for close buttons
    modalContainer.querySelectorAll('.modal-close').forEach(btn => {
        btn.addEventListener('click', () => {
            document.body.removeChild(modalContainer);
            document.body.style.overflow = 'auto';
        });
    });
    
    // Global functions for the modal
    window.closeModal = function() {
        document.body.removeChild(modalContainer);
        document.body.style.overflow = 'auto';
    };
    
    window.submitReceive = function() {
        const form = document.getElementById('receiveForm');
        const items = [];
        
        // Collect all the received quantities
        const inputs = form.querySelectorAll('input[type="number"]');
        let hasValidInput = false;
        
        inputs.forEach(input => {
            const quantity = parseInt(input.value) || 0;
            const maxQuantity = parseInt(input.getAttribute('max')) || 0;
            
            if (quantity > maxQuantity) {
                input.classList.add('border-red-500', 'ring-2', 'ring-red-200');
                showNotification(`Cannot receive more than ${maxQuantity} for this item`, 'error');
                return;
            }
            
            if (quantity > 0) {
                items.push({
                    product_id: input.dataset.itemId,
                    received_quantity: quantity
                });
                hasValidInput = true;
            }
            
            input.classList.remove('border-red-500', 'ring-2', 'ring-red-200');
        });
        
        if (!hasValidInput) {
            showNotification('Please enter quantities for at least one item', 'error');
            return;
        }
        
        // Close modal
        closeModal();
        
        // Call the API
        updateTransferStatus(transfer.transfer_id, 'completed', items);
    };
    
    document.body.style.overflow = 'hidden';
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

    // Direction filter
    if (elements.directionFilter) {
        elements.directionFilter.addEventListener('change', (e) => {
            currentDirectionFilter = e.target.value;
            currentPage = 1;
            renderTransfers();
            updateStats(allIncomingTransfers, allOutgoingTransfers);
        });
    }

    // Status filter
    if (elements.statusFilter) {
        elements.statusFilter.addEventListener('change', (e) => {
            currentStatusFilter = e.target.value;
            currentPage = 1;
            renderTransfers();
        });
    }

    // Refresh button
    if (elements.refreshBtn) {
        elements.refreshBtn.addEventListener('click', initializeTransfers);
    }

    // Table event delegation
    if (elements.transfersTable) {
        elements.transfersTable.addEventListener('click', (e) => {
            const viewBtn = e.target.closest('.view-btn');
            const approveBtn = e.target.closest('.approve-btn');
            const cancelBtn = e.target.closest('.cancel-btn');
            const dispatchBtn = e.target.closest('.dispatch-btn');
            const receiveBtn = e.target.closest('.receive-btn');
            
            if (approveBtn) {
                e.preventDefault();
                const transferId = approveBtn.dataset.id;
                updateTransferStatus(transferId, 'approved');
            }
            
            if (cancelBtn) {
                e.preventDefault();
                const transferId = cancelBtn.dataset.id;
                updateTransferStatus(transferId, 'cancelled');
            }
            
            if (dispatchBtn) {
                e.preventDefault();
                const transferId = dispatchBtn.dataset.id;
                updateTransferStatus(transferId, 'in_transit');
            }
            
            if (receiveBtn) {
                e.preventDefault();
                const transferId = receiveBtn.dataset.id;
                document.body.style.overflow = 'hidden'
                
                // Get transfer details first
                StockTransferApiService.getTransferDetails(transferId)
                .then(response => {
                    console.log('Fetch the transaction details: ', response);
                    
                    if (response.status === 'success') {
                        showReceiveModal(response.data);
                    } else {
                        showNotification('Error loading transfer details: ' + response.message, 'error');
                    }
                })
                .catch(error => {
                    console.error('Error loading transfer details:', error);
                    showNotification('Error loading transfer details', 'error');
                });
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
                renderTransfers();
                // Smooth scroll to top of table
                document.querySelector('#transfers-table')?.scrollIntoView({ 
                    behavior: 'smooth', 
                    block: 'start' 
                });
            }
        }
        
        if (prevBtn && !prevBtn.disabled && currentPage > 1) {
            currentPage--;
            renderTransfers();
            document.querySelector('#transfers-table')?.scrollIntoView({ 
                behavior: 'smooth', 
                block: 'start' 
            });
        }
        
        if (nextBtn && !nextBtn.disabled) {
            const currentTransfers = getCurrentTransfers();
            const filteredTransfers = applyFilters(currentTransfers);
            const totalPages = Math.ceil(filteredTransfers.length / TRANSFERS_PER_PAGE);
            
            if (currentPage < totalPages) {
                currentPage++;
                renderTransfers();
                document.querySelector('#transfers-table')?.scrollIntoView({ 
                    behavior: 'smooth', 
                    block: 'start' 
                });
            }
        }
    });

    // Window resize handler for responsive adjustments
    window.addEventListener('resize', () => {
        // Re-render transfers on resize to adjust responsive elements
        renderTransfers();
    });
}

export function showNotification(message, type = 'info') {
    // Remove existing notifications
    document.querySelectorAll('.notification-toast').forEach(el => el.remove());
    
    const notification = document.createElement('div');
    notification.className = `notification-toast fixed top-4 right-4 z-50 transform translate-x-full transition-all duration-300 max-w-sm ${
        type === 'success' ? 'bg-emerald-500 text-white' :
        type === 'error' ? 'bg-red-500 text-white' :
        'bg-blue-500 text-white'
    } px-4 sm:px-6 py-3 sm:py-4 rounded-xl sm:rounded-2xl shadow-2xl border border-white/20`;
    
    notification.innerHTML = `
        <div class="flex items-center gap-2 sm:gap-3">
            <i class="fas ${type === 'success' ? 'fa-check-circle' : type === 'error' ? 'fa-exclamation-circle' : 'fa-info-circle'} flex-shrink-0"></i>
            <span class="font-medium text-sm sm:text-base">${message}</span>
            <button class="notification-close ml-2 hover:opacity-70 transition-opacity">
                <i class="fas fa-times text-sm"></i>
            </button>
        </div>
    `;
    
    document.body.appendChild(notification);
    
    // Show notification
    setTimeout(() => {
        notification.style.transform = 'translateX(0)';
    }, 100);
    
    // Add close button functionality
    notification.querySelector('.notification-close')?.addEventListener('click', () => {
        hideNotification(notification);
    });
    
    // Auto hide after 4 seconds for info/success, 6 seconds for errors
    const hideDelay = type === 'error' ? 6000 : 4000;
    setTimeout(() => {
        hideNotification(notification);
    }, hideDelay);
}

function hideNotification(notification) {
    if (notification && notification.parentNode) {
        notification.style.transform = 'translateX(full)';
        setTimeout(() => {
            if (notification.parentNode) {
                notification.parentNode.removeChild(notification);
            }
        }, 300);
    }
}