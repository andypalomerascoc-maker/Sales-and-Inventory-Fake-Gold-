// salesModal.js
import SalesApiService from './salesApiService.js';
import { printReceipt } from './receiptService.js';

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

// Create and append modal to document
const modal = document.createElement('div');
modal.className = 'fixed inset-0 bg-black/50 backdrop-blur-sm flex items-center justify-center z-50 hidden p-4';
modal.innerHTML = `
    <div class="relative bg-gray-700 rounded-lg w-full max-w-5xl max-h-[95vh] overflow-hidden shadow-2xl border border-gray-600">
        <!-- Modal Header -->
        <div class="bg-gray-800 px-6 py-4 border-b border-gray-600">
            <div class="flex justify-between items-center">
                <div class="flex items-center gap-4">
                    <div class="w-10 h-10 bg-green-600 rounded flex items-center justify-center">
                        <i class="fas fa-shopping-cart text-white"></i>
                    </div>
                    <div>
                        <h3 class="text-white text-lg font-bold" id="modal-title">Sale Details</h3>
                        <p class="text-gray-300 text-sm" id="modal-subtitle">View sale information and items</p>
                    </div>
                </div>
                <button class="modal-close text-gray-400 hover:text-white transition-colors">
                    <i class="fas fa-times text-lg"></i>
                </button>
            </div>
        </div>
        
        <!-- Modal Content -->
        <div class="overflow-y-auto max-h-[calc(95vh-200px)] bg-gray-700">
            <div id="modal-content" class="p-6">
                <!-- Content will be dynamically loaded here -->
            </div>
        </div>
        
        <!-- Modal Footer -->
        <div class="flex justify-between items-center p-6 border-t border-gray-600 bg-gray-800">
            <div class="flex items-center text-sm text-gray-400">
                <i class="fas fa-info-circle mr-2"></i>
                <span>Sale details and items information</span>
            </div>
            
            <div class="flex items-center gap-3">
                <button class="modal-close px-4 py-2 bg-gray-600 hover:bg-gray-500 text-white font-medium rounded transition-colors">
                    <i class="fas fa-times mr-2"></i>Close
                </button>
                <button id="print-from-modal" class="px-6 py-2 bg-green-600 hover:bg-green-700 text-white font-bold rounded transition-colors">
                    <i class="fas fa-print mr-2"></i>Print Receipt
                </button>
            </div>
        </div>
        
        <!-- Loading Overlay -->
        <div id="modal-loading" class="hidden absolute inset-0 bg-gray-700/80 backdrop-blur-sm flex items-center justify-center z-10">
            <div class="text-center">
                <div class="w-16 h-16 bg-green-600 rounded-xl flex items-center justify-center mx-auto mb-4">
                    <i class="fas fa-spinner animate-spin text-white text-xl"></i>
                </div>
                <p class="text-gray-300 font-semibold">Loading sale details...</p>
            </div>
        </div>
    </div>
`;
document.body.appendChild(modal);

// Modal elements
const modalCloseButtons = modal.querySelectorAll('.modal-close');
const modalContent = modal.querySelector('#modal-content');
const modalTitle = modal.querySelector('#modal-title');
const modalSubtitle = modal.querySelector('#modal-subtitle');
const printFromModalBtn = modal.querySelector('#print-from-modal');
const modalLoading = modal.querySelector('#modal-loading');

let currentSaleId = null;

export async function openSaleDetailsModal(saleId) {
    currentSaleId = saleId;
    
    // Set the sale ID on the print button using dataset
    printFromModalBtn.dataset.saleId = saleId;
    
    document.body.style.overflow = 'hidden';
    
    // Show modal and loading
    modal.classList.remove('hidden');
    modalLoading.classList.remove('hidden');
    
    try {
        const response = await SalesApiService.getSale(saleId);
        if (response.status === 'success') {
            const sale = response.data.sale || response.data;
            const items = response.data.items || [];
            
            // Update modal title
            modalTitle.textContent = `Sale Details - ${sale.sale_code}`;
            modalSubtitle.textContent = `Receipt: ${sale.receipt_number || 'N/A'}`;
            
            // Render sale details
            renderSaleDetails(sale, items);
        } else {
            showNotification('Error loading sale details: ' + response.message, 'error');
            closeModal();
        }
    } catch (error) {
        console.error('Error loading sale details:', error);
        showNotification('Error loading sale details', 'error');
        closeModal();
    } finally {
        modalLoading.classList.add('hidden');
    }
}

