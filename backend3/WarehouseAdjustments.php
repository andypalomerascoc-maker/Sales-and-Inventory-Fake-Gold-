<?php
// WarehouseAdjustmentsAPI.php
header("Access-Control-Allow-Origin: *");
header("Access-Control-Allow-Methods: GET, POST, OPTIONS");
header("Access-Control-Allow-Headers: Content-Type, Authorization");
header("Content-Type: application/json");

// Handle OPTIONS request for CORS preflight
if ($_SERVER['REQUEST_METHOD'] == 'OPTIONS') {
    http_response_code(200);
    exit();
}

class WarehouseAdjustmentsAPI {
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

    // Create new warehouse stock adjustment
    public function createAdjustment($json) {
        try {
            $this->conn->beginTransaction();
            
            $data = json_decode($json, true);
            
            // Validate required fields
            $required_fields = ['warehouse_id', 'adjusted_by', 'adjustment_type', 'reason', 'items'];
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

            // Validate warehouse exists
            $warehouse_check = $this->conn->prepare("SELECT warehouse_id FROM warehouses WHERE warehouse_id = :warehouse_id AND is_active = 1");
            $warehouse_check->bindValue(":warehouse_id", $data['warehouse_id']);
            $warehouse_check->execute();
            if (!$warehouse_check->fetch()) {
                echo json_encode([
                    'status' => 'error',
                    'message' => 'Warehouse not found or inactive'
                ]);
                return;
            }

            // Validate user exists and has access to warehouse
            $user_check = $this->conn->prepare("
                SELECT u.user_id 
                FROM users u 
                LEFT JOIN assign_warehouse aw ON u.user_id = aw.user_id 
                WHERE u.user_id = :user_id 
                AND u.is_active = 1 
                AND (aw.warehouse_id = :warehouse_id OR u.role_id IN (SELECT role_id FROM roles WHERE role_name = 'Admin'))
            ");
            $user_check->bindValue(":user_id", $data['adjusted_by']);
            $user_check->bindValue(":warehouse_id", $data['warehouse_id']);
            $user_check->execute();
            if (!$user_check->fetch()) {
                echo json_encode([
                    'status' => 'error',
                    'message' => 'User not found, inactive, or does not have access to this warehouse'
                ]);
                return;
            }

            $adjustment_id = $this->generateUUID();
            
            // Insert main adjustment record
            $sql = "INSERT INTO warehouse_stock_adjustments 
                    (warehouse_adjustment_id, warehouse_id, adjusted_by, adjustment_type, adjustment_date, reason) 
                    VALUES (:adjustment_id, :warehouse_id, :adjusted_by, :adjustment_type, NOW(), :reason)";
            
            $stmt = $this->conn->prepare($sql);
            $stmt->bindValue(":adjustment_id", $adjustment_id);
            $stmt->bindValue(":warehouse_id", $data['warehouse_id']);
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
                $item_sql = "INSERT INTO warehouse_stock_adjustment_items 
                            (warehouse_adjustment_item_id, warehouse_adjustment_id, product_id, quantity_change, unit_price) 
                            VALUES (:item_id, :adjustment_id, :product_id, :quantity_change, :unit_price)";
                
                $item_stmt = $this->conn->prepare($item_sql);
                $item_stmt->bindValue(":item_id", $this->generateUUID());
                $item_stmt->bindValue(":adjustment_id", $adjustment_id);
                $item_stmt->bindValue(":product_id", $item['product_id']);
                $item_stmt->bindValue(":quantity_change", $item['quantity_change']);
                $item_stmt->bindValue(":unit_price", $item['unit_price']);
                $item_stmt->execute();

                // Update warehouse stock
                $this->updateWarehouseStock($data['warehouse_id'], $item['product_id'], 
                                          $item['quantity_change'], $data['adjustment_type'], $item['unit_price']);

                $total_amount += $item['quantity_change'] * $item['unit_price'];
            }

            $this->conn->commit();

            echo json_encode([
                'status' => 'success',
                'message' => 'Warehouse stock adjustment created successfully',
                'data' => [
                    'warehouse_adjustment_id' => $adjustment_id,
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

    // Update warehouse stock based on adjustment
    private function updateWarehouseStock($warehouse_id, $product_id, $quantity_change, $adjustment_type, $unit_price) {
        // Check if product exists in warehouse stock
        $stock_check = $this->conn->prepare("SELECT quantity, unit_price FROM warehouse_stock WHERE warehouse_id = :warehouse_id AND product_id = :product_id");
        $stock_check->bindValue(":warehouse_id", $warehouse_id);
        $stock_check->bindValue(":product_id", $product_id);
        $stock_check->execute();
        $existing_stock = $stock_check->fetch(PDO::FETCH_ASSOC);

        if ($existing_stock) {
            // Update existing stock
            $new_quantity = $existing_stock['quantity'];
            if ($adjustment_type === 'add') {
                $new_quantity += $quantity_change;
                // For additions, we can update the unit price if needed
                $new_unit_price = $unit_price;
            } else {
                $new_quantity -= $quantity_change;
                if ($new_quantity < 0) {
                    throw new Exception("Insufficient stock for product $product_id. Available: {$existing_stock['quantity']}, Requested: $quantity_change");
                }
                // For deductions, keep the existing unit price
                $new_unit_price = $existing_stock['unit_price'];
            }

            $update_sql = "UPDATE warehouse_stock SET quantity = :quantity, unit_price = :unit_price WHERE warehouse_id = :warehouse_id AND product_id = :product_id";
            $update_stmt = $this->conn->prepare($update_sql);
            $update_stmt->bindValue(":quantity", $new_quantity);
            $update_stmt->bindValue(":unit_price", $new_unit_price);
            $update_stmt->bindValue(":warehouse_id", $warehouse_id);
            $update_stmt->bindValue(":product_id", $product_id);
            $update_stmt->execute();
        } else {
            // Create new stock record (only for 'add' adjustments)
            if ($adjustment_type === 'deduct') {
                throw new Exception("Cannot deduct from non-existing stock for product $product_id");
            }

            $insert_sql = "INSERT INTO warehouse_stock (stock_id, warehouse_id, product_id, quantity, unit_price) 
                          VALUES (:stock_id, :warehouse_id, :product_id, :quantity, :unit_price)";
            $insert_stmt = $this->conn->prepare($insert_sql);
            $insert_stmt->bindValue(":stock_id", $this->generateUUID());
            $insert_stmt->bindValue(":warehouse_id", $warehouse_id);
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
            
            if (empty($data['warehouse_adjustment_id'])) {
                echo json_encode([
                    'status' => 'error',
                    'message' => 'Missing required field: warehouse_adjustment_id'
                ]);
                return;
            }

            // Get adjustment details
            $sql = "SELECT 
                        wsa.warehouse_adjustment_id,
                        wsa.warehouse_id,
                        wsa.adjusted_by,
                        wsa.adjustment_type,
                        wsa.adjustment_date,
                        wsa.reason,
                        w.warehouse_name,
                        u.full_name as adjusted_by_name,
                        COUNT(wsai.warehouse_adjustment_item_id) as total_items,
                        SUM(wsai.total_price) as total_amount
                    FROM warehouse_stock_adjustments wsa
                    INNER JOIN warehouses w ON wsa.warehouse_id = w.warehouse_id
                    INNER JOIN users u ON wsa.adjusted_by = u.user_id
                    LEFT JOIN warehouse_stock_adjustment_items wsai ON wsa.warehouse_adjustment_id = wsai.warehouse_adjustment_id
                    WHERE wsa.warehouse_adjustment_id = :adjustment_id
                    GROUP BY wsa.warehouse_adjustment_id";

            $stmt = $this->conn->prepare($sql);
            $stmt->bindValue(":adjustment_id", $data['warehouse_adjustment_id']);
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
                            wsai.warehouse_adjustment_item_id,
                            wsai.product_id,
                            wsai.quantity_change,
                            wsai.unit_price,
                            wsai.total_price,
                            p.product_name,
                            p.barcode,
                            b.brand_name,
                            c.category_name,
                            u.unit_name
                        FROM warehouse_stock_adjustment_items wsai
                        INNER JOIN products p ON wsai.product_id = p.product_id
                        INNER JOIN brands b ON p.brand_id = b.brand_id
                        INNER JOIN categories c ON p.category_id = c.category_id
                        INNER JOIN units u ON p.unit_id = u.unit_id
                        WHERE wsai.warehouse_adjustment_id = :adjustment_id
                        ORDER BY p.product_name";

            $items_stmt = $this->conn->prepare($items_sql);
            $items_stmt->bindValue(":adjustment_id", $data['warehouse_adjustment_id']);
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
                        wsa.warehouse_adjustment_id,
                        wsa.warehouse_id,
                        wsa.adjusted_by,
                        wsa.adjustment_type,
                        wsa.adjustment_date,
                        wsa.reason,
                        w.warehouse_name,
                        u.full_name as adjusted_by_name,
                        COUNT(wsai.warehouse_adjustment_item_id) as total_items,
                        SUM(wsai.total_price) as total_amount
                    FROM warehouse_stock_adjustments wsa
                    INNER JOIN warehouses w ON wsa.warehouse_id = w.warehouse_id
                    INNER JOIN users u ON wsa.adjusted_by = u.user_id
                    LEFT JOIN warehouse_stock_adjustment_items wsai ON wsa.warehouse_adjustment_id = wsai.warehouse_adjustment_id
                    $where_clause
                    GROUP BY wsa.warehouse_adjustment_id
                    ORDER BY wsa.adjustment_date DESC";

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

    // Get adjustments summary by warehouse and date range
    public function getAdjustmentsSummary($json) {
        try {
            $data = json_decode($json, true);
            
            $where_conditions = [];
            $params = [];
            
            if (!empty($data['warehouse_id'])) {
                $where_conditions[] = "wsa.warehouse_id = :warehouse_id";
                $params[':warehouse_id'] = $data['warehouse_id'];
            }
            
            if (!empty($data['start_date'])) {
                $where_conditions[] = "DATE(wsa.adjustment_date) >= :start_date";
                $params[':start_date'] = $data['start_date'];
            }
            
            if (!empty($data['end_date'])) {
                $where_conditions[] = "DATE(wsa.adjustment_date) <= :end_date";
                $params[':end_date'] = $data['end_date'];
            }

            $where_clause = '';
            if (!empty($where_conditions)) {
                $where_clause = 'WHERE ' . implode(' AND ', $where_conditions);
            }

            $sql = "SELECT 
                        w.warehouse_id,
                        w.warehouse_name,
                        wsa.adjustment_type,
                        COUNT(wsa.warehouse_adjustment_id) as adjustment_count,
                        SUM(wsai.quantity_change) as total_quantity_change,
                        SUM(wsai.total_price) as total_amount
                    FROM warehouse_stock_adjustments wsa
                    INNER JOIN warehouses w ON wsa.warehouse_id = w.warehouse_id
                    INNER JOIN warehouse_stock_adjustment_items wsai ON wsa.warehouse_adjustment_id = wsai.warehouse_adjustment_id
                    $where_clause
                    GROUP BY w.warehouse_id, wsa.adjustment_type
                    ORDER BY w.warehouse_name, wsa.adjustment_type";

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

            $where_conditions = ["wsai.product_id = :product_id"];
            $params = [':product_id' => $data['product_id']];
            
            if (!empty($data['warehouse_id'])) {
                $where_conditions[] = "wsa.warehouse_id = :warehouse_id";
                $params[':warehouse_id'] = $data['warehouse_id'];
            }
            
            if (!empty($data['start_date'])) {
                $where_conditions[] = "DATE(wsa.adjustment_date) >= :start_date";
                $params[':start_date'] = $data['start_date'];
            }
            
            if (!empty($data['end_date'])) {
                $where_conditions[] = "DATE(wsa.adjustment_date) <= :end_date";
                $params[':end_date'] = $data['end_date'];
            }

            $where_clause = 'WHERE ' . implode(' AND ', $where_conditions);

            $sql = "SELECT 
                        wsa.warehouse_adjustment_id,
                        wsa.adjustment_date,
                        wsa.adjustment_type,
                        wsa.reason,
                        w.warehouse_name,
                        u.full_name as adjusted_by_name,
                        wsai.quantity_change,
                        wsai.unit_price,
                        wsai.total_price,
                        p.product_name,
                        p.barcode
                    FROM warehouse_stock_adjustments wsa
                    INNER JOIN warehouses w ON wsa.warehouse_id = w.warehouse_id
                    INNER JOIN users u ON wsa.adjusted_by = u.user_id
                    INNER JOIN warehouse_stock_adjustment_items wsai ON wsa.warehouse_adjustment_id = wsai.warehouse_adjustment_id
                    INNER JOIN products p ON wsai.product_id = p.product_id
                    $where_clause
                    ORDER BY wsa.adjustment_date DESC";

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

    // Add this method to your WarehouseAdjustmentsAPI class
    public function getAdjustmentsByWarehouse($json) {
        try {
            $data = json_decode($json, true);
            
            if (empty($data['warehouse_id'])) {
                echo json_encode([
                    'status' => 'error',
                    'message' => 'Missing required field: warehouse_id'
                ]);
                return;
            }

            // Get adjustments for the specific warehouse
            $sql = "SELECT 
                        wsa.warehouse_adjustment_id,
                        wsa.warehouse_id,
                        w.warehouse_name,
                        wsa.adjusted_by,
                        wsa.adjustment_type,
                        wsa.adjustment_date,
                        wsa.reason,
                        u.full_name as adjusted_by_name,
                        COUNT(wsai.warehouse_adjustment_item_id) as total_items,
                        SUM(wsai.total_price) as total_amount
                    FROM warehouse_stock_adjustments wsa
                    INNER JOIN warehouses w ON wsa.warehouse_id = w.warehouse_id
                    INNER JOIN users u ON wsa.adjusted_by = u.user_id
                    LEFT JOIN warehouse_stock_adjustment_items wsai ON wsa.warehouse_adjustment_id = wsai.warehouse_adjustment_id
                    WHERE wsa.warehouse_id = :warehouse_id
                    GROUP BY wsa.warehouse_adjustment_id
                    ORDER BY wsa.adjustment_date DESC";

            $stmt = $this->conn->prepare($sql);
            $stmt->bindValue(":warehouse_id", $data['warehouse_id']);
            $stmt->execute();
            $adjustments = $stmt->fetchAll(PDO::FETCH_ASSOC);

            echo json_encode([
                'status' => 'success',
                'message' => 'Warehouse adjustments retrieved successfully',
                'adjustments' => $adjustments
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

$adjustmentsAPI = new WarehouseAdjustmentsAPI();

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

    case "getAdjustmentsByWarehouse":
        $adjustmentsAPI->getAdjustmentsByWarehouse($json);
        break;

        
    default:
        echo json_encode([
            'status' => 'error',
            'message' => 'Invalid operation. Available operations.'
        ]);
}
?>