// poUtils.js - Refactored to match POS structure and functionality
import PoApiService from './poApiService.js';
import AuthService from '../../../login/api/authService.js';

// Constants
const PRODUCTS_PER_SEARCH = 20;
const SEARCH_DEBOUNCE_DELAY = 300;
const NOTIFICATION_DURATION = 4000;
const userDetail =  await AuthService.getCurrentUser();

// State management
let currentSupplierId = null;
let cartItems = [];
let supplierProducts = [];
let suppliers = [];
let activeDropdown = null;
let activeProductIndex = -1;
let searchTimeout = null;
let activeCartRowIndex = -1;
let isSubmitting = false;

// DOM elements cache - Combined and properly scoped
const elements = {
    // Form elements
    purchaseOrderForm: document.querySelector('#purchase-order-form'),
    submitBtn: document.querySelector('button[type="submit"]'),
    loadingOverlay: document.getElementById('loading-overlay'),
    
    // Supplier elements
    supplierContainer: document.querySelector('.supplier-multi-select-container'),
    supplierInput: document.querySelector('.supplier-multi-select-container .multi-select-input'),
    supplierDropdown: document.querySelector('.supplier-multi-select-container .multi-select-dropdown'),
    supplierSearch: document.querySelector('.supplier-search'),
    suppliersList: document.querySelector('.suppliers-list'),
    selectedSuppliersContainer: document.querySelector('.selected-suppliers'),
    supplierDropdownArrow: document.querySelector('.supplier-multi-select-container .dropdown-arrow'),
    supplierPlaceholder: document.querySelector('.supplier-multi-select-container .placeholder-text'),
    
    // Product elements - properly scoped to product container
    productContainer: document.querySelector('.product-multi-select-container'),
    productInput: document.querySelector('.product-multi-select-container .multi-select-input'),
    productDropdown: document.querySelector('.product-multi-select-container .multi-select-dropdown'),
    productSearch: document.querySelector('.product-multi-select-container .product-search'),
    productsList: document.querySelector('.product-multi-select-container .products-list'),
    selectedProductsContainer: document.querySelector('.product-multi-select-container .selected-products'),
    productDropdownArrow: document.querySelector('.product-multi-select-container .dropdown-arrow'),
    
    // Cart elements
    cartItemsContainer: document.getElementById('items-table-body'),
    emptyCart: document.getElementById('no-items-message'),
    cartSummary: document.getElementById('items-summary'),
    cartItemCount: document.getElementById('total-items'),
    cartTotal: document.getElementById('grand-total'),
    
    // Legacy aliases for backward compatibility (will be removed)
    multiSelectInput: document.querySelector('.product-multi-select-container .multi-select-input'),
    multiSelectDropdown: document.querySelector('.product-multi-select-container .multi-select-dropdown'),
    selectedProductsContainer: document.querySelector('.product-multi-select-container .selected-products'),
    dropdownArrow: document.querySelector('.product-multi-select-container .dropdown-arrow')
};

// ==================== INITIALIZATION ====================

export async function initializePO() {
    try {
        await loadInitialData();
        initializeUI();
        setupAllEventListeners();
        showNotification(`Loaded ${suppliers.length} suppliers`, 'success');
    } catch (error) {
        handleInitializationError(error);
    }
}

async function loadInitialData() {
    const suppliersResponse = await PoApiService.getAllSuppliers();
    if (suppliersResponse.status !== 'success') {
        throw new Error(suppliersResponse.message || 'Failed to load suppliers');
    }
    suppliers = suppliersResponse.data;
    
    // Only set default date if the input exists
    const orderDateInput = document.querySelector('input[name="order_date"]');
    if (orderDateInput) {
        const today = new Date().toISOString().split('T')[0];
        orderDateInput.value = today;
    }
}

function initializeUI() {
    setupSupplierDropdown();
    renderSuppliersList();
    updateCartUI();
}

function setupAllEventListeners() {
    setupKeyboardShortcuts();
    setupSupplierEventListeners();
    setupProductEventListeners();
    setupCartEventListeners();
    setupFormEventListeners();
}

// function setupKeyboardShortcuts() {
//     document.addEventListener('keydown', (e) => {
//         // Only handle if not typing in an input field
//         if (e.target.tagName === 'INPUT' || e.target.tagName === 'TEXTAREA' || e.target.tagName === 'SELECT') {
//             return;
//         }

//         if (e.ctrlKey && e.key === 's') {
//             e.preventDefault();
//             focusSupplierSearch();
//         } else if (e.ctrlKey && e.key === 'p') {
//             e.preventDefault();
//             focusProductSearch();
//         } else if (e.ctrlKey && e.key === 'q') {
//             e.preventDefault();
//             focusCartTable();
//         } else if (e.ctrlKey && e.key === 'Enter') {
//             e.preventDefault();
//             if (!isSubmitting) {
//                 submitForm();
//             }
//         }
//     });
// }
function setupKeyboardShortcuts() {
    document.addEventListener('keydown', (e) => {
        // Handle Ctrl+C for form submission globally (even in input fields)
        if (e.ctrlKey && e.key === 'c') {
            e.preventDefault();
            if (!isSubmitting) {
                submitForm();
            }
            return;
        }

        // Only handle other shortcuts if not typing in an input field
        if (e.target.tagName === 'INPUT' || e.target.tagName === 'TEXTAREA' || e.target.tagName === 'SELECT') {
            return;
        }

        if (e.ctrlKey && e.key === 's') {
            e.preventDefault();
            focusSupplierSearch();
        } else if (e.ctrlKey && e.key === 'p') {
            e.preventDefault();
            focusProductSearch();
        } else if (e.ctrlKey && e.key === 'q') {
            e.preventDefault();
            focusCartTable();
        }
    });
}