function renderSaleDetails(sale, items) {
    modalContent.innerHTML = `
        <div class="grid grid-cols-1 lg:grid-cols-2 gap-6 mb-6">
            <!-- Sale Information -->
            <div class="bg-gray-600 rounded-lg p-6 border border-gray-500">
                <h4 class="font-bold text-white mb-4 flex items-center gap-2">
                    <i class="fas fa-info-circle text-green-400"></i>
                    Sale Information
                </h4>
                <div class="space-y-3 text-sm">
                    <div class="flex justify-between">
                        <span class="text-gray-300">Sale Code:</span>
                        <span class="font-semibold text-white">${sale.sale_code}</span>
                    </div>
                    <div class="flex justify-between">
                        <span class="text-gray-300">Receipt:</span>
                        <span class="font-semibold text-white">${sale.receipt_number || 'N/A'}</span>
                    </div>
                    <div class="flex justify-between">
                        <span class="text-gray-300">Date:</span>
                        <span class="text-white">${formatDate(sale.sale_date)}</span>
                    </div>
                </div>
            </div>
            
            <!-- Store & Staff Information -->
            <div class="bg-gray-600 rounded-lg p-6 border border-gray-500">
                <h4 class="font-bold text-white mb-4 flex items-center gap-2">
                    <i class="fas fa-store text-blue-400"></i>
                    Store & Staff
                </h4>
                <div class="space-y-3 text-sm">
                    <div class="flex justify-between">
                        <span class="text-gray-300">Store:</span>
                        <span class="font-semibold text-white">${sale.store_name || 'N/A'}</span>
                    </div>
                    <div class="flex justify-between">
                        <span class="text-gray-300">Counter:</span>
                        <span class="text-white">${sale.counter_name || 'N/A'}</span>
                    </div>
                    <div class="flex justify-between">
                        <span class="text-gray-300">Cashier:</span>
                        <span class="text-white">${sale.cashier_name || 'N/A'}</span>
                    </div>
                </div>
            </div>
        </div>
        
        <!-- Items Table -->
        <div class="bg-gray-600 rounded-lg p-6 border border-gray-500">
            <h4 class="font-bold text-white mb-4 flex items-center gap-2">
                <i class="fas fa-list text-yellow-400"></i>
                Sale Items (${items?.length || 0} items)
            </h4>
            <div class="overflow-x-auto">
                <table class="w-full text-sm">
                    <thead class="bg-gray-700">
                        <tr class="border-b border-gray-500">
                            <th class="text-left py-3 px-4 font-bold text-gray-300">Product</th>
                            <th class="text-center py-3 px-4 font-bold text-gray-300">Qty</th>
                            <th class="text-right py-3 px-4 font-bold text-gray-300">Unit Price</th>
                            <th class="text-right py-3 px-4 font-bold text-gray-300">Total</th>
                        </tr>
                    </thead>
                    <tbody>
                        ${items?.map(item => `
                            <tr class="border-b border-gray-500 hover:bg-gray-700/50 transition-colors duration-200">
                                <td class="py-4 px-4">
                                    <div class="flex items-center space-x-3">
                                        <div class="w-10 h-10 bg-gray-700 rounded-lg flex items-center justify-center flex-shrink-0">
                                            <i class="fas fa-box text-green-400 text-sm"></i>
                                        </div>
                                        <div class="flex-1 min-w-0">
                                            <div class="font-semibold text-white truncate">${item.product_name}</div>
                                            ${item.barcode ? `<div class="text-xs text-gray-400 font-mono">${item.barcode}</div>` : ''}
                                            ${item.brand_name ? `<div class="text-xs text-gray-400">${item.brand_name}</div>` : ''}
                                        </div>
                                    </div>
                                </td>
                                <td class="text-center py-4 px-4">
                                    <span class="inline-flex items-center justify-center w-8 h-8 bg-green-600 text-white rounded-full text-xs font-bold">
                                        ${item.quantity}
                                    </span>
                                </td>
                                <td class="text-right py-4 px-4 font-semibold text-white">${formatCurrency(item.unit_price)}</td>
                                <td class="text-right py-4 px-4 font-bold text-green-400">${formatCurrency(item.total_price)}</td>
                            </tr>
                        `).join('') || '<tr><td colspan="4" class="text-center py-8 text-gray-400">No items found</td></tr>'}
                    </tbody>
                </table>
            </div>
        </div>
        
        <!-- Totals -->
        <div class="bg-gray-600 rounded-lg p-6 mt-6 border border-gray-500">
            <div class="grid grid-cols-1 md:grid-cols-3 gap-4">
                <div class="text-center">
                    <div class="text-2xl font-bold text-green-400">${sale.total_items || 0}</div>
                    <div class="text-sm text-gray-300">Total Items</div>
                </div>
                <div class="text-center">
                    <div class="text-2xl font-bold text-blue-400">${formatCurrency(sale.subtotal || sale.total_amount)}</div>
                    <div class="text-sm text-gray-300">Subtotal</div>
                </div>
                <div class="text-center">
                    <div class="text-3xl font-bold text-yellow-400">${formatCurrency(sale.total_amount)}</div>
                    <div class="text-sm text-gray-300">Total Amount</div>
                </div>
            </div>
        </div>
    `;
}

function closeModal() {
    modal.classList.add('hidden');
    document.body.style.overflow = 'auto';
    currentSaleId = null;
    
    // Clear the dataset attribute when closing modal
    delete printFromModalBtn.dataset.saleId;
}

// Event listeners
modalCloseButtons.forEach(btn => {
    btn.addEventListener('click', closeModal);
});

printFromModalBtn.addEventListener('click', async () => {
    const saleId = printFromModalBtn.dataset.saleId;
    if (saleId) {
        closeModal();
        try {
            await printReceipt(saleId);
            console.log("Sales receipt printed for ID:", saleId);
        } catch (error) {
            console.error("Error printing receipt:", error);
            showNotification('Error printing receipt', 'error');
        }
    } else {
        console.error("No sale ID available for printing");
        showNotification('No sale selected for printing', 'error');
    }
});

modal.addEventListener('click', (e) => {
    if (e.target === modal) closeModal();
});

// Utility notification function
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
