<?php
// Sales.php
header("Access-Control-Allow-Origin: *");
header("Access-Control-Allow-Methods: POST, GET, PUT, DELETE, OPTIONS");
header("Access-Control-Allow-Headers: Content-Type, Authorization");
header("Content-Type: application/json");

// Handle OPTIONS request for CORS preflight
if ($_SERVER['REQUEST_METHOD'] == 'OPTIONS') {
  http_response_code(200);
  exit();
}

class Sales {
    // Get all sales (simple - no filters)
    function getAllSales() {
        include "connection-pdo.php";
        
        try {
            $sql = "SELECT 
                        s.sale_id,
                        s.sale_code,
                        s.location_id,
                        s.sale_date,
                        s.counter_id,
                        s.user_id,
                        s.total_items,
                        s.subtotal,
                        s.total_amount,
                        s.created_at,
                        s.updated_at,
                        
                        -- Location information (Store type only)
                        l.location_name as store_name,
                        l.address as store_address,
                        
                        -- User information
                        u.full_name as cashier_name,
                        u.email as cashier_email,
                        
                        -- Counter information
                        c.counter_name,
                        
                        -- Receipt information
                        r.receipt_id,
                        r.receipt_number,
                        r.receipt_date
                        
                    FROM sales s
                    INNER JOIN locations l ON s.location_id = l.location_id AND l.location_type = 'Store'
                    INNER JOIN users u ON s.user_id = u.user_id
                    INNER JOIN counters c ON s.counter_id = c.counter_id
                    LEFT JOIN receipts r ON s.sale_id = r.sale_id
                    ORDER BY s.sale_date DESC, s.created_at DESC
                    LIMIT 100";

            $stmt = $conn->prepare($sql);
            $stmt->execute();
            $sales = $stmt->fetchAll(PDO::FETCH_ASSOC);

            // Calculate summary
            $totalSales = array_sum(array_column($sales, 'total_amount'));
            $totalTransactions = count($sales);
            $totalItems = array_sum(array_column($sales, 'total_items'));

            echo json_encode([
                'status' => 'success',
                'message' => 'All sales retrieved successfully',
                'data' => [
                    'sales' => $sales,
                    'summary' => [
                        'total_transactions' => $totalTransactions,
                        'total_sales_amount' => $totalSales,
                        'total_items_sold' => $totalItems,
                        'avg_transaction_value' => $totalTransactions > 0 ? $totalSales / $totalTransactions : 0
                    ]
                ]
            ]);
            
        } catch (PDOException $e) {
            echo json_encode([
                'status' => 'error',
                'message' => 'Database error: ' . $e->getMessage()
            ]);
        }
    }

