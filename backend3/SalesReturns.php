<?php
// SalesReturnsAPI.php
header("Access-Control-Allow-Origin: *");
header("Access-Control-Allow-Methods: GET, POST, OPTIONS");
header("Access-Control-Allow-Headers: Content-Type, Authorization");
header("Content-Type: application/json");

// Handle OPTIONS request for CORS preflight
if ($_SERVER['REQUEST_METHOD'] == 'OPTIONS') {
  http_response_code(200);
  exit();
}

class SalesReturnsAPI {
    private $conn;
    
    public function __construct() {
        include "connection-pdo.php";
        $this->conn = $conn;
    }

    // Create a new sales return
    // public function createSalesReturn($json) {
    //     try {
    //         $data = json_decode($json, true);
            
    //         // Validate required fields - removed warehouse_id, added store_id
    //         $required_fields = ['original_sale_id', 'counter_id', 'user_id', 'store_id', 'items'];
    //         foreach ($required_fields as $field) {
    //             if (empty($data[$field])) {
    //                 echo json_encode([
    //                     'status' => 'error',
    //                     'message' => "Missing required field: $field"
    //                 ]);
    //                 return;
    //             }
    //         }

    //         // Validate that items array is not empty
    //         if (!is_array($data['items']) || empty($data['items'])) {
    //             echo json_encode([
    //                 'status' => 'error',
    //                 'message' => 'Items array is required and cannot be empty'
    //             ]);
    //             return;
    //         }

    //         // Start transaction
    //         $this->conn->beginTransaction();

    //         // Verify original sale exists and get store_id
    //         $sale_check = $this->conn->prepare("SELECT sale_id, store_id FROM sales WHERE sale_id = :sale_id");
    //         $sale_check->bindValue(":sale_id", $data['original_sale_id']);
    //         $sale_check->execute();
    //         $original_sale = $sale_check->fetch(PDO::FETCH_ASSOC);

    //         if (!$original_sale) {
    //             throw new Exception("Original sale not found");
    //         }

    //         // Verify that the provided store_id matches the original sale's store_id
    //         if ($original_sale['store_id'] !== $data['store_id']) {
    //             throw new Exception("Store ID mismatch with original sale");
    //         }

    //         // Generate return ID
    //         $return_id = $this->generateUUID();
            
    //         // Calculate totals
    //         $total_items = 0;
    //         $total_amount = 0;
            
    //         foreach ($data['items'] as $item) {
    //             $total_items += $item['quantity'];
    //             $total_amount += ($item['quantity'] * $item['unit_price']);
    //         }

    //         // Insert sales return - replaced warehouse_id with store_id
    //         $sql = "INSERT INTO sales_returns (
    //                     return_id, 
    //                     receipt_id, 
    //                     original_sale_id, 
    //                     return_date, 
    //                     counter_id, 
    //                     user_id, 
    //                     store_id, 
    //                     total_items, 
    //                     total_amount
    //                 ) VALUES (
    //                     :return_id, 
    //                     :receipt_id, 
    //                     :original_sale_id, 
    //                     NOW(), 
    //                     :counter_id, 
    //                     :user_id, 
    //                     :store_id, 
    //                     :total_items, 
    //                     :total_amount
    //                 )";

    //         $stmt = $this->conn->prepare($sql);
    //         $stmt->bindValue(":return_id", $return_id);
    //         $stmt->bindValue(":receipt_id", $data['receipt_id'] ?? null);
    //         $stmt->bindValue(":original_sale_id", $data['original_sale_id']);
    //         $stmt->bindValue(":counter_id", $data['counter_id']);
    //         $stmt->bindValue(":user_id", $data['user_id']);
    //         $stmt->bindValue(":store_id", $data['store_id']);
    //         $stmt->bindValue(":total_items", $total_items);
    //         $stmt->bindValue(":total_amount", $total_amount);
    //         $stmt->execute();