function setupSupplierEventListeners() {
    // Supplier dropdown click
    if (elements.supplierInput) {
        elements.supplierInput.addEventListener('click', (e) => {
            e.preventDefault();
            e.stopPropagation();
            toggleSupplierDropdown();
        });
    }

    // Supplier search input
    if (elements.supplierSearch) {
        elements.supplierSearch.addEventListener('input', (e) => {
            filterSuppliersWithDebounce(e.target.value);
        });

        elements.supplierSearch.addEventListener('keydown', handleSupplierSearchKeydown);
    }

    // Click outside to close supplier dropdown
    document.addEventListener('click', (e) => {
        if (elements.supplierDropdown && 
            !elements.supplierDropdown.contains(e.target) && 
            !elements.supplierInput?.contains(e.target)) {
            closeSupplierDropdown();
        }
    });
}

function handleSupplierSearchKeydown(e) {
    const supplierItems = document.querySelectorAll('.supplier-item');
    
    switch(e.key) {
        case 'ArrowDown':
            e.preventDefault();
            activeProductIndex = Math.min(activeProductIndex + 1, supplierItems.length - 1);
            highlightSupplier(activeProductIndex);
            break;
        case 'ArrowUp':
            e.preventDefault();
            activeProductIndex = Math.max(activeProductIndex - 1, 0);
            highlightSupplier(activeProductIndex);
            break;
        case 'Enter':
            e.preventDefault();
            selectHighlightedSupplier();
            break;
        case 'Escape':
            e.preventDefault();
            closeSupplierDropdown();
            break;
    }
}

function handleProductSearchKeydown(e) {
    const productItems = elements.productsList.querySelectorAll('.product-item');
    
    switch(e.key) {
        case 'ArrowDown':
            e.preventDefault();
            activeProductIndex = Math.min(activeProductIndex + 1, productItems.length - 1);
            highlightProduct(activeProductIndex);
            break;
        case 'ArrowUp':
            e.preventDefault();
            activeProductIndex = Math.max(activeProductIndex - 1, 0);
            highlightProduct(activeProductIndex);
            break;
        case 'Enter':
            e.preventDefault();
            selectHighlightedProduct();
            break;
        case 'Escape':
            e.preventDefault();
            closeDropdown();
            break;
    }
}

function focusSupplierSearch() {
    if (!elements.supplierSearch || !elements.supplierInput) {
        showNotification('Supplier search not available', 'warning');
        return;
    }
    
    openSupplierDropdown();
    setTimeout(() => {
        elements.supplierSearch.focus();
    }, 100);
}

function focusProductSearch() {
    if (!currentSupplierId) {
        showNotification('Please select a supplier first', 'warning');
        focusSupplierSearch();
        return;
    }
    
    if (elements.productSearch) {
        openDropdown();
        setTimeout(() => {
            elements.productSearch.focus();
        }, 100);
    }
}

function focusCartTable() {
    const cartRows = elements.cartItemsContainer.querySelectorAll('.cart-row');
    if (cartRows.length > 0) {
        cartRows[0].focus();
        activeCartRowIndex = 0;
    } else {
        showNotification('No items in cart', 'info');
    }
}

// ==================== DROPDOWN TOGGLE FUNCTIONS ====================

function toggleSupplierDropdown() {
    if (elements.supplierDropdown) {
        if (elements.supplierDropdown.classList.contains('hidden')) {
            openSupplierDropdown();
        } else {
            closeSupplierDropdown();
        }
    }
}

function toggleProductDropdown() {
    if (elements.productDropdown) {
        if (elements.productDropdown.classList.contains('hidden')) {
            openDropdown();
        } else {
            closeDropdown();
        }
    }
}

function setupProductEventListeners() {
    // Product dropdown
    if (elements.productInput) {
        elements.productInput.addEventListener('click', (e) => {
            e.preventDefault();
            e.stopPropagation();
            
            if (!currentSupplierId) {
                showNotification('Please select a supplier first', 'warning');
                return;
            }
            
            toggleProductDropdown();
        });
    }

    // Product search
    if (elements.productSearch) {
        elements.productSearch.addEventListener('input', (e) => {
            filterProductsWithDebounce(e.target.value);
        });

        elements.productSearch.addEventListener('keydown', handleProductSearchKeydown);
    }

    // Click outside to close product dropdown
    document.addEventListener('click', (e) => {
        if (elements.productDropdown && 
            !elements.productDropdown.contains(e.target) && 
            !elements.productInput?.contains(e.target)) {
            closeDropdown();
        }
    });
}

function setupCartEventListeners() {
    // Cart item quantity and price changes
    document.addEventListener('input', (e) => {
        if (e.target.classList.contains('quantity-input')) {
            handleQuantityChange(e);
        } else if (e.target.classList.contains('unit-cost-input')) {
            handleUnitCostChange(e);
        }
    });
    
    // Add blur handler for proper validation when editing is finished
    setupQuantityBlurHandler();
}

function setupFormEventListeners() {
    if (elements.purchaseOrderForm) {
        elements.purchaseOrderForm.addEventListener('submit', handleFormSubmit);
    }
}

function calculateTotals() {
    const totals = {
        subtotal: 0,
        tax: 0,
        total: 0,
        totalQuantity: 0,
        itemCount: cartItems.length
    };

    cartItems.forEach(item => {
        totals.subtotal += item.total;
        totals.totalQuantity += item.quantity;
    });

    // For purchase orders, typically no tax is calculated
    totals.tax = 0;
    totals.total = totals.subtotal + totals.tax;

    return totals;
}

function handleInitializationError(error) {
    console.error('Error initializing PO:', error);
    showNotification(`Error: ${error.message}`, 'error');
    renderErrorState();
}

function renderErrorState() {
    if (elements.supplierContainer) {
        elements.supplierContainer.innerHTML = `
            <div class="p-4 text-center text-red-500">
                <i class="fas fa-exclamation-triangle text-2xl mb-2"></i>
                <p>Error loading suppliers</p>
                <button class="mt-2 px-4 py-2 bg-blue-500 text-white rounded-lg hover:bg-blue-600 transition-colors duration-200" onclick="location.reload()">
                    Retry
                </button>
            </div>
        `;
    }
}

