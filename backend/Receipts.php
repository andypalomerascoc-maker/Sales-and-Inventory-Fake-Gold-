<?php
// ReceiptsAPI.php
header("Access-Control-Allow-Origin: *");
header("Access-Control-Allow-Methods: GET, POST, OPTIONS");
header("Access-Control-Allow-Headers: Content-Type, Authorization");
header("Content-Type: application/json");

// Handle OPTIONS request for CORS preflight
if ($_SERVER['REQUEST_METHOD'] == 'OPTIONS') {
  http_response_code(200);
  exit();
}

class ReceiptsAPI {
    private $conn;
    
    public function __construct() {
        include "connection-pdo.php";
        $this->conn = $conn;
    }

    // Get receipt by receipt number with sales returns information
    public function getReceiptByNumber($json) {
        try {
            $data = json_decode($json, true);
            
            if(empty($data['receipt_number'])) {
                echo json_encode([
                    'status' => 'error',
                    'message' => 'Missing required field: receipt_number'
                ]);
                return;
            }

            // Get receipt and original sale details - updated to use locations
            $sql = "SELECT 
                        r.receipt_id,
                        r.receipt_number,
                        r.receipt_date,
                        r.amount as receipt_amount,
                        s.sale_id,
                        s.sale_code,
                        s.sale_date,
                        s.total_items as original_total_items,
                        s.total_amount as original_total_amount,
                        l.location_name,
                        l.location_type,
                        c.counter_name,
                        u.full_name as sold_by,
                        uc.full_name as receipt_created_by
                    FROM receipts r
                    INNER JOIN sales s ON r.sale_id = s.sale_id
                    INNER JOIN locations l ON s.location_id = l.location_id
                    INNER JOIN counters c ON s.counter_id = c.counter_id
                    INNER JOIN users u ON s.user_id = u.user_id
                    INNER JOIN users uc ON r.created_by = uc.user_id
                    WHERE r.receipt_number = :receipt_number";

            $stmt = $this->conn->prepare($sql);
            $stmt->bindValue(":receipt_number", $data['receipt_number']);
            $stmt->execute();
            $receipt_info = $stmt->fetch(PDO::FETCH_ASSOC);

            if (!$receipt_info) {
                echo json_encode([
                    'status' => 'error',
                    'message' => 'Receipt not found'
                ]);
                return;
            }

            // Get original sale items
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
                            u.unit_name
                        FROM sales_items si
                        INNER JOIN products p ON si.product_id = p.product_id
                        INNER JOIN brands b ON p.brand_id = b.brand_id
                        INNER JOIN categories c ON p.category_id = c.category_id
                        INNER JOIN units u ON p.unit_id = u.unit_id
                        WHERE si.sale_id = :sale_id
                        ORDER BY p.product_name";

            $items_stmt = $this->conn->prepare($items_sql);
            $items_stmt->bindValue(":sale_id", $receipt_info['sale_id']);
            $items_stmt->execute();
            $original_items = $items_stmt->fetchAll(PDO::FETCH_ASSOC);

            // Get returns information for this receipt
            $returns_sql = "SELECT 
                                sr.return_id,
                                sr.return_date,
                                sr.total_items as returned_items,
                                sr.total_amount as returned_amount,
                                sr.reason,
                                u.full_name as processed_by
                            FROM sales_returns sr
                            INNER JOIN users u ON sr.user_id = u.user_id
                            WHERE sr.receipt_id = :receipt_id
                            ORDER BY sr.return_date DESC";

            $returns_stmt = $this->conn->prepare($returns_sql);
            $returns_stmt->bindValue(":receipt_id", $receipt_info['receipt_id']);
            $returns_stmt->execute();
            $returns = $returns_stmt->fetchAll(PDO::FETCH_ASSOC);

            // Calculate totals
            $total_returned_amount = 0;
            $total_returned_items = 0;
            foreach ($returns as $return) {
                $total_returned_amount += $return['returned_amount'];
                $total_returned_items += $return['returned_items'];
            }

            $receipt_info['total_returned_amount'] = $total_returned_amount;
            $receipt_info['total_returned_items'] = $total_returned_items;
            $receipt_info['remaining_amount'] = $receipt_info['receipt_amount'] - $total_returned_amount;
            $receipt_info['return_percentage'] = $receipt_info['receipt_amount'] > 0 ? 
                round(($total_returned_amount / $receipt_info['receipt_amount']) * 100, 2) : 0;

            echo json_encode([
                'status' => 'success',
                'message' => 'Receipt information retrieved successfully',
                'data' => [
                    'receipt_info' => $receipt_info,
                    'original_items' => $original_items,
                    'returns' => $returns
                ]
            ]);
            
        } catch (PDOException $e) {
            echo json_encode([
                'status' => 'error',
                'message' => 'Database error: ' . $e->getMessage()
            ]);
        }
    }

