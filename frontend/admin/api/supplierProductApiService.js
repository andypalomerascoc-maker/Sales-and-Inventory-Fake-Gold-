// supplierProductApiService.js
const API_BASE_URL = 'http://localhost/Sales-Inventory/backend';

const SupplierProductApiService = {
    getAllSupplierProducts: async function() {
        try {
            const response = await axios.get(`${API_BASE_URL}/supplier-products.php?operation=getAllSupplierProducts`);
            return response.data;
        } catch (error) {
            console.error('Error fetching supplier products:', error);
            throw error;
        }
    },

    getProductsBySupplier: async function(supplierId) {
        try {
            const response = await axios.get(`${API_BASE_URL}/supplier-products.php`, {
                params: {
                    operation: 'getProductsBySupplier',
                    json: JSON.stringify({ supplier_id: supplierId })
                }
            });
            return response.data;
        } catch (error) {
            console.error('Error fetching products by supplier:', error);
            throw error;
        }
    },


    createSupplierProduct: async function(formData) {
        try {
            const response = await axios.post(`${API_BASE_URL}/supplier-products.php?operation=insertSupplierProduct`, formData, {
                headers: {
                    'Content-Type': 'application/json'
                }
            });
            return response.data;
        } catch (error) {
            console.error('Error creating supplier product:', error);
            throw error;
        }
    },

    updateSupplierProduct: async function(supplierProductId, formData) {
        try {
            formData.supplier_product_id = supplierProductId;
            const response = await axios.post(`${API_BASE_URL}/supplier-products.php?operation=updateSupplierProduct`, formData, {
                headers: {
                    'Content-Type': 'application/json'
                }
            });
            return response.data;
        } catch (error) {
            console.error('Error updating supplier product:', error);
            throw error;
        }
    },

    deleteSupplierProduct: async function(supplierProductId) {
        try {
            const response = await axios.get(`${API_BASE_URL}/supplier-products.php`, {
                params: {
                    operation: 'deleteSupplierProduct',
                    json: JSON.stringify({ supplier_product_id: supplierProductId })
                }
            });
            return response.data;
        } catch (error) {
            console.error('Error deleting supplier product:', error);
            throw error;
        }
    },

    searchSupplierProducts: async function(searchTerm) {
        console.log('Searching for supplier products API: ', searchTerm)
        try {
            const response = await axios.get(`${API_BASE_URL}/supplier-products.php`, {
                params: {
                    operation: 'searchSupplierProducts',
                    json: JSON.stringify({ search_term: searchTerm })
                }
            });
            return response.data;
        } catch (error) {
            console.error('Error searching supplier products:', error);
            throw error;
        }
    },

    // Get available brands for supplier (excluding completely associated ones)
    getAvailableBrandsForSupplier: async function(supplierId) {
        try {
            const response = await axios.get(`${API_BASE_URL}/supplier-products.php`, {
                params: {
                    operation: 'getAvailableBrandsForSupplier',
                    json: JSON.stringify({ supplier_id: supplierId })
                }
            });
            return response.data;
        } catch (error) {
            console.error('Error fetching available brands for supplier:', error);
            throw error;
        }
    },

    getSuppliersWithActiveProducts: async function() {
        try {
            const response = await axios.get(`${API_BASE_URL}/supplier-products.php?operation=getSuppliersWithActiveProducts`);
            return response.data;
        } catch (error) {
            console.error('Error fetching suppliers:', error);
            throw error;
        }
    },

    getActiveSuppliers: async function() {
        try {
            const response = await axios.get(`${API_BASE_URL}/suppliers.php?operation=getActiveSuppliers`);
            return response.data;
        } catch (error) {
            console.error('Error fetching active suppliers:', error);
            throw error;
        }
    },

    getAllBrands: async function() {
        try {
            const response = await axios.get(`${API_BASE_URL}/brands.php?operation=getActiveBrands`);
            return response.data;
        } catch (error) {
            console.error('Error fetching brands:', error);
            throw error;
        }
    },

    // Get products by brand ID
    getProductsByBrand: async function(brandId) {
        try {
            const response = await axios.get(`${API_BASE_URL}/products.php`, {
                params: {
                    operation: 'getProductsByBrand',
                    json: JSON.stringify({ brand_id: brandId })
                }
            });
            return response.data;
        } catch (error) {
            console.error('Error fetching products by brand:', error);
            throw error;
        }
    },

    // Get product count for a specific brand
    getProductCountByBrand: async function(brandId) {
        try {
            const response = await axios.get(`${API_BASE_URL}/products.php`, {
                params: {
                    operation: 'getProductCountByBrand',
                    json: JSON.stringify({ brand_id: brandId })
                }
            });
            return response.data;
        } catch (error) {
            console.error('Error fetching product count by brand:', error);
            throw error;
        }
    },

};

export default SupplierProductApiService;