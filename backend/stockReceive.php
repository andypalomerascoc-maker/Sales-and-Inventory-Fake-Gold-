<?php
header('Content-Type: application/json');
header("Access-Control-Allow-Origin: *");
header("Access-Control-Allow-Methods: GET, POST, OPTIONS");
header("Access-Control-Allow-Headers: Content-Type, Authorization");

class StockReceiveDetails {
    private function generateUuid() {
        return sprintf('%04x%04x-%04x-%04x-%04x-%04x%04x%04x',
            mt_rand(0, 0xffff), mt_rand(0, 0xffff),
            mt_rand(0, 0xffff),
            mt_rand(0, 0x0fff) | 0x4000,
            mt_rand(0, 0x3fff) | 0x8000,
            mt_rand(0, 0xffff), mt_rand(0, 0xffff), mt_rand(0, 0xffff)
        );
    }

    // Get all stock receive details with optional filters
    function getAllStockReceives($json) {
        include "connection-pdo.php";
        
        try {
            $data = json_decode($json, true);
            $page = isset($data['page']) ? max(1, (int)$data['page']) : 1;
            $limit = isset($data['limit']) ? max(1, (int)$data['limit']) : 50;
            $offset = ($page - 1) * $limit;
            
            $whereConditions = [];
            $params = [];
            
            //Add filters if provided
            if (!empty($data['location_id'])) {
                $whereConditions[] = "sr.location_id = :location_id";
                $params[':location_id'] = $data['location_id'];
            }
            
            if (!empty($data['supplier_id'])) {
                $whereConditions[] = "sr.supplier_id = :supplier_id";
                $params[':supplier_id'] = $data['supplier_id'];
            }
            
            if (!empty($data['start_date'])) {
                $whereConditions[] = "sr.receive_date >= :start_date";
                $params[':start_date'] = $data['start_date'];
            }
            
            if (!empty($data['end_date'])) {
                $whereConditions[] = "sr.receive_date <= :end_date";
                $params[':end_date'] = $data['end_date'];
            }
            
            if (!empty($data['supplier_receipt'])) {
                $whereConditions[] = "sr.supplier_receipt LIKE :supplier_receipt";
                $params[':supplier_receipt'] = '%' . $data['supplier_receipt'] . '%';
            }
            
            // Build WHERE clause
            $whereClause = "";
            if (!empty($whereConditions)) {
                $whereClause = "WHERE " . implode(" AND ", $whereConditions);
            }
            
            // Get total count for pagination
            $countSql = "SELECT COUNT(*) as total FROM stock_receive sr $whereClause";
            $countStmt = $conn->prepare($countSql);
            foreach ($params as $key => $value) {
                $countStmt->bindValue($key, $value);
            }
            $countStmt->execute();
            $totalResult = $countStmt->fetch(PDO::FETCH_ASSOC);
            $totalRecords = $totalResult['total'];
            
            // Get the data
            $sql = "SELECT 
                    sr.receive_id,
                    sr.supplier_receipt,
                    sr.order_id,
                    sr.receive_date,
                    sr.supplier_id,
                    s.supplier_name,
                    sr.location_id,
                    l.location_name,
                    l.location_type,
                    sr.received_by,
                    u.full_name as received_by_name,
                    sr.total_amount,
                    sr.created_at,
                    sr.updated_at,
                    (SELECT COUNT(*) FROM stock_receive_items sri WHERE sri.receive_id = sr.receive_id) as item_count
                FROM stock_receive sr
                LEFT JOIN suppliers s ON sr.supplier_id = s.supplier_id
                LEFT JOIN locations l ON sr.location_id = l.location_id
                LEFT JOIN users u ON sr.received_by = u.user_id
                $whereClause
                ORDER BY sr.receive_date DESC, sr.created_at DESC
                LIMIT :limit OFFSET :offset";
            
            $stmt = $conn->prepare($sql);
            
            // Bind parameters
            foreach ($params as $key => $value) {
                $stmt->bindValue($key, $value);
            }
            $stmt->bindValue(':limit', $limit, PDO::PARAM_INT);
            $stmt->bindValue(':offset', $offset, PDO::PARAM_INT);
            
            $stmt->execute();
            $receives = $stmt->fetchAll(PDO::FETCH_ASSOC);
            
            echo json_encode([
                'status' => 'success',
                'message' => 'Stock receive records retrieved successfully',
                'data' => $receives,
                'pagination' => [
                    'page' => $page,
                    'limit' => $limit,
                    'total_records' => $totalRecords,
                    'total_pages' => ceil($totalRecords / $limit)
                ]
            ]);
        } catch (PDOException $e) {
            echo json_encode([
                'status' => 'error',
                'message' => 'Database error: ' . $e->getMessage()
            ]);
        }
    }

