<?php
header('Content-Type: application/json');
header("Access-Control-Allow-Origin: *");
header("Access-Control-Allow-Methods: GET, POST, OPTIONS");
header("Access-Control-Allow-Headers: Content-Type, Authorization");

class StoreStockProducts {
    private function generateUuid() {
        return sprintf('%04x%04x-%04x-%04x-%04x-%04x%04x%04x',
            mt_rand(0, 0xffff), mt_rand(0, 0xffff),
            mt_rand(0, 0xffff),
            mt_rand(0, 0x0fff) | 0x4000,
            mt_rand(0, 0x3fff) | 0x8000,
            mt_rand(0, 0xffff), mt_rand(0, 0xffff), mt_rand(0, 0xffff)
        );
    }

    // Get all stock products in stores (excluding warehouses)
    function getAllStoreStockProducts($json) {
        include "connection-pdo.php";
        
        try {
            $data = json_decode($json, true);
            
            $whereConditions = ["l.location_type = 'Store'", "l.is_active = TRUE", "p.is_active = TRUE"];
            $params = [];
            
            // Add filters if provided
            if (!empty($data['location_id'])) {
                $whereConditions[] = "ls.location_id = :location_id";
                $params[':location_id'] = $data['location_id'];
            }
            
            if (!empty($data['category_id'])) {
                $whereConditions[] = "p.category_id = :category_id";
                $params[':category_id'] = $data['category_id'];
            }
            
            if (!empty($data['brand_id'])) {
                $whereConditions[] = "p.brand_id = :brand_id";
                $params[':brand_id'] = $data['brand_id'];
            }
            
            if (!empty($data['search_term'])) {
                $whereConditions[] = "(p.product_name LIKE :search_term OR p.barcode LIKE :search_term)";
                $params[':search_term'] = '%' . $data['search_term'] . '%';
            }
            
            // Filter by low stock if requested
            if (!empty($data['low_stock_only']) && $data['low_stock_only'] == true) {
                $whereConditions[] = "ls.stock_quantity <= p.min_stock_level";
            }
            
            // Filter by out of stock if requested
            if (!empty($data['out_of_stock_only']) && $data['out_of_stock_only'] == true) {
                $whereConditions[] = "ls.stock_quantity = 0";
            }
            
            // Build WHERE clause
            $whereClause = "WHERE " . implode(" AND ", $whereConditions);
            
            $sql = "SELECT 
                    ls.stock_id,
                    ls.location_id,
                    l.location_name,
                    l.location_type,
                    l.address as location_address,
                    ls.product_id,
                    p.product_name,
                    p.barcode,
                    p.description,
                    p.selling_price,
                    p.min_stock_level,
                    p.max_stock_level,
                    c.category_id,
                    c.category_name,
                    b.brand_id,
                    b.brand_name,
                    u.unit_id,
                    u.unit_name,
                    ls.stock_quantity,
                    ls.unit_price as current_unit_cost,
                    ls.total_price as total_stock_value,
                    ls.last_updated,
                    ls.created_at,
                    -- Stock status indicator
                    CASE 
                        WHEN ls.stock_quantity = 0 THEN 'out_of_stock'
                        WHEN ls.stock_quantity <= p.min_stock_level THEN 'low_stock'
                        WHEN ls.stock_quantity >= p.max_stock_level THEN 'over_stock'
                        ELSE 'normal'
                    END as stock_status,
                    -- Days since last update
                    DATEDIFF(CURRENT_DATE, ls.last_updated) as days_since_last_update
                FROM location_stock ls
                LEFT JOIN locations l ON ls.location_id = l.location_id
                LEFT JOIN products p ON ls.product_id = p.product_id
                LEFT JOIN categories c ON p.category_id = c.category_id
                LEFT JOIN brands b ON p.brand_id = b.brand_id
                LEFT JOIN units u ON p.unit_id = u.unit_id
                $whereClause
                ORDER BY l.location_name, c.category_name, p.product_name";
            
            $stmt = $conn->prepare($sql);
            
            // Bind parameters
            foreach ($params as $key => $value) {
                $stmt->bindValue($key, $value);
            }
            
            $stmt->execute();
            $stockProducts = $stmt->fetchAll(PDO::FETCH_ASSOC);
            
          
            
            echo json_encode([
                'status' => 'success',
                'message' => 'Store stock products retrieved successfully',
                'data' => $stockProducts
            ]);
        } catch (PDOException $e) {
            echo json_encode([
                'status' => 'error',
                'message' => 'Database error: ' . $e->getMessage()
            ]);
        }
    }

