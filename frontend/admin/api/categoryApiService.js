// categoryApiService.js
const API_BASE_URL = 'http://localhost/Sales-Inventory/backend';

const CategoryApiService = {
    getAllCategories: async function() {
        try {
            const response = await axios.get(`${API_BASE_URL}/categories.php?operation=getAllCategories`);
            return response.data;
        } catch (error) {
            console.error('Error fetching categories:', error);
            throw error;
        }
    },

    getCategory: async function(categoryId) {
        try {
            const response = await axios.get(`${API_BASE_URL}/categories.php`, {
                params: {
                    operation: 'getCategory',
                    json: JSON.stringify({ category_id: categoryId })
                }
            });
            return response.data;
        } catch (error) {
            console.error('Error fetching category:', error);
            throw error;
        }
    },

    createCategory: async function(formData) {
        console.log('Craeting category with data: ', formData);
        try {
            const response = await axios.post(`${API_BASE_URL}/categories.php?operation=insertCategory`, formData, {
                headers: {
                    'Content-Type': 'application/json'
                }
            });
            return response.data;
        } catch (error) {
            console.error('Error creating category:', error);
            throw error;
        }
    },

    updateCategory: async function(categoryId, formData) {
        try {
            formData.category_id = categoryId;
            const response = await axios.post(`${API_BASE_URL}/categories.php?operation=updateCategory`, formData, {
                headers: {
                    'Content-Type': 'application/json'
                }
            });
            return response.data;
        } catch (error) {
            console.error('Error updating category:', error);
            throw error;
        }
    },

    deleteCategory: async function(categoryId) {
        try {
            const response = await axios.get(`${API_BASE_URL}/categories.php`, {
                params: {
                    operation: 'deleteCategory',
                    json: JSON.stringify({ category_id: categoryId })
                }
            });
            return response.data;
        } catch (error) {
            console.error('Error deleting category:', error);
            throw error;
        }
    },

    searchCategories: async function(searchTerm) {
        try {
            const response = await axios.get(`${API_BASE_URL}/categories.php`, {
                params: {
                    operation: 'searchCategories',
                    json: JSON.stringify({ search_term: searchTerm})
                }
            });
            
            return response.data;
        } catch (error) {
            console.error('Error searching categories:', error);
            throw error;
        }
    },

    checkCategoryName: async function(categoryName, categoryId = null) {
        try {
            const params = { category_name: categoryName };
            if (categoryId) params.category_id = categoryId;

            const response = await axios.get(`${API_BASE_URL}/categories.php`, {
                params: {
                    operation: 'checkCategoryName',
                    json: JSON.stringify(params)
                }
            });
            return response.data;
        } catch (error) {
            console.error('Error checking category name:', error);
            throw error;
        }
    }
};

export default CategoryApiService;