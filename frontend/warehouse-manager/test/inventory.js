// Inventory Management JavaScript
let inventory = [
    {
        id: 1,
        name: "Laptop",
        sku: "LAP001",
        category: "Electronics",
        stock: 15,
        unitPrice: 999.99,
        reorderLevel: 10,
        description: "High-performance laptop for business use",
        status: "medium"
    },
    {
        id: 2,
        name: "Smartphone",
        sku: "PHN001",
        category: "Electronics",
        stock: 25,
        unitPrice: 699.99,
        reorderLevel: 15,
        description: "Latest smartphone model",
        status: "high"
    },
    {
        id: 3,
        name: "Headphones",
        sku: "AUD001",
        category: "Electronics",
        stock: 8,
        unitPrice: 89.99,
        reorderLevel: 10,
        description: "Wireless noise-canceling headphones",
        status: "low"
    },
    {
        id: 4,
        name: "T-Shirt",
        sku: "CLT001",
        category: "Clothing",
        stock: 50,
        unitPrice: 24.99,
        reorderLevel: 20,
        description: "Cotton t-shirt in various sizes",
        status: "high"
    },
    {
        id: 5,
        name: "Jeans",
        sku: "CLT002",
        category: "Clothing",
        stock: 35,
        unitPrice: 59.99,
        reorderLevel: 15,
        description: "Denim jeans for men and women",
        status: "high"
    },
    {
        id: 6,
        name: "Sneakers",
        sku: "CLT003",
        category: "Clothing",
        stock: 5,
        unitPrice: 79.99,
        reorderLevel: 10,
        description: "Comfortable athletic shoes",
        status: "low"
    },
    {
        id: 7,
        name: "Coffee",
        sku: "FOD001",
        category: "Food",
        stock: 100,
        unitPrice: 4.99,
        reorderLevel: 30,
        description: "Premium coffee beans",
        status: "high"
    },
    {
        id: 8,
        name: "Sandwich",
        sku: "FOD002",
        category: "Food",
        stock: 0,
        unitPrice: 8.99,
        reorderLevel: 20,
        description: "Fresh deli sandwiches",
        status: "out"
    },
    {
        id: 9,
        name: "Chocolate Bar",
        sku: "FOD003",
        category: "Food",
        stock: 80,
        unitPrice: 2.99,
        reorderLevel: 25,
        description: "Dark chocolate bars",
        status: "high"
    },
    {
        id: 10,
        name: "Mouse",
        sku: "ACC001",
        category: "Electronics",
        stock: 45,
        unitPrice: 29.99,
        reorderLevel: 20,
        description: "Wireless computer mouse",
        status: "high"
    },
    {
        id: 11,
        name: "Keyboard",
        sku: "ACC002",
        category: "Electronics",
        stock: 30,
        unitPrice: 49.99,
        reorderLevel: 15,
        description: "Mechanical gaming keyboard",
        status: "high"
    },
    {
        id: 12,
        name: "Monitor",
        sku: "ACC003",
        category: "Electronics",
        stock: 3,
        unitPrice: 299.99,
        reorderLevel: 5,
        description: "27-inch 4K monitor",
        status: "low"
    }
];

let currentPage = 1;
let itemsPerPage = 25;
let filteredInventory = [...inventory];

// Initialize inventory page
document.addEventListener('DOMContentLoaded', function() {
    displayInventory();
    updateStats();
    setupEventListeners();
});

// Setup event listeners
function setupEventListeners() {
    // Search functionality
    const searchInput = document.getElementById('inventory-search');
    if (searchInput) {
        searchInput.addEventListener('input', function() {
            filterInventory();
        });
    }

    // Category filter
    const categoryFilter = document.getElementById('category-filter');
    if (categoryFilter) {
        categoryFilter.addEventListener('change', function() {
            filterInventory();
        });
    }

    // Stock filter
    const stockFilter = document.getElementById('stock-filter');
    if (stockFilter) {
        stockFilter.addEventListener('change', function() {
            filterInventory();
        });
    }

    // Items per page
    const itemsPerPageSelect = document.getElementById('items-per-page');
    if (itemsPerPageSelect) {
        itemsPerPageSelect.addEventListener('change', function() {
            itemsPerPage = parseInt(this.value);
            currentPage = 1;
            displayInventory();
        });
    }

    // Add product form
    const addProductForm = document.getElementById('add-product-form');
    if (addProductForm) {
        addProductForm.addEventListener('submit', function(e) {
            e.preventDefault();
            addProduct();
        });
    }
}

// Filter inventory based on search and filters
function filterInventory() {
    const searchTerm = document.getElementById('inventory-search').value.toLowerCase();
    const categoryFilter = document.getElementById('category-filter').value;
    const stockFilter = document.getElementById('stock-filter').value;

    filteredInventory = inventory.filter(item => {
        const matchesSearch = item.name.toLowerCase().includes(searchTerm) ||
                            item.sku.toLowerCase().includes(searchTerm) ||
                            item.category.toLowerCase().includes(searchTerm);
        
        const matchesCategory = !categoryFilter || item.category === categoryFilter;
        
        const matchesStock = !stockFilter || item.status === stockFilter;
        
        return matchesSearch && matchesCategory && matchesStock;
    });

    currentPage = 1;
    displayInventory();
}