    // Get sales with filters
    function getSalesWithFilters($json) {
        include "connection-pdo.php";
        
        try {
            $data = json_decode($json, true);
            
            // Extract filter parameters
            $locationId = $data['location_id'] ?? null;
            $userId = $data['user_id'] ?? null;
            $counterId = $data['counter_id'] ?? null;
            $dateFrom = $data['date_from'] ?? null;
            $dateTo = $data['date_to'] ?? null;
            $limit = $data['limit'] ?? 50;
            $offset = $data['offset'] ?? 0;
            
            // Build WHERE clause
            $whereConditions = ["l.location_type = 'Store'"];
            $params = [];
            
            if ($locationId) {
                $whereConditions[] = "s.location_id = :locationId";
                $params[':locationId'] = $locationId;
            }
            
            if ($userId) {
                $whereConditions[] = "s.user_id = :userId";
                $params[':userId'] = $userId;
            }
            
            if ($counterId) {
                $whereConditions[] = "s.counter_id = :counterId";
                $params[':counterId'] = $counterId;
            }
            
            if ($dateFrom) {
                $whereConditions[] = "DATE(s.sale_date) >= :dateFrom";
                $params[':dateFrom'] = $dateFrom;
            }
            
            if ($dateTo) {
                $whereConditions[] = "DATE(s.sale_date) <= :dateTo";
                $params[':dateTo'] = $dateTo;
            }
            
            $whereClause = !empty($whereConditions) ? 'WHERE ' . implode(' AND ', $whereConditions) : '';
            
            $sql = "SELECT 
                        s.sale_id,
                        s.sale_code,
                        s.location_id,
                        s.sale_date,
                        s.counter_id,
                        s.user_id,
                        s.total_items,
                        s.subtotal,
                        s.total_amount,
                        s.created_at,
                        s.updated_at,
                        
                        -- Location information (Store type only)
                        l.location_name as store_name,
                        l.address as store_address,
                        
                        -- User information
                        u.full_name as cashier_name,
                        u.email as cashier_email,
                        
                        -- Counter information
                        c.counter_name,
                        
                        -- Receipt information
                        r.receipt_id,
                        r.receipt_number,
                        r.receipt_date
                        
                    FROM sales s
                    INNER JOIN locations l ON s.location_id = l.location_id
                    INNER JOIN users u ON s.user_id = u.user_id
                    INNER JOIN counters c ON s.counter_id = c.counter_id
                    LEFT JOIN receipts r ON s.sale_id = r.sale_id
                    $whereClause
                    ORDER BY s.sale_date DESC, s.created_at DESC
                    LIMIT :limit OFFSET :offset";

            $stmt = $conn->prepare($sql);
            foreach ($params as $key => $value) {
                $stmt->bindValue($key, $value);
            }
            $stmt->bindValue(':limit', $limit, PDO::PARAM_INT);
            $stmt->bindValue(':offset', $offset, PDO::PARAM_INT);
            $stmt->execute();
            $sales = $stmt->fetchAll(PDO::FETCH_ASSOC);

            // Get total count for pagination
            $countSql = "SELECT COUNT(*) as total 
                        FROM sales s
                        INNER JOIN locations l ON s.location_id = l.location_id
                        INNER JOIN users u ON s.user_id = u.user_id
                        INNER JOIN counters c ON s.counter_id = c.counter_id
                        $whereClause";
            
            $countStmt = $conn->prepare($countSql);
            foreach ($params as $key => $value) {
                $countStmt->bindValue($key, $value);
            }
            $countStmt->execute();
            $totalCount = $countStmt->fetch(PDO::FETCH_ASSOC)['total'];

            // Calculate summary
            $totalSales = array_sum(array_column($sales, 'total_amount'));
            $totalTransactions = count($sales);
            $totalItems = array_sum(array_column($sales, 'total_items'));

            echo json_encode([
                'status' => 'success',
                'message' => 'Sales with filters retrieved successfully',
                'data' => [
                    'sales' => $sales,
                    'summary' => [
                        'total_transactions' => $totalTransactions,
                        'total_sales_amount' => $totalSales,
                        'total_items_sold' => $totalItems,
                        'avg_transaction_value' => $totalTransactions > 0 ? $totalSales / $totalTransactions : 0
                    ],
                    'pagination' => [
                        'current_page' => floor($offset / $limit) + 1,
                        'per_page' => $limit,
                        'total_records' => $totalCount,
                        'total_pages' => ceil($totalCount / $limit)
                    ]
                ]
            ]);
            
        } catch (PDOException $e) {
            echo json_encode([
                'status' => 'error',
                'message' => 'Database error: ' . $e->getMessage()
            ]);
        }
    }