    // Get all receipts with basic information
    public function getAllReceipts($json = '{}') {
        try {
            $data = json_decode($json, true);
            
            $where_conditions = [];
            $params = [];
            
            // Add filters
            if (!empty($data['start_date'])) {
                $where_conditions[] = "DATE(r.receipt_date) >= :start_date";
                $params[':start_date'] = $data['start_date'];
            }
            
            if (!empty($data['end_date'])) {
                $where_conditions[] = "DATE(r.receipt_date) <= :end_date";
                $params[':end_date'] = $data['end_date'];
            }
            
            if (!empty($data['location_id'])) {
                $where_conditions[] = "s.location_id = :location_id";
                $params[':location_id'] = $data['location_id'];
            }

            // Filter by location type (Store only)
            if (empty($data['location_id'])) {
                $where_conditions[] = "l.location_type = 'Store'";
            }

            $where_clause = '';
            if (!empty($where_conditions)) {
                $where_clause = 'WHERE ' . implode(' AND ', $where_conditions);
            }

            $sql = "SELECT 
                        r.receipt_id,
                        r.receipt_number,
                        r.receipt_date,
                        r.amount,
                        s.sale_code,
                        s.sale_date,
                        l.location_name,
                        l.location_type,
                        c.counter_name,
                        u.full_name as sold_by,
                        uc.full_name as receipt_created_by,
                        -- Check if there are any returns for this receipt
                        (SELECT COUNT(*) FROM sales_returns sr WHERE sr.receipt_id = r.receipt_id) as returns_count,
                        (SELECT COALESCE(SUM(sr.total_amount), 0) FROM sales_returns sr WHERE sr.receipt_id = r.receipt_id) as total_returned_amount
                    FROM receipts r
                    INNER JOIN sales s ON r.sale_id = s.sale_id
                    INNER JOIN locations l ON s.location_id = l.location_id
                    INNER JOIN counters c ON s.counter_id = c.counter_id
                    INNER JOIN users u ON s.user_id = u.user_id
                    INNER JOIN users uc ON r.created_by = uc.user_id
                    $where_clause
                    ORDER BY r.receipt_date DESC";

            $stmt = $this->conn->prepare($sql);
            
            foreach ($params as $key => $value) {
                $stmt->bindValue($key, $value);
            }
            
            $stmt->execute();
            $receipts = $stmt->fetchAll(PDO::FETCH_ASSOC);

            // Add calculated fields
            foreach ($receipts as &$receipt) {
                $receipt['has_returns'] = $receipt['returns_count'] > 0;
                $receipt['remaining_amount'] = $receipt['amount'] - $receipt['total_returned_amount'];
                $receipt['return_percentage'] = $receipt['amount'] > 0 ? 
                    round(($receipt['total_returned_amount'] / $receipt['amount']) * 100, 2) : 0;
            }

            echo json_encode([
                'status' => 'success',
                'message' => 'Receipts retrieved successfully',
                'data' => [
                    'receipts' => $receipts,
                    'total_count' => count($receipts)
                ]
            ]);
            
        } catch (PDOException $e) {
            echo json_encode([
                'status' => 'error',
                'message' => 'Database error: ' . $e->getMessage()
            ]);
        }
    }

