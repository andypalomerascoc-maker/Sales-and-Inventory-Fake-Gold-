// stockMonitorTrigger-Store.js
const API_BASE_URL_STORE = 'http://localhost/Sales-Inventory/backend';

// Configuration
const STOCK_MONITOR_STORE_CONFIG = {
    autoCheckOnLoad: true,        
    checkDelay: 2500,            // Slightly delayed to avoid race conditions
    showLoadingIndicator: true,   
    logResults: true,
    hasCheckedThisSession: false  
};

// Force check for STORES (renamed to avoid conflicts)
async function forceStoreStockCheck() {
    try {
        const data = {
            trigger_type: 'auto_monitor',
            force_check: true
        };

        const response = await axios.get(`${API_BASE_URL_STORE}/storeStockTransfer.php`, {
            params: {
                operation: 'checkStoreROPAndCreateTransfers',
                json: JSON.stringify(data)
            }
        });

        // Handle the response
        if (response.data && response.data.status === 'success') {
            const result = response.data.data;
            const transfersCreated = result.total_transfers_created || 0;
            
            if (transfersCreated > 0) {
                // Calculate totals for summary
                let totalItems = 0;
                let totalValue = 0;
                
                result.transfers.forEach(transfer => {
                    totalItems += transfer.items_count;
                    totalValue += transfer.total_value;
                });
                
                // Format value to currency
                const formattedValue = new Intl.NumberFormat('en-PH', {
                    style: 'currency',
                    currency: 'PHP'
                }).format(totalValue);
                
                showStoreStockNotification(
                    `Store Auto Transfer Complete! ${transfersCreated} transfer(s) created • ${totalItems} items • ${formattedValue}`, 
                    'success'
                );
                
            } 
        } else {
            const errorMsg = response.data?.message || 'Unknown error';
            console.error('Store stock check failed:', errorMsg);
            showStoreStockNotification(`Store stock check failed: ${errorMsg}`, 'error');
        }

        return response.data;
    } catch (error) {
        console.error('Store stock check error:', error);
        showStoreStockNotification('Failed to check store stock levels', 'error');
        return null;
    }
}

// Automatic stock check for STORES - ONLY ONCE
async function autoStoreStockCheck() {
    if (!STOCK_MONITOR_STORE_CONFIG.autoCheckOnLoad) {
        return;
    }
    
    if (STOCK_MONITOR_STORE_CONFIG.hasCheckedThisSession) {
        return;
    }
    
    // Mark as checked
    STOCK_MONITOR_STORE_CONFIG.hasCheckedThisSession = true;
    
    setTimeout(() => {
        forceStoreStockCheck();
    }, STOCK_MONITOR_STORE_CONFIG.checkDelay);
}

// Show notification function for STORES
function showStoreStockNotification(message, type = 'info') {
    // Check if there's a global notification function
    if (typeof window.showNotification === 'function') {
        window.showNotification(message, type);
    } else if (typeof showNotification === 'function') {
        showNotification(message, type);
    } else {
        // Create simple notification if no system exists
        createStoreSimpleNotification(message, type);
    }
}

// Simple notification fallback for STORES
function createStoreSimpleNotification(message, type = 'info') {
    // Remove any existing notification first
    const existing = document.querySelector('.store-stock-notification');
    if (existing) {
        existing.remove();
    }

    const notification = document.createElement('div');
    notification.className = `store-stock-notification fixed top-16 right-4 px-4 py-3 rounded-lg shadow-lg z-50 transform translate-x-full transition-transform duration-300 max-w-sm ${
        type === 'success' ? 'bg-green-500 text-white' :
        type === 'error' ? 'bg-red-500 text-white' :
        type === 'warning' ? 'bg-yellow-500 text-black' :
        'bg-blue-500 text-white'
    }`;
    
    notification.innerHTML = `
        <div class="text-sm font-medium">
            ${message}
        </div>
    `;

    document.body.appendChild(notification);

    // Slide in
    setTimeout(() => {
        notification.style.transform = 'translateX(0)';
    }, 100);

    // Slide out and remove
    setTimeout(() => {
        notification.style.transform = 'translateX(100%)';
        setTimeout(() => {
            if (document.body.contains(notification)) {
                document.body.removeChild(notification);
            }
        }, 300);
    }, 5000);
}

// Setup event listeners for manual triggers (STORES)
function setupStoreStockMonitoringEvents() {
    const forceCheckBtn = document.getElementById('force-store-stock-check');
    if (forceCheckBtn) {
        forceCheckBtn.addEventListener('click', (e) => {
            e.preventDefault();
            forceStoreStockCheck();
        });
    }

    // Optional: Add keyboard shortcut (Ctrl+Shift+T for stores)
    document.addEventListener('keydown', (e) => {
        if (e.ctrlKey && e.shiftKey && e.key === 'T') {
            e.preventDefault();
            forceStoreStockCheck();
        }
    });
}

// Initialize - Only once when DOM is ready (STORES)
let isStoreInitialized = false;

function initializeStoreMonitor() {
    if (isStoreInitialized) {
        return;
    }
    
    isStoreInitialized = true;
    setupStoreStockMonitoringEvents();
    autoStoreStockCheck();
}

// Initialize when DOM is ready
if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', initializeStoreMonitor);
} else {
    // DOM already loaded
    initializeStoreMonitor();
}

// Expose functions globally with unique names
window.forceStoreStockCheck = forceStoreStockCheck;
window.autoStoreStockCheck = autoStoreStockCheck;
window.STOCK_MONITOR_STORE_CONFIG = STOCK_MONITOR_STORE_CONFIG;