    // Search sales by receipt number or sale code
    function searchSales($json) {
        include "connection-pdo.php";
        
        try {
            $data = json_decode($json, true);
            $searchTerm = $data['search_term'] ?? '';
            
            if (empty($searchTerm)) {
                echo json_encode([
                    'status' => 'error',
                    'message' => 'Missing required field: search_term'
                ]);
                return;
            }

            $sql = "SELECT 
                        s.sale_id,
                        s.sale_code,
                        s.location_id,
                        s.sale_date,
                        s.counter_id,
                        s.user_id,
                        s.total_items,
                        s.subtotal,
                        s.total_amount,
                        s.created_at,
                        
                        -- Location information (Store type only)
                        l.location_name as store_name,
                        l.address as store_address,
                        
                        -- User information
                        u.full_name as cashier_name,
                        u.email as cashier_email,
                        
                        -- Counter information
                        c.counter_name,
                        
                        -- Receipt information
                        r.receipt_id,
                        r.receipt_number,
                        r.receipt_date
                        
                    FROM sales s
                    INNER JOIN locations l ON s.location_id = l.location_id AND l.location_type = 'Store'
                    INNER JOIN users u ON s.user_id = u.user_id
                    INNER JOIN counters c ON s.counter_id = c.counter_id
                    LEFT JOIN receipts r ON s.sale_id = r.sale_id
                    WHERE s.sale_code LIKE :searchTerm 
                    OR r.receipt_number LIKE :searchTerm
                    ORDER BY s.sale_date DESC
                    LIMIT 20";

            $stmt = $conn->prepare($sql);
            $stmt->bindValue(':searchTerm', '%' . $searchTerm . '%');
            $stmt->execute();
            $sales = $stmt->fetchAll(PDO::FETCH_ASSOC);

            echo json_encode([
                'status' => 'success',
                'message' => 'Sales search completed',
                'data' => [
                    'search_term' => $searchTerm,
                    'results_count' => count($sales),
                    'sales' => $sales
                ]
            ]);
            
        } catch (PDOException $e) {
            echo json_encode([
                'status' => 'error',
                'message' => 'Database error: ' . $e->getMessage()
            ]);
        }
    }

    // Get sales by date range
    function getSalesByDateRange($json) {
        include "connection-pdo.php";
        
        try {
            $data = json_decode($json, true);
            $dateFrom = $data['date_from'] ?? null;
            $dateTo = $data['date_to'] ?? null;
            
            if (!$dateFrom || !$dateTo) {
                echo json_encode([
                    'status' => 'error',
                    'message' => 'Missing required fields: date_from and date_to'
                ]);
                return;
            }

            $sql = "SELECT 
                        s.sale_id,
                        s.sale_code,
                        s.location_id,
                        s.sale_date,
                        s.counter_id,
                        s.user_id,
                        s.total_items,
                        s.subtotal,
                        s.total_amount,
                        s.created_at,
                        
                        -- Location information (Store type only)
                        l.location_name as store_name,
                        l.address as store_address,
                        
                        -- User information
                        u.full_name as cashier_name,
                        u.email as cashier_email,
                        
                        -- Counter information
                        c.counter_name,
                        
                        -- Receipt information
                        r.receipt_id,
                        r.receipt_number,
                        r.receipt_date
                        
                    FROM sales s
                    INNER JOIN locations l ON s.location_id = l.location_id AND l.location_type = 'Store'
                    INNER JOIN users u ON s.user_id = u.user_id
                    INNER JOIN counters c ON s.counter_id = c.counter_id
                    LEFT JOIN receipts r ON s.sale_id = r.sale_id
                    WHERE DATE(s.sale_date) >= :dateFrom 
                    AND DATE(s.sale_date) <= :dateTo
                    ORDER BY s.sale_date DESC, s.created_at DESC";

            $stmt = $conn->prepare($sql);
            $stmt->bindValue(':dateFrom', $dateFrom);
            $stmt->bindValue(':dateTo', $dateTo);
            $stmt->execute();
            $sales = $stmt->fetchAll(PDO::FETCH_ASSOC);

            // Calculate summary
            $totalSales = array_sum(array_column($sales, 'total_amount'));
            $totalTransactions = count($sales);
            $totalItems = array_sum(array_column($sales, 'total_items'));

            echo json_encode([
                'status' => 'success',
                'message' => 'Sales by date range retrieved successfully',
                'data' => [
                    'date_from' => $dateFrom,
                    'date_to' => $dateTo,
                    'summary' => [
                        'total_transactions' => $totalTransactions,
                        'total_sales_amount' => $totalSales,
                        'total_items_sold' => $totalItems,
                        'avg_transaction_value' => $totalTransactions > 0 ? $totalSales / $totalTransactions : 0
                    ],
                    'sales' => $sales
                ]
            ]);
            
        } catch (PDOException $e) {
            echo json_encode([
                'status' => 'error',
                'message' => 'Database error: ' . $e->getMessage()
            ]);
        }
    }

