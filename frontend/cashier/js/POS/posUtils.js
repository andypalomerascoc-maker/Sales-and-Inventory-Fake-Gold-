// posUtils.js
import PosApiService from './posApiService.js';
import AuthService from '../../../login/api/authService.js';

// Constants
const PRODUCTS_PER_SEARCH = 20;
const SEARCH_DEBOUNCE_DELAY = 300;
const NOTIFICATION_DURATION = 4000;

// State management
let currentStoreId = null;
let cartItems = [];
let storeProducts = [];
let activeDropdown = null;
let activeProductIndex = -1;
let searchTimeout = null;
let activeCartRowIndex = -1;

// DOM elements cache
const elements = {
    productContainer: document.querySelector('.product-multi-select-container'),
    productSearch: document.querySelector('.product-search'),
    productsList: document.querySelector('.products-list'),
    multiSelectInput: document.querySelector('.multi-select-input'),
    multiSelectDropdown: document.querySelector('.multi-select-dropdown'),
    selectedProductsContainer: document.querySelector('.selected-products'),
    dropdownArrow: document.querySelector('.dropdown-arrow'),
    cartItemsContainer: document.getElementById('cart-items'),
    emptyCart: document.getElementById('empty-cart'),
    totalDisplay: document.getElementById('total-display'),
    mainTotal: document.getElementById('main-total'),
    amountDue: document.getElementById('amount-due'),
    totalQuantity: document.getElementById('total-quantity'),
    totalDiscounts: document.getElementById('total-discounts'),
    finalTotal: document.getElementById('final-total'),
    checkoutBtn: document.getElementById('checkout-btn'),
    clearCartBtn: document.getElementById('clear-cart-btn')
};

// ==================== INITIALIZATION ====================

export async function initializePOS() {
    try {
        await loadStoreData();
        await loadStoreProducts();
        initializeUI();
    } catch (error) {
        handleInitializationError(error);
    }
}

async function loadStoreData() {
    const storeResponse = await PosApiService.getStoreId();
    if (storeResponse.status !== 'success') {
        throw new Error(storeResponse.message || 'Failed to get store ID');
    }
    currentStoreId = storeResponse.data.location_id;
}

async function loadStoreProducts() {
    const productsResponse = await PosApiService.getAllStockStoreProducts();
    console.log("Store Stock Data: ", productsResponse)
    if (productsResponse.status !== 'success') {
        throw new Error(productsResponse.message || 'Failed to load store products');
    }
    
    storeProducts = processProductsData(productsResponse.data);
}

function processProductsData(products) {
    return products
        .filter(product => parseInt(product.stock_quantity) > 0)  
        .map(product => ({
            ...product,
            stock_quantity: parseInt(product.stock_quantity),  
            selling_price: parseFloat(product.selling_price)
        }));
}

function initializeUI() {
    renderProductsList();
    updateCartUI();
}

function handleInitializationError(error) {
    console.error('Error initializing POS:', error);
    showNotification(`Error: ${error.message}`, 'error');
    renderErrorState();
}

function renderErrorState() {
    if (elements.productsList) {
        elements.productsList.innerHTML = `
            <div class="p-4 text-center text-red-500">
                <i class="fas fa-exclamation-triangle text-2xl mb-2"></i>
                <p>Error loading products</p>
                <button class="mt-2 px-4 py-2 bg-blue-500 text-white rounded-lg hover:bg-blue-600 transition-colors" onclick="location.reload()">
                    Retry
                </button>
            </div>
        `;
    }
}

// ==================== PRODUCT RENDERING ====================

