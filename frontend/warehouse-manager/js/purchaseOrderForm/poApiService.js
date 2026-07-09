// poApiService.js
const API_BASE_URL = 'http://localhost/Sales-Inventory/backend';

const PoApiService = {
    // Get all suppliers
    async getAllSuppliers() {
        try {
            const response = await axios.get(`${API_BASE_URL}/supplier-products.php?operation=getSuppliersWithActiveProducts`);
            return response.data;
        } catch (error) {
            console.error('Error fetching suppliers:', error);
            throw error;
        }
    },

    async getMainWarehouse() {
        try {
            const response = await axios.get(`${API_BASE_URL}/Location.php?operation=getMainWarehouse`);
            return response.data;
        } catch (error) {
            console.error('Error fetching suppliers:', error);
            throw error;
        }
    },

    // Get all products
    async getAllProducts() {
        try {
            const response = await axios.get(`${API_BASE_URL}/products.php?operation=getAllProducts`);
            return response.data;
        } catch (error) {
            console.error('Error fetching products:', error);
            throw error;
        }
    },

    // Get warehouses by user ID
    async getWarehousesByUserId(userId) {
        try {
            const response = await axios.get(`${API_BASE_URL}/warehouses.php?operation=getByUserId&user_id=${userId}`);
            return response.data;
        } catch (error) {
            console.error('Error fetching warehouses:', error);
            throw error;
        }
    },

    // Get all locations (for target location dropdown)
    async getAllLocations() {
        try {
            const response = await axios.get(`${API_BASE_URL}/Location.php?operation=getAllLocations`);
            return response.data;
        } catch (error) {
            console.error('Error fetching locations:', error);
            throw error;
        }
    },

    // Get supplier products with stock info
    async getSupplierProducts(supplierId) {
          console.log('Supplier ID : ', supplierId)
        try {
            const response = await axios.get(`${API_BASE_URL}/supplier-products.php`, {
                params: {
                    operation: 'getSupplierProductsWithDetails',
                    json: JSON.stringify({  supplier_id: supplierId })
                }
            });
            return response.data;
        } catch (error) {
            console.error('Error fetching supplier products:', error);
            throw error;
        }
    },

    // Create PO with auto-transfer logic
    async createPurchaseOrder(poData) {
        console.log('Submit form request: ',poData)
        try {
            const response = await axios.post(`${API_BASE_URL}/PO.php?operation=createPOWithAutoTransfer`, poData);
            return response.data;
        } catch (error) {
            console.error('Error creating PO:', error);
            throw error;
        }
    },

    // Get PO list with filters
    async getPOList(filters = {}) {
        try {
            const response = await axios.post(`${API_BASE_URL}/PO.php?operation=getPOList`, filters);
            return response.data;
        } catch (error) {
            console.error('Error fetching PO list:', error);
            throw error;
        }
    },

    // Get PO by ID
    async getPOById(orderId) {
        try {
            const response = await axios.post(`${API_BASE_URL}/PO.php?operation=getPOById`, { order_id: orderId });
            return response.data;
        } catch (error) {
            console.error('Error fetching PO details:', error);
            throw error;
        }
    },

    // Search products by name or barcode (for fast keyboard entry)
    async searchProducts(searchTerm, supplierId = null) {
        try {
            const params = new URLSearchParams({
                operation: 'searchProducts',
                search: searchTerm
            });
            
            if (supplierId) {
                params.append('supplier_id', supplierId);
            }
            
            const response = await axios.get(`${API_BASE_URL}/products.php?${params}`);
            return response.data;
        } catch (error) {
            console.error('Error searching products:', error);
            throw error;
        }
    },

    // Quick product lookup by barcode
    async getProductByBarcode(barcode, supplierId = null) {
        try {
            const params = new URLSearchParams({
                operation: 'getByBarcode',
                barcode: barcode
            });
            
            if (supplierId) {
                params.append('supplier_id', supplierId);
            }
            
            const response = await axios.get(`${API_BASE_URL}/products.php?${params}`);
            return response.data;
        } catch (error) {
            console.error('Error fetching product by barcode:', error);
            throw error;
        }
    },

    // Validate PO data before submission
    validatePOData(poData) {
        const errors = [];

        if (!poData.supplier_id) {
            errors.push('Supplier is required');
        }

        if (!poData.target_location_id) {
            errors.push('Target location is required');
        }

        if (!poData.created_by) {
            errors.push('Creator user ID is required');
        }

        if (!poData.items || poData.items.length === 0) {
            errors.push('At least one item is required');
        }

        if (poData.items) {
            poData.items.forEach((item, index) => {
                if (!item.product_id) {
                    errors.push(`Product is required for item ${index + 1}`);
                }
                
                if (!item.quantity || item.quantity <= 0) {
                    errors.push(`Valid quantity is required for item ${index + 1}`);
                }

                if (item.unit_cost < 0) {
                    errors.push(`Unit cost cannot be negative for item ${index + 1}`);
                }
            });
        }

        return {
            isValid: errors.length === 0,
            errors: errors
        };
    }
};

export default PoApiService;