    // Get store stock products by specific store ID
    function getStoreStockProductsById($json) {
        include "connection-pdo.php";
        
        try {
            $data = json_decode($json, true);
            
            if(empty($data['location_id'])) {
                echo json_encode([
                    'status' => 'error',
                    'message' => 'Missing required field: location_id'
                ]);
                return;
            }
            
            $locationId = $data['location_id'];
            
            // Verify the location is a store
            $locationSql = "SELECT location_id, location_name, location_type, address 
                          FROM locations 
                          WHERE location_id = :location_id AND location_type = 'Store' AND is_active = TRUE";
            $locationStmt = $conn->prepare($locationSql);
            $locationStmt->bindValue(':location_id', $locationId);
            $locationStmt->execute();
            $location = $locationStmt->fetch(PDO::FETCH_ASSOC);
            
            if(!$location) {
                echo json_encode([
                    'status' => 'error',
                    'message' => 'Store not found or is not an active store location'
                ]);
                return;
            }
            
            $whereConditions = [
                "ls.location_id = :location_id", 
                "p.is_active = TRUE"
            ];
            $params = [':location_id' => $locationId];
            
            // Add additional filters if provided
            if (!empty($data['category_id'])) {
                $whereConditions[] = "p.category_id = :category_id";
                $params[':category_id'] = $data['category_id'];
            }
            
            if (!empty($data['brand_id'])) {
                $whereConditions[] = "p.brand_id = :brand_id";
                $params[':brand_id'] = $data['brand_id'];
            }
            
            if (!empty($data['search_term'])) {
                $whereConditions[] = "(p.product_name LIKE :search_term OR p.barcode LIKE :search_term)";
                $params[':search_term'] = '%' . $data['search_term'] . '%';
            }
            
            // Build WHERE clause
            $whereClause = "WHERE " . implode(" AND ", $whereConditions);
            
            $sql = "SELECT 
                    ls.stock_id,
                    ls.product_id,
                    p.product_name,
                    p.barcode,
                    p.description,
                    p.selling_price,
                    p.min_stock_level,
                    p.max_stock_level,
                    c.category_id,
                    c.category_name,
                    b.brand_id,
                    b.brand_name,
                    u.unit_id,
                    u.unit_name,
                    ls.stock_quantity,
                    ls.unit_price as current_unit_cost,
                    ls.total_price as total_stock_value,
                    ls.last_updated,
                    ls.created_at,
                    -- Stock status indicator
                    CASE 
                        WHEN ls.stock_quantity = 0 THEN 'out_of_stock'
                        WHEN ls.stock_quantity <= p.min_stock_level THEN 'low_stock'
                        WHEN ls.stock_quantity >= p.max_stock_level THEN 'over_stock'
                        ELSE 'normal'
                    END as stock_status,
                    -- Section information if available
                    s.section_id,
                    s.section_name
                FROM location_stock ls
                LEFT JOIN products p ON ls.product_id = p.product_id
                LEFT JOIN categories c ON p.category_id = c.category_id
                LEFT JOIN brands b ON p.brand_id = b.brand_id
                LEFT JOIN units u ON p.unit_id = u.unit_id
                LEFT JOIN sections s ON (s.location_id = ls.location_id AND s.category_id = p.category_id)
                $whereClause
                ORDER BY c.category_name, p.product_name";
            
            $stmt = $conn->prepare($sql);
            
            // Bind parameters
            foreach ($params as $key => $value) {
                $stmt->bindValue($key, $value);
            }
            
            $stmt->execute();
            $stockProducts = $stmt->fetchAll(PDO::FETCH_ASSOC);
            
            // Get store summary
            $summarySql = "SELECT 
                    COUNT(*) as total_products,
                    COUNT(DISTINCT p.category_id) as total_categories,
                    SUM(ls.stock_quantity) as total_quantity,
                    SUM(ls.total_price) as total_value,
                    SUM(CASE WHEN ls.stock_quantity = 0 THEN 1 ELSE 0 END) as out_of_stock_count,
                    SUM(CASE WHEN ls.stock_quantity <= p.min_stock_level AND ls.stock_quantity > 0 THEN 1 ELSE 0 END) as low_stock_count,
                    SUM(CASE WHEN ls.stock_quantity >= p.max_stock_level THEN 1 ELSE 0 END) as over_stock_count
                FROM location_stock ls
                LEFT JOIN products p ON ls.product_id = p.product_id
                $whereClause";
            
            $summaryStmt = $conn->prepare($summarySql);
            foreach ($params as $key => $value) {
                $summaryStmt->bindValue($key, $value);
            }
            $summaryStmt->execute();
            $summary = $summaryStmt->fetch(PDO::FETCH_ASSOC);
            
            // Add location info to response
            $response = [
                'store_info' => $location,
                'summary' => $summary,
                'products' => $stockProducts
            ];
            
            echo json_encode([
                'status' => 'success',
                'message' => 'Store stock products retrieved successfully',
                'data' => $response
            ]);
        } catch (PDOException $e) {
            echo json_encode([
                'status' => 'error',
                'message' => 'Database error: ' . $e->getMessage()
            ]);
        }
    }

