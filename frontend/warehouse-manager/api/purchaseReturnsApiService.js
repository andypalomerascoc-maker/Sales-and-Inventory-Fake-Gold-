// purchaseReturnsApiService.js
const API_BASE_URL = 'http://localhost/Sales-Inventory/backend';

const PurchaseReturnsApiService = {
    // Search for supplier receipts
    searchSupplierReceipts: async function(searchData) {
        try {
            const response = await axios.get(`${API_BASE_URL}/purchaseReturns.php`, {
                params: {
                    operation: 'searchSupplierReceipts',
                    json: JSON.stringify(searchData)
                }
            });
            return response.data;
        } catch (error) {
            console.error('Error searching supplier receipts:', error);
            throw error;
        }
    },

    // Get receipt details for return
    getReceiptForReturn: async function(receiveId) {
        try {
            const response = await axios.get(`${API_BASE_URL}/purchaseReturns.php`, {
                params: {
                    operation: 'getReceiptForReturn',
                    json: JSON.stringify({ receive_id: receiveId })
                }
            });
            return response.data;
        } catch (error) {
            console.error('Error fetching receipt details:', error);
            throw error;
        }
    },

    // Create purchase return
    createPurchaseReturn: async function(returnData) {
        try {
            const response = await axios.post(`${API_BASE_URL}/purchaseReturns.php?operation=createPurchaseReturn`, returnData, {
                headers: {
                    'Content-Type': 'application/json'
                }
            });
            return response.data;
        } catch (error) {
            console.error('Error creating purchase return:', error);
            throw error;
        }
    },

    // Get all purchase returns
    getAllPurchaseReturns: async function(filters = {}) {
        try {
            const response = await axios.get(`${API_BASE_URL}/purchaseReturns.php`, {
                params: {
                    operation: 'getAllPurchaseReturns',
                    json: JSON.stringify(filters)
                }
            });
            return response.data;
        } catch (error) {
            console.error('Error fetching purchase returns:', error);
            throw error;
        }
    },

    // Get purchase return details
    getPurchaseReturnDetails: async function(returnId) {
        try {
            const response = await axios.get(`${API_BASE_URL}/purchaseReturns.php`, {
                params: {
                    operation: 'getPurchaseReturnDetails',
                    json: JSON.stringify({ purchase_return_id: returnId })
                }
            });
            return response.data;
        } catch (error) {
            console.error('Error fetching return details:', error);
            throw error;
        }
    },

    // Delete purchase return
    deletePurchaseReturn: async function(returnId) {
        try {
            const response = await axios.post(`${API_BASE_URL}/purchaseReturns.php?operation=deletePurchaseReturn`, 
                JSON.stringify({ purchase_return_id: returnId }), {
                headers: {
                    'Content-Type': 'application/json'
                }
            });
            return response.data;
        } catch (error) {
            console.error('Error deleting purchase return:', error);
            throw error;
        }
    },

    // Get all suppliers
    getAllSuppliers: async function() {
        try {
            const response = await axios.get(`${API_BASE_URL}/suppliers.php?operation=getAllSuppliers`);
            return response.data;
        } catch (error) {
            console.error('Error fetching suppliers:', error);
            throw error;
        }
    },

    // Get all locations
    getAllLocations: async function() {
        try {
            const response = await axios.get(`${API_BASE_URL}/Location.php?operation=getAllLocations`);
            return response.data;
        } catch (error) {
            console.error('Error fetching locations:', error);
            throw error;
        }
    }
};

export default PurchaseReturnsApiService;