// ==================== SUPPLIER DROPDOWN SETUP ====================

function setupSupplierDropdown() {
    // Verify elements exist
    if (!elements.supplierContainer) {
        console.error('Supplier dropdown container not found');
        return;
    }
    
    // Log for debugging
    console.log('Supplier elements found:', {
        container: !!elements.supplierContainer,
        input: !!elements.supplierInput,
        dropdown: !!elements.supplierDropdown,
        search: !!elements.supplierSearch,
        list: !!elements.suppliersList
    });
}

function renderSuppliersList(searchTerm = '') {
    if (!elements.suppliersList) {
        console.error('Suppliers list container not found');
        return;
    }
    
    elements.suppliersList.innerHTML = '';
    
    if (suppliers.length === 0) {
        renderEmptySuppliersState();
        return;
    }
    
    const filteredSuppliers = filterSuppliers(searchTerm);
    
    if (filteredSuppliers.length === 0) {
        renderNoSuppliersFoundState();
        return;
    }
    
    renderSupplierItems(filteredSuppliers);
    resetSupplierHighlight(filteredSuppliers.length);
}

function filterSuppliers(searchTerm) {
    if (!searchTerm.trim()) {
        return suppliers.slice(0, PRODUCTS_PER_SEARCH);
    }
    
    const term = searchTerm.toLowerCase();
    return suppliers
        .filter(supplier =>
            supplier.supplier_name.toLowerCase().includes(term) ||
            (supplier.contact_person && supplier.contact_person.toLowerCase().includes(term))
        )
        .slice(0, PRODUCTS_PER_SEARCH);
}

function renderEmptySuppliersState() {
    if (!elements.suppliersList) return;
    
    elements.suppliersList.innerHTML = `
        <div class="p-4 text-center text-slate-500">
            <i class="fas fa-building text-2xl mb-2"></i>
            <p>No suppliers available</p>
        </div>
    `;
}

function renderNoSuppliersFoundState() {
    if (!elements.suppliersList) return;
    
    elements.suppliersList.innerHTML = `
        <div class="p-4 text-center text-slate-500">
            <i class="fas fa-search text-2xl mb-2"></i>
            <p>No suppliers found</p>
        </div>
    `;
}

function renderSupplierItems(filteredSuppliers) {
    if (!elements.suppliersList) {
        console.error('Suppliers list not found in renderSupplierItems');
        return;
    }
    
    filteredSuppliers.forEach((supplier, index) => {
        const supplierItem = createSupplierItem(supplier, index);
        elements.suppliersList.appendChild(supplierItem);
    });
}

function createSupplierItem(supplier, index) {
    const supplierItem = document.createElement('div');
    supplierItem.className = 'p-3 cursor-pointer transition-colors duration-200 hover:bg-blue-50 flex items-center justify-between supplier-item';
    supplierItem.dataset.supplierId = supplier.supplier_id;
    supplierItem.dataset.index = index;
    supplierItem.innerHTML = generateSupplierItemHTML(supplier);
    
    supplierItem.addEventListener('click', () => handleSupplierSelection(supplier));
    
    return supplierItem;
}

function generateSupplierItemHTML(supplier) {
    return `
        <div class="flex items-center gap-3">
            <div class="w-10 h-10 bg-gradient-to-br from-purple-400 to-purple-500 rounded-lg flex items-center justify-center">
                <i class="fas fa-building text-white text-sm"></i>
            </div>
            <div>
                <div class="font-medium text-gray-900">${supplier.supplier_name}</div>
                <div class="text-sm text-gray-500">
                    ${supplier.contact_person || 'No contact info'}
                </div>
            </div>
        </div>
        <div class="text-right">
            <button class="mt-1 px-2 py-1 bg-purple-500 hover:bg-purple-600 text-white text-xs rounded-lg transition-colors duration-200">
                <i class="fas fa-plus"></i> Select
            </button>
        </div>
    `;
}

async function handleSupplierSelection(supplier) {
    currentSupplierId = supplier.supplier_id;
    
    // Update UI - replace placeholder with selected supplier
    if (elements.selectedSuppliersContainer) {
        elements.selectedSuppliersContainer.innerHTML = `
            <div class="flex items-center gap-2 bg-purple-100 text-purple-800 px-3 py-1 rounded-lg text-sm">
                <i class="fas fa-building"></i>
                <span>${supplier.supplier_name}</span>
            </div>
        `;
    }
    
    closeSupplierDropdown();
    clearSupplierSearch();
    
    // Load supplier products
    await loadSupplierProducts(supplier.supplier_id);
    
    showNotification(`Supplier selected: ${supplier.supplier_name}`, 'success');
}

