// SourceTransferApiService.js
const API_BASE_URL = 'http://localhost/Sales-Inventory/backend';

const TransferApiService = {
    getSourceTransferRequests: async function(warehouseId) {
        try {
            const response = await axios.get(`${API_BASE_URL}/NewWarehouseTransfer.php`, {
                params: {
                    operation: 'getSourceTransfers',
                    json: JSON.stringify({ warehouse_id: warehouseId })
                }
            });
            return response.data;
        } catch (error) {
            console.error('Error fetching transfers:', error);
            throw error;
        }
    },

    updateTransferStatus: async function(transferId, status, updatedBy) {
        try {
            const apiData = {
                warehouse_transfer_id: transferId,
                status: status,
                updated_by: updatedBy
            };

            const response = await axios.post(`${API_BASE_URL}/NewWarehouseTransfer.php?operation=updateStatus`, apiData, {
                headers: {
                    'Content-Type': 'application/json'
                }
            });
            return response.data;
        } catch (error) {
            console.error('Error updating transfer status:', error);
            throw error;
        }
    },

    cancelTransfer: async function(transferId, cancelledBy) {
        try {
            const apiData = {
                warehouse_transfer_id: transferId,
                cancelled_by: cancelledBy
            };

            const response = await axios.post(`${API_BASE_URL}/NewWarehouseTransfer.php?operation=cancelTransfer`, apiData, {
                headers: {
                    'Content-Type': 'application/json'
                }
            });
            return response.data;
        } catch (error) {
            console.error('Error cancelling transfer:', error);
            throw error;
        }
    },

    getTransferDetails: async function(transferId) {
        try {
            const response = await axios.get(`${API_BASE_URL}/NewWarehouseTransfer.php`, {
                params: {
                    operation: 'getTransferDetails',
                    json: JSON.stringify({ warehouse_transfer_id: transferId })
                }
            });
            return response.data;
        } catch (error) {
            console.error('Error fetching transfer details:', error);
            throw error;
        }
    },

    searchTransfers: async function(searchTerm) {
        try {
            const response = await axios.get(`${API_BASE_URL}/NewWarehouseTransfer.php`, {
                params: {
                    operation: 'searchTransfers',
                    json: JSON.stringify({ search_term: searchTerm })
                }
            });
            return response.data;
        } catch (error) {
            console.error('Error searching transfers:', error);
            throw error;
        }
    }
};

export default TransferApiService;