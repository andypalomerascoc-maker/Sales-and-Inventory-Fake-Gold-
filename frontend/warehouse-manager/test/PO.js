// purchaseOrderForm.js - Fixed version
import StockInApiService from '../stockIn/stockInApiService.js';
import LoginApiService from '../../../login/js/loginApiService.js';

const stockReceiveForm = document.querySelector('#stock-receive-form');
const addItemBtns = document.querySelectorAll('#add-item-btn');
const itemsTableBody = document.querySelector('#items-table-body');
const noItemsMessage = document.querySelector('#no-items-message');
const itemsSummary = document.querySelector('#items-summary');
const supplierSelect = document.querySelector('select[name="supplier_id"]');

let products = [];
let suppliers = [];
let warehouses = [];
let supplierProducts = []; 
let itemCounter = 0;

async function initializePage() {
    const today = new Date().toISOString().split('T')[0];
    document.querySelector('input[name="order_date"]').value = today;
    
    await initializeDropdowns();
    
    supplierSelect.addEventListener('change', handleSupplierChange);
}

async function initializeDropdowns() {
    try {
        console.log('Fetching warehouses for user ID: ', LoginApiService.getCurrentUser())
        const [suppliersResponse, productsResponse, warehousesResponse] = await Promise.all([
            StockInApiService.getAllSuppliers(),
            StockInApiService.getAllProducts(),
            StockInApiService.getWarehousesByUserId(LoginApiService.getCurrentUser().user_id)
        ]);

        suppliers = suppliersResponse.status === 'success' ? suppliersResponse.data : [];
        products = productsResponse.status === 'success' ? productsResponse.data : [];
        warehouses = warehousesResponse.status === 'success' ? warehousesResponse.data : [];

        console.log("Warehouse: ", warehousesResponse)

        populateSupplierDropdown();
        setUserWarehouse();
    } catch (error) {
        console.error('Error loading dropdown data:', error);
        showNotification('Error loading form data', 'error');
    }
}

function populateSupplierDropdown() {
    supplierSelect.innerHTML = '<option value="">Select supplier...</option>';
    
    suppliers.forEach(supplier => {
        const option = document.createElement('option');
        option.value = supplier.supplier_id;
        option.textContent = supplier.supplier_name;
        supplierSelect.appendChild(option);
    });
}

async function handleSupplierChange(e) {
    const supplierId = e.target.value;
    
    if (!supplierId) {
        supplierProducts = [];
        clearAllItems();
        updateProductDropdowns();
        return;
    }
    
    try {
        showNotification('Loading supplier products...', 'info');
        
        const response = await StockInApiService.getSupplierProducts(supplierId);
        
        if (response.status === 'success') {
            supplierProducts = response.data.filter(product => 
                product.product_active == 1 && product.supplier_product_active == 1
            );
            
            clearAllItems();
            
            updateProductDropdowns();
            
            showNotification(`Found ${supplierProducts.length} products for selected supplier`, 'success');
        } else {
            supplierProducts = [];
            showNotification(response.message || 'Error loading supplier products', 'error');
        }
    } catch (error) {
        console.error('Error fetching supplier products:', error);
        supplierProducts = [];
        showNotification('Error loading supplier products', 'error');
    }
}

function clearAllItems() {
    while (itemsTableBody.firstChild) {
        itemsTableBody.removeChild(itemsTableBody.firstChild);
    }
    updateItemsDisplay();
    updateSummary();
}

function updateProductDropdowns() {
    const productContainers = itemsTableBody.querySelectorAll('.product-multi-select-container');
    productContainers.forEach(container => {
        const productsList = container.querySelector('.products-list');
        renderProductsList(productsList, container);
    });
}

