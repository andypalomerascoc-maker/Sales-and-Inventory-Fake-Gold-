// stockAdjustmentApiService.js - Updated to use Categories instead of Sections
const API_BASE_URL = 'http://localhost/Sales-Inventory/backend';

const StockAdjustmentApiService = {
    getAllStockAdjustments: async function() {
        try {
            const response = await axios.get(`${API_BASE_URL}/stockAdjustment.php?operation=getAllStockAdjustments`);
            return response.data;
        } catch (error) {
            console.error('Error fetching stock adjustments:', error);
            throw error;
        }
    },

    getStockAdjustmentById: async function(adjustmentId) {
        console.log("Send Request Id: ", adjustmentId)
        try {
            const response = await axios.get(`${API_BASE_URL}/stockAdjustment.php`, {
                params: {
                    operation: 'getStockAdjustmentById',
                    json: JSON.stringify({ adjustment_id: adjustmentId })
                }
            });
            return response.data;
        } catch (error) {
            console.error('Error fetching stock adjustment:', error);
            throw error;
        }
    },

    getStockAdjustmentsByLocation: async function(locationId) {
        try {
            const response = await axios.get(`${API_BASE_URL}/stockAdjustment.php`, {
                params: {
                    operation: 'getStockAdjustmentsByLocation',
                    json: JSON.stringify({ location_id: locationId })
                }
            });
            return response.data;
        } catch (error) {
            console.error('Error fetching location stock adjustments:', error);
            throw error;
        }
    },

    getStockAdjustmentsByCategory: async function(categoryId) {
        try {
            const response = await axios.get(`${API_BASE_URL}/stockAdjustment.php`, {
                params: {
                    operation: 'getStockAdjustmentsByCategory',
                    json: JSON.stringify({ category_id: categoryId })
                }
            });
            return response.data;
        } catch (error) {
            console.error('Error fetching category stock adjustments:', error);
            throw error;
        }
    },

    getCategoriesWithStockByLocation: async function(locationId) {
        try {
            const response = await axios.get(`${API_BASE_URL}/stockAdjustment.php`, {
                params: {
                    operation: 'getCategoriesWithStockByLocation',
                    json: JSON.stringify({ location_id: locationId })
                }
            });
            return response.data;
        } catch (error) {
            console.error('Error fetching categories with stock:', error);
            throw error;
        }
    },

    getProductsByLocationAndCategory: async function(locationId, categoryId) {
        try {
            const response = await axios.get(`${API_BASE_URL}/stockAdjustment.php`, {
                params: {
                    operation: 'getProductsByLocationAndCategory',
                    json: JSON.stringify({ 
                        location_id: locationId,
                        category_id: categoryId
                    })
                }
            });
            return response.data;
        } catch (error) {
            console.error('Error fetching products:', error);
            throw error;
        }
    },

    createStockAdjustment: async function(adjustmentData) {
        try {
            const response = await axios.post(`${API_BASE_URL}/stockAdjustment.php?operation=createStockAdjustment`, adjustmentData, {
                headers: {
                    'Content-Type': 'application/json'
                }
            });
            return response.data;
        } catch (error) {
            console.error('Error creating stock adjustment:', error);
            throw error;
        }
    },

    getStockAdjustmentSummary: async function(filters = {}) {
        try {
            const response = await axios.get(`${API_BASE_URL}/stockAdjustment.php`, {
                params: {
                    operation: 'getStockAdjustmentSummary',
                    json: JSON.stringify(filters)
                }
            });
            return response.data;
        } catch (error) {
            console.error('Error fetching adjustment summary:', error);
            throw error;
        }
    },

    getProductsNeedingAdjustment: async function(locationId) {
        try {
            const response = await axios.get(`${API_BASE_URL}/stockAdjustment.php`, {
                params: {
                    operation: 'getProductsNeedingAdjustment',
                    json: JSON.stringify({ location_id: locationId })
                }
            });
            return response.data;
        } catch (error) {
            console.error('Error fetching products needing adjustment:', error);
            throw error;
        }
    },

    // Location APIs
    getAllLocations: async function() {
        try {
            const response = await axios.get(`${API_BASE_URL}/Location.php?operation=getAllLocations`);
            return response.data;
        } catch (error) {
            console.error('Error fetching locations:', error);
            throw error;
        }
    },

    // Category APIs
    getAllCategories: async function() {
        try {
            const response = await axios.get(`${API_BASE_URL}/category.php?operation=getAllCategories`);
            return response.data;
        } catch (error) {
            console.error('Error fetching categories:', error);
            throw error;
        }
    }
};

export default StockAdjustmentApiService;