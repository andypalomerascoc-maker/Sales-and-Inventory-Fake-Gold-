// counterApiService.js
const API_BASE_URL = 'http://localhost/Sales-Inventory/backend';

const CounterApiService = {
    getAllCounters: async function() {
        try {
            const response = await axios.get(`${API_BASE_URL}/counters.php?operation=getAllCounters`);
            return response.data;
        } catch (error) {
            console.error('Error fetching counters:', error);
            throw error;
        }
    },

    getCounter: async function(counterId) {
        try {
            const response = await axios.get(`${API_BASE_URL}/counters.php`, {
                params: {
                    operation: 'getCounter',
                    json: JSON.stringify({ counter_id: counterId })
                }
            });
            return response.data;
        } catch (error) {
            console.error('Error fetching counter:', error);
            throw error;
        }
    },

    createCounter: async function(formData) {
        try {
            const response = await axios.post(`${API_BASE_URL}/counters.php?operation=createCounter`, formData, {
                headers: {
                    'Content-Type': 'application/json'
                }
            });
            return response.data;
        } catch (error) {
            console.error('Error creating counter:', error);
            throw error;
        }
    },

    updateCounter: async function(counterId, formData) {
        try {
            formData.counter_id = counterId;
            const response = await axios.post(`${API_BASE_URL}/counters.php?operation=updateCounter`, formData, {
                headers: {
                    'Content-Type': 'application/json'
                }
            });
            return response.data;
        } catch (error) {
            console.error('Error updating counter:', error);
            throw error;
        }
    },

    deleteCounter: async function(counterId) {
        try {
            const response = await axios.get(`${API_BASE_URL}/counters.php`, {
                params: {
                    operation: 'deleteCounter',
                    json: JSON.stringify({ counter_id: counterId })
                }
            });
            return response.data;
        } catch (error) {
            console.error('Error deleting counter:', error);
            throw error;
        }
    },

    searchCounters: async function(searchTerm) {
        try {
            const response = await axios.get(`${API_BASE_URL}/counters.php`, {
                params: {
                    operation: 'searchCounters',
                    json: JSON.stringify({ search_term: searchTerm })
                }
            });
            return response.data;
        } catch (error) {
            console.error('Error searching counters:', error);
            throw error;
        }
    },

    checkCounterName: async function(counterName, counterId = null) {
        try {
            const params = { counter_name: counterName };
            if (counterId) params.counter_id = counterId;

            const response = await axios.get(`${API_BASE_URL}/counters.php`, {
                params: {
                    operation: 'checkCounterName',
                    json: JSON.stringify(params)
                }
            });
            return response.data;
        } catch (error) {
            console.error('Error checking counter name:', error);
            throw error;
        }
    },

    getActiveCounters: async function() {
        try {
            const response = await axios.get(`${API_BASE_URL}/counters.php?operation=getActiveCounters`);
            return response.data;
        } catch (error) {
            console.error('Error fetching active counters:', error);
            throw error;
        }
    },

    getPotentialCashiers: async function() {
        try {
            const response = await axios.get(`${API_BASE_URL}/counters.php?operation=getPotentialCashiers`);
            return response.data;
        } catch (error) {
            console.error('Error fetching unassigned users:', error);
            throw error;
        }
    },

    unassignUser: async function(counterId, reason = 'Manually unassigned') {
        try {
            const response = await axios.get(`${API_BASE_URL}/counters.php`, {
                params: {
                    operation: 'unassignUser',
                    json: JSON.stringify({ 
                        counter_id: counterId, 
                        unassign_reason: reason 
                    })
                }
            });
            return response.data;
        } catch (error) {
            console.error('Error unassigning user:', error);
            throw error;
        }
    },

    getPotentialCashiers: async function(counterId) {
        try {
            const response = await axios.get(`${API_BASE_URL}/counters.php`, {
                params: {
                    operation: 'getPotentialCashiers',
                    json: JSON.stringify({ counter_id: counterId })
                }
            });
            return response.data;
        } catch (error) {
            console.error('Error fetching counter assignment history:', error);
            throw error;
        }
    }
};

export default CounterApiService;