    // Get sale details by ID
    function getSaleDetails($json) {
        include "connection-pdo.php";
        
        try {
            $data = json_decode($json, true);
            $saleId = $data['sale_id'] ?? null;
            
            if (!$saleId) {
                echo json_encode([
                    'status' => 'error',
                    'message' => 'Missing required field: sale_id'
                ]);
                return;
            }

            // Get sale header
            $sql = "SELECT 
                        s.sale_id,
                        s.sale_code,
                        s.location_id,
                        s.sale_date,
                        s.counter_id,
                        s.user_id,
                        s.total_items,
                        s.subtotal,
                        s.total_amount,
                        s.created_at,
                        s.updated_at,
                        
                        -- Location information (Store type only)
                        l.location_name as store_name,
                        l.address as store_address,
                        
                        -- User information
                        u.full_name as cashier_name,
                        u.email as cashier_email,
                        
                        -- Counter information
                        c.counter_name,
                        
                        -- Receipt information
                        r.receipt_id,
                        r.receipt_number,
                        r.receipt_date
                        
                    FROM sales s
                    INNER JOIN locations l ON s.location_id = l.location_id AND l.location_type = 'Store'
                    INNER JOIN users u ON s.user_id = u.user_id
                    INNER JOIN counters c ON s.counter_id = c.counter_id
                    LEFT JOIN receipts r ON s.sale_id = r.sale_id
                    WHERE s.sale_id = :saleId";

            $stmt = $conn->prepare($sql);
            $stmt->bindValue(':saleId', $saleId);
            $stmt->execute();
            $sale = $stmt->fetch(PDO::FETCH_ASSOC);

            if (!$sale) {
                echo json_encode([
                    'status' => 'error',
                    'message' => 'Sale not found'
                ]);
                return;
            }

            // Get sale items
            $itemsSql = "SELECT 
                            si.sale_item_id,
                            si.product_id,
                            si.quantity,
                            si.unit_price,
                            si.total_price,
                            
                            -- Product information
                            p.product_name,
                            p.barcode,
                            p.description,
                            
                            -- Category information
                            c.category_name,
                            
                            -- Brand information
                            b.brand_name,
                            
                            -- Unit information
                            u.unit_name
                            
                        FROM sales_items si
                        INNER JOIN products p ON si.product_id = p.product_id
                        LEFT JOIN categories c ON p.category_id = c.category_id
                        LEFT JOIN brands b ON p.brand_id = b.brand_id
                        LEFT JOIN units u ON p.unit_id = u.unit_id
                        WHERE si.sale_id = :saleId
                        ORDER BY si.sale_item_id";

            $itemsStmt = $conn->prepare($itemsSql);
            $itemsStmt->bindValue(':saleId', $saleId);
            $itemsStmt->execute();
            $items = $itemsStmt->fetchAll(PDO::FETCH_ASSOC);

            echo json_encode([
                'status' => 'success',
                'message' => 'Sale details retrieved successfully',
                'data' => [
                    'sale' => $sale,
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

    // Get daily sales summary
    function getDailySalesSummary($json = '{}') {
        include "connection-pdo.php";
        
        try {
            $data = json_decode($json, true);
            $date = $data['date'] ?? date('Y-m-d');
            $locationId = $data['location_id'] ?? null;
            
            $whereClause = "WHERE l.location_type = 'Store' AND DATE(s.sale_date) = :date";
            $params = [':date' => $date];
            
            if ($locationId) {
                $whereClause .= " AND s.location_id = :locationId";
                $params[':locationId'] = $locationId;
            }

            $sql = "SELECT 
                        l.location_id,
                        l.location_name,
                        COUNT(s.sale_id) as total_transactions,
                        SUM(s.total_items) as total_items_sold,
                        SUM(s.total_amount) as total_sales_amount,
                        AVG(s.total_amount) as avg_transaction_value,
                        MIN(s.sale_date) as first_sale_time,
                        MAX(s.sale_date) as last_sale_time
                    FROM sales s
                    INNER JOIN locations l ON s.location_id = l.location_id
                    $whereClause
                    GROUP BY l.location_id, l.location_name
                    ORDER BY total_sales_amount DESC";

            $stmt = $conn->prepare($sql);
            foreach ($params as $key => $value) {
                $stmt->bindValue($key, $value);
            }
            $stmt->execute();
            $summary = $stmt->fetchAll(PDO::FETCH_ASSOC);

            // Calculate overall totals
            $overallTotals = [
                'total_transactions' => array_sum(array_column($summary, 'total_transactions')),
                'total_items_sold' => array_sum(array_column($summary, 'total_items_sold')),
                'total_sales_amount' => array_sum(array_column($summary, 'total_sales_amount')),
                'avg_transaction_value' => 0
            ];
            
            if ($overallTotals['total_transactions'] > 0) {
                $overallTotals['avg_transaction_value'] = $overallTotals['total_sales_amount'] / $overallTotals['total_transactions'];
            }

            echo json_encode([
                'status' => 'success',
                'message' => 'Daily sales summary retrieved successfully',
                'data' => [
                    'date' => $date,
                    'location_id' => $locationId,
                    'overall_totals' => $overallTotals,
                    'locations_summary' => $summary
                ]
            ]);
            
        } catch (PDOException $e) {
            echo json_encode([
                'status' => 'error',
                'message' => 'Database error: ' . $e->getMessage()
            ]);
        }
    }

    // Get monthly sales report
    function getMonthlySalesReport($json = '{}') {
        include "connection-pdo.php";
        
        try {
            $data = json_decode($json, true);
            $year = $data['year'] ?? date('Y');
            $month = $data['month'] ?? date('m');
            $locationId = $data['location_id'] ?? null;
            
            $whereClause = "WHERE l.location_type = 'Store' AND YEAR(s.sale_date) = :year AND MONTH(s.sale_date) = :month";
            $params = [':year' => $year, ':month' => $month];
            
            if ($locationId) {
                $whereClause .= " AND s.location_id = :locationId";
                $params[':locationId'] = $locationId;
            }

            $sql = "SELECT 
                        DATE(s.sale_date) as sale_date,
                        COUNT(s.sale_id) as total_transactions,
                        SUM(s.total_items) as total_items_sold,
                        SUM(s.total_amount) as total_sales_amount,
                        AVG(s.total_amount) as avg_transaction_value
                    FROM sales s
                    INNER JOIN locations l ON s.location_id = l.location_id
                    $whereClause
                    GROUP BY DATE(s.sale_date)
                    ORDER BY sale_date ASC";

            $stmt = $conn->prepare($sql);
            foreach ($params as $key => $value) {
                $stmt->bindValue($key, $value);
            }
            $stmt->execute();
            $dailyReport = $stmt->fetchAll(PDO::FETCH_ASSOC);

            // Calculate monthly totals
            $monthlyTotals = [
                'total_transactions' => array_sum(array_column($dailyReport, 'total_transactions')),
                'total_items_sold' => array_sum(array_column($dailyReport, 'total_items_sold')),
                'total_sales_amount' => array_sum(array_column($dailyReport, 'total_sales_amount')),
                'avg_transaction_value' => 0,
                'total_days_with_sales' => count($dailyReport)
            ];
            
            if ($monthlyTotals['total_transactions'] > 0) {
                $monthlyTotals['avg_transaction_value'] = $monthlyTotals['total_sales_amount'] / $monthlyTotals['total_transactions'];
            }

            echo json_encode([
                'status' => 'success',
                'message' => 'Monthly sales report retrieved successfully',
                'data' => [
                    'year' => $year,
                    'month' => $month,
                    'location_id' => $locationId,
                    'monthly_totals' => $monthlyTotals,
                    'daily_breakdown' => $dailyReport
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

$sales = new Sales();

// Handle operations
switch($operation) {
    case "getAllSales":
        $sales->getAllSales();
        break;
        
    case "getSalesWithFilters":
        $sales->getSalesWithFilters($json);
        break;
        
    case "searchSales":
        $sales->searchSales($json);
        break;
        
    case "getSalesByDateRange":
        $sales->getSalesByDateRange($json);
        break;
        
    case "getSaleDetails":
        $sales->getSaleDetails($json);
        break;
        
    case "getDailySalesSummary":
        $sales->getDailySalesSummary($json);
        break;
        
    case "getMonthlySalesReport":
        $sales->getMonthlySalesReport($json);
        break;
        
    default:
        echo json_encode([
            'status' => 'error',
            'message' => 'Invalid operation. Available operations.'
        ]);
}
?>