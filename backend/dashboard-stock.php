<?php
header("Access-Control-Allow-Origin: *");
header("Access-Control-Allow-Methods: GET, POST, OPTIONS");
header("Access-Control-Allow-Headers: Content-Type, Authorization");
header("Content-Type: application/json");

// Handle OPTIONS request for CORS preflight
if ($_SERVER['REQUEST_METHOD'] == 'OPTIONS') {
    http_response_code(200);
    exit();
}

class StockDashboard {
    // Get stock manager dashboard metrics
    function getStockDashboardMetrics($json) {
        include "connection-pdo.php";

        try {
            $metrics = [];
            
            // 1. Total Stock Value (across all locations)
            $sqlStockValue = "SELECT COALESCE(SUM(ls.stock_quantity * ls.unit_price), 0) as total_stock_value 
                            FROM location_stock ls
                            JOIN products p ON ls.product_id = p.product_id
                            JOIN locations l ON ls.location_id = l.location_id
                            WHERE p.is_active = 1 AND l.is_active = 1";
            $stmtStockValue = $conn->prepare($sqlStockValue);
            $stmtStockValue->execute();
            $metrics['total_stock_value'] = (float)$stmtStockValue->fetch(PDO::FETCH_ASSOC)['total_stock_value'];
            
            // 2. Low Stock Items Count (1 to 200 is considered low stock)
            $sqlLowStock = "SELECT COUNT(*) as low_stock_count
                            FROM location_stock ls
                            JOIN products p ON ls.product_id = p.product_id
                            JOIN locations l ON ls.location_id = l.location_id
                            WHERE l.is_active = 1 
                            AND p.is_active = 1
                            AND ls.stock_quantity >= 1 
                            AND ls.stock_quantity <= p.min_stock_level";
            $stmtLowStock = $conn->prepare($sqlLowStock);
            $stmtLowStock->execute();
            $metrics['low_stock_count'] = (int)$stmtLowStock->fetch(PDO::FETCH_ASSOC)['low_stock_count'];
            
            // 3. Out of Stock Items Count
            $sqlOutOfStock = "SELECT COUNT(*) as out_of_stock_count
                            FROM location_stock ls
                            JOIN products p ON ls.product_id = p.product_id
                            JOIN locations l ON ls.location_id = l.location_id
                            WHERE l.is_active = 1 
                            AND p.is_active = 1
                            AND (ls.stock_quantity = 0 OR ls.stock_quantity IS NULL)";
            $stmtOutOfStock = $conn->prepare($sqlOutOfStock);
            $stmtOutOfStock->execute();
            $metrics['out_of_stock_count'] = (int)$stmtOutOfStock->fetch(PDO::FETCH_ASSOC)['out_of_stock_count'];
            
            // 4. Total Stock Movements Today
            $sqlStockMovements = "SELECT 
                                (SELECT COUNT(*) FROM stock_receive WHERE DATE(receive_date) = CURDATE()) +
                                (SELECT COUNT(*) FROM stock_transfer WHERE DATE(created_at) = CURDATE()) +
                                (SELECT COUNT(*) FROM stock_adjustments WHERE DATE(created_at) = CURDATE()) as total_movements";
            $stmtStockMovements = $conn->prepare($sqlStockMovements);
            $stmtStockMovements->execute();
            $metrics['total_movements_today'] = (int)$stmtStockMovements->fetch(PDO::FETCH_ASSOC)['total_movements'];
            
            // 5. Recent Stock Receipts (last 5)
            $sqlRecentReceipts = "SELECT 
                                    sr.supplier_receipt,
                                    sr.receive_date,
                                    sr.total_amount,
                                    s.supplier_name,
                                    l.location_name,
                                    u.full_name as received_by
                                FROM stock_receive sr
                                JOIN suppliers s ON sr.supplier_id = s.supplier_id
                                JOIN locations l ON sr.location_id = l.location_id
                                JOIN users u ON sr.received_by = u.user_id
                                ORDER BY sr.receive_date DESC
                                LIMIT 5";
            $stmtRecentReceipts = $conn->prepare($sqlRecentReceipts);
            $stmtRecentReceipts->execute();
            $metrics['recent_receipts'] = $stmtRecentReceipts->fetchAll(PDO::FETCH_ASSOC);
            
            // 6. Stock by Location
            $sqlStockByLocation = "SELECT 
                                    l.location_id,
                                    l.location_name,
                                    l.location_type,
                                    COALESCE(SUM(ls.stock_quantity), 0) as total_quantity,
                                    COALESCE(SUM(ls.stock_quantity * ls.unit_price), 0) as total_value,
                                    COUNT(DISTINCT ls.product_id) as unique_products
                                FROM locations l
                                LEFT JOIN location_stock ls ON l.location_id = ls.location_id
                                LEFT JOIN products p ON ls.product_id = p.product_id
                                WHERE l.is_active = 1 AND (p.is_active = 1 OR p.product_id IS NULL)
                                GROUP BY l.location_id, l.location_name, l.location_type
                                ORDER BY total_value DESC";
            $stmtStockByLocation = $conn->prepare($sqlStockByLocation);
            $stmtStockByLocation->execute();
            $metrics['stock_by_location'] = $stmtStockByLocation->fetchAll(PDO::FETCH_ASSOC);
            
            // 7. Top 5 Most Stocked Products
            $sqlTopStockedProducts = "SELECT 
                                        p.product_name,
                                        c.category_name,
                                        b.brand_name,
                                        SUM(ls.stock_quantity) as total_quantity,
                                        AVG(ls.unit_price) as avg_price,
                                        SUM(ls.stock_quantity * ls.unit_price) as total_value
                                    FROM location_stock ls
                                    JOIN products p ON ls.product_id = p.product_id
                                    JOIN categories c ON p.category_id = c.category_id
                                    JOIN brands b ON p.brand_id = b.brand_id
                                    JOIN locations l ON ls.location_id = l.location_id
                                    WHERE p.is_active = 1 AND l.is_active = 1
                                    GROUP BY p.product_id, p.product_name, c.category_name, b.brand_name
                                    ORDER BY total_quantity DESC
                                    LIMIT 5";
            $stmtTopStockedProducts = $conn->prepare($sqlTopStockedProducts);
            $stmtTopStockedProducts->execute();
            $metrics['top_stocked_products'] = $stmtTopStockedProducts->fetchAll(PDO::FETCH_ASSOC);
            
            // 8. Stock Movement Trends (last 7 days)
            $sqlStockTrends = "SELECT 
                                DATE(sr.receive_date) as movement_date,
                                'Stock In' as movement_type,
                                COUNT(*) as movement_count,
                                COALESCE(SUM(sr.total_amount), 0) as total_value
                            FROM stock_receive sr
                            WHERE DATE(sr.receive_date) >= DATE_SUB(CURDATE(), INTERVAL 7 DAY)
                            GROUP BY DATE(sr.receive_date)
                            
                            UNION ALL
                            
                            SELECT 
                                DATE(st.created_at) as movement_date,
                                'Transfer' as movement_type,
                                COUNT(*) as movement_count,
                                COALESCE(SUM(sti.transfer_quantity * sti.unit_price), 0) as total_value
                            FROM stock_transfer st
                            JOIN stock_transfer_items sti ON st.transfer_id = sti.transfer_id
                            WHERE DATE(st.created_at) >= DATE_SUB(CURDATE(), INTERVAL 7 DAY)
                            GROUP BY DATE(st.created_at)
                            
                            ORDER BY movement_date DESC";
            $stmtStockTrends = $conn->prepare($sqlStockTrends);
            $stmtStockTrends->execute();
            $metrics['stock_trends'] = $stmtStockTrends->fetchAll(PDO::FETCH_ASSOC);
            
            // 9. Critical Stock Alerts
            $sqlCriticalAlerts = "SELECT 
                                    p.product_name,
                                    l.location_name,
                                    ls.stock_quantity,
                                    p.min_stock_level,
                                    CASE 
                                        WHEN ls.stock_quantity = 0 THEN 'Out of Stock'
                                        WHEN ls.stock_quantity <= p.min_stock_level THEN 'Low Stock'
                                        ELSE 'Normal'
                                    END as alert_level
                                FROM location_stock ls
                                JOIN products p ON ls.product_id = p.product_id
                                JOIN locations l ON ls.location_id = l.location_id
                                WHERE p.is_active = 1 AND l.is_active = 1
                                AND ls.stock_quantity <= p.min_stock_level
                                ORDER BY ls.stock_quantity ASC
                                LIMIT 10";
            $stmtCriticalAlerts = $conn->prepare($sqlCriticalAlerts);
            $stmtCriticalAlerts->execute();
            $metrics['critical_alerts'] = $stmtCriticalAlerts->fetchAll(PDO::FETCH_ASSOC);
            
            echo json_encode([
                'status' => 'success',
                'message' => 'Stock dashboard metrics retrieved successfully',
                'data' => $metrics,
                'timestamp' => date('Y-m-d H:i:s')
            ]);
        } catch (PDOException $e) {
            echo json_encode([
                'status' => 'error',
                'message' => 'Database error: ' . $e->getMessage()
            ]);
        }
    }
    
