<?php
header('Content-Type: application/json');
header("Access-Control-Allow-Origin: *");
header("Access-Control-Allow-Methods: GET, POST, OPTIONS");
header("Access-Control-Allow-Headers: Content-Type, Authorization");

class StockTransferDetails {
    private function generateUuid() {
        return sprintf('%04x%04x-%04x-%04x-%04x-%04x%04x%04x',
            mt_rand(0, 0xffff), mt_rand(0, 0xffff),
            mt_rand(0, 0xffff),
            mt_rand(0, 0x0fff) | 0x4000,
            mt_rand(0, 0x3fff) | 0x8000,
            mt_rand(0, 0xffff), mt_rand(0, 0xffff), mt_rand(0, 0xffff)
        );
    }

    // Get all stock transfers with optional filters
    function getAllStockTransfers($json) {
        include "connection-pdo.php";
        
        try {
            $data = json_decode($json, true);
            $page = isset($data['page']) ? max(1, (int)$data['page']) : 1;
            $limit = isset($data['limit']) ? max(1, (int)$data['limit']) : 50;
            $offset = ($page - 1) * $limit;
            
            $whereConditions = [];
            $params = [];
            
            // Add filters if provided
            if (!empty($data['from_location_id'])) {
                $whereConditions[] = "st.from_location_id = :from_location_id";
                $params[':from_location_id'] = $data['from_location_id'];
            }
            
            if (!empty($data['to_location_id'])) {
                $whereConditions[] = "st.to_location_id = :to_location_id";
                $params[':to_location_id'] = $data['to_location_id'];
            }
            
            if (!empty($data['start_date'])) {
                $whereConditions[] = "DATE(st.created_at) >= :start_date";
                $params[':start_date'] = $data['start_date'];
            }
            
            if (!empty($data['end_date'])) {
                $whereConditions[] = "DATE(st.created_at) <= :end_date";
                $params[':end_date'] = $data['end_date'];
            }
            
            // Build WHERE clause
            $whereClause = "";
            if (!empty($whereConditions)) {
                $whereClause = "WHERE " . implode(" AND ", $whereConditions);
            }
            
            // Get total count for pagination
            $countSql = "SELECT COUNT(*) as total FROM stock_transfer st $whereClause";
            $countStmt = $conn->prepare($countSql);
            foreach ($params as $key => $value) {
                $countStmt->bindValue($key, $value);
            }
            $countStmt->execute();
            $totalResult = $countStmt->fetch(PDO::FETCH_ASSOC);
            $totalRecords = $totalResult['total'];
            
            // Get the data
            $sql = "SELECT 
                    st.transfer_id,
                    st.from_location_id,
                    fl.location_name as from_location_name,
                    fl.location_type as from_location_type,
                    st.to_location_id,
                    tl.location_name as to_location_name,
                    tl.location_type as to_location_type,
                    st.created_at,
                    st.updated_at,
                    (SELECT COUNT(*) FROM stock_transfer_items sti WHERE sti.transfer_id = st.transfer_id) as item_count,
                    (SELECT SUM(total_price) FROM stock_transfer_items sti WHERE sti.transfer_id = st.transfer_id) as total_amount
                FROM stock_transfer st
                LEFT JOIN locations fl ON st.from_location_id = fl.location_id
                LEFT JOIN locations tl ON st.to_location_id = tl.location_id
                $whereClause
                ORDER BY st.created_at DESC
                LIMIT :limit OFFSET :offset";
            
            $stmt = $conn->prepare($sql);
            
            // Bind parameters
            foreach ($params as $key => $value) {
                $stmt->bindValue($key, $value);
            }
            $stmt->bindValue(':limit', $limit, PDO::PARAM_INT);
            $stmt->bindValue(':offset', $offset, PDO::PARAM_INT);
            
            $stmt->execute();
            $transfers = $stmt->fetchAll(PDO::FETCH_ASSOC);
            
            echo json_encode([
                'status' => 'success',
                'message' => 'Stock transfer records retrieved successfully',
                'data' => $transfers,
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

    // Get details of a specific stock transfer
    function getStockTransferDetails($json) {
        include "connection-pdo.php";
        
        try {
            $data = json_decode($json, true);
            
            if(empty($data['transfer_id'])) {
                echo json_encode([
                    'status' => 'error',
                    'message' => 'Missing required field: transfer_id'
                ]);
                return;
            }
            
            $transferId = $data['transfer_id'];
            
            // Get the main transfer information
            $sql = "SELECT 
                    st.transfer_id,
                    st.from_location_id,
                    fl.location_name as from_location_name,
                    fl.location_type as from_location_type,
                    fl.address as from_location_address,
                    st.to_location_id,
                    tl.location_name as to_location_name,
                    tl.location_type as to_location_type,
                    tl.address as to_location_address,
                    st.created_at,
                    st.updated_at
                FROM stock_transfer st
                LEFT JOIN locations fl ON st.from_location_id = fl.location_id
                LEFT JOIN locations tl ON st.to_location_id = tl.location_id
                WHERE st.transfer_id = :transfer_id";
            
            $stmt = $conn->prepare($sql);
            $stmt->bindValue(':transfer_id', $transferId);
            $stmt->execute();
            $transfer = $stmt->fetch(PDO::FETCH_ASSOC);
            
            if(!$transfer) {
                echo json_encode([
                    'status' => 'error',
                    'message' => 'Stock transfer record not found'
                ]);
                return;
            }
            
            // Get the items for this transfer
            $itemsSql = "SELECT 
                    sti.transfer_item_id,
                    sti.product_id,
                    p.product_name,
                    p.barcode,
                    b.brand_name,
                    u.unit_name,
                    sti.transfer_quantity,
                    sti.unit_price,
                    sti.total_price,
                    (SELECT stock_quantity FROM location_stock ls WHERE ls.location_id = st.from_location_id AND ls.product_id = sti.product_id) as from_location_stock,
                    (SELECT stock_quantity FROM location_stock ls WHERE ls.location_id = st.to_location_id AND ls.product_id = sti.product_id) as to_location_stock
                FROM stock_transfer_items sti
                LEFT JOIN products p ON sti.product_id = p.product_id
                LEFT JOIN brands b ON p.brand_id = b.brand_id
                LEFT JOIN units u ON p.unit_id = u.unit_id
                LEFT JOIN stock_transfer st ON sti.transfer_id = st.transfer_id
                WHERE sti.transfer_id = :transfer_id
                ORDER BY p.product_name";
            
            $itemsStmt = $conn->prepare($itemsSql);
            $itemsStmt->bindValue(':transfer_id', $transferId);
            $itemsStmt->execute();
            $items = $itemsStmt->fetchAll(PDO::FETCH_ASSOC);
            
            // Calculate totals
            $totalAmount = 0;
            $totalItems = 0;
            foreach ($items as $item) {
                $totalAmount += $item['total_price'];
                $totalItems += $item['transfer_quantity'];
            }
            
            // Add the items to the response
            $transfer['items'] = $items;
            $transfer['item_count'] = count($items);
            $transfer['total_items'] = $totalItems;
            $transfer['total_amount'] = $totalAmount;
            
            echo json_encode([
                'status' => 'success',
                'message' => 'Stock transfer details retrieved successfully',
                'data' => $transfer
            ]);
        } catch (PDOException $e) {
            echo json_encode([
                'status' => 'error',
                'message' => 'Database error: ' . $e->getMessage()
            ]);
        }
    }

    // Get recent stock transfers for dashboard
    function getRecentStockTransfers($json) {
        include "connection-pdo.php";
        
        try {
            $data = json_decode($json, true);
            $limit = isset($data['limit']) ? max(1, (int)$data['limit']) : 10;
            
            $sql = "SELECT 
                    st.transfer_id,
                    fl.location_name as from_location_name,
                    tl.location_name as to_location_name,
                    st.created_at,
                    (SELECT COUNT(*) FROM stock_transfer_items sti WHERE sti.transfer_id = st.transfer_id) as item_count,
                    (SELECT SUM(total_price) FROM stock_transfer_items sti WHERE sti.transfer_id = st.transfer_id) as total_amount
                FROM stock_transfer st
                LEFT JOIN locations fl ON st.from_location_id = fl.location_id
                LEFT JOIN locations tl ON st.to_location_id = tl.location_id
                ORDER BY st.created_at DESC
                LIMIT :limit";
            
            $stmt = $conn->prepare($sql);
            $stmt->bindValue(':limit', $limit, PDO::PARAM_INT);
            $stmt->execute();
            $transfers = $stmt->fetchAll(PDO::FETCH_ASSOC);
            
            echo json_encode([
                'status' => 'success',
                'message' => 'Recent stock transfer records retrieved successfully',
                'data' => $transfers
            ]);
        } catch (PDOException $e) {
            echo json_encode([
                'status' => 'error',
                'message' => 'Database error: ' . $e->getMessage()
            ]);
        }
    }

    // Get stock transfer summary by date range
    function getStockTransferSummary($json) {
        include "connection-pdo.php";
        
        try {
            $data = json_decode($json, true);
            
            $startDate = isset($data['start_date']) ? $data['start_date'] : date('Y-m-01');
            $endDate = isset($data['end_date']) ? $data['end_date'] : date('Y-m-t');
            
            $whereConditions = ["DATE(st.created_at) BETWEEN :start_date AND :end_date"];
            $params = [
                ':start_date' => $startDate,
                ':end_date' => $endDate
            ];
            
            // Add location filter if provided
            if (!empty($data['location_id'])) {
                $whereConditions[] = "(st.from_location_id = :location_id OR st.to_location_id = :location_id)";
                $params[':location_id'] = $data['location_id'];
            }
            
            $whereClause = "WHERE " . implode(" AND ", $whereConditions);
            
            // Get summary by location
            $locationSummarySql = "SELECT 
                    l.location_id,
                    l.location_name,
                    l.location_type,
                    COUNT(DISTINCT st.transfer_id) as transfer_count,
                    SUM(sti.transfer_quantity) as total_quantity,
                    SUM(sti.total_price) as total_amount
                FROM stock_transfer st
                LEFT JOIN stock_transfer_items sti ON st.transfer_id = sti.transfer_id
                LEFT JOIN locations l ON st.from_location_id = l.location_id
                $whereClause
                GROUP BY l.location_id, l.location_name, l.location_type
                ORDER BY total_amount DESC";
            
            $locationStmt = $conn->prepare($locationSummarySql);
            foreach ($params as $key => $value) {
                $locationStmt->bindValue($key, $value);
            }
            $locationStmt->execute();
            $locationSummary = $locationStmt->fetchAll(PDO::FETCH_ASSOC);
            
            // Get summary by product
            $productSummarySql = "SELECT 
                    sti.product_id,
                    p.product_name,
                    p.barcode,
                    b.brand_name,
                    u.unit_name,
                    SUM(sti.transfer_quantity) as total_quantity,
                    SUM(sti.total_price) as total_amount,
                    AVG(sti.unit_price) as avg_unit_price
                FROM stock_transfer_items sti
                LEFT JOIN stock_transfer st ON sti.transfer_id = st.transfer_id
                LEFT JOIN products p ON sti.product_id = p.product_id
                LEFT JOIN brands b ON p.brand_id = b.brand_id
                LEFT JOIN units u ON p.unit_id = u.unit_id
                $whereClause
                GROUP BY sti.product_id, p.product_name, p.barcode, b.brand_name, u.unit_name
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
                    COUNT(DISTINCT st.transfer_id) as total_transfers,
                    COUNT(DISTINCT st.from_location_id) as total_from_locations,
                    COUNT(DISTINCT st.to_location_id) as total_to_locations,
                    SUM(sti.transfer_quantity) as total_quantity,
                    SUM(sti.total_price) as total_amount
                FROM stock_transfer st
                LEFT JOIN stock_transfer_items sti ON st.transfer_id = sti.transfer_id
                $whereClause";
            
            $totalsStmt = $conn->prepare($totalsSql);
            foreach ($params as $key => $value) {
                $totalsStmt->bindValue($key, $value);
            }
            $totalsStmt->execute();
            $totals = $totalsStmt->fetch(PDO::FETCH_ASSOC);
            
            echo json_encode([
                'status' => 'success',
                'message' => 'Stock transfer summary retrieved successfully',
                'data' => [
                    'date_range' => [
                        'start_date' => $startDate,
                        'end_date' => $endDate
                    ],
                    'totals' => $totals,
                    'by_location' => $locationSummary,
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

$stockTransferDetails = new StockTransferDetails();

switch($operation) {
    case "getAllStockTransfers":
        $stockTransferDetails->getAllStockTransfers($json);
        break;
    case "getStockTransferDetails":
        $stockTransferDetails->getStockTransferDetails($json);
        break;
    case "getRecentStockTransfers":
        $stockTransferDetails->getRecentStockTransfers($json);
        break;
    case "getStockTransferSummary":
        $stockTransferDetails->getStockTransferSummary($json);
        break;
    default:
        echo json_encode([
            'status' => 'error',
            'message' => 'Invalid operation'
        ]);
}
?>