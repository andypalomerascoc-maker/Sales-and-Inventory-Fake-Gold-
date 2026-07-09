// returnsApiService.js
const API_BASE_URL = 'http://localhost/Sales-Inventory/backend';

const ReturnsApiService = {
    // Get receipt by number for return processing
    getReceiptByNumber: async function(receiptNumber) {
        try {
            const response = await axios.get(`${API_BASE_URL}/Receipts.php`, {
                params: {
                    operation: 'getReceiptByNumber',
                    json: JSON.stringify({ receipt_number: receiptNumber })
                }
            });
            return response.data;
        } catch (error) {
            console.error('Error fetching receipt:', error);
            throw error;
        }
    },

    // Search receipts by partial receipt number
    searchReceiptsByNumber: async function(searchTerm) {
        try {
            const response = await axios.get(`${API_BASE_URL}/Receipts.php`, {
                params: {
                    operation: 'searchReceiptsByNumber',
                    json: JSON.stringify({ search_term: searchTerm })
                }
            });
            return response.data;
        } catch (error) {
            console.error('Error searching receipts:', error);
            throw error;
        }
    },

    // Get original sale for return processing
    getOriginalSaleForReturn: async function(saleId = null, saleCode = null, receiptNumber = null) {
        try {
            const params = {};
            if (saleId) params.sale_id = saleId;
            if (saleCode) params.sale_code = saleCode;
            if (receiptNumber) params.receipt_number = receiptNumber;

            const response = await axios.get(`${API_BASE_URL}/SalesReturns.php`, {
                params: {
                    operation: 'getOriginalSaleForReturn',
                    json: JSON.stringify(params)
                }
            });
            return response.data;
        } catch (error) {
            console.error('Error fetching original sale:', error);
            throw error;
        }
    },

    // Create a new sales return
    createSalesReturn: async function(returnData) {
        try {
            const response = await axios.post(`${API_BASE_URL}/SalesReturns.php?operation=createSalesReturn`, returnData, {
                headers: {
                    'Content-Type': 'application/json'
                }
            });
            return response.data;
        } catch (error) {
            console.error('Error creating sales return:', error);
            throw error;
        }
    },

    // Get all sales returns with filters
    getAllSalesReturns: async function() {
        try {
            const response = await axios.get(`${API_BASE_URL}/SalesReturns.php?operation=getAllSalesReturns`);
            return response.data;
        } catch (error) {
            console.error('Error fetching sales returns:', error);
            throw error;
        }
    },

    // Get sales return by ID
    getSalesReturnById: async function(returnId) {
        try {
            const response = await axios.get(`${API_BASE_URL}/SalesReturns.php`, {
                params: {
                    operation: 'getSalesReturnById',
                    json: JSON.stringify({ return_id: returnId })
                }
            });
            return response.data;
        } catch (error) {
            console.error('Error fetching sales return details:', error);
            throw error;
        }
    },

    // Get sales returns summary/statistics
    getSalesReturnsSummary: async function(startDate = null, endDate = null) {
        try {
            const params = {};
            if (startDate) params.start_date = startDate;
            if (endDate) params.end_date = endDate;

            const response = await axios.get(`${API_BASE_URL}/SalesReturns.php`, {
                params: {
                    operation: 'getSalesReturnsSummary',
                    json: JSON.stringify(params)
                }
            });
            return response.data;
        } catch (error) {
            console.error('Error fetching sales returns summary:', error);
            throw error;
        }
    },

    // Get today's returns
    getTodayReturns: async function() {
        try {
            const today = new Date().toISOString().split('T')[0];
            return await this.getAllSalesReturns(today, today);
        } catch (error) {
            console.error('Error fetching today\'s returns:', error);
            throw error;
        }
    },

    // Get returns statistics
    getReturnsStats: async function(startDate = null, endDate = null) {
        try {
            const response = await this.getAllSalesReturns(startDate, endDate);
            
            if (response.status === 'success') {
                const returns = response.data.returns;
                const today = new Date().toISOString().split('T')[0];
                
                // Calculate additional stats
                const todayReturns = returns.filter(ret => 
                    ret.return_date.startsWith(today)
                );
                
                const stats = {
                    total_returns: returns.length,
                    today_returns: todayReturns.length,
                    total_returns_value: returns.reduce((sum, ret) => sum + parseFloat(ret.total_amount || 0), 0),
                    today_returns_value: todayReturns.reduce((sum, ret) => sum + parseFloat(ret.total_amount || 0), 0),
                    average_return: returns.length > 0 ? 
                        returns.reduce((sum, ret) => sum + parseFloat(ret.total_amount || 0), 0) / returns.length : 0,
                    total_items_returned: returns.reduce((sum, ret) => sum + parseInt(ret.total_items || 0), 0)
                };
                
                return {
                    status: 'success',
                    data: stats
                };
            }
            
            return response;
        } catch (error) {
            console.error('Error fetching returns stats:', error);
            throw error;
        }
    },

    // Search returns
    searchReturns: async function(searchTerm = '', dateFilter = null) {
        try {
            const startDate = dateFilter || null;
            const endDate = dateFilter || null;
            
            const response = await this.getAllSalesReturns(startDate, endDate);
            
            if (response.status === 'success' && searchTerm) {
                // Filter the results based on search term
                const filteredReturns = response.data.returns.filter(ret => 
                    ret.return_id?.toLowerCase().includes(searchTerm.toLowerCase()) ||
                    ret.original_sale_code?.toLowerCase().includes(searchTerm.toLowerCase()) ||
                    ret.receipt_number?.toLowerCase().includes(searchTerm.toLowerCase()) ||
                    ret.counter_name?.toLowerCase().includes(searchTerm.toLowerCase()) ||
                    ret.processed_by?.toLowerCase().includes(searchTerm.toLowerCase())
                );
                
                return {
                    ...response,
                    data: {
                        ...response.data,
                        returns: filteredReturns,
                        total_count: filteredReturns.length
                    }
                };
            }
            
            return response;
        } catch (error) {
            console.error('Error searching returns:', error);
            throw error;
        }
    },

    getStoreId: async function() {
        try {
            const response = await axios.get(`${API_BASE_URL}/store.php?operation=getStoreId`);
            return response.data;
        } catch (error) {
            console.error('Error fetching stores id:', error);
            throw error;
        }
    },
};

export default ReturnsApiService;