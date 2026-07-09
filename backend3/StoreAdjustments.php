<?php
// StoreAdjustmentsAPI.php
header("Access-Control-Allow-Origin: *");
header("Access-Control-Allow-Methods: GET, POST, OPTIONS");
header("Access-Control-Allow-Headers: Content-Type, Authorization");
header("Content-Type: application/json");

// Handle OPTIONS request for CORS preflight
if ($_SERVER['REQUEST_METHOD'] == 'OPTIONS') {
    http_response_code(200);
    exit();
}

class StoreAdjustmentsAPI {
    private $conn;
    
    public function __construct() {
        include "connection-pdo.php";
        $this->conn = $conn;
    }

    // Generate UUID function
    private function generateUUID() {
        return sprintf('%04x%04x-%04x-%04x-%04x-%04x%04x%04x',
            mt_rand(0, 0xffff), mt_rand(0, 0xffff),
            mt_rand(0, 0xffff),
            mt_rand(0, 0x0fff) | 0x4000,
            mt_rand(0, 0x3fff) | 0x8000,
            mt_rand(0, 0xffff), mt_rand(0, 0xffff), mt_rand(0, 0xffff)
        );
    }

    // Create new store stock adjustment
    public function createAdjustment($json) {
        try {
            $this->conn->beginTransaction();
            
            $data = json_decode($json, true);
            
            // Validate required fields
            $required_fields = ['store_id', 'adjusted_by', 'adjustment_type', 'reason', 'items'];
            foreach ($required_fields as $field) {
                if (empty($data[$field])) {
                    echo json_encode([
                        'status' => 'error',
                        'message' => "Missing required field: $field"
                    ]);
                    return;
                }
            }

            // Validate adjustment type
            if (!in_array($data['adjustment_type'], ['add', 'deduct'])) {
                echo json_encode([
                    'status' => 'error',
                    'message' => 'Invalid adjustment_type. Must be "add" or "deduct"'
                ]);
                return;
            }

            // Validate items array
            if (!is_array($data['items']) || empty($data['items'])) {
                echo json_encode([
                    'status' => 'error',
                    'message' => 'Items array is required and cannot be empty'
                ]);
                return;
            }

            // Validate store exists
            $store_check = $this->conn->prepare("SELECT store_id FROM store WHERE store_id = :store_id");
            $store_check->bindValue(":store_id", $data['store_id']);
            $store_check->execute();
            if (!$store_check->fetch()) {
                echo json_encode([
                    'status' => 'error',
                    'message' => 'Store not found'
                ]);
                return;
            }

            // Validate user exists
            $user_check = $this->conn->prepare("SELECT user_id FROM users WHERE user_id = :user_id");
            $user_check->bindValue(":user_id", $data['adjusted_by']);
            $user_check->execute();
            if (!$user_check->fetch()) {
                echo json_encode([
                    'status' => 'error',
                    'message' => 'User not found'
                ]);
                return;
            }

            $adjustment_id = $this->generateUUID();
            
            // Insert main adjustment record
            $sql = "INSERT INTO store_stock_adjustments 
                    (store_adjustment_id, store_id, adjusted_by, adjustment_type, reason, adjustment_date) 
                    VALUES (:adjustment_id, :store_id, :adjusted_by, :adjustment_type, :reason, NOW())";
            
            $stmt = $this->conn->prepare($sql);
            $stmt->bindValue(":adjustment_id", $adjustment_id);
            $stmt->bindValue(":store_id", $data['store_id']);
            $stmt->bindValue(":adjusted_by", $data['adjusted_by']);
            $stmt->bindValue(":adjustment_type", $data['adjustment_type']);
            $stmt->bindValue(":reason", $data['reason']);
            $stmt->execute();

            // Validate and insert adjustment items
            $total_amount = 0;
            foreach ($data['items'] as $item) {
                // Validate item fields
                if (empty($item['product_id']) || empty($item['quantity_change']) || empty($item['unit_price'])) {
                    throw new Exception('Each item must have product_id, quantity_change, and unit_price');
                }

                if ($item['quantity_change'] <= 0) {
                    throw new Exception('Quantity change must be greater than 0');
                }

                if ($item['unit_price'] <= 0) {
                    throw new Exception('Unit price must be greater than 0');
                }

                // Validate product exists
                $product_check = $this->conn->prepare("SELECT product_id FROM products WHERE product_id = :product_id AND is_active = 1");
                $product_check->bindValue(":product_id", $item['product_id']);
                $product_check->execute();
                if (!$product_check->fetch()) {
                    throw new Exception('Product not found or inactive: ' . $item['product_id']);
                }

                // Insert adjustment item
                $item_sql = "INSERT INTO store_stock_adjustment_items 
                            (store_adjustment_item_id, store_adjustment_id, product_id, quantity_change, unit_price) 
                            VALUES (:item_id, :adjustment_id, :product_id, :quantity_change, :unit_price)";
                
                $item_stmt = $this->conn->prepare($item_sql);
                $item_stmt->bindValue(":item_id", $this->generateUUID());
                $item_stmt->bindValue(":adjustment_id", $adjustment_id);
                $item_stmt->bindValue(":product_id", $item['product_id']);
                $item_stmt->bindValue(":quantity_change", $item['quantity_change']);
                $item_stmt->bindValue(":unit_price", $item['unit_price']);
                $item_stmt->execute();

                // Update store stock
                $this->updateStoreStock($data['store_id'], $item['product_id'], 
                                      $item['quantity_change'], $data['adjustment_type'], $item['unit_price']);

                $total_amount += $item['quantity_change'] * $item['unit_price'];
            }

            $this->conn->commit();

            echo json_encode([
                'status' => 'success',
                'message' => 'Store stock adjustment created successfully',
                'data' => [
                    'adjustment_id' => $adjustment_id,
                    'total_items' => count($data['items']),
                    'total_amount' => $total_amount
                ]
            ]);
            
        } catch (Exception $e) {
            $this->conn->rollBack();
            echo json_encode([
                'status' => 'error',
                'message' => 'Error creating adjustment: ' . $e->getMessage()
            ]);
        }
    }

