// stockReceiveApiService.js
const API_BASE_URL = 'http://localhost/Sales-Inventory/backend';

const StockReceiveApiService = {
    // Get all stock receives with pagination and filters
    getAllStockReceives: async function(params = {}) {
        try {
            const response = await axios.get(`${API_BASE_URL}/stockReceive.php`, {
                params: {
                    operation: 'getAllStockReceives',
                    json: JSON.stringify(params)
                }
            });
            return response.data;
        } catch (error) {
            console.error('Error fetching stock receives:', error);
            throw error;
        }
    },

    // Get details of a specific stock receive
    getStockReceiveDetails: async function(receiveId) {
        try {
            const response = await axios.get(`${API_BASE_URL}/stockReceive.php`, {
                params: {
                    operation: 'getStockReceiveDetails',
                    json: JSON.stringify({ receive_id: receiveId })
                }
            });
            return response.data;
        } catch (error) {
            console.error('Error fetching stock receive details:', error);
            throw error;
        }
    },

    // Get stock receive items by product
    getStockReceiveByProduct: async function(productId, params = {}) {
        try {
            const response = await axios.get(`${API_BASE_URL}/stockReceive.php`, {
                params: {
                    operation: 'getStockReceiveByProduct',
                    json: JSON.stringify({ product_id: productId, ...params })
                }
            });
            return response.data;
        } catch (error) {
            console.error('Error fetching stock receives by product:', error);
            throw error;
        }
    },

    // Get recent stock receives for dashboard
    getRecentStockReceives: async function(limit = 10) {
        try {
            const response = await axios.get(`${API_BASE_URL}/stockReceive.php`, {
                params: {
                    operation: 'getRecentStockReceives',
                    json: JSON.stringify({ limit: limit })
                }
            });
            return response.data;
        } catch (error) {
            console.error('Error fetching recent stock receives:', error);
            throw error;
        }
    },

    // Get stock receive summary by date range
    getStockReceiveSummary: async function(params = {}) {
        try {
            const response = await axios.get(`${API_BASE_URL}/stockReceive.php`, {
                params: {
                    operation: 'getStockReceiveSummary',
                    json: JSON.stringify(params)
                }
            });
            return response.data;
        } catch (error) {
            console.error('Error fetching stock receive summary:', error);
            throw error;
        }
    }
};

export default StockReceiveApiService;