async function loadSupplierProducts(supplierId) {
    try {
        const response = await PoApiService.getSupplierProducts(supplierId);
        console.log("Supplier Products Data: ", response)
        
        if (response.status === 'success') {
            supplierProducts = processSupplierProductsData(response.data);
            renderProductsList();
            showNotification(`Loaded ${supplierProducts.length} available products`, 'success');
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

function processSupplierProductsData(products) {
    return products
        .filter(product => product.product_active == 1 && product.supplier_product_active == 1)
        .map(product => ({
            ...product,
            warehouse_stock: parseInt(product.warehouse_stock || 0),
            unit_cost: parseFloat(product.unit_cost || 0)
        }));
}

function resetSupplierHighlight(supplierCount) {
    activeProductIndex = -1;
    if (supplierCount > 0) {
        highlightSupplier(0);
    }
}

// ==================== PRODUCT RENDERING ====================

function renderProductsList(searchTerm = '') {
    if (!elements.productsList) return;
    
    elements.productsList.innerHTML = '';
    
    if (supplierProducts.length === 0) {
        renderEmptyProductsState();
        return;
    }
    
    const filteredProducts = filterProducts(searchTerm);
    
    if (filteredProducts.length === 0) {
        renderNoResultsState();
        return;
    }
    
    renderProductItems(filteredProducts);
    resetProductHighlight(filteredProducts.length);
}

function filterProducts(searchTerm) {
    // Get cart item IDs to exclude from dropdown
    const cartProductIds = cartItems.map(item => item.product_id);
    
    let availableProducts = supplierProducts.filter(product => 
        !cartProductIds.includes(product.product_id)
    );
    
    if (!searchTerm.trim()) {
        return availableProducts.slice(0, PRODUCTS_PER_SEARCH);
    }
    
    const term = searchTerm.toLowerCase();
    return availableProducts
        .filter(product =>
            product.product_name.toLowerCase().includes(term) ||
            (product.barcode && product.barcode.toLowerCase().includes(term))
        )
        .slice(0, PRODUCTS_PER_SEARCH);
}

function renderEmptyProductsState() {
    elements.productsList.innerHTML = `
        <div class="p-4 text-center text-slate-500">
            <i class="fas fa-search text-2xl mb-2"></i>
            <p>Select a supplier first</p>
        </div>
    `;
}

function renderNoResultsState() {
    const cartProductIds = cartItems.map(item => item.product_id);
    const allProductsInCart = supplierProducts.every(product => 
        cartProductIds.includes(product.product_id)
    );
    
    if (allProductsInCart && cartItems.length > 0) {
        elements.productsList.innerHTML = `
            <div class="p-4 text-center text-slate-500">
                <i class="fas fa-check-circle text-2xl mb-2 text-purple-500"></i>
                <p>All products are already in cart</p>
            </div>
        `;
    } else {
        elements.productsList.innerHTML = `
            <div class="p-4 text-center text-slate-500">
                <i class="fas fa-search text-2xl mb-2"></i>
                <p>No products found</p>
            </div>
        `;
    }
}

function renderProductItems(products) {
    products.forEach((product, index) => {
        const productItem = createProductItem(product, index);
        elements.productsList.appendChild(productItem);
    });
}

function createProductItem(product, index) {
    const productItem = document.createElement('div');
    productItem.className = 'p-3 cursor-pointer transition-colors duration-200 hover:bg-blue-50 flex items-center justify-between product-item';
    productItem.dataset.productId = product.product_id;
    productItem.dataset.index = index;
    productItem.innerHTML = generateProductItemHTML(product);
    
    productItem.addEventListener('click', () => handleProductSelection(product));
    
    return productItem;
}

function generateProductItemHTML(product) {
    const maxStock = parseInt(product.max_stock_level || 0);
    const currentStock = parseInt(product.warehouse_stock || 0);
    const suggestedQuantity = Math.max(1, maxStock - currentStock);
    
    return `
        <div class="flex items-center gap-3">
            <div class="w-10 h-10 bg-gradient-to-br from-purple-400 to-purple-500 rounded-lg flex items-center justify-center">
                <i class="fas fa-box text-white text-sm"></i>
            </div>
            <div>
                <div class="font-medium text-gray-900">${product.product_name}</div>
                <div class="text-sm text-gray-500">
                    ${product.barcode ? `Code: ${product.barcode}` : 'No barcode'}
                </div>
                <div class="text-xs text-gray-400">
                    Stock: ${currentStock}/${maxStock} | Suggested: ${suggestedQuantity}
                </div>
            </div>
        </div>
        <div class="text-right">
            <div class="font-bold text-purple-600">₱${parseFloat(product.unit_cost || 0).toFixed(2)}</div>
            <div class="text-xs text-gray-500 mb-1">+${suggestedQuantity} ${product.unit_name || 'units'}</div>
            <button class="px-2 py-1 bg-purple-500 hover:bg-purple-600 text-white text-xs rounded-lg transition-colors duration-200">
                <i class="fas fa-plus"></i> Add
            </button>
        </div>
    `;
}

function handleProductSelection(product) {
    addToCart(product);
    closeDropdown();
    clearSearch();
}

function resetProductHighlight(productCount) {
    activeProductIndex = -1;
    if (productCount > 0) {
        highlightProduct(0);
    }
}

// ==================== DROPDOWN MANAGEMENT ====================

function openSupplierDropdown() {
    if (!elements.supplierDropdown) return;
    
    elements.supplierDropdown.classList.remove('hidden');
    if (elements.supplierDropdownArrow) {
        elements.supplierDropdownArrow.style.transform = 'rotate(180deg)';
    }
    
    setTimeout(() => {
        if (elements.supplierSearch) {
            elements.supplierSearch.focus();
            highlightSupplier(0);
        }
    }, 50);
}

function closeSupplierDropdown() {
    if (!elements.supplierDropdown) return;
    
    elements.supplierDropdown.classList.add('hidden');
    if (elements.supplierDropdownArrow) {
        elements.supplierDropdownArrow.style.transform = 'rotate(0deg)';
    }
    activeProductIndex = -1;
}

function clearSupplierSearch() {
    if (elements.supplierSearch) {
        elements.supplierSearch.value = '';
        renderSuppliersList('');
    }
}

function openDropdown() {
    if (!elements.productDropdown) return;
    
    elements.productDropdown.classList.remove('hidden');
    if (elements.productDropdownArrow) {
        elements.productDropdownArrow.style.transform = 'rotate(180deg)';
    }
    activeDropdown = elements.productContainer;
    
    setTimeout(() => {
        if (elements.productSearch) {
            elements.productSearch.focus();
            highlightProduct(0);
        }
    }, 50);
}

function closeDropdown() {
    if (!elements.productDropdown) return;
    
    elements.productDropdown.classList.add('hidden');
    if (elements.productDropdownArrow) {
        elements.productDropdownArrow.style.transform = 'rotate(0deg)';
    }
    activeDropdown = null;
    activeProductIndex = -1;
}

function clearSearch() {
    if (elements.productSearch) {
        elements.productSearch.value = '';
        renderProductsList('');
    }
}

// ==================== SEARCH FUNCTIONALITY ====================

function filterProductsWithDebounce(searchTerm) {
    clearTimeout(searchTimeout);
    searchTimeout = setTimeout(() => {
        renderProductsList(searchTerm);
    }, SEARCH_DEBOUNCE_DELAY);
}

function filterSuppliersWithDebounce(searchTerm) {
    clearTimeout(searchTimeout);
    searchTimeout = setTimeout(() => {
        renderSuppliersList(searchTerm);
    }, SEARCH_DEBOUNCE_DELAY);
}

// ==================== KEYBOARD NAVIGATION ====================

function highlightSupplier(index) {
    const supplierItems = document.querySelectorAll('.supplier-item');
    
    removeSupplierHighlights(supplierItems);
    
    if (isValidSupplierIndex(supplierItems, index)) {
        applySupplierHighlight(supplierItems[index], index);
    }
}

function removeSupplierHighlights(supplierItems) {
    supplierItems.forEach(item => {
        item.classList.remove('bg-blue-50', 'border-l-4', 'border-purple-500');
    });
}

function isValidSupplierIndex(supplierItems, index) {
    return supplierItems.length > 0 && index >= 0 && index < supplierItems.length;
}

function applySupplierHighlight(supplierItem, index) {
    supplierItem.classList.add('bg-blue-50', 'border-l-4', 'border-purple-500');
    supplierItem.scrollIntoView({ block: 'nearest' });
    activeProductIndex = index;
}

function selectHighlightedSupplier() {
    if (activeProductIndex === -1) return;
    
    const supplierItems = document.querySelectorAll('.supplier-item');
    
    if (isValidSupplierIndex(supplierItems, activeProductIndex)) {
        const supplierId = supplierItems[activeProductIndex].dataset.supplierId;
        const supplier = findSupplierById(supplierId);
        
        if (supplier) {
            handleSupplierSelection(supplier);
        }
    }
}

function findSupplierById(supplierId) {
    return suppliers.find(s => s.supplier_id == supplierId);
}

function highlightProduct(index) {
    const productItems = elements.productsList.querySelectorAll('.product-item');
    
    removeProductHighlights(productItems);
    
    if (isValidProductIndex(productItems, index)) {
        applyProductHighlight(productItems[index], index);
    }
}

function removeProductHighlights(productItems) {
    productItems.forEach(item => {
        item.classList.remove('bg-blue-50', 'border-l-4', 'border-purple-500');
    });
}

function isValidProductIndex(productItems, index) {
    return productItems.length > 0 && index >= 0 && index < productItems.length;
}

function applyProductHighlight(productItem, index) {
    productItem.classList.add('bg-blue-50', 'border-l-4', 'border-purple-500');
    productItem.scrollIntoView({ block: 'nearest' });
    activeProductIndex = index;
}

function selectHighlightedProduct() {
    if (activeProductIndex === -1) return;
    
    const productItems = elements.productsList.querySelectorAll('.product-item');
    
    if (isValidProductIndex(productItems, activeProductIndex)) {
        const productId = productItems[activeProductIndex].dataset.productId;
        const product = findProductById(productId);
        
        if (product) {
            handleProductSelection(product);
        }
    }
}

function findProductById(productId) {
    return supplierProducts.find(p => p.product_id == productId);
}

// ==================== CART ROW NAVIGATION ====================

function highlightCartRow(row) {
    // Remove highlight from all cart rows
    const allCartRows = elements.cartItemsContainer.querySelectorAll('.cart-row');
    allCartRows.forEach(r => {
        r.classList.remove('bg-blue-100', 'ring-2', 'ring-purple-500');
    });
    
    // Highlight current row
    row.classList.add('bg-blue-100', 'ring-2', 'ring-purple-500');
    
    // Update active cart row index
    const cartRows = Array.from(allCartRows);
    activeCartRowIndex = cartRows.indexOf(row);
}

function navigateCartRows(direction) {
    const cartRows = elements.cartItemsContainer.querySelectorAll('.cart-row');
    if (cartRows.length === 0) return;
    
    let newIndex;
    if (activeCartRowIndex === -1) {
        newIndex = direction === 'down' ? 0 : cartRows.length - 1;
    } else {
        if (direction === 'down') {
            newIndex = Math.min(activeCartRowIndex + 1, cartRows.length - 1);
        } else {
            newIndex = Math.max(activeCartRowIndex - 1, 0);
        }
    }
    
    cartRows[newIndex].focus();
}

function deleteActiveCartRow() {
    const cartRows = elements.cartItemsContainer.querySelectorAll('.cart-row');
    if (activeCartRowIndex >= 0 && activeCartRowIndex < cartRows.length) {
        const row = cartRows[activeCartRowIndex];
        const productId = row.dataset.productId;
        
        removeFromCart(productId);
        
        // Focus next row or previous if at end
        setTimeout(() => {
            const updatedRows = elements.cartItemsContainer.querySelectorAll('.cart-row');
            if (updatedRows.length > 0) {
                const nextIndex = Math.min(activeCartRowIndex, updatedRows.length - 1);
                updatedRows[nextIndex].focus();
            } else {
                activeCartRowIndex = -1;
            }
        }, 50);
    }
}

function handleCartRowKeydown(e) {
    // Allow normal editing in input fields - don't interfere with input field navigation or editing
    if (e.target.classList.contains('quantity-input') || e.target.classList.contains('unit-cost-input')) {
        // Only handle specific navigation keys, allow all other keys (including backspace) to work normally
        if (['ArrowUp', 'ArrowDown'].includes(e.key)) {
            // Don't prevent default for arrow keys in number inputs - they should work normally
            return;
        } else {
            // For all other keys (including backspace, delete, numbers, etc.), let them work normally
            return;
        }
    }
    
    // Handle row-level navigation only when focus is on the row itself, not on input fields
    switch(e.key) {
        case 'ArrowDown':
            e.preventDefault();
            navigateCartRows('down');
            break;
        case 'ArrowUp':
            e.preventDefault();
            navigateCartRows('up');
            break;
        case 'Delete':
        case 'Backspace':
            // Only delete the row if we're focused on the row itself, not an input
            e.preventDefault();
            deleteActiveCartRow();
            break;
        case 'Enter':
            e.preventDefault();
            // Focus quantity input in current row
            const quantityInput = e.currentTarget.querySelector('.quantity-input');
            if (quantityInput) {
                quantityInput.focus();
                quantityInput.select();
            }
            break;
        case 'Escape':
            e.preventDefault();
            // Remove focus from cart table
            e.currentTarget.blur();
            activeCartRowIndex = -1;
            break;
    }
}

// ==================== CART MANAGEMENT ====================

export function addToCart(product) {
    const existingItemIndex = findCartItemIndex(product.product_id);
    
    if (existingItemIndex >= 0) {
        updateExistingCartItem(existingItemIndex, product);
    } else {
        addNewCartItem(product);
    }
    
    updateCartUI();
    // Re-render products list to exclude newly added item
    const currentSearchTerm = elements.productSearch ? elements.productSearch.value : '';
    renderProductsList(currentSearchTerm);
}

function findCartItemIndex(productId) {
    return cartItems.findIndex(item => item.product_id === productId);
}

function updateExistingCartItem(itemIndex, product) {
    const item = cartItems[itemIndex];
    
    // For PO, we allow increasing quantity without stock limit check
    item.quantity += 1;
    item.total = item.quantity * item.unit_cost;
}

function addNewCartItem(product) {
    cartItems.push(createCartItem(product));
}

function createCartItem(product) {
    // Calculate smart default quantity
    const maxStock = parseInt(product.max_stock_level || 0);
    const currentStock = parseInt(product.warehouse_stock || 0);
    
    // Default quantity = max_stock - current_stock, but at least 1
    const calculatedQuantity = Math.max(1, maxStock - currentStock);
    
    const unitPrice = parseFloat(product.unit_cost || 0);
    
    return {
        product_id: product.product_id,
        product_name: product.product_name,
        barcode: product.barcode || '',
        unit_cost: unitPrice,
        quantity: calculatedQuantity,
        total: calculatedQuantity * unitPrice,
        warehouse_stock: currentStock,
        max_stock_level: maxStock,
        min_stock_level: parseInt(product.min_stock_level || 0),
        unit_name: product.unit_name || 'unit'
    };
}

export function removeFromCart(productId) {
    cartItems = cartItems.filter(item => item.product_id !== productId);
    updateCartUI();
    // Re-render products list to include removed item
    const currentSearchTerm = elements.productSearch ? elements.productSearch.value : '';
    renderProductsList(currentSearchTerm);
    showNotification('Item removed from cart', 'success');
}

export function updateQuantity(productId, newQuantity) {
    const item = findCartItemById(productId);
    if (!item) return;
    
    if (newQuantity <= 0) {
        removeFromCart(productId);
        return;
    }
    
    updateCartItemQuantity(item, newQuantity);
    updateCartUI();
}

function findCartItemById(productId) {
    return cartItems.find(item => item.product_id === productId);
}

function updateCartItemQuantity(item, newQuantity) {
    item.quantity = newQuantity;
    item.total = item.quantity * item.unit_cost;
}

export function clearCart() {
    cartItems = [];
    updateCartUI();
    // Re-render products list to include all products again
    const currentSearchTerm = elements.productSearch ? elements.productSearch.value : '';
    renderProductsList(currentSearchTerm);
    showNotification('Cart cleared', 'success');
}

// ==================== UI UPDATES ====================

function updateCartUI() {
    updateCartDisplay();
    updateCartSummary();
}

function updateCartDisplay() {
    if (cartItems.length === 0) {
        showEmptyCart();
    } else {
        showCartWithItems();
    }
}

function showEmptyCart() {
    elements.emptyCart.style.display = 'block';
    elements.cartSummary.style.display = 'none';
    elements.cartItemsContainer.innerHTML = '';
}

function showCartWithItems() {
    elements.emptyCart.style.display = 'none';
    elements.cartSummary.style.display = 'block';
    renderCartItems();
}

function updateCartSummary() {
    const totals = calculateTotals();
    elements.cartItemCount.textContent = cartItems.length;
    elements.cartTotal.textContent = totals.total.toFixed(2);
    
    // Update other summary fields
    const totalQuantity = cartItems.reduce((sum, item) => sum + item.quantity, 0);
    document.getElementById('total-quantity').textContent = totalQuantity.toFixed(2);
    document.getElementById('unique-products').textContent = cartItems.length;
}

function renderCartItems() {
    elements.cartItemsContainer.innerHTML = '';
    cartItems.forEach(item => {
        const row = createCartItemRow(item);
        elements.cartItemsContainer.appendChild(row);
    });
}

function createCartItemRow(item) {
    const row = document.createElement('tr');
    row.className = 'cart-row border-b border-slate-100 hover:bg-slate-50 transition-colors duration-200 focus-within:ring-2 focus-within:ring-purple-500/20 focus-within:bg-purple-50/30';
    row.setAttribute('tabindex', '0');
    row.dataset.productId = item.product_id;
    row.innerHTML = generateCartItemHTML(item);
    
    // Add keyboard navigation for cart rows
    row.addEventListener('keydown', handleCartRowKeydown);
    row.addEventListener('focus', () => highlightCartRow(row));
    
    return row;
}

function generateCartItemHTML(item) {
    const currentStock = item.warehouse_stock;
    const maxStock = item.max_stock_level;
    const projectedStock = currentStock + item.quantity;
    const isOverstocked = projectedStock > maxStock;
    
    // Add visual indicator for overstocked items
    const overstockClass = isOverstocked ? 'ring-2 ring-orange-400 bg-orange-50' : '';
    const stockInfo = isOverstocked 
        ? `<div class="text-xs text-orange-600 font-medium">⚠ Overstocked by ${projectedStock - maxStock}</div>`
        : '';
    
    return `
        <td class="py-4 px-6">
            <div class="flex items-center gap-3">
                <div class="w-10 h-10 bg-gradient-to-br from-purple-400 to-purple-500 rounded-lg flex items-center justify-center">
                    <i class="fas fa-box text-white text-sm"></i>
                </div>
                <div>
                    <div class="font-semibold text-slate-800">${item.product_name}</div>
                    <div class="text-sm text-slate-600">${item.barcode || 'No barcode'}</div>
                    ${stockInfo}
                </div>
            </div>
        </td>
        <td class="py-4 px-4 text-center">
            <div class="text-sm">
                <div class="text-slate-600">Current: ${currentStock}</div>
                <div class="text-xs text-slate-500">Max: ${maxStock}</div>
            </div>
        </td>
        <td class="py-4 px-4 text-center">
            <div class="flex flex-col items-center gap-1">
                <input type="number" 
                       class="quantity-input w-20 px-3 py-2 text-center border border-slate-300 rounded-lg focus:ring-2 focus:ring-purple-500 focus:border-purple-500 transition-colors duration-200 ${overstockClass}" 
                       value="${item.quantity}" 
                       min="0.01" 
                       step="0.01"
                       data-product-id="${item.product_id}"
                       tabindex="0">
                <div class="text-xs text-slate-500">${item.unit_name}</div>
            </div>
        </td>
        <td class="py-4 px-4 text-center">
            <input type="number" 
                   class="unit-cost-input w-24 px-3 py-2 text-center border bg-slate-100 border-slate-300 rounded-lg focus:ring-2 focus:ring-purple-500 focus:border-purple-500 transition-colors duration-200 cursor-not-allowed" 
                   value="${item.unit_cost.toFixed(2)}" 
                   min="0" 
                   step="0.01"
                   disabled
                   data-product-id="${item.product_id}"
                   tabindex="0">
        </td>
        <td class="py-4 px-4 text-right">
            <div class="font-bold text-purple-600 item-total">₱${item.total.toFixed(2)}</div>
        </td>
    `;
}

function handleFormSubmit(e) {
    e.preventDefault();
    
    if (isSubmitting) return;
    
    if (!validateForm()) {
        return;
    }
    
    submitForm();
}

function validateForm() {
    // Check if supplier is selected
    if (!currentSupplierId) {
        showNotification('Please select a supplier', 'error');
        focusSupplierSearch();
        return false;
    }
    
    // Check if cart has items
    if (cartItems.length === 0) {
        showNotification('Please add at least one product to the purchase order', 'error');
        focusProductSearch();
        return false;
    }
    
    // Validate all quantities are positive
    const invalidItems = cartItems.filter(item => item.quantity <= 0);
    if (invalidItems.length > 0) {
        showNotification('All quantities must be greater than 0', 'error');
        return false;
    }
    
    return true;
}

async function submitForm() {
    if (isSubmitting) return;
    
    isSubmitting = true;
    showLoadingOverlay(true);
    
    try {
        const formData = await prepareFormData();
        const response = await PoApiService.createPurchaseOrder(formData);
        
        if (response.status === 'success') {
            showNotification('Purchase order created successfully!', 'success');
            
            // Redirect after a short delay
            setTimeout(() => {
                window.location.href = 'purchaseOrder.html';
            }, 2000);
        } else {
            throw new Error(response.message || 'Failed to create purchase order');
        }
    } catch (error) {
        console.error('Error creating purchase order:', error);
        showNotification(`Error: ${error.message}`, 'error');
        isSubmitting = false;
        showLoadingOverlay(false);
    }
}

async function prepareFormData() {
     const mainWarehouseId = await PoApiService.getMainWarehouse();
    console.log("Location ID response: ", mainWarehouseId);
    
    const locationId = mainWarehouseId.data.location_id;
    console.log("Extracted Location ID: ", locationId);

    return {
        created_by: userDetail.user_id,
        target_location_id: locationId,
        supplier_id: currentSupplierId,
        order_date: new Date().toISOString().split('T')[0], 
        items: cartItems.map(item => ({
            product_id: item.product_id,
            quantity: item.quantity,
            unit_cost: item.unit_cost
        }))
    };
}

function showLoadingOverlay(show) {
    if (elements.loadingOverlay) {
        elements.loadingOverlay.style.display = show ? 'flex' : 'none';
    }
}

// ==================== CART EVENT HANDLERS ====================

function handleQuantityChange(e) {
    const productId = e.target.dataset.productId;
    const inputValue = e.target.value;
    
    // Allow empty input during editing
    if (inputValue === '' || inputValue === null) {
        return;
    }
    
    const newQuantity = parseFloat(inputValue);
    
    // Handle invalid numbers
    if (isNaN(newQuantity)) {
        const item = findCartItemById(productId);
        if (item) {
            e.target.value = item.quantity;
        }
        showNotification('Please enter a valid number', 'warning');
        return;
    }
    
    // Handle negative or zero quantities
    if (newQuantity <= 0) {
        if (newQuantity === 0) {
            showNotification('Quantity cannot be 0. Item will be removed if you leave it at 0.', 'warning');
            return;
        } else {
            const item = findCartItemById(productId);
            if (item) {
                e.target.value = item.quantity;
            }
            showNotification('Quantity cannot be negative', 'warning');
            return;
        }
    }
    
    // Check for overstocking and show warning
    checkOverstockingWarning(productId, newQuantity);
    
    // Valid positive number - update the cart
    updateQuantityWithoutRerender(productId, newQuantity);
}

function checkOverstockingWarning(productId, newQuantity) {
    const item = findCartItemById(productId);
    if (!item) return;
    
    const currentStock = item.warehouse_stock;
    const maxStock = item.max_stock_level;
    const projectedStock = currentStock + newQuantity;
    
    if (projectedStock > maxStock) {
        const overstock = projectedStock - maxStock;
        showOverstockWarning(item.product_name);
    }
}

function showOverstockWarning(productName) {
    const warningMessage = `
        <div class="font-medium">Overstocking Warning!</div>
        <div class="text-sm mt-1">
            <strong>${productName}</strong><br>
        </div>
    `;
    
    showNotification(warningMessage, 'warning', 6000); 
}

function updateQuantityWithoutRerender(productId, newQuantity) {
    const item = findCartItemById(productId);
    if (!item) return;
    
    if (newQuantity <= 0) {
        removeFromCart(productId);
        return;
    }
    
    // Update the item data
    item.quantity = newQuantity;
    item.total = item.quantity * item.unit_cost;
    
    // Update only the total cell for this row (not the entire table)
    const row = document.querySelector(`tr[data-product-id="${productId}"]`);
    if (row) {
        const totalCell = row.querySelector('.item-total');
        if (totalCell) {
            totalCell.textContent = `₱${item.total.toFixed(2)}`;
        }
    }
    
    // Update only the cart summary (not the entire table)
    updateCartSummaryOnly();
    
    // Re-render products list to reflect cart changes
    const currentSearchTerm = elements.productSearch ? elements.productSearch.value : '';
    renderProductsList(currentSearchTerm);
}

function updateCartSummaryOnly() {
    const totals = calculateTotals();
    
    if (elements.cartItemCount) {
        elements.cartItemCount.textContent = cartItems.length;
    }
    
    if (elements.cartTotal) {
        elements.cartTotal.textContent = totals.total.toFixed(2);
    }
    
    // Update other summary fields
    const totalQuantityElement = document.getElementById('total-quantity');
    if (totalQuantityElement) {
        const totalQuantity = cartItems.reduce((sum, item) => sum + item.quantity, 0);
        totalQuantityElement.textContent = totalQuantity.toFixed(2);
    }
    
    const uniqueProductsElement = document.getElementById('unique-products');
    if (uniqueProductsElement) {
        uniqueProductsElement.textContent = cartItems.length;
    }
    
    // Show/hide cart summary based on whether there are items
    if (elements.cartSummary) {
        elements.cartSummary.style.display = cartItems.length > 0 ? 'block' : 'none';
    }
    
    if (elements.emptyCart) {
        elements.emptyCart.style.display = cartItems.length === 0 ? 'block' : 'none';
    }
}

function setupQuantityBlurHandler() {
    document.addEventListener('blur', (e) => {
        if (e.target.classList.contains('quantity-input')) {
            const productId = e.target.dataset.productId;
            const inputValue = e.target.value;
            
            // If field is empty or 0 when user leaves it, set to minimum valid value
            if (inputValue === '' || inputValue === '0' || parseFloat(inputValue) <= 0) {
                e.target.value = '1';
                updateQuantity(productId, 1);
                showNotification('Quantity set to minimum value (1)', 'info');
            }
            
            // Always check for overstocking when user leaves the field
            const finalQuantity = parseFloat(e.target.value);
            if (finalQuantity > 0) {
                checkOverstockingWarning(productId, finalQuantity);
            }
        }
    }, true);
    
    document.addEventListener('keydown', (e) => {
        if (e.key === 'Escape' && (e.target.classList.contains('quantity-input') || e.target.classList.contains('unit-cost-input'))) {
            const productId = e.target.dataset.productId;
            const item = findCartItemById(productId);
            
            if (item) {
                if (e.target.classList.contains('quantity-input')) {
                    e.target.value = item.quantity;
                } else if (e.target.classList.contains('unit-cost-input')) {
                    e.target.value = item.unit_cost.toFixed(2);
                }
            }
            
            e.target.blur();
            showNotification('Changes cancelled', 'info', 2000);
        }
    });
}

function handleUnitCostChange(e) {
    const productId = e.target.dataset.productId;
    const inputValue = e.target.value;
    
    // Allow empty input during editing
    if (inputValue === '' || inputValue === null) {
        return;
    }
    
    const newUnitCost = parseFloat(inputValue);
    
    if (isNaN(newUnitCost)) {
        const item = findCartItemById(productId);
        if (item) {
            e.target.value = item.unit_cost.toFixed(2);
        }
        showNotification('Please enter a valid price', 'warning');
        return;
    }
    
    if (newUnitCost < 0) {
        const item = findCartItemById(productId);
        if (item) {
            e.target.value = item.unit_cost.toFixed(2);
        }
        showNotification('Unit cost cannot be negative', 'warning');
        return;
    }
    
    updateUnitCostWithoutRerender(productId, newUnitCost);
}

function updateUnitCostWithoutRerender(productId, newUnitCost) {
    const item = findCartItemById(productId);
    if (!item) return;
    
    item.unit_cost = newUnitCost;
    item.total = item.quantity * item.unit_cost;
    
    // Update the total display in the row
    const row = document.querySelector(`tr[data-product-id="${productId}"]`);
    if (row) {
        const totalCell = row.querySelector('.item-total');
        if (totalCell) {
            totalCell.textContent = `₱${item.total.toFixed(2)}`;
        }
    }
    
    // Update only the summary
    updateCartSummaryOnly();
}

function showNotification(message, type = 'info', duration = NOTIFICATION_DURATION) {
    const notification = document.createElement('div');
    const baseClasses = 'fixed top-4 right-4 px-6 py-4 rounded-2xl shadow-2xl z-50 transform translate-x-full transition-transform duration-300 max-w-sm';
    const typeClasses = {
        success: 'bg-emerald-500 text-white',
        error: 'bg-red-500 text-white',
        warning: 'bg-orange-500 text-white',
        info: 'bg-purple-500 text-white'
    };
    
    notification.className = `${baseClasses} ${typeClasses[type] || typeClasses.info}`;
    
    const icons = {
        success: 'fa-check-circle',
        error: 'fa-exclamation-circle',
        warning: 'fa-exclamation-triangle',
        info: 'fa-info-circle'
    };
    
    notification.innerHTML = `
        <div class="flex items-start gap-3">
            <i class="fas ${icons[type] || icons.info} mt-1"></i>
            <div class="font-medium">${message}</div>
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
    }, duration);
}