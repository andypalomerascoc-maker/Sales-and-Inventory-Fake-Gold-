// supplierApiService.js
const API_BASE_URL = 'http://localhost/Sales-Inventory/backend';

const SupplierApiService = {
    getAllSuppliers: async function() {
        try {
            const response = await axios.get(`${API_BASE_URL}/suppliers.php?operation=getAllSuppliers`);
            return response.data;
        } catch (error) {
            console.error('Error fetching suppliers:', error);
            throw error;
        }
    },

    getSupplier: async function(supplierId) {
        try {
            const response = await axios.get(`${API_BASE_URL}/suppliers.php`, {
                params: {
                    operation: 'getSupplier',
                    json: JSON.stringify({ supplier_id: supplierId })
                }
            });
            return response.data;
        } catch (error) {
            console.error('Error fetching supplier:', error);
            throw error;
        }
    },

   createSupplier: async function(formData) {
        try {
            const response = await axios.post(`${API_BASE_URL}/suppliers.php?operation=insertSupplier`, formData, {
                headers: {
                    'Content-Type': 'application/json'
                }
            });
            return response.data;
        } catch (error) {
            console.error('Error creating supplier:', error);
            throw error;
        }
    },

    updateSupplier: async function(supplierId, formData) {
        try {
            formData.supplier_id = supplierId;
            const response = await axios.post(`${API_BASE_URL}/suppliers.php?operation=updateSupplier`, formData, {
                headers: {
                    'Content-Type': 'application/json'
                }
            });
            return response.data;  
        } catch (error) {
            console.error('Error updating supplier:', error);
            throw error;
        }
    },

   deleteSupplier: async function(supplierId) {
        try {
            const response = await axios.get(`${API_BASE_URL}/suppliers.php`, {
                params: {
                    operation: 'deleteSupplier',
                    json: JSON.stringify({ supplier_id: supplierId })
                }
            });
            return response.data;
        } catch (error) {
            console.error('Error deleting supplier:', error);
            throw error;
        }
    },
        
    searchSuppliers: async function(searchTerm) {
        try {
            const response = await axios.get(`${API_BASE_URL}/suppliers.php`, {
                params: {
                    operation: 'searchSuppliers',
                    json: JSON.stringify({ search_term: searchTerm })
                }
            });
            return response.data;
        } catch (error) {
            console.error('Error searching suppliers:', error);
            throw error;
        }
    },

    checkSupplierName: async function(supplierName, supplierId = null) {
        try {
            const params = { supplier_name: supplierName };
            if (supplierId) params.supplier_id = supplierId;

            const response = await axios.get(`${API_BASE_URL}/suppliers.php`, {
                params: {
                    operation: 'checkSupplierName',
                    json: JSON.stringify(params)
                }
            });
            return response.data;
        } catch (error) {
            console.error('Error checking supplier name:', error);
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
    updateSupplierStatus: async function(data) {
        try {
            const response = await axios.get(`${API_BASE_URL}/suppliers.php`, {
                params: {
                    operation: 'updateSupplierStatus',
                    json: JSON.stringify(data)
                }
            });
            return response.data;
        } catch (error) {
            console.error('Error updating supplier status:', error);
            throw error;
        }
    },
};

export default SupplierApiService;