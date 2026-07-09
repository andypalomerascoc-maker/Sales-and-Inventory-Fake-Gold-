// storeApiService.js
const API_BASE_URL = 'http://localhost/Sales-Inventory/backend';

const StoreApiService = {
    getAllStoreStock: async function() {
        try {
            const response = await axios.get(`${API_BASE_URL}/StoreStock.php?operation=getAllStoreStock`);
            return response.data;
        } catch (error) {
            console.error('Error fetching all store stock:', error);
            throw error;
        }
    },

    getStoreStock: async function(storeId) {
        try {
            const response = await axios.get(`${API_BASE_URL}/StoreStock.php`, {
                params: {
                    operation: 'getStoreStock',
                    json: JSON.stringify({ store_id: storeId })
                }
            });
            return response.data;
        } catch (error) {
            console.error('Error fetching store stock:', error);
            throw error;
        }
    },

    getStoreLowStockAlerts: async function() {
        try {
            const response = await axios.get(`${API_BASE_URL}/StoreStock.php?operation=getStoreLowStockAlerts`);
            return response.data;
        } catch (error) {
            console.error('Error fetching store low stock alerts:', error);
            throw error;
        }
    },

    getStoreStockValueByCategory: async function(storeId = null) {
        try {
            const params = { operation: 'getStoreStockValueByCategory' };
            if (storeId) {
                params.json = JSON.stringify({ store_id: storeId });
            }
            
            const response = await axios.get(`${API_BASE_URL}/StoreStock.php`, { params });
            return response.data;
        } catch (error) {
            console.error('Error fetching store stock value by category:', error);
            throw error;
        }
    },

    getStoreSalesPerformance: async function(storeId, days = 30) {
        try {
            const response = await axios.get(`${API_BASE_URL}/StoreStock.php`, {
                params: {
                    operation: 'getStoreSalesPerformance',
                    json: JSON.stringify({ store_id: storeId, days: days })
                }
            });
            return response.data;
        } catch (error) {
            console.error('Error fetching store sales performance:', error);
            throw error;
        }
    },

    getStoreStockAgingAnalysis: async function(storeId = null) {
        try {
            const params = { operation: 'getStoreStockAgingAnalysis' };
            if (storeId) {
                params.json = JSON.stringify({ store_id: storeId });
            }
            
            const response = await axios.get(`${API_BASE_URL}/StoreStock.php`, { params });
            return response.data;
        } catch (error) {
            console.error('Error fetching store stock aging analysis:', error);
            throw error;
        }
    },

    getTopSellingProducts: async function(storeId, limit = 10, days = 30) {
        try {
            const response = await axios.get(`${API_BASE_URL}/StoreStock.php`, {
                params: {
                    operation: 'getTopSellingProducts',
                    json: JSON.stringify({ store_id: storeId, limit: limit, days: days })
                }
            });
            return response.data;
        } catch (error) {
            console.error('Error fetching top selling products:', error);
            throw error;
        }
    },

    getStoreStockMovement: async function(storeId, days = 7) {
        try {
            const response = await axios.get(`${API_BASE_URL}/StoreStock.php`, {
                params: {
                    operation: 'getStoreStockMovement',
                    json: JSON.stringify({ store_id: storeId, days: days })
                }
            });
            return response.data;
        } catch (error) {
            console.error('Error fetching store stock movement:', error);
            throw error;
        }
    },

    compareStorePerformance: async function(days = 30) {
        try {
            const response = await axios.get(`${API_BASE_URL}/StoreStock.php`, {
                params: {
                    operation: 'compareStorePerformance',
                    json: JSON.stringify({ days: days })
                }
            });
            return response.data;
        } catch (error) {
            console.error('Error fetching store performance comparison:', error);
            throw error;
        }
    },

    // Additional API calls for stores (assuming you have a stores endpoint)
    getAllStores: async function() {
        try {
            const response = await axios.get(`${API_BASE_URL}/store.php?operation=getAllStores`);
            return response.data;
        } catch (error) {
            console.error('Error fetching stores:', error);
            throw error;
        }
    },

    // Search function for store stock items
    searchStoreStock: async function(searchTerm, storeId = null) {
        try {
            const searchData = { search_term: searchTerm };
            if (storeId) {
                searchData.store_id = storeId;
            }

            const response = await axios.get(`${API_BASE_URL}/StoreStock.php`, {
                params: {
                    operation: 'searchStoreStock',
                    json: JSON.stringify(searchData)
                }
            });
            return response.data;
        } catch (error) {
            console.error('Error searching store stock:', error);
            throw error;
        }
    }
};

export default StoreApiService;