    // Get store stock products by product ID across all stores
    function getStoreStockByProductId($json) {
        include "connection-pdo.php";
        
        try {
            $data = json_decode($json, true);
            
            if(empty($data['product_id'])) {
                echo json_encode([
                    'status' => 'error',
                    'message' => 'Missing required field: product_id'
                ]);
                return;
            }
            
            $productId = $data['product_id'];
            
            // Get product details first
            $productSql = "SELECT p.*, b.brand_name, u.unit_name, c.category_name
                         FROM products p
                         LEFT JOIN brands b ON p.brand_id = b.brand_id
                         LEFT JOIN units u ON p.unit_id = u.unit_id
                         LEFT JOIN categories c ON p.category_id = c.category_id
                         WHERE p.product_id = :product_id AND p.is_active = TRUE";
            $productStmt = $conn->prepare($productSql);
            $productStmt->bindValue(':product_id', $productId);
            $productStmt->execute();
            $product = $productStmt->fetch(PDO::FETCH_ASSOC);
            
            if(!$product) {
                echo json_encode([
                    'status' => 'error',
                    'message' => 'Product not found or is not active'
                ]);
                return;
            }
            
            // Get stock across all stores for this product
            $sql = "SELECT 
                    ls.stock_id,
                    ls.location_id,
                    l.location_name,
                    l.location_type,
                    l.address as location_address,
                    ls.stock_quantity,
                    ls.unit_price as current_unit_cost,
                    ls.total_price as total_stock_value,
                    ls.last_updated,
                    -- Stock status for this location
                    CASE 
                        WHEN ls.stock_quantity = 0 THEN 'out_of_stock'
                        WHEN ls.stock_quantity <= :min_stock_level THEN 'low_stock'
                        WHEN ls.stock_quantity >= :max_stock_level THEN 'over_stock'
                        ELSE 'normal'
                    END as stock_status
                FROM location_stock ls
                LEFT JOIN locations l ON ls.location_id = l.location_id
                WHERE ls.product_id = :product_id 
                AND l.location_type = 'Store' 
                AND l.is_active = TRUE
                ORDER BY ls.stock_quantity DESC, l.location_name";
            
            $stmt = $conn->prepare($sql);
            $stmt->bindValue(':product_id', $productId);
            $stmt->bindValue(':min_stock_level', $product['min_stock_level']);
            $stmt->bindValue(':max_stock_level', $product['max_stock_level']);
            $stmt->execute();
            $storeStocks = $stmt->fetchAll(PDO::FETCH_ASSOC);
            
            // Calculate totals
            $totalQuantity = 0;
            $totalValue = 0;
            $storesWithStock = 0;
            
            foreach ($storeStocks as $stock) {
                $totalQuantity += $stock['stock_quantity'];
                $totalValue += $stock['total_stock_value'];
                if ($stock['stock_quantity'] > 0) {
                    $storesWithStock++;
                }
            }
            
            $summary = [
                'total_stores' => count($storeStocks),
                'stores_with_stock' => $storesWithStock,
                'stores_out_of_stock' => count($storeStocks) - $storesWithStock,
                'total_quantity' => $totalQuantity,
                'total_value' => $totalValue,
                'average_per_store' => count($storeStocks) > 0 ? $totalQuantity / count($storeStocks) : 0
            ];
            
            echo json_encode([
                'status' => 'success',
                'message' => 'Store stock by product retrieved successfully',
                'data' => [
                    'product' => $product,
                    'summary' => $summary,
                    'store_stocks' => $storeStocks
                ]
            ]);
        } catch (PDOException $e) {
            echo json_encode([
                'status' => 'error',
                'message' => 'Database error: ' . $e->getMessage()
            ]);
        }
    }