function setUserWarehouse() {
    const warehouseDisplay = document.querySelector('input[name="warehouse_display"]');
    const warehouseIdInput = document.querySelector('input[name="warehouse_id"]');
    console.log('Display in input warehouse name: ', warehouseIdInput);

    if (warehouses.length === 0) {
        warehouseDisplay.value = "No warehouse assigned";
        warehouseDisplay.classList.add('bg-red-100', 'border-red-200');
        showNotification('You are not assigned to any warehouse', 'error');
        return;
    }

    if (warehouses.length === 1) {
        const warehouse = warehouses[0];
        warehouseDisplay.value = warehouse.warehouse_name;
        warehouseIdInput.value = warehouse.warehouse_id;
    } else {
        const warehouse = warehouses[0];
        warehouseDisplay.value = warehouse.warehouse_name;
        warehouseIdInput.value = warehouse.warehouse_id;
        showNotification(`Using warehouse: ${warehouse.warehouse_name}`, 'info');
    }
}
function createMultiSelectDropdown(rowId) {
    return `
       <div class="product-multi-select-container relative z-100">
            <div class="multi-select-input w-full px-3 py-3 bg-white border-2 border-slate-200 rounded-xl focus-within:ring-4 focus-within:ring-emerald-500/20 focus-within:border-emerald-500 transition-all duration-200 cursor-pointer min-h-12 flex items-center justify-between" data-row-id="${rowId}">
                <div class="flex items-center flex-1">
                    <div class="selected-products flex flex-wrap gap-2 flex-1">
                        <span class="placeholder-text text-slate-400 text-sm">Select product...</span>
                    </div>
                </div>
                <i class="fas fa-chevron-down text-gray-400 transition-transform duration-200 dropdown-arrow"></i>
            </div>
            
            <!-- Changed to fixed positioning and higher z-index -->
            <div class="multi-select-dropdown fixed transform bg-white border border-slate-300 rounded-xl shadow-2xl z-100 mt-1 hidden w-80 max-h-80 overflow-hidden">
                <div class="p-3 border-b border-gray-200">
                    <input type="text" class="product-search w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-emerald-500/50 focus:border-emerald-500 text-sm" placeholder="Search products...">
                </div>
                <div class="products-list max-h-60 overflow-y-auto">
                    <!-- Products will be loaded here -->
                </div>
            </div>
            
            <!-- Hidden input to store selected product ID -->
            <input type="hidden" name="product_id[]" class="selected-product-id" value="">
        </div>
    `;
}

// function renderProductsList(productsList, container) {
//     const rowId = container.querySelector('.multi-select-input').dataset.rowId;
//     const selectedProductId = container.querySelector('.selected-product-id').value;
    
//     productsList.innerHTML = '';
    
//     if (supplierProducts.length === 0) {
//         productsList.innerHTML = `
//             <div class="p-4 text-center text-gray-500">
//                 <i class="fas fa-search mb-2 text-2xl"></i>
//                 <p class="text-sm">No products available</p>
//             </div>
//         `;
//         return;
//     }
    
//     supplierProducts.forEach(product => {
//         const isSelected = selectedProductId == product.product_id;
//         const productItem = document.createElement('div');
//         productItem.className = `p-3 cursor-pointer transition-colors duration-200 hover:bg-gray-50 flex items-center justify-between ${isSelected ? 'bg-emerald-50 border-l-4 border-emerald-500' : ''}`;
//         productItem.innerHTML = `
//             <div class="flex items-center gap-3">
//                 <div class="w-8 h-8 bg-gradient-to-br from-purple-100 to-purple-200 rounded-lg flex items-center justify-center">
//                     <i class="fas fa-box text-purple-600 text-sm"></i>
//                 </div>
//                 <div>
//                     <div class="font-medium text-gray-900">${product.product_name}</div>
//                     <div class="text-sm text-gray-500">${product.barcode ? `Code: ${product.barcode}` : 'No barcode'}</div>
//                 </div>
//             </div>
//             <div class="flex items-center">
//                 ${isSelected ? '<i class="fas fa-check text-emerald-500"></i>' : '<i class="fas fa-plus text-gray-400"></i>'}
//             </div>
//         `;
        