// Display inventory table
function displayInventory() {
    const tableBody = document.getElementById('inventory-table-body');
    if (!tableBody) return;

    const startIndex = (currentPage - 1) * itemsPerPage;
    const endIndex = startIndex + itemsPerPage;
    const itemsToShow = filteredInventory.slice(startIndex, endIndex);

    tableBody.innerHTML = '';

    itemsToShow.forEach(item => {
        const row = document.createElement('tr');
        row.className = 'table-row border-b border-gray-100';
        
        const totalValue = (item.stock * item.unitPrice).toFixed(2);
        const statusClass = getStatusClass(item.status);
        const statusText = getStatusText(item.status);
        
        row.innerHTML = `
            <td class="py-4 px-4">
                <div class="flex items-center">
                    <div class="w-10 h-10 bg-emerald-100 rounded-lg flex items-center justify-center mr-3">
                        <i class="fas fa-box text-emerald-600"></i>
                    </div>
                    <div>
                        <p class="font-semibold text-gray-800">${item.name}</p>
                        <p class="text-sm text-gray-500">${item.description}</p>
                    </div>
                </div>
            </td>
            <td class="py-4 px-4">
                <span class="font-mono text-sm bg-gray-100 px-2 py-1 rounded">${item.sku}</span>
            </td>
            <td class="py-4 px-4">
                <span class="bg-emerald-100 text-emerald-700 px-3 py-1 rounded-full text-sm font-medium">
                    ${item.category}
                </span>
            </td>
            <td class="py-4 px-4">
                <div class="flex items-center">
                    <span class="font-semibold text-gray-800 mr-2">${item.stock}</span>
                    <div class="w-16 bg-gray-200 rounded-full h-2">
                        <div class="bg-emerald-500 h-2 rounded-full" style="width: ${Math.min((item.stock / item.reorderLevel) * 50, 100)}%"></div>
                    </div>
                </div>
            </td>
            <td class="py-4 px-4">
                <span class="font-semibold text-gray-800">$${item.unitPrice.toFixed(2)}</span>
            </td>
            <td class="py-4 px-4">
                <span class="font-semibold text-gray-800">$${totalValue}</span>
            </td>
            <td class="py-4 px-4">
                <span class="${statusClass} px-3 py-1 rounded-full text-sm font-medium">
                    ${statusText}
                </span>
            </td>
            <td class="py-4 px-4">
                <div class="flex items-center space-x-2">
                    <button onclick="editProduct(${item.id})" class="w-8 h-8 bg-blue-100 rounded-lg flex items-center justify-center hover:bg-blue-200 transition-colors">
                        <i class="fas fa-edit text-blue-600 text-xs"></i>
                    </button>
                    <button onclick="adjustStock(${item.id})" class="w-8 h-8 bg-emerald-100 rounded-lg flex items-center justify-center hover:bg-emerald-200 transition-colors">
                        <i class="fas fa-plus-minus text-emerald-600 text-xs"></i>
                    </button>
                    <button onclick="deleteProduct(${item.id})" class="w-8 h-8 bg-red-100 rounded-lg flex items-center justify-center hover:bg-red-200 transition-colors">
                        <i class="fas fa-trash text-red-600 text-xs"></i>
                    </button>
                </div>
            </td>
        `;
        
        tableBody.appendChild(row);
    });

    updatePagination();
}

// Get status class for styling
function getStatusClass(status) {
    switch (status) {
        case 'low':
            return 'status-low';
        case 'medium':
            return 'status-medium';
        case 'high':
            return 'status-high';
        case 'out':
            return 'bg-gray-100 text-gray-600 border border-gray-200';
        default:
            return 'status-medium';
    }
}

// Get status text
function getStatusText(status) {
    switch (status) {
        case 'low':
            return 'Low Stock';
        case 'medium':
            return 'Medium';
        case 'high':
            return 'In Stock';
        case 'out':
            return 'Out of Stock';
        default:
            return 'Medium';
    }
}

// Update pagination
function updatePagination() {
    const totalPages = Math.ceil(filteredInventory.length / itemsPerPage);
    const startItem = (currentPage - 1) * itemsPerPage + 1;
    const endItem = Math.min(currentPage * itemsPerPage, filteredInventory.length);

    document.getElementById('showing-start').textContent = startItem;
    document.getElementById('showing-end').textContent = endItem;
    document.getElementById('total-items').textContent = filteredInventory.length;
    document.getElementById('current-page').textContent = currentPage;
    document.getElementById('total-pages').textContent = totalPages;
}