    // Update store stock based on adjustment
    private function updateStoreStock($store_id, $product_id, $quantity_change, $adjustment_type, $unit_price) {
        // Check if product exists in store stock
        $stock_check = $this->conn->prepare("SELECT quantity FROM store_stock WHERE store_id = :store_id AND product_id = :product_id");
        $stock_check->bindValue(":store_id", $store_id);
        $stock_check->bindValue(":product_id", $product_id);
        $stock_check->execute();
        $existing_stock = $stock_check->fetch(PDO::FETCH_ASSOC);

        if ($existing_stock) {
            // Update existing stock
            $new_quantity = $existing_stock['quantity'];
            if ($adjustment_type === 'add') {
                $new_quantity += $quantity_change;
            } else {
                $new_quantity -= $quantity_change;
                if ($new_quantity < 0) {
                    throw new Exception("Insufficient stock for product $product_id. Available: {$existing_stock['quantity']}, Requested: $quantity_change");
                }
            }

            $update_sql = "UPDATE store_stock SET quantity = :quantity, unit_price = :unit_price WHERE store_id = :store_id AND product_id = :product_id";
            $update_stmt = $this->conn->prepare($update_sql);
            $update_stmt->bindValue(":quantity", $new_quantity);
            $update_stmt->bindValue(":unit_price", $unit_price);
            $update_stmt->bindValue(":store_id", $store_id);
            $update_stmt->bindValue(":product_id", $product_id);
            $update_stmt->execute();
        } else {
            // Create new stock record (only for 'add' adjustments)
            if ($adjustment_type === 'deduct') {
                throw new Exception("Cannot deduct from non-existing stock for product $product_id");
            }

            $insert_sql = "INSERT INTO store_stock (store_stock_id, store_id, product_id, quantity, unit_price) 
                          VALUES (:stock_id, :store_id, :product_id, :quantity, :unit_price)";
            $insert_stmt = $this->conn->prepare($insert_sql);
            $insert_stmt->bindValue(":stock_id", $this->generateUUID());
            $insert_stmt->bindValue(":store_id", $store_id);
            $insert_stmt->bindValue(":product_id", $product_id);
            $insert_stmt->bindValue(":quantity", $quantity_change);
            $insert_stmt->bindValue(":unit_price", $unit_price);
            $insert_stmt->execute();
        }
    }

