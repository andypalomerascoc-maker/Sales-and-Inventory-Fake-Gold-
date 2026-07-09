// mainReceipt.js - Main receipt page handler
import SalesApiService from '../sales/salesApiService.js';

// DOM elements
const elements = {
    loadingState: document.getElementById('loading-state'),
    receiptContainer: document.getElementById('receipt-container'),
    errorState: document.getElementById('error-state'),
    errorMessage: document.getElementById('error-message'),
    
    // Receipt fields
    storeName: document.getElementById('store-name'),
    storeAddress: document.getElementById('store-address'),
    receiptNumber: document.getElementById('receipt-number'),
    saleCode: document.getElementById('sale-code'),
    saleDate: document.getElementById('sale-date'),
    cashierName: document.getElementById('cashier-name'),
    counterInfo: document.getElementById('counter-info'),
    counterName: document.getElementById('counter-name'),
    
    // Items and totals
    itemsContainer: document.getElementById('items-container'),
    totalItems: document.getElementById('total-items'),
    subtotal: document.getElementById('subtotal'),
    taxRow: document.getElementById('tax-row'),
    taxAmount: document.getElementById('tax-amount'),
    discountRow: document.getElementById('discount-row'),
    discountAmount: document.getElementById('discount-amount'),
    finalTotal: document.getElementById('final-total'),
    
    // Footer
    generatedDate: document.getElementById('generated-date'),
    
    // Buttons
    printBtn: document.getElementById('print-btn'),
    // backBtn: document.getElementById('back-btn'),
    newSaleBtn: document.getElementById('new-sale-btn'),
    retryBtn: document.getElementById('retry-btn'),
    // backToPosBtn: document.getElementById('back-to-pos-btn')
};

// State
let currentSaleId = null;
let saleData = null;
let itemsData = null;

// Utility functions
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

function getUrlParameter(name) {
    const urlParams = new URLSearchParams(window.location.search);
    return urlParams.get(name);
}

function showLoading() {
    elements.loadingState.classList.remove('hidden');
    elements.receiptContainer.classList.add('hidden');
    elements.errorState.classList.add('hidden');
}

function showReceipt() {
    elements.loadingState.classList.add('hidden');
    elements.receiptContainer.classList.remove('hidden');
    elements.errorState.classList.add('hidden');
}

function showError(message) {
    elements.loadingState.classList.add('hidden');
    elements.receiptContainer.classList.add('hidden');
    elements.errorState.classList.remove('hidden');
    
    if (elements.errorMessage) {
        elements.errorMessage.textContent = message;
    }
}

async function loadReceiptData(saleId) {
    try {
        showLoading();
        
        const response = await SalesApiService.getSale(saleId);
        
        if (response.status === 'success') {
            saleData = response.data.sale || response.data;
            itemsData = response.data.items || [];
            
            populateReceiptData();
            showReceipt();
        } else {
            throw new Error(response.message || 'Failed to load receipt data');
        }
    } catch (error) {
        console.error('Error loading receipt:', error);
        showError(`Error loading receipt: ${error.message}`);
    }
}

function populateReceiptData() {
    if (!saleData) return;
    
    // Store information
    if (elements.storeName) {
        elements.storeName.textContent = saleData.store_name || 'Store Name';
    }
    
    if (elements.storeAddress && saleData.store_address) {
        elements.storeAddress.textContent = saleData.store_address;
        elements.storeAddress.style.display = 'block';
    }
    
    // Receipt information
    if (elements.receiptNumber) {
        elements.receiptNumber.textContent = saleData.receipt_number || 'N/A';
    }
    
    if (elements.saleCode) {
        elements.saleCode.textContent = saleData.sale_code || 'N/A';
    }
    
    if (elements.saleDate) {
        elements.saleDate.textContent = formatDate(saleData.sale_date || saleData.created_at);
    }
    
    if (elements.cashierName) {
        elements.cashierName.textContent = saleData.cashier_name || saleData.user_name || 'N/A';
    }
    
    // Counter information (show only if available)
    if (saleData.counter_name && elements.counterInfo && elements.counterName) {
        elements.counterName.textContent = saleData.counter_name;
        elements.counterInfo.style.display = 'flex';
    }
    
    // Items
    populateItems();
    
    // Totals
    populateTotals();
    
    // Footer
    if (elements.generatedDate) {
        elements.generatedDate.textContent = `Generated on: ${new Date().toLocaleString('en-PH')}`;
    }
}

