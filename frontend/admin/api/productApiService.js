// productApiService.js
const API_BASE_URL = 'http://localhost/Sales-Inventory/backend';

const ProductApiService = {
    getAllProducts: async function() {
        try {
            const response = await axios.get(`${API_BASE_URL}/products.php?operation=getAllProducts`);
            console.log('Response from getAllProducts: ', response.data)
            return response.data;
        } catch (error) {
            console.error('Error fetching products:', error);
            throw error;
        }
    },

    getAllCategories: async function() {
        try {
            const response = await axios.get(`${API_BASE_URL}/categories.php?operation=getAllCategories`);
            return response.data;
        } catch (error) {
            console.error('Error fetching categories:', error);
            throw error;
        }
    },

    getAllBrands: async function() {
        try {
            const response = await axios.get(`${API_BASE_URL}/brands.php?operation=getAllBrands`);
            return response.data;
        } catch (error) {
            console.error('Error fetching brands:', error);
            throw error;
        }
    },

    getAllUnits: async function() {
        try {
            const response = await axios.get(`${API_BASE_URL}/units.php?operation=getAllUnits`);
            return response.data;
        } catch (error) {
            console.error('Error fetching units:', error);
            throw error;
        }
    },

    getProduct: async function(productId) {
        try {
            const response = await axios.get(`${API_BASE_URL}/products.php`, {
                params: {
                    operation: 'getProduct',
                    json: JSON.stringify({ product_id: productId })
                }
            });
            console.log('Response fetch product ID : ', response.data)
            return response.data;
        } catch (error) {
            console.error('Error fetching product:', error);
            throw error;
        }
    },

     createProduct: async function(formData) {
        try {
            const response = await axios.post(`${API_BASE_URL}/products.php`, formData, {
                headers: {
                    'Content-Type': 'multipart/form-data'
                },
                params: {
                    operation: 'insertProduct'
                }
            });
            return response.data;
        } catch (error) {
            console.error('Error creating product:', error);
            throw error;
        }
    },

    updateProduct: async function(productId, formData) {
        try {
            const response = await axios.post(`${API_BASE_URL}/products.php`, formData, {
                headers: {
                    'Content-Type': 'multipart/form-data'
                },
                params: {
                    operation: 'updateProduct'
                }
            });
            return response.data;
        } catch (error) {
            console.error('Error updating product:', error);
            throw error;
        }
    },

    deleteProduct: async function(productId) {
        try {
            const response = await axios.get(`${API_BASE_URL}/products.php`, {
                params: {
                    operation: 'deleteProduct',
                    json: JSON.stringify({ product_id: productId })
                }
            });
            return response.data;
        } catch (error) {
            console.error('Error deleting product:', error);
            throw error;
        }
    },

    searchProducts: async function(searchTerm) {
        try {
            const response = await axios.get(`${API_BASE_URL}/products.php`, {
                params: {
                    operation: 'searchProducts',
                    json: JSON.stringify({ search_term: searchTerm })
                }
            });
            return response.data;
        } catch (error) {
            console.error('Error searching products:', error);
            throw error;
        }
    },

    checkBarcodeOrSku: async function(barcode, sku, productId = null) {
        try {
            const params = {};
            if (barcode) params.barcode = barcode;
            if (sku) params.product_sku = sku;
            if (productId) params.product_id = productId;

            const response = await axios.get(`${API_BASE_URL}/products.php`, {
                params: {
                    operation: 'checkBarcodeOrSku',
                    json: JSON.stringify(params)
                }
            });
            return response.data;
        } catch (error) {
            console.error('Error checking barcode/sku:', error);
            throw error;
        }
    }
};

export default ProductApiService;