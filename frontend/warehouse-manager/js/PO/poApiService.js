// poApiService.js
const API_BASE_URL = 'http://localhost/Sales-Inventory/backend';

const POApiService = {
    // Get all purchase orders with optional filters
    getPOList: async function(filters = {}) {
        try {
            const response = await axios.get(`${API_BASE_URL}/PO.php`, {
                params: {
                    operation: 'getPOList',
                    json: JSON.stringify(filters)
                }
            });
            return response.data;
        } catch (error) {
            console.error('Error fetching purchase orders:', error);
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


    // Get purchase order by ID
    getPOById: async function(data) {
        try {
            const response = await axios.get(`${API_BASE_URL}/PO.php`, {
                params: {
                    operation: 'getPOById',
                    json: JSON.stringify(data)
                }
            });
            return response.data;
        } catch (error) {
            console.error('Error fetching PO details:', error);
            throw error;
        }
    },

    // Create new purchase order with auto-transfer
    createPOWithAutoTransfer: async function(formData) {
        try {
            const response = await axios.post(`${API_BASE_URL}/PO.php?operation=createPOWithAutoTransfer`, formData, {
                headers: {
                    'Content-Type': 'application/json'
                }
            });
            return response.data;
        } catch (error) {
            console.error('Error creating purchase order:', error);
            throw error;
        }
    },

    // Receive PO items
    receivePOItems: async function(formData) {
          console.log("stock receive send now: ", formData)
        try {
            const response = await axios.post(`${API_BASE_URL}/PO.php?operation=receivePOItems`, formData, {
                headers: {
                    'Content-Type': 'application/json'
                }
            });
            return response.data;
        } catch (error) {
            console.error('Error receiving PO items:', error);
            throw error;
        }
    },

    // Get suppliers for PO creation
    getActiveSuppliers: async function() {
        try {
            const response = await axios.get(`${API_BASE_URL}/suppliers.php?operation=getActiveSuppliers`);
            return response.data;
        } catch (error) {
            console.error('Error fetching active suppliers:', error);
            throw error;
        }
    },

    // Get products for PO creation
    getActiveProducts: async function() {
        try {
            const response = await axios.get(`${API_BASE_URL}/products.php?operation=getActiveProducts`);
            return response.data;
        } catch (error) {
            console.error('Error fetching active products:', error);
            throw error;
        }
    },

    // Get locations for PO creation
    getActiveLocations: async function() {
        try {
            const response = await axios.get(`${API_BASE_URL}/locations.php?operation=getActiveLocations`);
            return response.data;
        } catch (error) {
            console.error('Error fetching active locations:', error);
            throw error;
        }
    },

    // Search purchase orders
    searchPurchaseOrders: async function(searchTerm) {
        try {
            const response = await axios.get(`${API_BASE_URL}/po-transaction.php`, {
                params: {
                    operation: 'searchPurchaseOrders',
                    json: JSON.stringify({ search_term: searchTerm })
                }
            });
            return response.data;
        } catch (error) {
            console.error('Error searching purchase orders:', error);
            throw error;
        }
    },

    // Get PO statistics
    getPOStatistics: async function(filters = {}) {
        try {
            const response = await axios.get(`${API_BASE_URL}/PO.php`, {
                params: {
                    operation: 'getPOStatistics',
                    json: JSON.stringify(filters)
                }
            });
            return response.data;
        } catch (error) {
            console.error('Error fetching PO statistics:', error);
            throw error;
        }
    },

    // Get suppliers with active POs
    getSuppliersWithActivePOs: async function() {
        try {
            const response = await axios.get(`${API_BASE_URL}/PO.php?operation=getSuppliersWithActivePOs`);
            return response.data;
        } catch (error) {
            console.error('Error fetching suppliers with active POs:', error);
            throw error;
        }
    }
};

export default POApiService;