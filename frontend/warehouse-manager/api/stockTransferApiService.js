// stockTransferApiService.js
const API_BASE_URL = 'http://localhost/Sales-Inventory/backend';

const StockTransferApiService = {
    // Get all stock transfers with pagination and filters
    getAllStockTransfers: async function(params = {}) {
        try {
            const response = await axios.get(`${API_BASE_URL}/stockTransferDetails.php`, {
                params: {
                    operation: 'getAllStockTransfers',
                    json: JSON.stringify(params)
                }
            });
            return response.data;
        } catch (error) {
            console.error('Error fetching stock transfers:', error);
            throw error;
        }
    },

    // Get details of a specific stock transfer
    getStockTransferDetails: async function(transferId) {
        try {
            const response = await axios.get(`${API_BASE_URL}/stockTransferDetails.php`, {
                params: {
                    operation: 'getStockTransferDetails',
                    json: JSON.stringify({ transfer_id: transferId })
                }
            });
            return response.data;
        } catch (error) {
            console.error('Error fetching stock transfer details:', error);
            throw error;
        }
    },

    // Get recent stock transfers for dashboard
    getRecentStockTransfers: async function(limit = 10) {
        try {
            const response = await axios.get(`${API_BASE_URL}/stockTransferDetails.php`, {
                params: {
                    operation: 'getRecentStockTransfers',
                    json: JSON.stringify({ limit: limit })
                }
            });
            return response.data;
        } catch (error) {
            console.error('Error fetching recent stock transfers:', error);
            throw error;
        }
    },

    // Get stock transfer summary by date range
    getStockTransferSummary: async function(params = {}) {
        try {
            const response = await axios.get(`${API_BASE_URL}/stockTransferDetails.php`, {
                params: {
                    operation: 'getStockTransferSummary',
                    json: JSON.stringify(params)
                }
            });
            return response.data;
        } catch (error) {
            console.error('Error fetching stock transfer summary:', error);
            throw error;
        }
    }
};

export default StockTransferApiService;