    // Get details of a specific stock receive
    function getStockReceiveDetails($json) {
        include "connection-pdo.php";
        
        try {
            $data = json_decode($json, true);
            
            if(empty($data['receive_id'])) {
                echo json_encode([
                    'status' => 'error',
                    'message' => 'Missing required field: receive_id'
                ]);
                return;
            }
            
            $receiveId = $data['receive_id'];
            
            // Get the main receive information
            $sql = "SELECT 
                    sr.receive_id,
                    sr.supplier_receipt,
                    sr.order_id,
                    po.order_date,
                    sr.receive_date,
                    sr.supplier_id,
                    s.supplier_name,
                    s.contact_person,
                    s.phone as supplier_phone,
                    s.email as supplier_email,
                    sr.location_id,
                    l.location_name,
                    l.location_type,
                    l.address as location_address,
                    sr.received_by,
                    u.full_name as received_by_name,
                    sr.total_amount,
                    sr.created_at,
                    sr.updated_at
                FROM stock_receive sr
                LEFT JOIN suppliers s ON sr.supplier_id = s.supplier_id
                LEFT JOIN locations l ON sr.location_id = l.location_id
                LEFT JOIN users u ON sr.received_by = u.user_id
                LEFT JOIN purchase_orders po ON sr.order_id = po.order_id
                WHERE sr.receive_id = :receive_id";
            
            $stmt = $conn->prepare($sql);
            $stmt->bindValue(':receive_id', $receiveId);
            $stmt->execute();
            $receive = $stmt->fetch(PDO::FETCH_ASSOC);
            
            if(!$receive) {
                echo json_encode([
                    'status' => 'error',
                    'message' => 'Stock receive record not found'
                ]);
                return;
            }
            
            // Get the items for this receive
            $itemsSql = "SELECT 
                    sri.receive_item_id,
                    sri.product_id,
                    p.product_name,
                    p.barcode,
                    b.brand_name,
                    u.unit_name,
                    sri.quantity_receive,
                    sri.unit_cost,
                    (sri.quantity_receive * sri.unit_cost) as total_cost,
                    sri.created_at
                FROM stock_receive_items sri
                LEFT JOIN products p ON sri.product_id = p.product_id
                LEFT JOIN brands b ON p.brand_id = b.brand_id
                LEFT JOIN units u ON p.unit_id = u.unit_id
                WHERE sri.receive_id = :receive_id
                ORDER BY p.product_name";
            
            $itemsStmt = $conn->prepare($itemsSql);
            $itemsStmt->bindValue(':receive_id', $receiveId);
            $itemsStmt->execute();
            $items = $itemsStmt->fetchAll(PDO::FETCH_ASSOC);
            
            // Add the items to the response
            $receive['items'] = $items;
            $receive['item_count'] = count($items);
            
            echo json_encode([
                'status' => 'success',
                'message' => 'Stock receive details retrieved successfully',
                'data' => $receive
            ]);
        } catch (PDOException $e) {
            echo json_encode([
                'status' => 'error',
                'message' => 'Database error: ' . $e->getMessage()
            ]);
        }
    }

