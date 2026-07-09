<?php
header('Content-Type: application/json');
header("Access-Control-Allow-Origin: *");
header("Access-Control-Allow-Methods: GET, POST, PUT, DELETE, OPTIONS");
header("Access-Control-Allow-Headers: Content-Type, Authorization");

class StockAdjustment {
    private function generateUuid() {
        return sprintf('%04x%04x-%04x-%04x-%04x-%04x%04x%04x',
            mt_rand(0, 0xffff), mt_rand(0, 0xffff),
            mt_rand(0, 0xffff),
            mt_rand(0, 0x0fff) | 0x4000,
            mt_rand(0, 0x3fff) | 0x8000,
            mt_rand(0, 0xffff), mt_rand(0, 0xffff), mt_rand(0, 0xffff)
        );
    }

    // Get categories that have products with stock in a specific location
    function getCategoriesWithStockByLocation($json) {
        include "connection-pdo.php";
        
        try {
            $json = json_decode($json, true);
            
            if(empty($json['location_id'])) {
                echo json_encode([
                    'status' => 'error',
                    'message' => 'Missing required field: location_id'
                ]);
                return;
            }

            $locationId = $json['location_id'];

            // Get only categories that have products with stock in this location
            $sql = "SELECT DISTINCT c.*,
                    COUNT(DISTINCT p.product_id) as product_count,
                    SUM(ls.stock_quantity) as total_stock
                    FROM categories c
                    JOIN products p ON c.category_id = p.category_id
                    JOIN location_stock ls ON p.product_id = ls.product_id
                    WHERE ls.location_id = :locationId
                    AND ls.stock_quantity > 0
                    AND c.is_active = 1
                    AND p.is_active = 1
                    GROUP BY c.category_id
                    ORDER BY c.category_name";
            
            $stmt = $conn->prepare($sql);
            $stmt->bindValue(":locationId", $locationId);
            $stmt->execute();
            $categories = $stmt->fetchAll(PDO::FETCH_ASSOC);

            echo json_encode([
                'status' => 'success',
                'message' => 'Categories with stock retrieved successfully',
                'data' => $categories,
                'count' => count($categories)
            ]);
        } catch (PDOException $e) {
            echo json_encode([
                'status' => 'error',
                'message' => 'Database error: ' . $e->getMessage()
            ]);
        }
    }

    // Get products by location and category with stock information
    function getProductsByLocationAndCategory($json) {
        include "connection-pdo.php";
        
        try {
            $json = json_decode($json, true);
            
            if(empty($json['location_id'])) {
                echo json_encode([
                    'status' => 'error',
                    'message' => 'Missing required field: location_id'
                ]);
                return;
            }

            if(empty($json['category_id'])) {
                echo json_encode([
                    'status' => 'error',
                    'message' => 'Missing required field: category_id'
                ]);
                return;
            }

            $locationId = $json['location_id'];
            $categoryId = $json['category_id'];

            // Get products with stock in this location for this category
            $sql = "SELECT p.*, b.brand_name, u.unit_name, 
                    ls.stock_quantity, ls.unit_price
                    FROM products p
                    LEFT JOIN brands b ON p.brand_id = b.brand_id
                    LEFT JOIN units u ON p.unit_id = u.unit_id
                    INNER JOIN location_stock ls ON p.product_id = ls.product_id
                    WHERE p.category_id = :categoryId
                    AND ls.location_id = :locationId
                    AND ls.stock_quantity > 0
                    AND p.is_active = 1
                    ORDER BY p.product_name";
            
            $stmt = $conn->prepare($sql);
            $stmt->bindValue(":categoryId", $categoryId);
            $stmt->bindValue(":locationId", $locationId);
            $stmt->execute();
            $products = $stmt->fetchAll(PDO::FETCH_ASSOC);

            echo json_encode([
                'status' => 'success',
                'message' => 'Products retrieved successfully',
                'data' => $products,
                'count' => count($products)
            ]);
        } catch (PDOException $e) {
            echo json_encode([
                'status' => 'error',
                'message' => 'Database error: ' . $e->getMessage()
            ]);
        }
    }