    // Search receipts by partial receipt number
    public function searchReceiptsByNumber($json) {
        try {
            $data = json_decode($json, true);
            
            if(empty($data['search_term'])) {
                echo json_encode([
                    'status' => 'error',
                    'message' => 'Missing required field: search_term'
                ]);
                return;
            }

            $sql = "SELECT 
                        r.receipt_id,
                        r.receipt_number,
                        r.receipt_date,
                        r.amount,
                        s.sale_code,
                        s.sale_date,
                        l.location_name,
                        l.location_type,
                        c.counter_name,
                        u.full_name as sold_by,
                        -- Check if there are any returns for this receipt
                        (SELECT COUNT(*) FROM sales_returns sr WHERE sr.receipt_id = r.receipt_id) as returns_count,
                        (SELECT COALESCE(SUM(sr.total_amount), 0) FROM sales_returns sr WHERE sr.receipt_id = r.receipt_id) as total_returned_amount
                    FROM receipts r
                    INNER JOIN sales s ON r.sale_id = s.sale_id
                    INNER JOIN locations l ON s.location_id = l.location_id
                    INNER JOIN counters c ON s.counter_id = c.counter_id
                    INNER JOIN users u ON s.user_id = u.user_id
                    WHERE r.receipt_number LIKE :search_term
                    AND l.location_type = 'Store'  -- Only search store receipts
                    ORDER BY r.receipt_date DESC
                    LIMIT 50";

            $stmt = $this->conn->prepare($sql);
            $stmt->bindValue(":search_term", '%' . $data['search_term'] . '%');
            $stmt->execute();
            $receipts = $stmt->fetchAll(PDO::FETCH_ASSOC);

            // Add calculated fields
            foreach ($receipts as &$receipt) {
                $receipt['has_returns'] = $receipt['returns_count'] > 0;
                $receipt['remaining_amount'] = $receipt['amount'] - $receipt['total_returned_amount'];
                $receipt['return_percentage'] = $receipt['amount'] > 0 ? 
                    round(($receipt['total_returned_amount'] / $receipt['amount']) * 100, 2) : 0;
            }

            echo json_encode([
                'status' => 'success',
                'message' => 'Receipt search completed successfully',
                'data' => [
                    'receipts' => $receipts,
                    'search_term' => $data['search_term'],
                    'results_count' => count($receipts)
                ]
            ]);
            
        } catch (PDOException $e) {
            echo json_encode([
                'status' => 'error',
                'message' => 'Database error: ' . $e->getMessage()
            ]);
        }
    }

    // Get receipts with returns only
    public function getReceiptsWithReturns($json = '{}') {
        try {
            $data = json_decode($json, true);
            
            $where_conditions = ['sr.return_id IS NOT NULL']; // Only receipts with returns
            $params = [];
            
            // Add filters
            if (!empty($data['start_date'])) {
                $where_conditions[] = "DATE(r.receipt_date) >= :start_date";
                $params[':start_date'] = $data['start_date'];
            }
            
            if (!empty($data['end_date'])) {
                $where_conditions[] = "DATE(r.receipt_date) <= :end_date";
                $params[':end_date'] = $data['end_date'];
            }

            // Filter by store locations only
            $where_conditions[] = "l.location_type = 'Store'";

            $where_clause = 'WHERE ' . implode(' AND ', $where_conditions);

            $sql = "SELECT 
                        r.receipt_id,
                        r.receipt_number,
                        r.receipt_date,
                        r.amount,
                        s.sale_code,
                        s.sale_date,
                        l.location_name,
                        l.location_type,
                        c.counter_name,
                        u.full_name as sold_by,
                        COUNT(DISTINCT sr.return_id) as returns_count,
                        SUM(sr.total_amount) as total_returned_amount,
                        MIN(sr.return_date) as first_return_date,
                        MAX(sr.return_date) as last_return_date
                    FROM receipts r
                    INNER JOIN sales s ON r.sale_id = s.sale_id
                    INNER JOIN locations l ON s.location_id = l.location_id
                    INNER JOIN counters c ON s.counter_id = c.counter_id
                    INNER JOIN users u ON s.user_id = u.user_id
                    INNER JOIN sales_returns sr ON r.receipt_id = sr.receipt_id
                    $where_clause
                    GROUP BY r.receipt_id
                    ORDER BY r.receipt_date DESC";

            $stmt = $this->conn->prepare($sql);
            
            foreach ($params as $key => $value) {
                $stmt->bindValue($key, $value);
            }
            
            $stmt->execute();
            $receipts = $stmt->fetchAll(PDO::FETCH_ASSOC);

            // Add calculated fields
            foreach ($receipts as &$receipt) {
                $receipt['remaining_amount'] = $receipt['amount'] - $receipt['total_returned_amount'];
                $receipt['return_percentage'] = $receipt['amount'] > 0 ? 
                    round(($receipt['total_returned_amount'] / $receipt['amount']) * 100, 2) : 0;
            }

            echo json_encode([
                'status' => 'success',
                'message' => 'Receipts with returns retrieved successfully',
                'data' => [
                    'receipts' => $receipts,
                    'total_count' => count($receipts)
                ]
            ]);
            
        } catch (PDOException $e) {
            echo json_encode([
                'status' => 'error',
                'message' => 'Database error: ' . $e->getMessage()
            ]);
        }
    }

