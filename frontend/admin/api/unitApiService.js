// unitApiService.js
const API_BASE_URL = 'http://localhost/Sales-Inventory/backend';

const UnitApiService = {
    getAllUnits: async function() {
        try {
            const response = await axios.get(`${API_BASE_URL}/units.php?operation=getAllUnits`);
            return response.data;
        } catch (error) {
            console.error('Error fetching units:', error);
            throw error;
        }
    },

    getUnit: async function(unitId) {
        try {
            const response = await axios.get(`${API_BASE_URL}/units.php`, {
                params: {
                    operation: 'getUnit',
                    json: JSON.stringify({ unit_id: unitId })
                }
            });
            return response.data;
        } catch (error) {
            console.error('Error fetching unit:', error);
            throw error;
        }
    },

    createUnit: async function(formData) {
        console.log('Creating unit with data: ', formData);
        try {
            const response = await axios.post(`${API_BASE_URL}/units.php?operation=insertUnit`, formData, {
                headers: {
                    'Content-Type': 'application/json'
                }
            });
            return response.data;
        } catch (error) {
            console.error('Error creating unit:', error);
            throw error;
        }
    },

    updateUnit: async function(unitId, formData) {
        try {
            formData.unit_id = unitId;
            const response = await axios.post(`${API_BASE_URL}/units.php?operation=updateUnit`, formData, {
                headers: {
                    'Content-Type': 'application/json'
                }
            });
            return response.data;
        } catch (error) {
            console.error('Error updating unit:', error);
            throw error;
        }
    },

    deleteUnit: async function(unitId) {
        try {
            const response = await axios.get(`${API_BASE_URL}/units.php`, {
                params: {
                    operation: 'deleteUnit',
                    json: JSON.stringify({ unit_id: unitId })
                }
            });
            return response.data;
        } catch (error) {
            console.error('Error deleting unit:', error);
            throw error;
        }
    },

    searchUnits: async function(searchTerm) {
        try {
            const response = await axios.get(`${API_BASE_URL}/units.php`, {
                params: {
                    operation: 'searchUnits',
                    json: JSON.stringify({ search_term: searchTerm})
                }
            });
                        
            return response.data;
        } catch (error) {
            console.error('Error searching units:', error);
            throw error;
        }
    },

    checkUnitName: async function(unitName, unitId = null) {
        try {
            const params = { unit_name: unitName };
            if (unitId) params.unit_id = unitId;

            const response = await axios.get(`${API_BASE_URL}/units.php`, {
                params: {
                    operation: 'checkUnitName',
                    json: JSON.stringify(params)
                }
            });
            return response.data;
        } catch (error) {
            console.error('Error checking unit name:', error);
            throw error;
        }
    },

    getActiveUnits: async function() {
        try {
            const response = await axios.get(`${API_BASE_URL}/units.php?operation=getActiveUnits`);
            return response.data;
        } catch (error) {
            console.error('Error fetching active units:', error);
            throw error;
        }
    }
};

export default UnitApiService;