//         productItem.addEventListener('click', () => selectProduct(container, product));
//         productsList.appendChild(productItem);
//     });
// }
function renderProductsList(productsList, container) {
    const rowId = container.querySelector('.multi-select-input').dataset.rowId;
    const selectedProductId = container.querySelector('.selected-product-id').value;
    
    // Get all currently selected product IDs from other rows
    const selectedProductIds = [];
    document.querySelectorAll('.selected-product-id').forEach(input => {
        if (input.value && input !== container.querySelector('.selected-product-id')) {
            selectedProductIds.push(input.value);
        }
    });
    
    productsList.innerHTML = '';
    
    if (supplierProducts.length === 0) {
        productsList.innerHTML = `
            <div class="p-4 text-center text-gray-500">
                <i class="fas fa-search mb-2 text-2xl"></i>
                <p class="text-sm">No products available</p>
            </div>
        `;
        return;
    }
    
    // Filter out products that are already selected in other rows
    const availableProducts = supplierProducts.filter(product => 
        !selectedProductIds.includes(String(product.product_id)) || 
        product.product_id == selectedProductId // Include the currently selected product for this row
    );
    
    if (availableProducts.length === 0) {
        productsList.innerHTML = `
            <div class="p-4 text-center text-gray-500">
                <i class="fas fa-exclamation-circle mb-2 text-2xl"></i>
                <p class="text-sm">All products are already selected in other rows</p>
            </div>
        `;
        return;
    }
    
    availableProducts.forEach(product => {
        const isSelected = selectedProductId == product.product_id;
        const productItem = document.createElement('div');
        productItem.className = `p-3 cursor-pointer transition-colors duration-200 hover:bg-gray-50 flex items-center justify-between ${isSelected ? 'bg-emerald-50 border-l-4 border-emerald-500' : ''}`;
        productItem.innerHTML = `
            <div class="flex items-center gap-3">
                <div class="w-8 h-8 bg-gradient-to-br from-purple-100 to-purple-200 rounded-lg flex items-center justify-center">
                    <i class="fas fa-box text-purple-600 text-sm"></i>
                </div>
                <div>
                    <div class="font-medium text-gray-900">${product.product_name}</div>
                    <div class="text-sm text-gray-500">${product.barcode ? `Code: ${product.barcode}` : 'No barcode'}</div>
                </div>
            </div>
            <div class="flex items-center">
                ${isSelected ? '<i class="fas fa-check text-emerald-500"></i>' : '<i class="fas fa-plus text-gray-400"></i>'}
            </div>
        `;
        
        productItem.addEventListener('click', () => selectProduct(container, product));
        productsList.appendChild(productItem);
    });
}


// function selectProduct(container, product) {
//     const selectedProductsContainer = container.querySelector('.selected-products');
//     const hiddenInput = container.querySelector('.selected-product-id');
//     const dropdown = container.querySelector('.multi-select-dropdown');
//     const dropdownArrow = container.querySelector('.dropdown-arrow');
//     const row = container.closest('tr');
//     const unitCostInput = row.querySelector('.unit-cost-input');
    
//     // Clear previous selection completely
//     selectedProductsContainer.innerHTML = '';
    
//     // Create product tag
//     const tag = document.createElement('div');
//     tag.className = 'bg-gradient-to-r from-emerald-500 to-emerald-600 text-white px-3 py-1 rounded-lg text-sm flex items-center gap-2 animate-fadeIn';
//     tag.innerHTML = `
//         <span>${product.product_name}</span>
//         <button type="button" class="remove-product-btn w-4 h-4 bg-white/20 hover:bg-white/30 rounded-full flex items-center justify-center transition-colors duration-200">
//             <i class="fas fa-times text-xs"></i>
//         </button>
//     `;
    
//     // Add remove functionality
//     const removeBtn = tag.querySelector('.remove-product-btn');
//     removeBtn.addEventListener('click', (e) => {
//         e.stopPropagation();
//         clearProductSelection(container);
//     });
    
//     selectedProductsContainer.appendChild(tag);
    
//     // Set hidden input value
//     hiddenInput.value = product.product_id;
    
//     // Set unit price if available
//     if (product.selling_price) {
//         unitCostInput.value = product.selling_price;
//         updateItemTotal({ target: unitCostInput });
//     }
    
//     // Close dropdown
//     dropdown.classList.add('hidden');
//     dropdownArrow.style.transform = 'rotate(0deg)';
    
//     // Update products list to reflect the new selection
//     renderProductsList(container.querySelector('.products-list'), container);
    