    // Generate receipt number (utility function)
    public function generateReceiptNumber($json) {
        try {
            $data = json_decode($json, true);
            
            if(empty($data['location_id'])) {
                echo json_encode([
                    'status' => 'error',
                    'message' => 'Missing required field: location_id'
                ]);
                return;
            }

            // Get location prefix
            $location_sql = "SELECT location_name FROM locations WHERE location_id = :location_id";
            $location_stmt = $this->conn->prepare($location_sql);
            $location_stmt->bindValue(":location_id", $data['location_id']);
            $location_stmt->execute();
            $location = $location_stmt->fetch(PDO::FETCH_ASSOC);

            if (!$location) {
                echo json_encode([
                    'status' => 'error',
                    'message' => 'Location not found'
                ]);
                return;
            }

            // Generate prefix from location name (first 3 letters uppercase)
            $prefix = strtoupper(substr(preg_replace('/[^a-zA-Z]/', '', $location['location_name']), 0, 3));
            
            // Get the last receipt number for this location
            $last_receipt_sql = "SELECT r.receipt_number 
                                FROM receipts r
                                INNER JOIN sales s ON r.sale_id = s.sale_id
                                WHERE s.location_id = :location_id
                                ORDER BY r.receipt_date DESC 
                                LIMIT 1";
            
            $last_receipt_stmt = $this->conn->prepare($last_receipt_sql);
            $last_receipt_stmt->bindValue(":location_id", $data['location_id']);
            $last_receipt_stmt->execute();
            $last_receipt = $last_receipt_stmt->fetch(PDO::FETCH_ASSOC);

            $sequence = 1;
            if ($last_receipt) {
                // Extract sequence number from last receipt
                $last_number = $last_receipt['receipt_number'];
                if (preg_match('/' . $prefix . '(\d+)/', $last_number, $matches)) {
                    $sequence = intval($matches[1]) + 1;
                }
            }

            $receipt_number = $prefix . str_pad($sequence, 6, '0', STR_PAD_LEFT);

            echo json_encode([
                'status' => 'success',
                'message' => 'Receipt number generated successfully',
                'data' => [
                    'receipt_number' => $receipt_number,
                    'prefix' => $prefix,
                    'sequence' => $sequence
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

$receiptsAPI = new ReceiptsAPI();

// Handle operations
switch($operation) {
    case "getReceiptByNumber":
        $receiptsAPI->getReceiptByNumber($json);
        break;
        
    case "getAllReceipts":
        $receiptsAPI->getAllReceipts($json);
        break;

    case "searchReceiptsByNumber":
        $receiptsAPI->searchReceiptsByNumber($json);
        break;

    case "getReceiptsWithReturns":
        $receiptsAPI->getReceiptsWithReturns($json);
        break;

    case "generateReceiptNumber":
        $receiptsAPI->generateReceiptNumber($json);
        break;
        
    default:
        echo json_encode([
            'status' => 'error',
            'message' => 'Invalid operation. Available operations: getReceiptByNumber, getAllReceipts, searchReceiptsByNumber, getReceiptsWithReturns, generateReceiptNumber'
        ]);
}
?>