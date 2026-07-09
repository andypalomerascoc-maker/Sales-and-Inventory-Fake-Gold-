// stockMonitorTrigger.js
const API_BASE_URL = 'http://localhost/Sales-Inventory/backend';

// Configuration
const STOCK_MONITOR_CONFIG = {
    autoCheckOnLoad: true,        
    checkDelay: 2000,            
    showLoadingIndicator: true,   
    logResults: true,
    hasCheckedThisSession: false  
};

// Force check (ignores pending transfers)
async function forceStockCheck() {
    try {
        const data = {
            trigger_type: 'auto_monitor',
            force_check: true
        };

        const response = await axios.get(`${API_BASE_URL}/stockTransfer.php`, {
            params: {
                operation: 'checkROPAndCreateTransfers',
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
                
                showStockNotification(
                    `Auto Transfer Complete! ${transfersCreated} transfer(s) created • ${totalItems} items • ${formattedValue}`, 
                    'success'
                );
                
            } 
        } else {
            const errorMsg = response.data?.message || 'Unknown error';
            console.error('Stock check failed:', errorMsg);
            showStockNotification(`Stock check failed: ${errorMsg}`, 'error');
        }

        return response.data;
    } catch (error) {
        console.error('Stock check error:', error);
        showStockNotification('Failed to check stock levels', 'error');
        return null;
    }
}

// Automatic stock check on page load - ONLY ONCE
async function autoStockCheck() {
    if (!STOCK_MONITOR_CONFIG.autoCheckOnLoad) {
        return;
    }
    
    // Prevent multiple checks in the same session
    if (STOCK_MONITOR_CONFIG.hasCheckedThisSession) {;
        return;
    }
    
    // Mark as checked
    STOCK_MONITOR_CONFIG.hasCheckedThisSession = true;
    
    setTimeout(() => {
        forceStockCheck();
    }, STOCK_MONITOR_CONFIG.checkDelay);
}

// Show notification function
function showStockNotification(message, type = 'info') {
    // Check if there's a global notification function
    if (typeof window.showNotification === 'function') {
        window.showNotification(message, type);
    } else if (typeof showNotification === 'function') {
        showNotification(message, type);
    } else {
        // Create simple notification if no system exists
        createSimpleNotification(message, type);
    }
}

// Simple notification fallback
function createSimpleNotification(message, type = 'info') {
    // Remove any existing notification first
    const existing = document.querySelector('.stock-notification');
    if (existing) {
        existing.remove();
    }

    const notification = document.createElement('div');
    notification.className = `stock-notification fixed top-4 right-4 px-4 py-3 rounded-lg shadow-lg z-50 transform translate-x-full transition-transform duration-300 max-w-sm ${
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

// Setup event listeners for manual triggers
function setupStockMonitoringEvents() {
    const forceCheckBtn = document.getElementById('force-stock-check');
    if (forceCheckBtn) {
        forceCheckBtn.addEventListener('click', (e) => {
            e.preventDefault();
            forceStockCheck();
        });
    }

    // Optional: Add keyboard shortcut (Ctrl+Shift+S)
    document.addEventListener('keydown', (e) => {
        if (e.ctrlKey && e.shiftKey && e.key === 'S') {
            e.preventDefault();
            forceStockCheck();
        }
    });
}

let isInitialized = false;

function initialize() {
    if (isInitialized) {
        return;
    }
    
    isInitialized = true;
    setupStockMonitoringEvents();
    autoStockCheck();
}

if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', initialize);
} else {
    initialize();
}


// Expose functions globally
window.forceStockCheck = forceStockCheck;
window.autoStockCheck = autoStockCheck;
window.STOCK_MONITOR_CONFIG = STOCK_MONITOR_CONFIG;