function renderProductsList(searchTerm = '') {
    if (!elements.productsList) return;
    
    elements.productsList.innerHTML = '';
    
    if (storeProducts.length === 0) {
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
    const cartProductIds = cartItems.map(item => item.product_id);
    
    let availableProducts = storeProducts.filter(product => 
        !cartProductIds.includes(product.product_id)
    );
    
    if (!searchTerm.trim()) {
        return availableProducts.slice(0, PRODUCTS_PER_SEARCH);
    }
    
    const term = searchTerm.toLowerCase();
    return availableProducts
        .filter(product =>
            product.product_name.toLowerCase().includes(term) ||
            (product.barcode && product.barcode.toLowerCase().includes(term)) ||
            (product.brand_name && product.brand_name.toLowerCase().includes(term))
        )
        .slice(0, PRODUCTS_PER_SEARCH);
}

function renderEmptyProductsState() {
    elements.productsList.innerHTML = `
        <div class="p-4 text-center text-slate-500">
            <i class="fas fa-search text-2xl mb-2"></i>
            <p>No products available</p>
        </div>
    `;
}

function renderNoResultsState() {
    const cartProductIds = cartItems.map(item => item.product_id);
    const allProductsInCart = storeProducts.every(product => 
        cartProductIds.includes(product.product_id)
    );
    
    if (allProductsInCart && cartItems.length > 0) {
        elements.productsList.innerHTML = `
            <div class="p-4 text-center text-slate-500">
                <i class="fas fa-check-circle text-2xl mb-2 text-emerald-500"></i>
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
    productItem.className = 'p-3 cursor-pointer transition-colors duration-200 hover:bg-gray-500 flex items-center justify-between product-item text-white';
    productItem.dataset.productId = product.product_id;
    productItem.dataset.index = index;
    productItem.innerHTML = generateProductItemHTML(product);
    
    productItem.addEventListener('click', () => handleProductSelection(product));
    
    return productItem;
}

function generateProductItemHTML(product) {
    return `
        <div class="flex items-center gap-3">
            <div class="w-10 h-10 bg-green-600 rounded-lg flex items-center justify-center">
                <i class="fas fa-box text-white text-sm"></i>
            </div>
            <div>
                <div class="font-medium text-white">${product.product_name}</div>
                <div class="text-sm text-gray-300">
                    ${product.brand_name ? product.brand_name + ' • ' : ''}${product.category_name || 'No category'}
                </div>
                <div class="text-xs text-gray-400">
                    ${product.barcode || 'No barcode'} • Stock: ${product.stock_quantity}
                </div>
            </div>
        </div>
        <div class="text-right">
            <div class="font-bold text-green-400">₱${parseFloat(product.selling_price).toFixed(2)}</div>
            <div class="text-xs text-gray-400">${product.unit_name || 'unit'}</div>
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

function openDropdown() {
    if (!elements.multiSelectDropdown) return;
    
    elements.multiSelectDropdown.classList.remove('hidden');
    elements.dropdownArrow.style.transform = 'rotate(180deg)';
    activeDropdown = elements.productContainer;
    
    setTimeout(() => {
        elements.productSearch.focus();
        highlightProduct(0);
    }, 50);
}

function closeDropdown() {
    if (!elements.multiSelectDropdown) return;
    
    elements.multiSelectDropdown.classList.add('hidden');
    elements.dropdownArrow.style.transform = 'rotate(0deg)';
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

// ==================== KEYBOARD NAVIGATION ====================

function highlightProduct(index) {
    const productItems = elements.productsList.querySelectorAll('.product-item');
    
    removeProductHighlights(productItems);
    
    if (isValidProductIndex(productItems, index)) {
        applyProductHighlight(productItems[index], index);
    }
}

function removeProductHighlights(productItems) {
    productItems.forEach(item => {
        item.classList.remove('bg-gray-500', 'border-l-4', 'border-green-500');
    });
}

function isValidProductIndex(productItems, index) {
    return productItems.length > 0 && index >= 0 && index < productItems.length;
}

function applyProductHighlight(productItem, index) {
    productItem.classList.add('bg-gray-500', 'border-l-4', 'border-green-500');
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
    return storeProducts.find(p => p.product_id == productId);
}

// ==================== CART ROW NAVIGATION ====================

function highlightCartRow(row) {
    const allCartRows = elements.cartItemsContainer.querySelectorAll('.cart-row');
    allCartRows.forEach(r => {
        r.classList.remove('bg-gray-500', 'ring-2', 'ring-green-500');
    });
    
    row.classList.add('bg-gray-500', 'ring-2', 'ring-green-500');
    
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
    if (e.target.classList.contains('quantity-input') && ['ArrowUp', 'ArrowDown'].includes(e.key)) {
        return;
    }
    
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
            e.preventDefault();
            deleteActiveCartRow();
            break;
        case 'Enter':
            e.preventDefault();
            const quantityInput = e.currentTarget.querySelector('.quantity-input');
            if (quantityInput) {
                quantityInput.focus();
                quantityInput.select();
            }
            break;
        case 'Escape':
            e.preventDefault();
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
    const currentSearchTerm = elements.productSearch ? elements.productSearch.value : '';
    renderProductsList(currentSearchTerm);
}

function findCartItemIndex(productId) {
    return cartItems.findIndex(item => item.product_id === productId);
}

function updateExistingCartItem(itemIndex, product) {
    const item = cartItems[itemIndex];
    
    if (item.quantity < product.stock_quantity) {
        item.quantity += 1;
        item.total = item.quantity * item.unit_price;
    } else {
        showNotification('Insufficient stock', 'error');
        throw new Error('Insufficient stock');
    }
}

function addNewCartItem(product) {
    cartItems.push(createCartItem(product));
}

function createCartItem(product) {
    return {
        product_id: product.product_id,
        product_name: product.product_name,
        brand_name: product.brand_name || '',
        barcode: product.barcode || '',
        unit_price: parseFloat(product.selling_price),
        quantity: 1,
        total: parseFloat(product.selling_price),
        stock_quantity: product.stock_quantity,
        unit_name: product.unit_name || 'unit'
    };
}

export function removeFromCart(productId) {
    cartItems = cartItems.filter(item => item.product_id !== productId);
    updateCartUI();
    const currentSearchTerm = elements.productSearch ? elements.productSearch.value : '';
    renderProductsList(currentSearchTerm);
}

export function updateQuantity(productId, newQuantity) {
    const item = findCartItemById(productId);
    if (!item) return;
    
    if (newQuantity <= 0) {
        removeFromCart(productId);
        return;
    }
    
    if (newQuantity > item.stock_quantity) {
        showNotification('Insufficient stock', 'error');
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
    item.total = item.quantity * item.unit_price;
}

export function clearCart() {
    cartItems = [];
    updateCartUI();
    const currentSearchTerm = elements.productSearch ? elements.productSearch.value : '';
    renderProductsList(currentSearchTerm);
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
    elements.emptyCart.classList.remove('hidden');
    elements.cartItemsContainer.innerHTML = '';
}

function showCartWithItems() {
    elements.emptyCart.classList.add('hidden');
    renderCartItems();
}

function updateCartSummary() {
    const totals = calculateTotals();
    const totalQuantity = cartItems.reduce((sum, item) => sum + item.quantity, 0);
    
    if (elements.totalDisplay) elements.totalDisplay.textContent = totals.total.toFixed(2);
    if (elements.mainTotal) elements.mainTotal.textContent = totals.total.toFixed(2);
    if (elements.amountDue) elements.amountDue.textContent = totals.total.toFixed(2);
    if (elements.totalQuantity) elements.totalQuantity.textContent = totalQuantity;
    if (elements.totalDiscounts) elements.totalDiscounts.textContent = '0.00';
    if (elements.finalTotal) elements.finalTotal.textContent = totals.total.toFixed(2);
}

function renderCartItems() {
    elements.cartItemsContainer.innerHTML = '';
    cartItems.forEach(item => {
        const row = createCartItemRow(item);
        elements.cartItemsContainer.appendChild(row);
    });
}

function createCartItemRow(item) {
    const row = document.createElement('div');
    row.className = 'cart-row px-4 py-3 border-b border-gray-600 hover:bg-gray-600 transition-colors duration-200 focus:outline-none focus:ring-2 focus:ring-green-500';
    row.setAttribute('tabindex', '0');
    row.dataset.productId = item.product_id;
    row.innerHTML = generateCartItemHTML(item);
    
    row.addEventListener('keydown', handleCartRowKeydown);
    row.addEventListener('focus', () => highlightCartRow(row));
    
    return row;
}

function generateCartItemHTML(item) {
    return `
        <div class="grid grid-cols-12 gap-4 items-center text-gray-300">
            <div class="col-span-2 text-sm">${item.barcode || 'N/A'}</div>
            <div class="col-span-4">
                <div class="text-white font-medium">${item.product_name}</div>
                <div class="text-xs text-gray-400">${item.brand_name}</div>
            </div>
            <div class="col-span-2 text-right text-sm">₱${item.unit_price.toFixed(2)}</div>
            <div class="col-span-2 text-center">
                <input type="number" 
                       class="quantity-input w-20 px-2 py-1 bg-gray-700 border border-gray-500 rounded text-white text-center focus:outline-none focus:ring-2 focus:ring-green-500 focus:border-green-500" 
                       value="${item.quantity}" 
                       min="1" 
                       max="${item.stock_quantity}" 
                       data-product-id="${item.product_id}">
            </div>
            <div class="col-span-2 text-right text-green-400 font-bold">₱${item.total.toFixed(2)}</div>
        </div>
    `;
}

function calculateTotals() {
    const subtotal = cartItems.reduce((sum, item) => sum + item.total, 0);
    const total = subtotal;
    return { subtotal, total };
}

// ==================== CART TABLE FOCUS UTILITIES ====================

function focusCartTable() {
    const cartRows = elements.cartItemsContainer.querySelectorAll('.cart-row');
    if (cartRows.length > 0) {
        cartRows[0].focus();
    }
}

// ==================== QUANTITY ADJUSTMENT FUNCTIONS ====================

function adjustQuantityGlobally(direction) {
    // Find the currently focused cart row or the first one
    let targetRow = document.activeElement;
    if (!targetRow || !targetRow.classList.contains('cart-row')) {
        const cartRows = elements.cartItemsContainer.querySelectorAll('.cart-row');
        if (cartRows.length === 0) return;
        targetRow = cartRows[0];
    }
    
    const productId = targetRow.dataset.productId;
    const item = findCartItemById(productId);
    
    if (!item) return;
    
    let newQuantity = item.quantity;
    if (direction === 'increase') {
        if (newQuantity < item.stock_quantity) {
            newQuantity += 1;
        } else {
            showNotification('Maximum stock reached', 'error');
            return;
        }
    } else if (direction === 'decrease') {
        if (newQuantity > 1) {
            newQuantity -= 1;
        } else {
            showNotification('Minimum quantity is 1', 'error');
            return;
        }
    }
    
    updateQuantity(productId, newQuantity);
    
    // Keep focus on the same row
    setTimeout(() => {
        const updatedRow = elements.cartItemsContainer.querySelector(`[data-product-id="${productId}"]`);
        if (updatedRow) {
            updatedRow.focus();
        }
    }, 50);
}

// ==================== DATA ACCESS ====================

export function getCartData() {
    return {
        items: cartItems,
        totals: calculateTotals(),
        location_id: currentStoreId
    };
}

// ==================== EVENT HANDLERS ====================

function handleMultiSelectClick(e) {
    e.stopPropagation();
    const isOpen = !elements.multiSelectDropdown.classList.contains('hidden');
    
    if (isOpen) {
        closeDropdown();
    } else {
        openDropdown();
    }
}

function handleProductSearch(e) {
    filterProductsWithDebounce(e.target.value);
}

function handleSearchKeydown(e) {
    if (!activeDropdown) return;
    
    const productItems = elements.productsList.querySelectorAll('.product-item');
    if (productItems.length === 0) return;
    
    handleKeyboardNavigation(e, productItems);
}

function handleKeyboardNavigation(e, productItems) {
    switch(e.key) {
        case 'ArrowDown':
            e.preventDefault();
            navigateDown(productItems);
            break;
        case 'ArrowUp':
            e.preventDefault();
            navigateUp(productItems);
            break;
        case 'Enter':
            e.preventDefault();
            handleEnterKey(productItems);
            break;
        case 'Escape':
            e.preventDefault();
            closeDropdown();
            break;
        case 'Tab':
            closeDropdown();
            break;
    }
}

function navigateDown(productItems) {
    if (activeProductIndex === -1) {
        highlightProduct(0);
    } else {
        highlightProduct(Math.min(activeProductIndex + 1, productItems.length - 1));
    }
}

function navigateUp(productItems) {
    if (activeProductIndex === -1) {
        highlightProduct(productItems.length - 1);
    } else {
        highlightProduct(Math.max(activeProductIndex - 1, 0));
    }
}

function handleEnterKey(productItems) {
    if (activeProductIndex >= 0) {
        selectHighlightedProduct();
    } else if (productItems.length > 0) {
        highlightProduct(0);
        selectHighlightedProduct();
    }
}

function handleGlobalKeydown(e) {
    if (e.ctrlKey || e.metaKey) {
        handleGlobalShortcuts(e);
    }
    
    // Handle quantity adjustment shortcuts (Shift + - or Shift + =)
    if (e.shiftKey) {
        if (e.key === '_' || e.key === '-') { // Shift + - (underscore or minus)
            e.preventDefault();
            adjustQuantityGlobally('decrease');
        } else if (e.key === '+' || e.key === '=') { // Shift + = (plus)
            e.preventDefault();
            adjustQuantityGlobally('increase');
        }
    }
    
    if (activeDropdown && e.key === 'Escape') {
        closeDropdown();
    }
}

function handleGlobalShortcuts(e) {
    switch(e.key.toLowerCase()) {
        case 's':
            e.preventDefault();
            if (!activeDropdown) {
                openDropdown();
            }
            break;
        case 'c':
            e.preventDefault();
            if (cartItems.length > 0) {
                handleCheckoutClick();
            }
            break;
        case 'q':
            e.preventDefault();
            focusCartTable();
            break;
    }
}

function handleQuantityInputChange(e) {
    if (e.target.classList.contains('quantity-input')) {
        const productId = e.target.dataset.productId;
        const newQuantity = parseInt(e.target.value);
        const item = findCartItemById(productId);
        
        if (!item) return;
        
        if (isNaN(newQuantity) || newQuantity < 1) {
            e.target.value = item.quantity;
            showNotification('Please enter a valid quantity', 'error');
            return;
        }
        
        if (newQuantity > item.stock_quantity) {
            e.target.value = item.stock_quantity;
            showNotification(`Maximum available quantity is ${item.stock_quantity}`, 'error');
            updateQuantity(productId, item.stock_quantity);
            return;
        }
        
        updateQuantity(productId, newQuantity);
    }
}

function handleQuantityInputInput(e) {
    if (e.target.classList.contains('quantity-input')) {
        const item = findCartItemById(e.target.dataset.productId);
        if (!item) return;
        
        const value = parseInt(e.target.value);
        
        if (isNaN(value) || value < 1 || value > item.stock_quantity) {
            e.target.classList.add('border-red-500', 'bg-red-900');
        } else {
            e.target.classList.remove('border-red-500', 'bg-red-900');
        }
    }
}

function handleClearCartClick() {
    if (cartItems.length > 0) {
       clearCart();
    }
}


async function handleCheckoutClick() {
    if (cartItems.length === 0) {
        showNotification('Cart is empty', 'error');
        return;
    }

    // Show loading state
    const loadingOverlay = document.getElementById('loading-overlay');
    if (loadingOverlay) {
        loadingOverlay.classList.remove('hidden');
    }

    try {
        const cartData = getCartData();
        const userDetail = await AuthService.getCurrentUser();
        const conterId = await PosApiService.getCounter();
         
        // Prepare sale data with default counter
        const saleData = {
            location_id: cartData.location_id,
            counter_id: conterId.data.counter_id, 
            user_id: userDetail.user_id,
            items: cartData.items.map(item => ({
                product_id: item.product_id,
                quantity: item.quantity,
                unit_price: item.unit_price,
                total_price: item.total
            })),
            subtotal: cartData.totals.subtotal,
            total_amount: cartData.totals.total
        };
        
        // Create sale
        const response = await PosApiService.createSale(saleData);
        
        if (response.status === 'success') {
            clearCart();
            
            const saleId = response.data.sale_id || response.data.id;
            
            if (saleId) {
                showSuccessModal(cartData.totals.total);
                showNotification('Sale completed successfully', 'success');
                setTimeout(() => {
                    window.location.href = `./receipt.html?sale_id=${saleId}`;
                }, 1500); 
            } else {
                showSuccessModal(cartData.totals.total);
                showNotification('Sale completed successfully', 'success');
            }
        } else {
            showNotification(response.message || 'Failed to complete sale', 'error');
        }
    } catch (error) {
        console.error('Error processing sale:', error);
        showNotification('Error processing sale: ' + error.message, 'error');
    } finally {
        if (loadingOverlay) {
            loadingOverlay.classList.add('hidden');
        }
    }
}

function showSuccessModal(total) {
    const modal = document.getElementById('success-modal');
    const saleTotal = document.getElementById('sale-total');
    
    if (saleTotal) {
        saleTotal.textContent = `₱${total.toFixed(2)}`;
    }
    
    if (modal) {
        modal.classList.remove('hidden');
    }
}

// ==================== EVENT LISTENERS SETUP ====================

export function setupEventListeners() {
    // Multi-select input
    if (elements.multiSelectInput) {
        elements.multiSelectInput.addEventListener('click', handleMultiSelectClick);
    }

    // Product search
    if (elements.productSearch) {
        elements.productSearch.addEventListener('input', handleProductSearch);
        elements.productSearch.addEventListener('keydown', handleSearchKeydown);
    }

    // Global keyboard shortcuts
    document.addEventListener('keydown', handleGlobalKeydown);

    // Cart buttons
    if (elements.clearCartBtn) {
        elements.clearCartBtn.addEventListener('click', handleClearCartClick);
    }

    if (elements.checkoutBtn) {
        elements.checkoutBtn.addEventListener('click', handleCheckoutClick);
    }

    // Cart items event delegation
    if (elements.cartItemsContainer) {
        elements.cartItemsContainer.addEventListener('change', handleQuantityInputChange);
        elements.cartItemsContainer.addEventListener('input', handleQuantityInputInput);
    }

    // Click outside dropdown to close
    document.addEventListener('click', (e) => {
        if (activeDropdown && !elements.productContainer.contains(e.target)) {
            closeDropdown();
        }
    });
}

// ==================== NOTIFICATIONS ====================

function showNotification(message, type = 'info') {
    const notification = createNotificationElement(message, type);
    document.body.appendChild(notification);
    
    animateNotificationIn(notification);
    scheduleNotificationRemoval(notification);
}

function createNotificationElement(message, type) {
    const notification = document.createElement('div');
    notification.className = getNotificationClasses(type);
    notification.innerHTML = getNotificationHTML(message, type);
    return notification;
}

function getNotificationClasses(type) {
    const baseClasses = 'fixed top-4 right-4 px-6 py-4 rounded-2xl shadow-2xl z-50 transform translate-x-full transition-transform duration-300';
    const typeClasses = {
        success: 'bg-emerald-500 text-white',
        error: 'bg-red-500 text-white',
        info: 'bg-blue-500 text-white'
    };
    
    return `${baseClasses} ${typeClasses[type] || typeClasses.info}`;
}

function getNotificationHTML(message, type) {
    const icons = {
        success: 'fa-check-circle',
        error: 'fa-exclamation-circle',
        info: 'fa-info-circle'
    };
    
    return `
        <div class="flex items-center gap-3">
            <i class="fas ${icons[type] || icons.info}"></i>
            <span class="font-medium">${message}</span>
        </div>
    `;
}

function animateNotificationIn(notification) {
    setTimeout(() => {
        notification.style.transform = 'translateX(0)';
    }, 100);
}

function scheduleNotificationRemoval(notification) {
    setTimeout(() => {
        notification.style.transform = 'translateX(100%)';
        setTimeout(() => {
            if (document.body.contains(notification)) {
                document.body.removeChild(notification);
            }
        }, 300);
    }, NOTIFICATION_DURATION);
}