// Previous page
function previousPage() {
    if (currentPage > 1) {
        currentPage--;
        displayInventory();
    }
}

// Next page
function nextPage() {
    const totalPages = Math.ceil(filteredInventory.length / itemsPerPage);
    if (currentPage < totalPages) {
        currentPage++;
        displayInventory();
    }
}

// Reset filters
function resetFilters() {
    document.getElementById('inventory-search').value = '';
    document.getElementById('category-filter').value = '';
    document.getElementById('stock-filter').value = '';
    filteredInventory = [...inventory];
    currentPage = 1;
    displayInventory();
}

// Update statistics
function updateStats() {
    const totalProducts = inventory.length;
    const lowStockItems = inventory.filter(item => item.status === 'low' || item.status === 'out').length;
    const totalValue = inventory.reduce((sum, item) => sum + (item.stock * item.unitPrice), 0);
    const categories = [...new Set(inventory.map(item => item.category))].length;

    document.getElementById('total-products').textContent = totalProducts;
    document.getElementById('low-stock-count').textContent = lowStockItems;
    document.getElementById('total-value').textContent = `$${totalValue.toFixed(0)}`;
    document.getElementById('total-categories').textContent = categories;
}

// Open add product modal
function openAddProductModal() {
    const modal = document.getElementById('add-product-modal');
    if (modal) {
        modal.classList.remove('hidden');
    }
}

// Close add product modal
function closeAddProductModal() {
    const modal = document.getElementById('add-product-modal');
    if (modal) {
        modal.classList.add('hidden');
        document.getElementById('add-product-form').reset();
    }
}

// Add new product
function addProduct() {
    const form = document.getElementById('add-product-form');
    const formData = new FormData(form);
    
    const newProduct = {
        id: inventory.length + 1,
        name: formData.get('name'),
        sku: formData.get('sku'),
        category: formData.get('category'),
        stock: parseInt(formData.get('stock')),
        unitPrice: parseFloat(formData.get('price')),
        reorderLevel: parseInt(formData.get('reorderLevel')),
        description: formData.get('description'),
        status: getStockStatus(parseInt(formData.get('stock')), parseInt(formData.get('reorderLevel')))
    };

    inventory.push(newProduct);
    filteredInventory = [...inventory];
    
    closeAddProductModal();
    displayInventory();
    updateStats();
}

// Get stock status based on stock level and reorder level
function getStockStatus(stock, reorderLevel) {
    if (stock === 0) return 'out';
    if (stock <= reorderLevel) return 'low';
    if (stock <= reorderLevel * 2) return 'medium';
    return 'high';
}

// Edit product
function editProduct(id) {
    const product = inventory.find(item => item.id === id);
    if (product) {
        // For now, just show an alert. In a real application, you'd open an edit modal
        alert(`Edit product: ${product.name}`);
    }
}

// Adjust stock
function adjustStock(id) {
    const product = inventory.find(item => item.id === id);
    if (product) {
        const newStock = prompt(`Current stock: ${product.stock}\nEnter new stock level:`, product.stock);
        if (newStock !== null && !isNaN(newStock)) {
            product.stock = parseInt(newStock);
            product.status = getStockStatus(product.stock, product.reorderLevel);
            filteredInventory = [...inventory];
            displayInventory();
            updateStats();
        }
    }
}

// Delete product
function deleteProduct(id) {
    const product = inventory.find(item => item.id === id);
    if (product) {
        if (confirm(`Are you sure you want to delete "${product.name}"?`)) {
            inventory = inventory.filter(item => item.id !== id);
            filteredInventory = [...inventory];
            displayInventory();
            updateStats();
        }
    }
}

// Export inventory
function exportInventory() {
    const csvContent = generateCSV();
    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const link = document.createElement('a');
    const url = URL.createObjectURL(blob);
    link.setAttribute('href', url);
    link.setAttribute('download', `inventory_${new Date().toISOString().split('T')[0]}.csv`);
    link.style.visibility = 'hidden';
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
}

// Generate CSV content
function generateCSV() {
    const headers = ['Name', 'SKU', 'Category', 'Stock', 'Unit Price', 'Total Value', 'Status', 'Description'];
    const rows = filteredInventory.map(item => [
        item.name,
        item.sku,
        item.category,
        item.stock,
        item.unitPrice.toFixed(2),
        (item.stock * item.unitPrice).toFixed(2),
        getStatusText(item.status),
        item.description
    ]);
    
    return [headers, ...rows].map(row => row.map(cell => `"${cell}"`).join(',')).join('\n');
}

// Export functions for global access
window.previousPage = previousPage;
window.nextPage = nextPage;
window.resetFilters = resetFilters;
window.openAddProductModal = openAddProductModal;
window.closeAddProductModal = closeAddProductModal;
window.editProduct = editProduct;
window.adjustStock = adjustStock;
window.deleteProduct = deleteProduct;
window.exportInventory = exportInventory; 