//     // Clear search input
//     const searchInput = container.querySelector('.product-search');
//     searchInput.value = '';
// }
function selectProduct(container, product) {
    const selectedProductsContainer = container.querySelector('.selected-products');
    const hiddenInput = container.querySelector('.selected-product-id');
    const dropdown = container.querySelector('.multi-select-dropdown');
    const dropdownArrow = container.querySelector('.dropdown-arrow');
    const row = container.closest('tr');
    const unitCostInput = row.querySelector('.unit-cost-input');
    
    // Clear previous selection completely
    selectedProductsContainer.innerHTML = '';
    
    // Create product tag
    const tag = document.createElement('div');
    tag.className = 'bg-gradient-to-r from-emerald-500 to-emerald-600 text-white px-3 py-1 rounded-lg text-sm flex items-center gap-2 animate-fadeIn';
    tag.innerHTML = `
        <span>${product.product_name}</span>
        <button type="button" class="remove-product-btn w-4 h-4 bg-white/20 hover:bg-white/30 rounded-full flex items-center justify-center transition-colors duration-200">
            <i class="fas fa-times text-xs"></i>
        </button>
    `;
    
    // Add remove functionality
    const removeBtn = tag.querySelector('.remove-product-btn');
    removeBtn.addEventListener('click', (e) => {
        e.stopPropagation();
        clearProductSelection(container);
    });
    
    selectedProductsContainer.appendChild(tag);
    
    // Set hidden input value
    hiddenInput.value = product.product_id;
    
    // Set unit price if available
    if (product.selling_price) {
        unitCostInput.value = product.selling_price;
        updateItemTotal({ target: unitCostInput });
    }
    
    // Close dropdown
    dropdown.classList.add('hidden');
    dropdownArrow.style.transform = 'rotate(0deg)';
    
    // Update ALL product dropdowns to reflect the new selection
    updateAllProductDropdowns();
    
    // Clear search input
    const searchInput = container.querySelector('.product-search');
    searchInput.value = '';
}


// function clearProductSelection(container) {
//     const selectedProductsContainer = container.querySelector('.selected-products');
//     const hiddenInput = container.querySelector('.selected-product-id');
//     const row = container.closest('tr');
//     const unitCostInput = row.querySelector('.unit-cost-input');
//     const searchInput = container.querySelector('.product-search');
    
//     // Clear selection completely
//     selectedProductsContainer.innerHTML = '';
//     hiddenInput.value = '';
//     unitCostInput.value = '';
    
//     // Add placeholder back
//     const placeholderSpan = document.createElement('span');
//     placeholderSpan.className = 'placeholder-text text-slate-400 text-sm';
//     placeholderSpan.textContent = 'Select product...';
//     selectedProductsContainer.appendChild(placeholderSpan);
    
//     // Clear search
//     searchInput.value = '';
    
//     // Update item total
//     updateItemTotal({ target: unitCostInput });
    
//     // Update products list to remove selection highlighting
//     renderProductsList(container.querySelector('.products-list'), container);
// }


function clearProductSelection(container) {
    const selectedProductsContainer = container.querySelector('.selected-products');
    const hiddenInput = container.querySelector('.selected-product-id');
    const row = container.closest('tr');
    const unitCostInput = row.querySelector('.unit-cost-input');
    const searchInput = container.querySelector('.product-search');
    
    // Clear selection completely
    selectedProductsContainer.innerHTML = '';
    hiddenInput.value = '';
    unitCostInput.value = '';
    
    // Add placeholder back
    const placeholderSpan = document.createElement('span');
    placeholderSpan.className = 'placeholder-text text-slate-400 text-sm';
    placeholderSpan.textContent = 'Select product...';
    selectedProductsContainer.appendChild(placeholderSpan);
    
    // Clear search
    searchInput.value = '';
    
    // Update item total
    updateItemTotal({ target: unitCostInput });
    
    // Update ALL product dropdowns to reflect the removed selection
    updateAllProductDropdowns();
}



// function filterProducts(container, searchTerm) {
//     const productsList = container.querySelector('.products-list');
//     const term = searchTerm.toLowerCase();
//     const filteredProducts = supplierProducts.filter(product => 
//         product.product_name.toLowerCase().includes(term) ||
//         (product.barcode && product.barcode.toLowerCase().includes(term))
//     );
    
//     productsList.innerHTML = '';
    
//     if (filteredProducts.length === 0) {
//         productsList.innerHTML = `
//             <div class="p-4 text-center text-gray-500">
//                 <i class="fas fa-search mb-2 text-2xl"></i>
//                 <p class="text-sm">No products found</p>
//             </div>
//         `;
//         return;
//     }
    
