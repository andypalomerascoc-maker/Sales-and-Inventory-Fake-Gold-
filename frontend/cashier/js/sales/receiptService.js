// receiptService.js
import SalesApiService from './salesApiService.js';
import { showNotification } from './salesModal.js';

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

export async function printReceipt(saleId) {
    try {
        const response = await SalesApiService.getSale(saleId);
        if (response.status === 'success') {
            const sale = response.data.sale || response.data;
            const items = response.data.items || [];
            generateReceiptPrint(sale, items);
        } else {
            showNotification('Error loading sale details for printing', 'error');
        }
    } catch (error) {
        console.error('Error printing receipt:', error);
        showNotification('Error printing receipt', 'error');
    }
}

function generateReceiptPrint(sale, items) {
    const printWindow = window.open('', '_blank');
    const receiptHtml = `
        <!DOCTYPE html>
        <html lang="en">
        <head>
            <meta charset="UTF-8">
            <meta name="viewport" content="width=device-width, initial-scale=1.0">
            <title>Receipt - ${sale.receipt_number || sale.sale_code}</title>
            <script src="https://cdn.tailwindcss.com"></script>
            <style>
                @media print {
                    body { 
                        margin: 0 !important; 
                        padding: 0 !important;
                        background: white !important;
                    }
                    .no-print { 
                        display: none !important; 
                    }
                    .print-container {
                        width: 100% !important;
                        max-width: none !important;
                        margin: 0 !important;
                        box-shadow: none !important;
                        border: none !important;
                    }
                }
                
                body {
                    font-family: 'Courier New', monospace;
                }
            </style>
        </head>
        <body class="bg-gray-100 p-5 text-black text-xs leading-relaxed">
            <div class="print-container max-w-sm mx-auto bg-white p-5 border border-gray-300 shadow-lg">
                <!-- Receipt Header -->
                <div class="text-center border-b-2 border-black pb-4 mb-5">
                    <h1 class="text-lg font-bold uppercase mb-2">${sale.store_name || 'Store Name'}</h1>
                    ${sale.store_address ? `<div class="text-xs text-gray-600 mb-1">${sale.store_address}</div>` : ''}
                    <div class="text-xs text-gray-600">Sales Receipt</div>
                </div>
                
                <!-- Receipt Information -->
                <div class="mb-5 pb-4 border-b border-dashed border-gray-600">
                    <div class="flex justify-between text-xs mb-1">
                        <span class="font-bold">Receipt #:</span>
                        <span>${sale.receipt_number || 'N/A'}</span>
                    </div>
                    <div class="flex justify-between text-xs mb-1">
                        <span class="font-bold">Sale Code:</span>
                        <span>${sale.sale_code}</span>
                    </div>
                    <div class="flex justify-between text-xs mb-1">
                        <span class="font-bold">Date:</span>
                        <span>${formatDate(sale.sale_date)}</span>
                    </div>
                    <div class="flex justify-between text-xs mb-1">
                        <span class="font-bold">Cashier:</span>
                        <span>${sale.cashier_name || 'N/A'}</span>
                    </div>
                    ${sale.counter_name ? `
                    <div class="flex justify-between text-xs">
                        <span class="font-bold">Counter:</span>
                        <span>${sale.counter_name}</span>
                    </div>
                    ` : ''}
                </div>
                
                <!-- Items Section -->
                <div class="mb-5">
                    <div class="font-bold border-b border-black pb-1 mb-3 text-xs">ITEMS PURCHASED</div>
                    ${items.map(item => `
                        <div class="mb-2 pb-1 border-b border-dotted border-gray-300">
                            <div class="font-bold text-xs mb-1 break-words">${item.product_name}</div>
                            <div class="flex justify-between text-xs text-gray-600 mb-1">
                                <span>${item.quantity} x ${formatCurrency(item.unit_price)}</span>
                                <span>${item.unit_name || 'pcs'}</span>
                            </div>
                            <div class="flex justify-between font-bold text-xs">
                                <span>Subtotal:</span>
                                <span>${formatCurrency(item.total_price)}</span>
                            </div>
                        </div>
                    `).join('')}
                </div>
                
                <!-- Totals Section -->
                <div class="border-t-2 border-black pt-3 mt-5">
                    <div class="flex justify-between text-xs mb-1">
                        <span>Total Items:</span>
                        <span>${sale.total_items || items.length}</span>
                    </div>
                    <div class="flex justify-between text-xs mb-1">
                        <span>Subtotal:</span>
                        <span>${formatCurrency(sale.subtotal || sale.total_amount)}</span>
                    </div>
                    ${sale.tax_amount ? `
                    <div class="flex justify-between text-xs mb-1">
                        <span>Tax:</span>
                        <span>${formatCurrency(sale.tax_amount)}</span>
                    </div>
                    ` : ''}
                    ${sale.discount_amount ? `
                    <div class="flex justify-between text-xs mb-1">
                        <span>Discount:</span>
                        <span>-${formatCurrency(sale.discount_amount)}</span>
                    </div>
                    ` : ''}
                    <div class="flex justify-between font-bold text-sm border-t border-black border-b-2 border-black py-2 my-3">
                        <span>TOTAL:</span>
                        <span>${formatCurrency(sale.total_amount)}</span>
                    </div>
                </div>
                
                <!-- Footer -->
                <div class="text-center mt-6 pt-4 border-t border-dashed border-gray-600 text-xs text-gray-600">
                    <div class="font-bold text-xs text-black mb-3">THANK YOU FOR YOUR PURCHASE!</div>
                    <div class="mb-2">Please keep this receipt for your records</div>
                    <div class="text-center my-4 text-base text-gray-300">***</div>
                    <div>Generated on: ${new Date().toLocaleString('en-PH')}</div>
                </div>
            </div>
            
            <!-- Print Controls -->
            <div class="no-print text-center mt-8 mb-5">
                <button class="bg-emerald-500 hover:bg-emerald-600 text-white px-4 py-2 rounded mr-2 transition-colors" onclick="window.print()">
                    Print Receipt
                </button>
                <button class="bg-gray-500 hover:bg-gray-600 text-white px-4 py-2 rounded transition-colors" onclick="window.close()">
                    Close
                </button>
            </div>
            
            <script>
                // Auto-focus for better printing experience
                window.onload = function() {
                    window.focus();
                };
                
                // Handle keyboard shortcuts
                document.addEventListener('keydown', function(e) {
                    if (e.ctrlKey && e.key === 'p') {
                        e.preventDefault();
                        window.print();
                    }
                    if (e.key === 'Escape') {
                        window.close();
                    }
                });
            </script>
        </body>
        </html>
    `;
    
    printWindow.document.write(receiptHtml);
    printWindow.document.close();
}