    // Get adjustment by ID with full details
    public function getAdjustmentById($json) {
        try {
            $data = json_decode($json, true);
            
            if (empty($data['adjustment_id'])) {
                echo json_encode([
                    'status' => 'error',
                    'message' => 'Missing required field: adjustment_id'
                ]);
                return;
            }

            // Get adjustment details
            $sql = "SELECT 
                        ssa.store_adjustment_id,
                        ssa.store_id,
                        ssa.adjusted_by,
                        ssa.adjustment_type,
                        ssa.adjustment_date,
                        ssa.reason,
                        s.store_name,
                        u.full_name as adjusted_by_name,
                        COUNT(ssai.store_adjustment_item_id) as total_items,
                        SUM(ssai.total_price) as total_amount
                    FROM store_stock_adjustments ssa
                    INNER JOIN store s ON ssa.store_id = s.store_id
                    INNER JOIN users u ON ssa.adjusted_by = u.user_id
                    LEFT JOIN store_stock_adjustment_items ssai ON ssa.store_adjustment_id = ssai.store_adjustment_id
                    WHERE ssa.store_adjustment_id = :adjustment_id
                    GROUP BY ssa.store_adjustment_id";

            $stmt = $this->conn->prepare($sql);
            $stmt->bindValue(":adjustment_id", $data['adjustment_id']);
            $stmt->execute();
            $adjustment = $stmt->fetch(PDO::FETCH_ASSOC);

            if (!$adjustment) {
                echo json_encode([
                    'status' => 'error',
                    'message' => 'Adjustment not found'
                ]);
                return;
            }

            // Get adjustment items
            $items_sql = "SELECT 
                            ssai.store_adjustment_item_id,
                            ssai.product_id,
                            ssai.quantity_change,
                            ssai.unit_price,
                            ssai.total_price,
                            p.product_name,
                            p.barcode,
                            b.brand_name,
                            c.category_name,
                            u.unit_name
                        FROM store_stock_adjustment_items ssai
                        INNER JOIN products p ON ssai.product_id = p.product_id
                        INNER JOIN brands b ON p.brand_id = b.brand_id
                        INNER JOIN categories c ON p.category_id = c.category_id
                        INNER JOIN units u ON p.unit_id = u.unit_id
                        WHERE ssai.store_adjustment_id = :adjustment_id
                        ORDER BY p.product_name";

            $items_stmt = $this->conn->prepare($items_sql);
            $items_stmt->bindValue(":adjustment_id", $data['adjustment_id']);
            $items_stmt->execute();
            $items = $items_stmt->fetchAll(PDO::FETCH_ASSOC);

            echo json_encode([
                'status' => 'success',
                'message' => 'Adjustment retrieved successfully',
                'data' => [
                    'adjustment' => $adjustment,
                    'items' => $items
                ]
            ]);
            
        } catch (PDOException $e) {
            echo json_encode([
                'status' => 'error',
                'message' => 'Database error: ' . $e->getMessage()
            ]);
        }
    }

    // Get all adjustments with filters
    public function getAllAdjustments() {
        try {
            
            $where_conditions = [];
        

            $where_clause = '';
            if (!empty($where_conditions)) {
                $where_clause = 'WHERE ' . implode(' AND ', $where_conditions);
            }

            $sql = "SELECT 
                        ssa.store_adjustment_id,
                        ssa.store_id,
                        ssa.adjusted_by,
                        ssa.adjustment_type,
                        ssa.adjustment_date,
                        ssa.reason,
                        s.store_name,
                        u.full_name as adjusted_by_name,
                        COUNT(ssai.store_adjustment_item_id) as total_items,
                        SUM(ssai.total_price) as total_amount
                    FROM store_stock_adjustments ssa
                    INNER JOIN store s ON ssa.store_id = s.store_id
                    INNER JOIN users u ON ssa.adjusted_by = u.user_id
                    LEFT JOIN store_stock_adjustment_items ssai ON ssa.store_adjustment_id = ssai.store_adjustment_id
                    $where_clause
                    GROUP BY ssa.store_adjustment_id
                    ORDER BY ssa.adjustment_date DESC";

            $stmt = $this->conn->prepare($sql);

            $stmt->execute();
            $adjustments = $stmt->fetchAll(PDO::FETCH_ASSOC);

            echo json_encode([
                'status' => 'success',
                'message' => 'Adjustments retrieved successfully',
                'data' => [
                    'adjustments' => $adjustments,
                    'total_count' => count($adjustments)
                ]
            ]);
            
        } catch (PDOException $e) {
            echo json_encode([
                'status' => 'error',
                'message' => 'Database error: ' . $e->getMessage()
            ]);
        }
    }