//     const selectedProductId = container.querySelector('.selected-product-id').value;
    
//     filteredProducts.forEach(product => {
//         const isSelected = selectedProductId == product.product_id;
//         const productItem = document.createElement('div');
//         productItem.className = `p-3 cursor-pointer transition-colors duration-200 hover:bg-gray-50 flex items-center justify-between ${isSelected ? 'bg-emerald-50 border-l-4 border-emerald-500' : ''}`;
//         productItem.innerHTML = `
//             <div class="flex items-center gap-3">
//                 <div class="w-8 h-8 bg-gradient-to-br from-purple-100 to-purple-200 rounded-lg flex items-center justify-center">
//                     <i class="fas fa-box text-purple-600 text-sm"></i>
//                 </div>
//                 <div>
//                     <div class="font-medium text-gray-900">${product.product_name}</div>
//                     <div class="text-sm text-gray-500">${product.barcode ? `Code: ${product.barcode}` : 'No barcode'}</div>
//                 </div>
//             </div>
//             <div class="flex items-center">
//                 ${isSelected ? '<i class="fas fa-check text-emerald-500"></i>' : '<i class="fas fa-plus text-gray-400"></i>'}
//             </div>
//         `;
        
//         productItem.addEventListener('click', () => selectProduct(container, product));
//         productsList.appendChild(productItem);
//     });
// }



function filterProducts(container, searchTerm) {
    const productsList = container.querySelector('.products-list');
    const term = searchTerm.toLowerCase();
    
    // Get all currently selected product IDs from other rows
    const selectedProductIds = [];
    document.querySelectorAll('.selected-product-id').forEach(input => {
        if (input.value && input !== container.querySelector('.selected-product-id')) {
            selectedProductIds.push(input.value);
        }
    });
    
    const selectedProductId = container.querySelector('.selected-product-id').value;
    
    // Filter products based on search term and exclude already selected ones
    const filteredProducts = supplierProducts.filter(product => 
        (product.product_name.toLowerCase().includes(term) ||
        (product.barcode && product.barcode.toLowerCase().includes(term))) &&
        (!selectedProductIds.includes(String(product.product_id)) || 
         product.product_id == selectedProductId) // Include the currently selected product
    );
    
    productsList.innerHTML = '';
    
    if (filteredProducts.length === 0) {
        productsList.innerHTML = `
            <div class="p-4 text-center text-gray-500">
                <i class="fas fa-search mb-2 text-2xl"></i>
                <p class="text-sm">No products found</p>
            </div>
        `;
        return;
    }
    
    filteredProducts.forEach(product => {
        const isSelected = selectedProductId == product.product_id;
        const productItem = document.createElement('div');
        productItem.className = `p-3 cursor-pointer transition-colors duration-200 hover:bg-gray-50 flex items-center justify-between ${isSelected ? 'bg-emerald-50 border-l-4 border-emerald-500' : ''}`;
        productItem.innerHTML = `
            <div class="flex items-center gap-3">
                <div class="w-8 h-8 bg-gradient-to-br from-purple-100 to-purple-200 rounded-lg flex items-center justify-center">
                    <i class="fas fa-box text-purple-600 text-sm"></i>
                </div>
                <div>
                    <div class="font-medium text-gray-900">${product.product_name}</div>
                    <div class="text-sm text-gray-500">${product.barcode ? `Code: ${product.barcode}` : 'No barcode'}</div>
                </div>
            </div>
            <div class="flex items-center">
                ${isSelected ? '<i class="fas fa-check text-emerald-500"></i>' : '<i class="fas fa-plus text-gray-400"></i>'}
            </div>
        `;
        
        productItem.addEventListener('click', () => selectProduct(container, product));
        productsList.appendChild(productItem);
    });
}

function updateAllProductDropdowns() {
    const productContainers = itemsTableBody.querySelectorAll('.product-multi-select-container');
    productContainers.forEach(container => {
        const productsList = container.querySelector('.products-list');
        renderProductsList(productsList, container);
    });
}