    // Get stock dashboard metrics with date range
    function getStockDashboardMetricsWithDateRange($json) {
        include "connection-pdo.php";

        try {
            $startDate = $json['start_date'] ?? date('Y-m-d');
            $endDate = $json['end_date'] ?? date('Y-m-d');
            
            $metrics = [];
            
            // 1. Stock Receipts in Date Range
            $sqlReceiptsInRange = "SELECT 
                                    COUNT(*) as total_receipts,
                                    COALESCE(SUM(total_amount), 0) as total_value
                                FROM stock_receive 
                                WHERE DATE(receive_date) BETWEEN :start_date AND :end_date";
            $stmtReceiptsInRange = $conn->prepare($sqlReceiptsInRange);
            $stmtReceiptsInRange->bindParam(":start_date", $startDate);
            $stmtReceiptsInRange->bindParam(":end_date", $endDate);
            $stmtReceiptsInRange->execute();
            $receiptsData = $stmtReceiptsInRange->fetch(PDO::FETCH_ASSOC);
            $metrics['receipts_in_range'] = [
                'count' => (int)$receiptsData['total_receipts'],
                'value' => (float)$receiptsData['total_value']
            ];
            
            // 2. Stock Transfers in Date Range
            $sqlTransfersInRange = "SELECT 
                                    COUNT(*) as total_transfers
                                FROM stock_transfer 
                                WHERE DATE(created_at) BETWEEN :start_date AND :end_date";
            $stmtTransfersInRange = $conn->prepare($sqlTransfersInRange);
            $stmtTransfersInRange->bindParam(":start_date", $startDate);
            $stmtTransfersInRange->bindParam(":end_date", $endDate);
            $stmtTransfersInRange->execute();
            $metrics['transfers_in_range'] = (int)$stmtTransfersInRange->fetch(PDO::FETCH_ASSOC)['total_transfers'];
            
            // 3. Stock Adjustments in Date Range
            $sqlAdjustmentsInRange = "SELECT 
                                        COUNT(*) as total_adjustments
                                    FROM stock_adjustments 
                                    WHERE DATE(created_at) BETWEEN :start_date AND :end_date";
            $stmtAdjustmentsInRange = $conn->prepare($sqlAdjustmentsInRange);
            $stmtAdjustmentsInRange->bindParam(":start_date", $startDate);
            $stmtAdjustmentsInRange->bindParam(":end_date", $endDate);
            $stmtAdjustmentsInRange->execute();
            $metrics['adjustments_in_range'] = (int)$stmtAdjustmentsInRange->fetch(PDO::FETCH_ASSOC)['total_adjustments'];
            
            // 4. Daily Stock Movement Chart Data
            $sqlDailyMovements = "SELECT 
                                    movement_date,
                                    SUM(CASE WHEN movement_type = 'Stock In' THEN movement_count ELSE 0 END) as stock_in_count,
                                    SUM(CASE WHEN movement_type = 'Transfer' THEN movement_count ELSE 0 END) as transfer_count,
                                    SUM(total_value) as total_value
                                FROM (
                                    SELECT 
                                        DATE(sr.receive_date) as movement_date,
                                        'Stock In' as movement_type,
                                        COUNT(*) as movement_count,
                                        COALESCE(SUM(sr.total_amount), 0) as total_value
                                    FROM stock_receive sr
                                    WHERE DATE(sr.receive_date) BETWEEN :start_date AND :end_date
                                    GROUP BY DATE(sr.receive_date)
                                    
                                    UNION ALL
                                    
                                    SELECT 
                                        DATE(st.created_at) as movement_date,
                                        'Transfer' as movement_type,
                                        COUNT(*) as movement_count,
                                        0 as total_value
                                    FROM stock_transfer st
                                    WHERE DATE(st.created_at) BETWEEN :start_date AND :end_date
                                    GROUP BY DATE(st.created_at)
                                ) movements
                                GROUP BY movement_date
                                ORDER BY movement_date";
            $stmtDailyMovements = $conn->prepare($sqlDailyMovements);
            $stmtDailyMovements->bindParam(":start_date", $startDate);
            $stmtDailyMovements->bindParam(":end_date", $endDate);
            $stmtDailyMovements->execute();
            $metrics['daily_movements'] = $stmtDailyMovements->fetchAll(PDO::FETCH_ASSOC);
            
            // Include current stock metrics (not date-dependent)
            $sqlCurrentStock = "SELECT 
                                COALESCE(SUM(ls.stock_quantity * ls.unit_price), 0) as total_stock_value,
                                COUNT(CASE WHEN ls.stock_quantity <= p.min_stock_level THEN 1 END) as low_stock_count,
                                COUNT(CASE WHEN ls.stock_quantity = 0 OR ls.stock_quantity IS NULL THEN 1 END) as out_of_stock_count
                            FROM location_stock ls
                            JOIN products p ON ls.product_id = p.product_id
                            JOIN locations l ON ls.location_id = l.location_id
                            WHERE p.is_active = 1 AND l.is_active = 1";
            $stmtCurrentStock = $conn->prepare($sqlCurrentStock);
            $stmtCurrentStock->execute();
            $currentStockData = $stmtCurrentStock->fetch(PDO::FETCH_ASSOC);
            $metrics['current_stock'] = [
                'total_value' => (float)$currentStockData['total_stock_value'],
                'low_stock_count' => (int)$currentStockData['low_stock_count'],
                'out_of_stock_count' => (int)$currentStockData['out_of_stock_count']
            ];
            
            echo json_encode([
                'status' => 'success',
                'message' => 'Stock dashboard metrics with date range retrieved successfully',
                'data' => $metrics,
                'date_range' => [
                    'start_date' => $startDate,
                    'end_date' => $endDate
                ],
                'timestamp' => date('Y-m-d H:i:s')
            ]);
        } catch (PDOException $e) {
            echo json_encode([
                'status' => 'error',
                'message' => 'Database error: ' . $e->getMessage()
            ]);
        }
    }
}

$dashboard = new StockDashboard();
$operation = '';
$data = [];
$operation = $_GET['operation'] ?? ($_POST['operation'] ?? '');

if ($_SERVER['REQUEST_METHOD'] == 'GET') {
    $json = $_GET['json'] ?? '{}';
    $data = json_decode($json, true) ?: [];
} else {
    $input = file_get_contents('php://input');
    $data = json_decode($input, true) ?: [];
    
    if (empty($data) && $_SERVER['REQUEST_METHOD'] == 'POST') {
        $data = $_POST;
    }
}

switch($operation) {
    case "getStockDashboardMetrics":
        echo $dashboard->getStockDashboardMetrics($data);
        break;
    case "getStockDashboardMetricsWithDateRange":
        echo $dashboard->getStockDashboardMetricsWithDateRange($data);
        break;
    default:
        echo json_encode([
            'status' => 'error',
            'message' => 'Invalid operation',
            'available_operations' => [
                'getStockDashboardMetrics', 
                'getStockDashboardMetricsWithDateRange'
            ]
        ]);
}
?>