    // Get adjustments summary by store and date range
    public function getAdjustmentsSummary($json) {
        try {
            $data = json_decode($json, true);
            
            $where_conditions = [];
            $params = [];
            
            if (!empty($data['store_id'])) {
                $where_conditions[] = "ssa.store_id = :store_id";
                $params[':store_id'] = $data['store_id'];
            }
            
            if (!empty($data['start_date'])) {
                $where_conditions[] = "DATE(ssa.adjustment_date) >= :start_date";
                $params[':start_date'] = $data['start_date'];
            }
            
            if (!empty($data['end_date'])) {
                $where_conditions[] = "DATE(ssa.adjustment_date) <= :end_date";
                $params[':end_date'] = $data['end_date'];
            }

            $where_clause = '';
            if (!empty($where_conditions)) {
                $where_clause = 'WHERE ' . implode(' AND ', $where_conditions);
            }

            $sql = "SELECT 
                        s.store_id,
                        s.store_name,
                        ssa.adjustment_type,
                        COUNT(ssa.store_adjustment_id) as adjustment_count,
                        SUM(ssai.quantity_change) as total_quantity_change,
                        SUM(ssai.total_price) as total_amount
                    FROM store_stock_adjustments ssa
                    INNER JOIN store s ON ssa.store_id = s.store_id
                    INNER JOIN store_stock_adjustment_items ssai ON ssa.store_adjustment_id = ssai.store_adjustment_id
                    $where_clause
                    GROUP BY s.store_id, ssa.adjustment_type
                    ORDER BY s.store_name, ssa.adjustment_type";

            $stmt = $this->conn->prepare($sql);
            
            foreach ($params as $key => $value) {
                $stmt->bindValue($key, $value);
            }
            
            $stmt->execute();
            $summary = $stmt->fetchAll(PDO::FETCH_ASSOC);

            echo json_encode([
                'status' => 'success',
                'message' => 'Adjustments summary retrieved successfully',
                'data' => [
                    'summary' => $summary
                ]
            ]);
            
        } catch (PDOException $e) {
            echo json_encode([
                'status' => 'error',
                'message' => 'Database error: ' . $e->getMessage()
            ]);
        }
    }

    // Get adjustments by product
    public function getAdjustmentsByProduct($json) {
        try {
            $data = json_decode($json, true);
            
            if (empty($data['product_id'])) {
                echo json_encode([
                    'status' => 'error',
                    'message' => 'Missing required field: product_id'
                ]);
                return;
            }

            $where_conditions = ["ssai.product_id = :product_id"];
            $params = [':product_id' => $data['product_id']];
            
            if (!empty($data['store_id'])) {
                $where_conditions[] = "ssa.store_id = :store_id";
                $params[':store_id'] = $data['store_id'];
            }
            
            if (!empty($data['start_date'])) {
                $where_conditions[] = "DATE(ssa.adjustment_date) >= :start_date";
                $params[':start_date'] = $data['start_date'];
            }
            
            if (!empty($data['end_date'])) {
                $where_conditions[] = "DATE(ssa.adjustment_date) <= :end_date";
                $params[':end_date'] = $data['end_date'];
            }

            $where_clause = 'WHERE ' . implode(' AND ', $where_conditions);

            $sql = "SELECT 
                        ssa.store_adjustment_id,
                        ssa.adjustment_date,
                        ssa.adjustment_type,
                        ssa.reason,
                        s.store_name,
                        u.full_name as adjusted_by_name,
                        ssai.quantity_change,
                        ssai.unit_price,
                        ssai.total_price,
                        p.product_name,
                        p.barcode
                    FROM store_stock_adjustments ssa
                    INNER JOIN store s ON ssa.store_id = s.store_id
                    INNER JOIN users u ON ssa.adjusted_by = u.user_id
                    INNER JOIN store_stock_adjustment_items ssai ON ssa.store_adjustment_id = ssai.store_adjustment_id
                    INNER JOIN products p ON ssai.product_id = p.product_id
                    $where_clause
                    ORDER BY ssa.adjustment_date DESC";

            $stmt = $this->conn->prepare($sql);
            
            foreach ($params as $key => $value) {
                $stmt->bindValue($key, $value);
            }
            
            $stmt->execute();
            $adjustments = $stmt->fetchAll(PDO::FETCH_ASSOC);

            echo json_encode([
                'status' => 'success',
                'message' => 'Product adjustments retrieved successfully',
                'data' => [
                    'adjustments' => $adjustments,
                    'product_id' => $data['product_id'],
                    'total_count' => count($adjustments)
                ]
            ]);
            
        } catch (PDOException $e) {
            echo json_encode([
                'status' => 'error',
                'message' => 'Database error: ' . $e->getMessage()
            ]);
        }
    }
}

// Handle request method and get parameters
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

$adjustmentsAPI = new StoreAdjustmentsAPI();

// Handle operations
switch($operation) {
    case "createAdjustment":
        $adjustmentsAPI->createAdjustment($json);
        break;
        
    case "getAdjustmentById":
        $adjustmentsAPI->getAdjustmentById($json);
        break;

    case "getAllAdjustments":
        $adjustmentsAPI->getAllAdjustments();
        break;

    case "getAdjustmentsSummary":
        $adjustmentsAPI->getAdjustmentsSummary($json);
        break;

    case "getAdjustmentsByProduct":
        $adjustmentsAPI->getAdjustmentsByProduct($json);
        break;
        
    default:
        echo json_encode([
            'status' => 'error',
            'message' => 'Invalid operation. Available operations.'
        ]);
}
?>