function addItemRow() {
    if (!supplierSelect.value) {
        showNotification('Please select a supplier first', 'error');
        return;
    }
    
    if (supplierProducts.length === 0) {
        showNotification('No products available for selected supplier', 'error');
        return;
    }
    
    itemCounter++;
    const row = document.createElement('tr');
    row.className = 'border-b border-slate-100 hover:bg-slate-50 transition-colors duration-200';
    row.dataset.itemId = itemCounter;
    
    row.innerHTML = `
        <td class="py-4 pr-4">
            ${createMultiSelectDropdown(itemCounter)}
        </td>
        <td class="py-4 px-4">
            <input type="number" name="quantity[]" required min="1" step="0.01"
                class="w-full px-3 py-3 bg-white border-2 border-slate-200 rounded-xl focus:ring-4 focus:ring-emerald-500/20 focus:border-emerald-500 transition-all duration-200 text-sm quantity-input"
                placeholder="0">
        </td>
        <td class="py-4 px-4">
            <input type="number" name="unit_price[]" min="0" step="0.01"
                class="w-full px-3 py-3 bg-white border-2 border-slate-200 rounded-xl focus:ring-4 focus:ring-emerald-500/20 focus:border-emerald-500 transition-all duration-200 text-sm unit-cost-input"
                placeholder="0.00">
        </td>
        <td class="py-4 px-4">
            <div class="text-lg font-bold text-emerald-700 item-total">₱0.00</div>
        </td>
        <td class="py-4 pl-4">
            <button type="button" class="remove-item-btn w-10 h-10 bg-gradient-to-r from-red-500 to-red-600 hover:from-red-600 hover:to-red-700 text-white rounded-xl flex items-center justify-center shadow-lg hover:shadow-xl transition-all duration-200 hover:scale-105">
                <i class="fas fa-trash text-sm"></i>
            </button>
        </td>
    `;
    
    itemsTableBody.appendChild(row);
    
    // Initialize the multi-select dropdown
    const container = row.querySelector('.product-multi-select-container');
    const multiSelectInput = container.querySelector('.multi-select-input');
    const multiSelectDropdown = container.querySelector('.multi-select-dropdown');
    const productSearch = container.querySelector('.product-search');
    const dropdownArrow = container.querySelector('.dropdown-arrow');
    
    // Populate products list
    renderProductsList(container.querySelector('.products-list'), container);
    
    // Add event listeners for the multi-select
    multiSelectInput.addEventListener('click', (e) => {
        e.stopPropagation();
         const isOpen = !multiSelectDropdown.classList.contains('hidden');
        
        // Close all other dropdowns
        document.querySelectorAll('.multi-select-dropdown').forEach(dropdown => {
            if (dropdown !== multiSelectDropdown) {
                dropdown.classList.add('hidden');
                dropdown.closest('.product-multi-select-container').querySelector('.dropdown-arrow').style.transform = 'rotate(0deg)';
            }
        });
        
        if (isOpen) {
            multiSelectDropdown.classList.add('hidden');
            dropdownArrow.style.transform = 'rotate(0deg)';
        } else {
            multiSelectDropdown.classList.remove('hidden');
            dropdownArrow.style.transform = 'rotate(180deg)';
            productSearch.focus();
        }
    });
    
    // Add search functionality with better event handling
    productSearch.addEventListener('input', (e) => {
        filterProducts(container, e.target.value);
    });
    
    // Prevent dropdown from closing when clicking inside it
    multiSelectDropdown.addEventListener('click', (e) => {
        e.stopPropagation();
    });
    
    updateItemsDisplay();

    const quantityInput = row.querySelector('.quantity-input');
    const unitCostInput = row.querySelector('.unit-cost-input');
    const removeBtn = row.querySelector('.remove-item-btn');
    
    [quantityInput, unitCostInput].forEach(input => {
        input.addEventListener('input', updateItemTotal);
    });
    
    removeBtn.addEventListener('click', () => removeItemRow(row));
}

function removeItemRow(row) {
    row.remove();
    updateItemsDisplay();
    updateSummary();
}

function updateItemTotal(event) {
    const row = event.target.closest('tr');
    const quantity = parseFloat(row.querySelector('.quantity-input').value) || 0;
    const unitCost = parseFloat(row.querySelector('.unit-cost-input').value) || 0;
    const total = quantity * unitCost;
    
    row.querySelector('.item-total').textContent = `₱${total.toFixed(2)}`;
    updateSummary();
}