    // Create stock adjustment
    function createStockAdjustment($data) {
        include "connection-pdo.php";
        $conn->beginTransaction();

        try {
            // Validate required fields
            if (empty($data['location_id'])) {
                throw new Exception("Location ID is required");
            }

            if (empty($data['category_id'])) {
                throw new Exception("Category ID is required");
            }

            if (empty($data['adjusted_by'])) {
                throw new Exception("Adjusted by user ID is required");
            }

            if (empty($data['adjustment_items']) || !is_array($data['adjustment_items'])) {
                throw new Exception("Adjustment items are required");
            }

            // Generate UUID for adjustment
            $adjustmentId = $this->generateUuid();

            // Verify location exists and is active
            $locationCheck = "SELECT COUNT(*) as count FROM locations 
                            WHERE location_id = :locationId AND is_active = 1";
            $locationStmt = $conn->prepare($locationCheck);
            $locationStmt->bindValue(":locationId", $data['location_id']);
            $locationStmt->execute();
            $locationResult = $locationStmt->fetch(PDO::FETCH_ASSOC);
            
            if ($locationResult['count'] == 0) {
                throw new Exception("Location not found or inactive");
            }

            // Verify category exists and is active
            $categoryCheck = "SELECT COUNT(*) as count FROM categories 
                            WHERE category_id = :categoryId AND is_active = 1";
            $categoryStmt = $conn->prepare($categoryCheck);
            $categoryStmt->bindValue(":categoryId", $data['category_id']);
            $categoryStmt->execute();
            $categoryResult = $categoryStmt->fetch(PDO::FETCH_ASSOC);
            
            if ($categoryResult['count'] == 0) {
                throw new Exception("Category not found or inactive");
            }

            // Insert main adjustment record
            $sql = "INSERT INTO stock_adjustments(
                        adjustment_id, location_id, category_id, adjusted_by
                    ) VALUES(
                        :adjustmentId, :locationId, :categoryId, :adjustedBy
                    )";
            
            $stmt = $conn->prepare($sql);
            $stmt->bindValue(":adjustmentId", $adjustmentId);
            $stmt->bindValue(":locationId", $data['location_id']);
            $stmt->bindValue(":categoryId", $data['category_id']);
            $stmt->bindValue(":adjustedBy", $data['adjusted_by']);
            
            if (!$stmt->execute()) {
                throw new Exception("Failed to create stock adjustment");
            }

            // Process each adjustment item
            foreach ($data['adjustment_items'] as $item) {
                // Validate item data
                if (empty($item['product_id'])) {
                    throw new Exception("Product ID is required for all items");
                }

                $adjustmentItemId = $this->generateUuid();
                $oldQuantity = (int)$item['old_quantity'];
                $newQuantity = (int)$item['new_quantity'];
                $quantityChange = $newQuantity - $oldQuantity;
                $unitPrice = (float)$item['unit_price'];
                $reason = isset($item['reason']) ? $item['reason'] : '';

                // Insert adjustment item
                $itemSql = "INSERT INTO stock_adjustment_items(
                                adjustment_item_id, adjustment_id, product_id,
                                old_quantity, new_quantity, quantity_change,
                                reason, unit_price
                            ) VALUES(
                                :adjustmentItemId, :adjustmentId, :productId,
                                :oldQuantity, :newQuantity, :quantityChange,
                                :reason, :unitPrice
                            )";
                
                $itemStmt = $conn->prepare($itemSql);
                $itemStmt->bindValue(":adjustmentItemId", $adjustmentItemId);
                $itemStmt->bindValue(":adjustmentId", $adjustmentId);
                $itemStmt->bindValue(":productId", $item['product_id']);
                $itemStmt->bindValue(":oldQuantity", $oldQuantity, PDO::PARAM_INT);
                $itemStmt->bindValue(":newQuantity", $newQuantity, PDO::PARAM_INT);
                $itemStmt->bindValue(":quantityChange", $quantityChange, PDO::PARAM_INT);
                $itemStmt->bindValue(":reason", $reason);
                $itemStmt->bindValue(":unitPrice", $unitPrice);
                
                if (!$itemStmt->execute()) {
                    throw new Exception("Failed to create adjustment item");
                }

                // Update location stock
                $updateStockSql = "UPDATE location_stock 
                                 SET stock_quantity = :newQuantity,
                                     last_updated = CURRENT_TIMESTAMP
                                 WHERE location_id = :locationId 
                                 AND product_id = :productId";
                
                $updateStockStmt = $conn->prepare($updateStockSql);
                $updateStockStmt->bindValue(":newQuantity", $newQuantity, PDO::PARAM_INT);
                $updateStockStmt->bindValue(":locationId", $data['location_id']);
                $updateStockStmt->bindValue(":productId", $item['product_id']);
                
                if (!$updateStockStmt->execute()) {
                    throw new Exception("Failed to update stock for product: " . $item['product_id']);
                }
            }