    // Get single store ID and name only (default store)
    function getSingleStoreInfo() {
        include "connection-pdo.php";
        
        try {
            $storeSql = "SELECT location_id, location_name 
                    FROM locations 
                    WHERE location_type = 'Store' AND is_active = TRUE 
                    ORDER BY is_main_location DESC, location_name 
                    LIMIT 1";
            
            $storeStmt = $conn->prepare($storeSql);
            $storeStmt->execute();
            $store = $storeStmt->fetch(PDO::FETCH_ASSOC);
            
            if(!$store) {
                echo json_encode([
                    'status' => 'error',
                    'message' => 'No active store found in the system'
                ]);
                return;
            }
            
            echo json_encode([
                'status' => 'success',
                'message' => 'Single store information retrieved successfully',
                'data' => $store
            ]);
            
        } catch (PDOException $e) {
            echo json_encode([
                'status' => 'error',
                'message' => 'Database error: ' . $e->getMessage()
            ]);
        }
    }
}

// Handle the request
if ($_SERVER['REQUEST_METHOD'] == 'OPTIONS') {
    http_response_code(200);
    exit();
}

if ($_SERVER['REQUEST_METHOD'] == 'GET') {
    $operation = $_GET['operation'] ?? '';
    $json = $_GET['json'] ?? '{}';
} else if ($_SERVER['REQUEST_METHOD'] == 'POST') {
    $operation = $_GET['operation'] ?? '';
    
    $input = file_get_contents('php://input');
    $data = json_decode($input, true) ?: [];
    
    if (empty($data) && !empty($_POST)) {
        $data = $_POST;
    }
    
    if (empty($operation)) {
        $operation = $_POST['operation'] ?? '';
    }
    
    $json = json_encode($data);
}

$storeStockProducts = new StoreStockProducts();

switch($operation) {
    case "getAllStoreStockProducts":
        $storeStockProducts->getAllStoreStockProducts($json);
        break;
    case "getStoreStockProductsById":
        $storeStockProducts->getStoreStockProductsById($json);
        break;
    case "getStoreStockByProductId":
        $storeStockProducts->getStoreStockByProductId($json);
        break;
    case "getStoreId":
        $storeStockProducts->getSingleStoreInfo();
        break;
    default:
        echo json_encode([
            'status' => 'error',
            'message' => 'Invalid operation'
        ]);
}
?>