function updateItemsDisplay() {
    const hasItems = itemsTableBody.children.length > 0;
    noItemsMessage.style.display = hasItems ? 'none' : 'block';
    itemsSummary.style.display = hasItems ? 'block' : 'none';
}

function updateSummary() {
    const rows = itemsTableBody.querySelectorAll('tr');
    let totalItems = 0;
    let totalQuantity = 0;
    let grandTotal = 0;
    
    rows.forEach(row => {
        const quantity = parseFloat(row.querySelector('.quantity-input').value) || 0;
        const unitCost = parseFloat(row.querySelector('.unit-cost-input').value) || 0;
        
        if (quantity > 0) {
            totalItems++;
            totalQuantity += quantity;
            grandTotal += (quantity * unitCost);
        }
    });
    
    document.querySelector('#total-items').textContent = totalItems;
    document.querySelector('#total-quantity').textContent = totalQuantity.toFixed(2);
    document.querySelector('#grand-total').textContent = grandTotal.toFixed(2);
}

async function handleFormSubmit(e) {
    e.preventDefault();

    const warehouseId = document.querySelector('input[name="warehouse_id"]').value;
    if (!warehouseId) {
        showNotification('No warehouse assigned', 'error');
        return;
    }
    
    if (!supplierSelect.value) {
        showNotification('Please select a supplier', 'error');
        return;
    }
    
    if (itemsTableBody.children.length === 0) {
        showNotification('Please add at least one item', 'error');
        return;
    }
    
    console.log('Form warehouse ID: ', warehouseId);
    console.log('Form user ID: ',  LoginApiService.getCurrentUser().user_id);
    
    // Collect form data
    const formData = new FormData(stockReceiveForm);
    const receiptData = {
        created_by: LoginApiService.getCurrentUser().user_id,
        supplier_id: formData.get('supplier_id'),
        warehouse_id: warehouseId,
        order_date: formData.get('order_date'),
        items: []
    };
    
    // Collect items data
    const productIds = formData.getAll('product_id[]');
    const quantities = formData.getAll('quantity[]');
    const unitCosts = formData.getAll('unit_price[]');
    
    for (let i = 0; i < productIds.length; i++) {
        if (productIds[i] && quantities[i] && parseFloat(quantities[i]) > 0) {
            receiptData.items.push({
                product_id: productIds[i],
                quantity: parseFloat(quantities[i]),
                unit_price: parseFloat(unitCosts[i]) || 0
            });
        }
    }
    
    if (receiptData.items.length === 0) {
        showNotification('Please add valid items with quantities', 'error');
        return;
    }
    
    // Show loading state
    const loadingOverlay = document.querySelector('#loading-overlay');
    loadingOverlay.classList.remove('hidden');
    
    try {
        const response = await StockInApiService.createOrderAndReceiveStock(receiptData);
        
        if (response.status === 'success') {
            showNotification('Stock receipt created successfully!', 'success');
            // Redirect back to stock in page after a short delay
            setTimeout(() => {
                window.location.href = 'stock-in.html';
            }, 1500);
        } else {
            showNotification(response.message || 'Operation failed', 'error');
        }
    } catch (error) {
        console.error('Error saving stock receipt:', error);
        showNotification('Error saving stock receipt: ' + (error.response?.data?.message || error.message), 'error');
    } finally {
        loadingOverlay.classList.add('hidden');
    }
}

// Close dropdowns when clicking outside - improved version
document.addEventListener('click', (e) => {
    const multiSelectContainers = document.querySelectorAll('.product-multi-select-container');
    multiSelectContainers.forEach(container => {
        if (!container.contains(e.target)) {
            const dropdown = container.querySelector('.multi-select-dropdown');
            const arrow = container.querySelector('.dropdown-arrow');
            dropdown.classList.add('hidden');
            arrow.style.transform = 'rotate(0deg)';
        }
    });
});

// Event listeners
addItemBtns.forEach(btn => {
    btn.addEventListener('click', addItemRow);
});
stockReceiveForm.addEventListener('submit', handleFormSubmit);

// Initialize the page when DOM is loaded
document.addEventListener('DOMContentLoaded', initializePage);

// Notification function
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