            $conn->commit();
            
            return json_encode([
                'status' => 'success',
                'message' => 'Stock adjustment created successfully',
                'data' => [
                    'adjustment_id' => $adjustmentId,
                    'items_count' => count($data['adjustment_items'])
                ]
            ]);
            
        } catch (Exception $e) {
            $conn->rollBack();
            return json_encode([
                'status' => 'error',
                'message' => $e->getMessage()
            ]);
        }
    }

    // Get all stock adjustments with details
    function getAllStockAdjustments() {
        include "connection-pdo.php";

        try {
            $sql = "SELECT 
                    sa.adjustment_id,
                    sa.location_id,
                    sa.category_id,
                    sa.adjusted_by,
                    sa.created_at,
                    l.location_name,
                    l.location_type,
                    c.category_name,
                    u.full_name as adjusted_by_name,
                    COUNT(sai.adjustment_item_id) as total_items,
                    SUM(ABS(sai.total_price)) as total_adjustment_value,
                    SUM(CASE WHEN sai.quantity_change > 0 THEN ABS(sai.total_price) ELSE 0 END) as additions_value,
                    SUM(CASE WHEN sai.quantity_change < 0 THEN ABS(sai.total_price) ELSE 0 END) as deductions_value,
                    CONCAT('₱', FORMAT(SUM(ABS(sai.total_price)), 2)) as absolute_value_impact
                FROM stock_adjustments sa
                JOIN locations l ON sa.location_id = l.location_id
                JOIN categories c ON sa.category_id = c.category_id
                JOIN users u ON sa.adjusted_by = u.user_id
                LEFT JOIN stock_adjustment_items sai ON sa.adjustment_id = sai.adjustment_id
                GROUP BY sa.adjustment_id
                ORDER BY sa.created_at DESC";
            
            $stmt = $conn->prepare($sql);
            $stmt->execute();
            $adjustments = $stmt->fetchAll(PDO::FETCH_ASSOC);

            // Get adjustment items for each adjustment
            foreach ($adjustments as &$adjustment) {
                $itemsSql = "SELECT sai.*, p.product_name, p.barcode, b.brand_name
                           FROM stock_adjustment_items sai
                           JOIN products p ON sai.product_id = p.product_id
                           LEFT JOIN brands b ON p.brand_id = b.brand_id
                           WHERE sai.adjustment_id = :adjustmentId
                           ORDER BY p.product_name";
                
                $itemsStmt = $conn->prepare($itemsSql);
                $itemsStmt->bindValue(":adjustmentId", $adjustment['adjustment_id']);
                $itemsStmt->execute();
                $adjustment['adjustment_items'] = $itemsStmt->fetchAll(PDO::FETCH_ASSOC);
            }

            echo json_encode([
                'status' => 'success',
                'message' => 'Stock adjustments retrieved successfully',
                'data' => $adjustments,
                'count' => count($adjustments)
            ]);
        } catch (PDOException $e) {
            echo json_encode([
                'status' => 'error',
                'message' => 'Database error: ' . $e->getMessage()
            ]);
        }
    }

    // Get stock adjustment by ID
    function getStockAdjustmentById($json) {
        include "connection-pdo.php";
        
        try {
            $json = json_decode($json, true);
            
            if(empty($json['adjustment_id'])) {
                echo json_encode([
                    'status' => 'error',
                    'message' => 'Missing required field: adjustment_id'
                ]);
                return;
            }

            $sql = "SELECT 
                    sa.*,
                    l.location_name,
                    l.location_type,
                    c.category_name,
                    u.full_name as adjusted_by_name,
                    COUNT(sai.adjustment_item_id) as total_items,
                    SUM(ABS(sai.total_price)) as total_adjustment_value,
                    CONCAT('₱', FORMAT(SUM(ABS(sai.total_price)), 2)) as absolute_value_impact
                FROM stock_adjustments sa
                JOIN locations l ON sa.location_id = l.location_id
                JOIN categories c ON sa.category_id = c.category_id
                JOIN users u ON sa.adjusted_by = u.user_id
                LEFT JOIN stock_adjustment_items sai ON sa.adjustment_id = sai.adjustment_id
                WHERE sa.adjustment_id = :adjustmentId
                GROUP BY sa.adjustment_id";
            
            $stmt = $conn->prepare($sql);
            $stmt->bindValue(":adjustmentId", $json['adjustment_id']);
            $stmt->execute();
            $adjustment = $stmt->fetch(PDO::FETCH_ASSOC);

            if($adjustment) {
                // Get adjustment items
                $itemsSql = "SELECT sai.*, p.product_name, p.barcode, b.brand_name
                           FROM stock_adjustment_items sai
                           JOIN products p ON sai.product_id = p.product_id
                           LEFT JOIN brands b ON p.brand_id = b.brand_id
                           WHERE sai.adjustment_id = :adjustmentId
                           ORDER BY p.product_name";
                
                $itemsStmt = $conn->prepare($itemsSql);
                $itemsStmt->bindValue(":adjustmentId", $json['adjustment_id']);
                $itemsStmt->execute();
                $adjustment['adjustment_items'] = $itemsStmt->fetchAll(PDO::FETCH_ASSOC);

                echo json_encode([
                    'status' => 'success',
                    'message' => 'Stock adjustment retrieved successfully',
                    'data' => $adjustment
                ]);
            } else {
                echo json_encode([
                    'status' => 'error',
                    'message' => 'Stock adjustment not found'
                ]);
            }
        } catch (PDOException $e) {
            echo json_encode([
                'status' => 'error',
                'message' => 'Database error: ' . $e->getMessage()
            ]);
        }
    }

    // Get stock adjustments by location
    function getStockAdjustmentsByLocation($json) {
        include "connection-pdo.php";
        
        try {
            $json = json_decode($json, true);
            
            if(empty($json['location_id'])) {
                echo json_encode([
                    'status' => 'error',
                    'message' => 'Missing required field: location_id'
                ]);
                return;
            }

            $sql = "SELECT 
                    sa.*,
                    l.location_name,
                    l.location_type,
                    c.category_name,
                    u.full_name as adjusted_by_name,
                    COUNT(sai.adjustment_item_id) as total_items,
                    SUM(ABS(sai.total_price)) as total_adjustment_value
                FROM stock_adjustments sa
                JOIN locations l ON sa.location_id = l.location_id
                JOIN categories c ON sa.category_id = c.category_id
                JOIN users u ON sa.adjusted_by = u.user_id
                LEFT JOIN stock_adjustment_items sai ON sa.adjustment_id = sai.adjustment_id
                WHERE sa.location_id = :locationId
                GROUP BY sa.adjustment_id
                ORDER BY sa.created_at DESC";
            
            $stmt = $conn->prepare($sql);
            $stmt->bindValue(":locationId", $json['location_id']);
            $stmt->execute();
            $adjustments = $stmt->fetchAll(PDO::FETCH_ASSOC);

            echo json_encode([
                'status' => 'success',
                'message' => 'Location stock adjustments retrieved successfully',
                'data' => $adjustments,
                'count' => count($adjustments)
            ]);
        } catch (PDOException $e) {
            echo json_encode([
                'status' => 'error',
                'message' => 'Database error: ' . $e->getMessage()
            ]);
        }
    }

    // Get stock adjustments by category
    function getStockAdjustmentsByCategory($json) {
        include "connection-pdo.php";
        
        try {
            $json = json_decode($json, true);
            
            if(empty($json['category_id'])) {
                echo json_encode([
                    'status' => 'error',
                    'message' => 'Missing required field: category_id'
                ]);
                return;
            }

            $sql = "SELECT 
                    sa.*,
                    l.location_name,
                    l.location_type,
                    c.category_name,
                    u.full_name as adjusted_by_name,
                    COUNT(sai.adjustment_item_id) as total_items,
                    SUM(ABS(sai.total_price)) as total_adjustment_value
                FROM stock_adjustments sa
                JOIN locations l ON sa.location_id = l.location_id
                JOIN categories c ON sa.category_id = c.category_id
                JOIN users u ON sa.adjusted_by = u.user_id
                LEFT JOIN stock_adjustment_items sai ON sa.adjustment_id = sai.adjustment_id
                WHERE sa.category_id = :categoryId
                GROUP BY sa.adjustment_id
                ORDER BY sa.created_at DESC";
            
            $stmt = $conn->prepare($sql);
            $stmt->bindValue(":categoryId", $json['category_id']);
            $stmt->execute();
            $adjustments = $stmt->fetchAll(PDO::FETCH_ASSOC);

            echo json_encode([
                'status' => 'success',
                'message' => 'Category stock adjustments retrieved successfully',
                'data' => $adjustments,
                'count' => count($adjustments)
            ]);
        } catch (PDOException $e) {
            echo json_encode([
                'status' => 'error',
                'message' => 'Database error: ' . $e->getMessage()
            ]);
        }
    }

    // Get stock adjustment summary
    function getStockAdjustmentSummary($json) {
        include "connection-pdo.php";
        
        try {
            $json = json_decode($json, true);
            
            $whereClauses = [];
            $params = [];
            
            if (!empty($json['location_id'])) {
                $whereClauses[] = "sa.location_id = :locationId";
                $params[':locationId'] = $json['location_id'];
            }
            
            if (!empty($json['category_id'])) {
                $whereClauses[] = "sa.category_id = :categoryId";
                $params[':categoryId'] = $json['category_id'];
            }
            
            if (!empty($json['start_date'])) {
                $whereClauses[] = "DATE(sa.created_at) >= :startDate";
                $params[':startDate'] = $json['start_date'];
            }
            
            if (!empty($json['end_date'])) {
                $whereClauses[] = "DATE(sa.created_at) <= :endDate";
                $params[':endDate'] = $json['end_date'];
            }
            
            $whereSQL = count($whereClauses) > 0 ? "WHERE " . implode(" AND ", $whereClauses) : "";

            $sql = "SELECT 
                    COUNT(DISTINCT sa.adjustment_id) as total_adjustments,
                    COUNT(sai.adjustment_item_id) as total_items_adjusted,
                    SUM(CASE WHEN sai.quantity_change > 0 THEN sai.quantity_change ELSE 0 END) as total_additions,
                    SUM(CASE WHEN sai.quantity_change < 0 THEN ABS(sai.quantity_change) ELSE 0 END) as total_deductions,
                    SUM(ABS(sai.total_price)) as total_value_impact,
                    SUM(CASE WHEN sai.quantity_change > 0 THEN ABS(sai.total_price) ELSE 0 END) as additions_value,
                    SUM(CASE WHEN sai.quantity_change < 0 THEN ABS(sai.total_price) ELSE 0 END) as deductions_value
                FROM stock_adjustments sa
                LEFT JOIN stock_adjustment_items sai ON sa.adjustment_id = sai.adjustment_id
                $whereSQL";
            
            $stmt = $conn->prepare($sql);
            foreach ($params as $key => $value) {
                $stmt->bindValue($key, $value);
            }
            $stmt->execute();
            $summary = $stmt->fetch(PDO::FETCH_ASSOC);

            echo json_encode([
                'status' => 'success',
                'message' => 'Stock adjustment summary retrieved successfully',
                'data' => $summary
            ]);
        } catch (PDOException $e) {
            echo json_encode([
                'status' => 'error',
                'message' => 'Database error: ' . $e->getMessage()
            ]);
        }
    }

    // Get products needing adjustment (low stock, etc.)
    function getProductsNeedingAdjustment($json) {
        include "connection-pdo.php";
        
        try {
            $json = json_decode($json, true);
            
            if(empty($json['location_id'])) {
                echo json_encode([
                    'status' => 'error',
                    'message' => 'Missing required field: location_id'
                ]);
                return;
            }

            $sql = "SELECT p.*, c.category_name, b.brand_name, 
                    ls.stock_quantity, ls.unit_price,
                    p.min_stock_level, p.max_stock_level,
                    CASE 
                        WHEN ls.stock_quantity < p.min_stock_level THEN 'Low Stock'
                        WHEN ls.stock_quantity > p.max_stock_level THEN 'Overstock'
                        ELSE 'Normal'
                    END as stock_status
                FROM products p
                JOIN categories c ON p.category_id = c.category_id
                LEFT JOIN brands b ON p.brand_id = b.brand_id
                JOIN location_stock ls ON p.product_id = ls.product_id
                WHERE ls.location_id = :locationId
                AND p.is_active = 1
                AND (ls.stock_quantity < p.min_stock_level OR ls.stock_quantity > p.max_stock_level)
                ORDER BY 
                    CASE 
                        WHEN ls.stock_quantity < p.min_stock_level THEN 1
                        WHEN ls.stock_quantity > p.max_stock_level THEN 2
                    END,
                    p.product_name";
            
            $stmt = $conn->prepare($sql);
            $stmt->bindValue(":locationId", $json['location_id']);
            $stmt->execute();
            $products = $stmt->fetchAll(PDO::FETCH_ASSOC);

            echo json_encode([
                'status' => 'success',
                'message' => 'Products needing adjustment retrieved successfully',
                'data' => $products,
                'count' => count($products)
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
}

$stockAdjustment = new StockAdjustment();

if ($operation === "createStockAdjustment") {
    echo $stockAdjustment->createStockAdjustment($data);
} else {
    switch($operation) {
        case "getAllStockAdjustments":
            $stockAdjustment->getAllStockAdjustments();
            break;
        case "getStockAdjustmentById":
            $stockAdjustment->getStockAdjustmentById($json);
            break;
        case "getStockAdjustmentsByLocation":
            $stockAdjustment->getStockAdjustmentsByLocation($json);
            break;
        case "getStockAdjustmentsByCategory":
            $stockAdjustment->getStockAdjustmentsByCategory($json);
            break;
        case "getCategoriesWithStockByLocation":
            $stockAdjustment->getCategoriesWithStockByLocation($json);
            break;
        case "getProductsByLocationAndCategory":
            $stockAdjustment->getProductsByLocationAndCategory($json);
            break;
        case "getStockAdjustmentSummary":
            $stockAdjustment->getStockAdjustmentSummary($json);
            break;
        case "getProductsNeedingAdjustment":
            $stockAdjustment->getProductsNeedingAdjustment($json);
            break;
        default:
            echo json_encode([
                'status' => 'error',
                'message' => 'Invalid operation'
            ]);
    }
}
?>