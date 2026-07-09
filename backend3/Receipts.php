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

            // Get receipt and original sale details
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
                        st.store_name,
                        c.counter_name,
                        u.full_name as sold_by,
                        uc.full_name as receipt_created_by
                    FROM receipts r
                    INNER JOIN sales s ON r.sale_id = s.sale_id
                    INNER JOIN store st ON s.store_id = st.store_id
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

            echo json_encode([
                'status' => 'success',
                'message' => 'Receipt information retrieved successfully',
                'data' => [
                    'receipt_info' => $receipt_info,
                    'original_items' => $original_items,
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
    public function getAllReceipts($json) {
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
            
            if (!empty($data['store_id'])) {
                $where_conditions[] = "s.store_id = :store_id";
                $params[':store_id'] = $data['store_id'];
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
                        st.store_name,
                        c.counter_name,
                        u.full_name as sold_by,
                        uc.full_name as receipt_created_by,
                        -- Check if there are any returns for this receipt
                        (SELECT COUNT(*) FROM sales_returns sr WHERE sr.receipt_id = r.receipt_id) as returns_count,
                        (SELECT COALESCE(SUM(sr.total_amount), 0) FROM sales_returns sr WHERE sr.receipt_id = r.receipt_id) as total_returned_amount
                    FROM receipts r
                    INNER JOIN sales s ON r.sale_id = s.sale_id
                    INNER JOIN store st ON s.store_id = st.store_id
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
                        st.store_name,
                        c.counter_name,
                        u.full_name as sold_by,
                        -- Check if there are any returns for this receipt
                        (SELECT COUNT(*) FROM sales_returns sr WHERE sr.receipt_id = r.receipt_id) as returns_count,
                        (SELECT COALESCE(SUM(sr.total_amount), 0) FROM sales_returns sr WHERE sr.receipt_id = r.receipt_id) as total_returned_amount
                    FROM receipts r
                    INNER JOIN sales s ON r.sale_id = s.sale_id
                    INNER JOIN store st ON s.store_id = st.store_id
                    INNER JOIN counters c ON s.counter_id = c.counter_id
                    INNER JOIN users u ON s.user_id = u.user_id
                    WHERE r.receipt_number LIKE :search_term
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
    public function getReceiptsWithReturns($json) {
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

            $where_clause = 'WHERE ' . implode(' AND ', $where_conditions);

            $sql = "SELECT 
                        r.receipt_id,
                        r.receipt_number,
                        r.receipt_date,
                        r.amount,
                        s.sale_code,
                        s.sale_date,
                        st.store_name,
                        c.counter_name,
                        u.full_name as sold_by,
                        COUNT(DISTINCT sr.return_id) as returns_count,
                        SUM(sr.total_amount) as total_returned_amount,
                        MIN(sr.return_date) as first_return_date,
                        MAX(sr.return_date) as last_return_date
                    FROM receipts r
                    INNER JOIN sales s ON r.sale_id = s.sale_id
                    INNER JOIN store st ON s.store_id = st.store_id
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
        
    default:
        echo json_encode([
            'status' => 'error',
            'message' => 'Invalid operation. Available operations.'
        ]);
}
?>