    // Get stock receive items by product
    function getStockReceiveByProduct($json) {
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
            $page = isset($data['page']) ? max(1, (int)$data['page']) : 1;
            $limit = isset($data['limit']) ? max(1, (int)$data['limit']) : 50;
            $offset = ($page - 1) * $limit;
            
            // Get total count for pagination
            $countSql = "SELECT COUNT(*) as total 
                        FROM stock_receive_items sri
                        WHERE sri.product_id = :product_id";
            $countStmt = $conn->prepare($countSql);
            $countStmt->bindValue(':product_id', $productId);
            $countStmt->execute();
            $totalResult = $countStmt->fetch(PDO::FETCH_ASSOC);
            $totalRecords = $totalResult['total'];
            
            // Get the data
            $sql = "SELECT 
                    sri.receive_item_id,
                    sri.receive_id,
                    sr.supplier_receipt,
                    sr.receive_date,
                    sr.supplier_id,
                    s.supplier_name,
                    sr.location_id,
                    l.location_name,
                    sri.quantity_receive,
                    sri.unit_cost,
                    (sri.quantity_receive * sri.unit_cost) as total_cost,
                    sri.created_at
                FROM stock_receive_items sri
                LEFT JOIN stock_receive sr ON sri.receive_id = sr.receive_id
                LEFT JOIN suppliers s ON sr.supplier_id = s.supplier_id
                LEFT JOIN locations l ON sr.location_id = l.location_id
                WHERE sri.product_id = :product_id
                ORDER BY sr.receive_date DESC, sri.created_at DESC
                LIMIT :limit OFFSET :offset";
            
            $stmt = $conn->prepare($sql);
            $stmt->bindValue(':product_id', $productId);
            $stmt->bindValue(':limit', $limit, PDO::PARAM_INT);
            $stmt->bindValue(':offset', $offset, PDO::PARAM_INT);
            $stmt->execute();
            $receives = $stmt->fetchAll(PDO::FETCH_ASSOC);
            
            // Get product details
            $productSql = "SELECT p.*, b.brand_name, u.unit_name, c.category_name
                         FROM products p
                         LEFT JOIN brands b ON p.brand_id = b.brand_id
                         LEFT JOIN units u ON p.unit_id = u.unit_id
                         LEFT JOIN categories c ON p.category_id = c.category_id
                         WHERE p.product_id = :product_id";
            $productStmt = $conn->prepare($productSql);
            $productStmt->bindValue(':product_id', $productId);
            $productStmt->execute();
            $product = $productStmt->fetch(PDO::FETCH_ASSOC);
            
            echo json_encode([
                'status' => 'success',
                'message' => 'Stock receive records by product retrieved successfully',
                'data' => [
                    'product' => $product,
                    'receives' => $receives
                ],
                'pagination' => [
                    'page' => $page,
                    'limit' => $limit,
                    'total_records' => $totalRecords,
                    'total_pages' => ceil($totalRecords / $limit)
                ]
            ]);
        } catch (PDOException $e) {
            echo json_encode([
                'status' => 'error',
                'message' => 'Database error: ' . $e->getMessage()
            ]);
        }
    }

    // Get recent stock receives for dashboard
    function getRecentStockReceives($json) {
        include "connection-pdo.php";
        
        try {
            $data = json_decode($json, true);
            $limit = isset($data['limit']) ? max(1, (int)$data['limit']) : 10;
            
            $sql = "SELECT 
                    sr.receive_id,
                    sr.supplier_receipt,
                    sr.receive_date,
                    s.supplier_name,
                    l.location_name,
                    sr.total_amount,
                    (SELECT COUNT(*) FROM stock_receive_items sri WHERE sri.receive_id = sr.receive_id) as item_count,
                    sr.created_at
                FROM stock_receive sr
                LEFT JOIN suppliers s ON sr.supplier_id = s.supplier_id
                LEFT JOIN locations l ON sr.location_id = l.location_id
                ORDER BY sr.receive_date DESC, sr.created_at DESC
                LIMIT :limit";
            
            $stmt = $conn->prepare($sql);
            $stmt->bindValue(':limit', $limit, PDO::PARAM_INT);
            $stmt->execute();
            $receives = $stmt->fetchAll(PDO::FETCH_ASSOC);
            
            echo json_encode([
                'status' => 'success',
                'message' => 'Recent stock receive records retrieved successfully',
                'data' => $receives
            ]);
        } catch (PDOException $e) {
            echo json_encode([
                'status' => 'error',
                'message' => 'Database error: ' . $e->getMessage()
            ]);
        }
    }

    // Get stock receive summary by date range
    function getStockReceiveSummary($json) {
        include "connection-pdo.php";
        
        try {
            $data = json_decode($json, true);
            
            $startDate = isset($data['start_date']) ? $data['start_date'] : date('Y-m-01');
            $endDate = isset($data['end_date']) ? $data['end_date'] : date('Y-m-t');
            
            $whereConditions = ["sr.receive_date BETWEEN :start_date AND :end_date"];
            $params = [
                ':start_date' => $startDate,
                ':end_date' => $endDate
            ];
            
            // Add location filter if provided
            if (!empty($data['location_id'])) {
                $whereConditions[] = "sr.location_id = :location_id";
                $params[':location_id'] = $data['location_id'];
            }
            
            $whereClause = "WHERE " . implode(" AND ", $whereConditions);
            
            // Get summary by supplier
            $supplierSummarySql = "SELECT 
                    sr.supplier_id,
                    s.supplier_name,
                    COUNT(DISTINCT sr.receive_id) as receive_count,
                    SUM(sri.quantity_receive) as total_quantity,
                    SUM(sri.quantity_receive * sri.unit_cost) as total_amount
                FROM stock_receive sr
                LEFT JOIN suppliers s ON sr.supplier_id = s.supplier_id
                LEFT JOIN stock_receive_items sri ON sr.receive_id = sri.receive_id
                $whereClause
                GROUP BY sr.supplier_id, s.supplier_name
                ORDER BY total_amount DESC";
            
            $supplierStmt = $conn->prepare($supplierSummarySql);
            foreach ($params as $key => $value) {
                $supplierStmt->bindValue($key, $value);
            }
            $supplierStmt->execute();
            $supplierSummary = $supplierStmt->fetchAll(PDO::FETCH_ASSOC);
            
            // Get summary by product
            $productSummarySql = "SELECT 
                    sri.product_id,
                    p.product_name,
                    p.barcode,
                    b.brand_name,
                    u.unit_name,
                    SUM(sri.quantity_receive) as total_quantity,
                    SUM(sri.quantity_receive * sri.unit_cost) as total_amount,
                    AVG(sri.unit_cost) as avg_unit_cost
                FROM stock_receive_items sri
                LEFT JOIN stock_receive sr ON sri.receive_id = sr.receive_id
                LEFT JOIN products p ON sri.product_id = p.product_id
                LEFT JOIN brands b ON p.brand_id = b.brand_id
                LEFT JOIN units u ON p.unit_id = u.unit_id
                $whereClause
                GROUP BY sri.product_id, p.product_name, p.barcode, b.brand_name, u.unit_name
                ORDER BY total_quantity DESC
                LIMIT 20";
            
            $productStmt = $conn->prepare($productSummarySql);
            foreach ($params as $key => $value) {
                $productStmt->bindValue($key, $value);
            }
            $productStmt->execute();
            $productSummary = $productStmt->fetchAll(PDO::FETCH_ASSOC);
            
            // Get overall totals
            $totalsSql = "SELECT 
                    COUNT(DISTINCT sr.receive_id) as total_receives,
                    COUNT(DISTINCT sr.supplier_id) as total_suppliers,
                    SUM(sri.quantity_receive) as total_quantity,
                    SUM(sri.quantity_receive * sri.unit_cost) as total_amount
                FROM stock_receive sr
                LEFT JOIN stock_receive_items sri ON sr.receive_id = sri.receive_id
                $whereClause";
            
            $totalsStmt = $conn->prepare($totalsSql);
            foreach ($params as $key => $value) {
                $totalsStmt->bindValue($key, $value);
            }
            $totalsStmt->execute();
            $totals = $totalsStmt->fetch(PDO::FETCH_ASSOC);
            
            echo json_encode([
                'status' => 'success',
                'message' => 'Stock receive summary retrieved successfully',
                'data' => [
                    'date_range' => [
                        'start_date' => $startDate,
                        'end_date' => $endDate
                    ],
                    'totals' => $totals,
                    'by_supplier' => $supplierSummary,
                    'by_product' => $productSummary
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

$stockReceiveDetails = new StockReceiveDetails();

switch($operation) {
    case "getAllStockReceives":
        $stockReceiveDetails->getAllStockReceives($json);
        break;
    case "getStockReceiveDetails":
        $stockReceiveDetails->getStockReceiveDetails($json);
        break;
    case "getStockReceiveByProduct":
        $stockReceiveDetails->getStockReceiveByProduct($json);
        break;
    case "getRecentStockReceives":
        $stockReceiveDetails->getRecentStockReceives($json);
        break;
    case "getStockReceiveSummary":
        $stockReceiveDetails->getStockReceiveSummary($json);
        break;
    default:
        echo json_encode([
            'status' => 'error',
            'message' => 'Invalid operation'
        ]);
}
?>