    //         // Insert return items - updated condition field name
    //         $item_sql = "INSERT INTO sales_return_items (
    //                         return_item_id, 
    //                         return_id, 
    //                         product_id, 
    //                         sale_item_id, 
    //                         quantity, 
    //                         unit_price, 
    //                         total_price, 
    //                         item_condition, 
    //                         stock_action
    //                     ) VALUES (
    //                         :return_item_id, 
    //                         :return_id, 
    //                         :product_id, 
    //                         :sale_item_id, 
    //                         :quantity, 
    //                         :unit_price, 
    //                         :total_price, 
    //                         :item_condition, 
    //                         :stock_action
    //                     )";

    //         $item_stmt = $this->conn->prepare($item_sql);

    //         foreach ($data['items'] as $item) {
    //             $return_item_id = $this->generateUUID();
    //             $total_price = $item['quantity'] * $item['unit_price'];
                
    //             $item_stmt->bindValue(":return_item_id", $return_item_id);
    //             $item_stmt->bindValue(":return_id", $return_id);
    //             $item_stmt->bindValue(":product_id", $item['product_id']);
    //             $item_stmt->bindValue(":sale_item_id", $item['sale_item_id']);
    //             $item_stmt->bindValue(":quantity", $item['quantity']);
    //             $item_stmt->bindValue(":unit_price", $item['unit_price']);
    //             $item_stmt->bindValue(":total_price", $total_price);
    //             $item_stmt->bindValue(":item_condition", $item['item_condition'] ?? 'new');
    //             $item_stmt->bindValue(":stock_action", $item['stock_action'] ?? 'dispose');
    //             $item_stmt->execute();

    //             // Update store stock if stock_action is 'restock'
    //             if (($item['stock_action'] ?? 'dispose') === 'restock') {
    //                 $this->updateStoreStock($data['store_id'], $item['product_id'], $item['quantity']);
    //             }
    //         }

    //         $this->conn->commit();

    //         echo json_encode([
    //             'status' => 'success',
    //             'message' => 'Sales return created successfully',
    //             'data' => [
    //                 'return_id' => $return_id,
    //                 'total_items' => $total_items,
    //                 'total_amount' => $total_amount
    //             ]
    //         ]);

    //     } catch (Exception $e) {
    //         $this->conn->rollback();
    //         echo json_encode([
    //             'status' => 'error',
    //             'message' => 'Error creating sales return: ' . $e->getMessage()
    //         ]);
    //     }
    // }
    // Create a new sales return
    public function createSalesReturn($json) {
        try {
            $data = json_decode($json, true);
            
            // Validate required fields
            $required_fields = ['original_sale_id', 'counter_id', 'user_id', 'store_id', 'items'];
            foreach ($required_fields as $field) {
                if (empty($data[$field])) {
                    echo json_encode([
                        'status' => 'error',
                        'message' => "Missing required field: $field"
                    ]);
                    return;
                }
            }

            // Validate that items array is not empty
            if (!is_array($data['items']) || empty($data['items'])) {
                echo json_encode([
                    'status' => 'error',
                    'message' => 'Items array is required and cannot be empty'
                ]);
                return;
            }

            // Start transaction
            $this->conn->beginTransaction();

            // Verify original sale exists and get store_id
            $sale_check = $this->conn->prepare("SELECT sale_id, store_id FROM sales WHERE sale_id = :sale_id");
            $sale_check->bindValue(":sale_id", $data['original_sale_id']);
            $sale_check->execute();
            $original_sale = $sale_check->fetch(PDO::FETCH_ASSOC);

            if (!$original_sale) {
                throw new Exception("Original sale not found");
            }

            // Verify that the provided store_id matches the original sale's store_id
            if ($original_sale['store_id'] !== $data['store_id']) {
                throw new Exception("Store ID mismatch with original sale");
            }

            // Generate return ID
            $return_id = $this->generateUUID();
            
            // Calculate totals
            $total_items = 0;
            $total_amount = 0;
            
            foreach ($data['items'] as $item) {
                $total_items += $item['quantity'];
                $total_amount += ($item['quantity'] * $item['unit_price']);
            }

            // Insert sales return with reason field
            $sql = "INSERT INTO sales_returns (
                        return_id, 
                        receipt_id, 
                        original_sale_id, 
                        return_date, 
                        counter_id, 
                        user_id, 
                        store_id, 
                        total_items, 
                        total_amount,
                        reason
                    ) VALUES (
                        :return_id, 
                        :receipt_id, 
                        :original_sale_id, 
                        NOW(), 
                        :counter_id, 
                        :user_id, 
                        :store_id, 
                        :total_items, 
                        :total_amount,
                        :reason
                    )";

            $stmt = $this->conn->prepare($sql);
            $stmt->bindValue(":return_id", $return_id);
            $stmt->bindValue(":receipt_id", $data['receipt_id'] ?? null);
            $stmt->bindValue(":original_sale_id", $data['original_sale_id']);
            $stmt->bindValue(":counter_id", $data['counter_id']);
            $stmt->bindValue(":user_id", $data['user_id']);
            $stmt->bindValue(":store_id", $data['store_id']);
            $stmt->bindValue(":total_items", $total_items);
            $stmt->bindValue(":total_amount", $total_amount);
            $stmt->bindValue(":reason", $data['reason'] ?? null);
            $stmt->execute();

            // Insert return items with item_condition
            $item_sql = "INSERT INTO sales_return_items (
                            return_item_id, 
                            return_id, 
                            product_id, 
                            sale_item_id, 
                            quantity, 
                            unit_price, 
                            total_price, 
                            item_condition, 
                            stock_action
                        ) VALUES (
                            :return_item_id, 
                            :return_id, 
                            :product_id, 
                            :sale_item_id, 
                            :quantity, 
                            :unit_price, 
                            :total_price, 
                            :item_condition, 
                            :stock_action
                        )";