// Alternative function for direct receipt printing (for thermal printers)
export function printThermalReceipt(sale, items) {
    const receiptText = generateThermalReceiptText(sale, items);
    
    // For thermal printer integration, you might use:
    // - Web Serial API for USB thermal printers
    // - WebUSB API for USB thermal printers  
    // - Network printing for network thermal printers
    // - Or send to a printing service
    
    console.log('Thermal Receipt Text:');
    console.log(receiptText);
    
    // Example: Copy to clipboard for manual printing
    if (navigator.clipboard) {
        navigator.clipboard.writeText(receiptText).then(() => {
            showNotification('Receipt text copied to clipboard', 'success');
        }).catch(err => {
            console.error('Failed to copy to clipboard:', err);
            showNotification('Failed to copy receipt text', 'error');
        });
    }
}

function generateThermalReceiptText(sale, items) {
    const width = 32; // Standard thermal printer width
    const line = '='.repeat(width);
    const dashes = '-'.repeat(width);
    
    let receipt = '';
    
    // Header
    receipt += centerText(sale.store_name || 'STORE NAME', width) + '\n';
    if (sale.store_address) {
        receipt += centerText(sale.store_address, width) + '\n';
    }
    receipt += centerText('SALES RECEIPT', width) + '\n';
    receipt += line + '\n';
    
    // Receipt Info
    receipt += `Receipt #: ${sale.receipt_number || 'N/A'}\n`;
    receipt += `Sale Code: ${sale.sale_code}\n`;
    receipt += `Date: ${formatDate(sale.sale_date)}\n`;
    receipt += `Cashier: ${sale.cashier_name || 'N/A'}\n`;
    if (sale.counter_name) {
        receipt += `Counter: ${sale.counter_name}\n`;
    }
    receipt += dashes + '\n';
    
    // Items
    receipt += 'ITEMS:\n';
    items.forEach(item => {
        receipt += `${item.product_name}\n`;
        if (item.barcode) {
            receipt += `  Code: ${item.barcode}\n`;
        }
        const qtyLine = `  ${item.quantity} x ${formatCurrency(item.unit_price)}`;
        const totalLine = formatCurrency(item.total_price);
        receipt += padLine(qtyLine, totalLine, width) + '\n';
    });
    
    receipt += dashes + '\n';
    
    // Totals
    receipt += padLine(`Items: ${sale.total_items || items.length}`, '', width) + '\n';
    receipt += padLine('Subtotal:', formatCurrency(sale.subtotal || sale.total_amount), width) + '\n';
    
    if (sale.tax_amount) {
        receipt += padLine('Tax:', formatCurrency(sale.tax_amount), width) + '\n';
    }
    
    if (sale.discount_amount) {
        receipt += padLine('Discount:', `-${formatCurrency(sale.discount_amount)}`, width) + '\n';
    }
    
    receipt += line + '\n';
    receipt += padLine('TOTAL:', formatCurrency(sale.total_amount), width) + '\n';
    receipt += line + '\n';
    
    // Footer
    receipt += '\n';
    receipt += centerText('THANK YOU!', width) + '\n';
    receipt += centerText('Please keep this receipt', width) + '\n';
    receipt += '\n';
    receipt += centerText(`Sale ID: ${sale.sale_id}`, width) + '\n';
    receipt += centerText(new Date().toLocaleString('en-PH'), width) + '\n';
    
    return receipt;
}

function centerText(text, width) {
    const spaces = Math.max(0, Math.floor((width - text.length) / 2));
    return ' '.repeat(spaces) + text;
}

function padLine(left, right, width) {
    const totalLength = left.length + right.length;
    const spaces = Math.max(1, width - totalLength);
    return left + ' '.repeat(spaces) + right;
}

// Export receipt data for external systems
export function exportReceiptData(saleId) {
    return SalesApiService.getSale(saleId).then(response => {
        if (response.status === 'success') {
            const sale = response.data.sale || response.data;
            const items = response.data.items || [];
            
            return {
                sale,
                items,
                formatted: {
                    currency: formatCurrency,
                    date: formatDate,
                    thermalText: generateThermalReceiptText(sale, items)
                }
            };
        }
        throw new Error(response.message || 'Failed to load sale data');
    });
}