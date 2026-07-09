// transferModal.js

import { updateTransferStatus } from "../../js/transfers/stockTransferUtils";

export function showReceiveModal(transfer) {
    // Create modal HTML for receiving items
    const modalHTML = `
        <div class="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 p-4">
            <div class="bg-white rounded-lg shadow-xl w-full max-w-2xl max-h-[90vh] overflow-hidden">
                <div class="flex items-center justify-between p-6 border-b">
                    <h3 class="text-lg font-semibold text-gray-900">Receive Transfer #${transfer.transfer_id.substring(0, 8)}</h3>
                    <button class="text-gray-400 hover:text-gray-600" onclick="closeModal()">
                        <i class="fas fa-times"></i>
                    </button>
                </div>
                
                <div class="p-6 overflow-y-auto max-h-[60vh]">
                    <div class="mb-4 bg-blue-50 p-4 rounded-lg">
                        <p class="text-sm text-blue-700">
                            <i class="fas fa-info-circle mr-2"></i>
                            Enter the quantities you received for each item
                        </p>
                    </div>
                    
                    <form id="receiveForm">
                        <div class="space-y-4">
                            ${transfer.items.map(item => `
                                <div class="flex items-center justify-between p-3 bg-gray-50 rounded-lg">
                                    <div class="flex-1">
                                        <h4 class="font-medium text-gray-900">${item.product_name}</h4>
                                        <p class="text-sm text-gray-500">
                                            Requested: ${item.quantity_requested} | 
                                            Received: ${item.quantity_received || 0}
                                        </p>
                                    </div>
                                    <div class="ml-4">
                                        <input 
                                            type="number" 
                                            name="quantity_received_${item.transfer_item_id}"
                                            data-item-id="${item.transfer_item_id}"
                                            min="0" 
                                            max="${item.quantity_requested - (item.quantity_received || 0)}"
                                            placeholder="Qty received"
                                            class="w-24 px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
                                            required
                                        >
                                    </div>
                                </div>
                            `).join('')}
                        </div>
                    </form>
                </div>
                
                <div class="flex justify-end space-x-3 p-6 border-t">
                    <button type="button" onclick="closeModal()" class="px-4 py-2 text-gray-700 bg-gray-100 rounded-md hover:bg-gray-200">
                        Cancel
                    </button>
                    <button type="button" onclick="submitReceive()" class="px-4 py-2 text-white bg-green-600 rounded-md hover:bg-green-700">
                        Confirm Receipt
                    </button>
                </div>
            </div>
        </div>
    `;
    
    // Add modal to DOM
    const modalContainer = document.createElement('div');
    modalContainer.innerHTML = modalHTML;
    document.body.appendChild(modalContainer);
    
    // Add global functions for the modal
    window.closeModal = function() {
        document.body.removeChild(modalContainer);
    };
    
    window.submitReceive = function() {
        const form = document.getElementById('receiveForm');
        const items = [];
        
        // Collect all the received quantities
        const inputs = form.querySelectorAll('input[type="number"]');
        inputs.forEach(input => {
            const quantity = parseInt(input.value) || 0;
            if (quantity > 0) {
                items.push({
                    transfer_item_id: input.dataset.itemId,
                    quantity_received: quantity
                });
            }
        });
        
        if (items.length === 0) {
            alert('Please enter quantities for at least one item');
            return;
        }
        
        // Close modal
        closeModal();
        
        // Call the API
        updateTransferStatus(transfer.transfer_id, 'completed', items);
    };
}