            $item_stmt = $this->conn->prepare($item_sql);

            foreach ($data['items'] as $item) {
                $return_item_id = $this->generateUUID();
                $total_price = $item['quantity'] * $item['unit_price'];
                
                $item_stmt->bindValue(":return_item_id", $return_item_id);
                $item_stmt->bindValue(":return_id", $return_id);
                $item_stmt->bindValue(":product_id", $item['product_id']);
                $item_stmt->bindValue(":sale_item_id", $item['sale_item_id']);
                $item_stmt->bindValue(":quantity", $item['quantity']);
                $item_stmt->bindValue(":unit_price", $item['unit_price']);
                $item_stmt->bindValue(":total_price", $total_price);
                $item_stmt->bindValue(":item_condition", $item['item_condition'] ?? 'good');
                $item_stmt->bindValue(":stock_action", $item['stock_action'] ?? 'dispose');
                $item_stmt->execute();

                // Update store stock if stock_action is 'restock'
                if (($item['stock_action'] ?? 'dispose') === 'restock') {
                    $this->updateStoreStock($data['store_id'], $item['product_id'], $item['quantity']);
                }
            }

            $this->conn->commit();

            echo json_encode([
                'status' => 'success',
                'message' => 'Sales return created successfully',
                'data' => [
                    'return_id' => $return_id,
                    'total_items' => $total_items,
                    'total_amount' => $total_amount,
                    'reason' => $data['reason'] ?? null
                ]
            ]);

        } catch (Exception $e) {
            $this->conn->rollback();
            echo json_encode([
                'status' => 'error',
                'message' => 'Error creating sales return: ' . $e->getMessage()
            ]);
        }
    }

    // Get all sales returns with filters
    public function getAllSalesReturns() {
        try {
            $where_clause = '';
            if (!empty($where_conditions)) {
                $where_clause = 'WHERE ' . implode(' AND ', $where_conditions);
            }

            // Updated query to use store instead of warehouse
            $sql = "SELECT 
                        sr.return_id,
                        sr.original_sale_id,
                        sr.return_date,
                        sr.total_items,
                        sr.total_amount,
                        s.sale_code as original_sale_code,
                        c.counter_name,
                        u.full_name as processed_by,
                        st.store_name,
                        r.receipt_number
                    FROM sales_returns sr
                    INNER JOIN sales s ON sr.original_sale_id = s.sale_id
                    INNER JOIN counters c ON sr.counter_id = c.counter_id
                    INNER JOIN users u ON sr.user_id = u.user_id
                    INNER JOIN store st ON sr.store_id = st.store_id
                    LEFT JOIN receipts r ON sr.receipt_id = r.receipt_id
                    $where_clause
                    ORDER BY sr.return_date DESC";

            $stmt = $this->conn->prepare($sql);
            
            $stmt->execute();
            $returns = $stmt->fetchAll(PDO::FETCH_ASSOC);

            echo json_encode([
                'status' => 'success',
                'message' => 'Sales returns retrieved successfully',
                'data' => [
                    'returns' => $returns,
                    'total_count' => count($returns)
                ]
            ]);
            
        } catch (PDOException $e) {
            echo json_encode([
                'status' => 'error',
                'message' => 'Database error: ' . $e->getMessage()
            ]);
        }
    }

    // Get sales return details by ID
    public function getSalesReturnById($json) {
        try {
            $data = json_decode($json, true);
            
            if(empty($data['return_id'])) {
                echo json_encode([
                    'status' => 'error',
                    'message' => 'Missing required field: return_id'
                ]);
                return;
            }

            // Get return header - updated to use store instead of warehouse
            $sql = "SELECT 
                        sr.return_id,
                        sr.original_sale_id,
                        sr.return_date,
                        sr.total_items,
                        sr.total_amount,
                        s.sale_code as original_sale_code,
                        s.sale_date as original_sale_date,
                        c.counter_name,
                        u.full_name as processed_by,
                        st.store_name,
                        r.receipt_number
                    FROM sales_returns sr
                    INNER JOIN sales s ON sr.original_sale_id = s.sale_id
                    INNER JOIN counters c ON sr.counter_id = c.counter_id
                    INNER JOIN users u ON sr.user_id = u.user_id
                    INNER JOIN store st ON sr.store_id = st.store_id
                    LEFT JOIN receipts r ON sr.receipt_id = r.receipt_id
                    WHERE sr.return_id = :return_id";

            $stmt = $this->conn->prepare($sql);
            $stmt->bindValue(":return_id", $data['return_id']);
            $stmt->execute();
            $return_header = $stmt->fetch(PDO::FETCH_ASSOC);

            if (!$return_header) {
                echo json_encode([
                    'status' => 'error',
                    'message' => 'Sales return not found'
                ]);
                return;
            }

            // Get return items - updated condition field name
            $items_sql = "SELECT 
                            sri.return_item_id,
                            sri.product_id,
                            sri.quantity,
                            sri.unit_price,
                            sri.total_price,
                            sri.item_condition,
                            sri.stock_action,
                            p.product_name,
                            p.barcode,
                            b.brand_name,
                            c.category_name,
                            u.unit_name
                        FROM sales_return_items sri
                        INNER JOIN products p ON sri.product_id = p.product_id
                        INNER JOIN brands b ON p.brand_id = b.brand_id
                        INNER JOIN categories c ON p.category_id = c.category_id
                        INNER JOIN units u ON p.unit_id = u.unit_id
                        WHERE sri.return_id = :return_id
                        ORDER BY p.product_name";

            $items_stmt = $this->conn->prepare($items_sql);
            $items_stmt->bindValue(":return_id", $data['return_id']);
            $items_stmt->execute();
            $items = $items_stmt->fetchAll(PDO::FETCH_ASSOC);

            echo json_encode([
                'status' => 'success',
                'message' => 'Sales return details retrieved successfully',
                'data' => [
                    'return_header' => $return_header,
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

    // Get original sale details for return processing
    public function getOriginalSaleForReturn($json) {
        try {
            $data = json_decode($json, true);
            
            if(empty($data['sale_id']) && empty($data['sale_code']) && empty($data['receipt_number'])) {
                echo json_encode([
                    'status' => 'error',
                    'message' => 'Missing required field: sale_id, sale_code, or receipt_number'
                ]);
                return;
            }

            $where_condition = '';
            $bind_value = '';
            
            if (!empty($data['sale_id'])) {
                $where_condition = 's.sale_id = :search_value';
                $bind_value = $data['sale_id'];
            } elseif (!empty($data['sale_code'])) {
                $where_condition = 's.sale_code = :search_value';
                $bind_value = $data['sale_code'];
            } elseif (!empty($data['receipt_number'])) {
                $where_condition = 'r.receipt_number = :search_value';
                $bind_value = $data['receipt_number'];
            }

            // Get sale header
            $sql = "SELECT 
                        s.sale_id,
                        s.sale_code,
                        s.sale_date,
                        s.store_id,
                        s.counter_id,
                        s.total_items,
                        s.total_amount,
                        st.store_name,
                        c.counter_name,
                        u.full_name as sold_by,
                        r.receipt_number
                    FROM sales s
                    INNER JOIN store st ON s.store_id = st.store_id
                    INNER JOIN counters c ON s.counter_id = c.counter_id
                    INNER JOIN users u ON s.user_id = u.user_id
                    LEFT JOIN receipts r ON s.sale_id = r.sale_id
                    WHERE $where_condition";

            $stmt = $this->conn->prepare($sql);
            $stmt->bindValue(":search_value", $bind_value);
            $stmt->execute();
            $sale_header = $stmt->fetch(PDO::FETCH_ASSOC);

            if (!$sale_header) {
                echo json_encode([
                    'status' => 'error',
                    'message' => 'Original sale not found'
                ]);
                return;
            }

            // Get sale items with return quantities
            $items_sql = "SELECT 
                            si.sale_item_id,
                            si.product_id,
                            si.quantity as original_quantity,
                            si.unit_price,
                            si.total_price,
                            p.product_name,
                            p.barcode,
                            b.brand_name,
                            c.category_name,
                            u.unit_name,
                            COALESCE(SUM(sri.quantity), 0) as returned_quantity,
                            (si.quantity - COALESCE(SUM(sri.quantity), 0)) as returnable_quantity
                        FROM sales_items si
                        INNER JOIN products p ON si.product_id = p.product_id
                        INNER JOIN brands b ON p.brand_id = b.brand_id
                        INNER JOIN categories c ON p.category_id = c.category_id
                        INNER JOIN units u ON p.unit_id = u.unit_id
                        LEFT JOIN sales_return_items sri ON si.sale_item_id = sri.sale_item_id
                        WHERE si.sale_id = :sale_id
                        GROUP BY si.sale_item_id
                        HAVING returnable_quantity > 0
                        ORDER BY p.product_name";

            $items_stmt = $this->conn->prepare($items_sql);
            $items_stmt->bindValue(":sale_id", $sale_header['sale_id']);
            $items_stmt->execute();
            $items = $items_stmt->fetchAll(PDO::FETCH_ASSOC);

            echo json_encode([
                'status' => 'success',
                'message' => 'Original sale details retrieved successfully',
                'data' => [
                    'sale_header' => $sale_header,
                    'returnable_items' => $items
                ]
            ]);
            
        } catch (PDOException $e) {
            echo json_encode([
                'status' => 'error',
                'message' => 'Database error: ' . $e->getMessage()
            ]);
        }
    }

    // Get sales returns summary/statistics
    public function getSalesReturnsSummary($json) {
        try {
            $data = json_decode($json, true);
            
            $where_conditions = [];
            $params = [];
            
            // Add date filters
            if (!empty($data['start_date'])) {
                $where_conditions[] = "DATE(sr.return_date) >= :start_date";
                $params[':start_date'] = $data['start_date'];
            }
            
            if (!empty($data['end_date'])) {
                $where_conditions[] = "DATE(sr.return_date) <= :end_date";
                $params[':end_date'] = $data['end_date'];
            }

            // Add store filter
            if (!empty($data['store_id'])) {
                $where_conditions[] = "sr.store_id = :store_id";
                $params[':store_id'] = $data['store_id'];
            }

            $where_clause = '';
            if (!empty($where_conditions)) {
                $where_clause = 'WHERE ' . implode(' AND ', $where_conditions);
            }

            $sql = "SELECT 
                        COUNT(*) as total_returns,
                        SUM(sr.total_items) as total_items_returned,
                        SUM(sr.total_amount) as total_amount_returned,
                        AVG(sr.total_amount) as average_return_amount,
                        COUNT(DISTINCT sr.original_sale_id) as unique_sales_returned
                    FROM sales_returns sr
                    $where_clause";

            $stmt = $this->conn->prepare($sql);
            
            foreach ($params as $key => $value) {
                $stmt->bindValue($key, $value);
            }
            
            $stmt->execute();
            $summary = $stmt->fetch(PDO::FETCH_ASSOC);

            // Get top returned products
            $top_products_sql = "SELECT 
                                    p.product_name,
                                    b.brand_name,
                                    SUM(sri.quantity) as total_returned,
                                    SUM(sri.total_price) as total_return_value
                                FROM sales_returns sr
                                INNER JOIN sales_return_items sri ON sr.return_id = sri.return_id
                                INNER JOIN products p ON sri.product_id = p.product_id
                                INNER JOIN brands b ON p.brand_id = b.brand_id
                                $where_clause
                                GROUP BY sri.product_id
                                ORDER BY total_returned DESC
                                LIMIT 10";

            $top_stmt = $this->conn->prepare($top_products_sql);
            
            foreach ($params as $key => $value) {
                $top_stmt->bindValue($key, $value);
            }
            
            $top_stmt->execute();
            $top_products = $top_stmt->fetchAll(PDO::FETCH_ASSOC);

            echo json_encode([
                'status' => 'success',
                'message' => 'Sales returns summary retrieved successfully',
                'data' => [
                    'summary' => $summary,
                    'top_returned_products' => $top_products
                ]
            ]);
            
        } catch (PDOException $e) {
            echo json_encode([
                'status' => 'error',
                'message' => 'Database error: ' . $e->getMessage()
            ]);
        }
    }

    // Helper function to update store stock
    private function updateStoreStock($store_id, $product_id, $quantity) {
        $stock_sql = "INSERT INTO store_stock (store_stock_id, store_id, product_id, quantity, last_updated) 
                      VALUES (:stock_id, :store_id, :product_id, :quantity, NOW())
                      ON DUPLICATE KEY UPDATE 
                      quantity = quantity + :quantity,
                      last_updated = NOW()";
        
        $stock_stmt = $this->conn->prepare($stock_sql);
        $stock_stmt->bindValue(":stock_id", $this->generateUUID());
        $stock_stmt->bindValue(":store_id", $store_id);
        $stock_stmt->bindValue(":product_id", $product_id);
        $stock_stmt->bindValue(":quantity", $quantity);
        $stock_stmt->execute();
    }

    // Helper function to generate UUID
    private function generateUUID() {
        return sprintf(
            '%04x%04x-%04x-%04x-%04x-%04x%04x%04x',
            mt_rand(0, 0xffff), mt_rand(0, 0xffff),
            mt_rand(0, 0xffff),
            mt_rand(0, 0x0fff) | 0x4000,
            mt_rand(0, 0x3fff) | 0x8000,
            mt_rand(0, 0xffff), mt_rand(0, 0xffff), mt_rand(0, 0xffff)
        );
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

$salesReturnsAPI = new SalesReturnsAPI();

// Handle operations
switch($operation) {
    case "createSalesReturn":
        $salesReturnsAPI->createSalesReturn($json);
        break;
        
    case "getAllSalesReturns":
        $salesReturnsAPI->getAllSalesReturns($json);
        break;

    case "getSalesReturnById":
        $salesReturnsAPI->getSalesReturnById($json);
        break;

    case "getOriginalSaleForReturn":
        $salesReturnsAPI->getOriginalSaleForReturn($json);
        break;

    case "getSalesReturnsSummary":
        $salesReturnsAPI->getSalesReturnsSummary($json);
        break;
        
    default:
        echo json_encode([
            'status' => 'error',
            'message' => 'Invalid operation. Available operations.'
        ]);
}
?>