function populateItems() {
    if (!elements.itemsContainer || !itemsData) return;
    
    elements.itemsContainer.innerHTML = '';
    
    itemsData.forEach(item => {
        const itemElement = createItemElement(item);
        elements.itemsContainer.appendChild(itemElement);
    });
}

function createItemElement(item) {
    const itemDiv = document.createElement('div');
    itemDiv.className = 'mb-2 pb-1 border-b border-dotted border-gray-300 text-xs';
    
    itemDiv.innerHTML = `
        <div class="font-bold mb-1 break-words">${item.product_name}</div>
        ${item.brand_name ? `<div class="text-gray-600 mb-1">${item.brand_name}</div>` : ''}
        <div class="flex justify-between text-gray-600 mb-1">
            <span>${item.quantity} x ${formatCurrency(item.unit_price)}</span>
            <span>${item.unit_name || 'pcs'}</span>
        </div>
        <div class="flex justify-between font-bold">
            <span>Subtotal:</span>
            <span>${formatCurrency(item.total_price)}</span>
        </div>
    `;
    
    return itemDiv;
}

function populateTotals() {
    if (!saleData) return;
    
    const totalItemsCount = itemsData ? itemsData.reduce((sum, item) => sum + parseInt(item.quantity), 0) : 0;
    
    if (elements.totalItems) {
        elements.totalItems.textContent = totalItemsCount;
    }
    
    if (elements.subtotal) {
        elements.subtotal.textContent = formatCurrency(saleData.subtotal || saleData.total_amount);
    }
    
    // Tax (show only if available)
    if (saleData.tax_amount && parseFloat(saleData.tax_amount) > 0) {
        if (elements.taxAmount) {
            elements.taxAmount.textContent = formatCurrency(saleData.tax_amount);
        }
        if (elements.taxRow) {
            elements.taxRow.style.display = 'flex';
        }
    }
    
    // Discount (show only if available)
    if (saleData.discount_amount && parseFloat(saleData.discount_amount) > 0) {
        if (elements.discountAmount) {
            elements.discountAmount.textContent = `-${formatCurrency(saleData.discount_amount)}`;
        }
        if (elements.discountRow) {
            elements.discountRow.style.display = 'flex';
        }
    }
    
    if (elements.finalTotal) {
        elements.finalTotal.textContent = formatCurrency(saleData.total_amount);
    }
}

function setupEventListeners() {
    // Print button
    if (elements.printBtn) {
        elements.printBtn.addEventListener('click', () => {
            window.print();
        });
    }
    
    // Back to POS button
    // if (elements.backBtn) {
    //     elements.backBtn.addEventListener('click', () => {
    //         const posUrl = '../pos/pos.html';
    //         window.location.href = posUrl;
    //     });
    // }
    
    // New sale button (same as back to POS)
    if (elements.newSaleBtn) {
        elements.newSaleBtn.addEventListener('click', () => {
            const posUrl = './pos.html';
            window.location.href = posUrl;
        });
    }
    
    // Retry button
    if (elements.retryBtn) {
        elements.retryBtn.addEventListener('click', () => {
            if (currentSaleId) {
                loadReceiptData(currentSaleId);
            }
        });
    }
    
    // Back to POS button (error state)
    // if (elements.backToPosBtn) {
    //     elements.backToPosBtn.addEventListener('click', () => {
    //         const posUrl = './pos.html';
    //         window.location.href = posUrl;
    //     });
    // }
    
    // Keyboard shortcuts
    document.addEventListener('keydown', (e) => {
        switch(e.key) {
            case 'p':
            case 'P':
                if (e.ctrlKey || e.metaKey) {
                    e.preventDefault();
                    window.print();
                }
                break;
            case 'Escape':
                // Go back to POS
                const posUrl = '../pos/pos.html';
                window.location.href = posUrl;
                break;
        }
    });
    
    // Handle browser back button
    window.addEventListener('beforeunload', (e) => {
        // Optional: Show confirmation if needed
        // e.preventDefault();
        // e.returnValue = '';
    });
}

function initializePage() {
    // Get sale ID from URL
    currentSaleId = getUrlParameter('sale_id');
    
    if (!currentSaleId) {
        showError('No sale ID provided. Please ensure you accessed this page with a valid sale ID.');
        return;
    }
    
    // Load receipt data
    loadReceiptData(currentSaleId);
    
    // Setup event listeners
    setupEventListeners();
}

// Initialize when DOM is loaded
if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', initializePage);
} else {
    initializePage();
}

// Export functions for potential external use
export {
    loadReceiptData,
    formatCurrency,
    formatDate,
    getUrlParameter
};