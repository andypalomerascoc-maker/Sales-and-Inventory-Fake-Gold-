<?php
header("Access-Control-Allow-Origin: *");
header("Access-Control-Allow-Methods: GET, OPTIONS");
header("Access-Control-Allow-Headers: Content-Type, Authorization");
header("Content-Type: application/json");

// Handle OPTIONS request for CORS preflight
if ($_SERVER['REQUEST_METHOD'] == 'OPTIONS') {
    http_response_code(200);
    exit();
}

class Dashboard {
    // Get all dashboard metrics
    function getDashboardMetrics($json) {
        include "connection-pdo.php";

        try {
            $metrics = [];
            
            // 1. Total Products
            $sqlProducts = "SELECT COUNT(*) as total_products FROM products WHERE is_active = 1";
            $stmtProducts = $conn->prepare($sqlProducts);
            $stmtProducts->execute();
            $metrics['total_products'] = (int)$stmtProducts->fetch(PDO::FETCH_ASSOC)['total_products'];
            
            // 2. Total Stock Value (across all locations)
            $sqlStockValue = "SELECT COALESCE(SUM(ls.stock_quantity * ls.unit_price), 0) as total_stock_value 
                            FROM location_stock ls
                            JOIN products p ON ls.product_id = p.product_id
                            JOIN locations l ON ls.location_id = l.location_id
                            WHERE p.is_active = 1 AND l.is_active = 1";
            $stmtStockValue = $conn->prepare($sqlStockValue);
            $stmtStockValue->execute();
            $metrics['total_stock_value'] = (float)$stmtStockValue->fetch(PDO::FETCH_ASSOC)['total_stock_value'];
            
            // 3. Total Users
            $sqlUsers = "SELECT COUNT(*) as total_users FROM users WHERE is_active = 1";
            $stmtUsers = $conn->prepare($sqlUsers);
            $stmtUsers->execute();
            $metrics['total_users'] = (int)$stmtUsers->fetch(PDO::FETCH_ASSOC)['total_users'];
            
            // 4. Total Purchase Orders (today)
            $sqlPurchaseOrders = "SELECT COUNT(*) as total_purchase_orders 
                                FROM purchase_orders 
                                WHERE DATE(order_date) = CURDATE()";
            $stmtPurchaseOrders = $conn->prepare($sqlPurchaseOrders);
            $stmtPurchaseOrders->execute();
            $metrics['total_purchase_orders'] = (int)$stmtPurchaseOrders->fetch(PDO::FETCH_ASSOC)['total_purchase_orders'];
            
            // 5. Total Low Stock Count (across all locations)
            $sqlLowStock = "SELECT COUNT(*) as total_low_stock
                            FROM location_stock ls
                            JOIN products p ON ls.product_id = p.product_id
                            JOIN locations l ON ls.location_id = l.location_id
                            WHERE l.is_active = 1 
                            AND p.is_active = 1
                            AND ls.stock_quantity <= p.min_stock_level";
            $stmtLowStock = $conn->prepare($sqlLowStock);
            $stmtLowStock->execute();
            $metrics['total_low_stock'] = (int)$stmtLowStock->fetch(PDO::FETCH_ASSOC)['total_low_stock'];
            
            // 6. Total No Stock Count (across all locations)
            $sqlNoStock = "SELECT COUNT(*) as total_no_stock
                        FROM location_stock ls
                        JOIN products p ON ls.product_id = p.product_id
                        JOIN locations l ON ls.location_id = l.location_id
                        WHERE l.is_active = 1 
                        AND p.is_active = 1
                        AND (ls.stock_quantity = 0 OR ls.stock_quantity IS NULL)";
            $stmtNoStock = $conn->prepare($sqlNoStock);
            $stmtNoStock->execute();
            $metrics['total_no_stock'] = (int)$stmtNoStock->fetch(PDO::FETCH_ASSOC)['total_no_stock'];
            
            // 7. Total In Stock across all locations
            $sqlTotalStock = "SELECT 
                                COALESCE(SUM(ls.stock_quantity), 0) as total_stock,
                                COUNT(DISTINCT ls.product_id) as unique_products
                            FROM location_stock ls
                            JOIN products p ON ls.product_id = p.product_id
                            JOIN locations l ON ls.location_id = l.location_id
                            WHERE p.is_active = 1 AND l.is_active = 1";
            $stmtTotalStock = $conn->prepare($sqlTotalStock);
            $stmtTotalStock->execute();
            $totalStock = $stmtTotalStock->fetch(PDO::FETCH_ASSOC);
            $metrics['total_in_stock'] = (int)$totalStock['total_stock'];
            $metrics['unique_products_in_stock'] = (int)$totalStock['unique_products'];
            
            // 8. Recent sales (last 5)
            $sqlRecentSales = "SELECT 
                                s.sale_code,
                                s.sale_date,
                                s.total_amount,
                                l.location_name,
                                u.full_name as cashier
                            FROM sales s
                            JOIN locations l ON s.location_id = l.location_id
                            JOIN users u ON s.user_id = u.user_id
                            ORDER BY s.sale_date DESC
                            LIMIT 5";
            $stmtRecentSales = $conn->prepare($sqlRecentSales);
            $stmtRecentSales->execute();
            $metrics['recent_sales'] = $stmtRecentSales->fetchAll(PDO::FETCH_ASSOC);
            
            // 9. Top selling products
            $sqlTopProducts = "SELECT 
                                p.product_name,
                                SUM(si.quantity) as total_sold,
                                SUM(si.total_price) as total_revenue
                            FROM sales_items si
                            JOIN products p ON si.product_id = p.product_id
                            JOIN sales s ON si.sale_id = s.sale_id
                            WHERE DATE(s.sale_date) = CURDATE()
                            GROUP BY p.product_id, p.product_name
                            ORDER BY total_sold DESC
                            LIMIT 5";
            $stmtTopProducts = $conn->prepare($sqlTopProducts);
            $stmtTopProducts->execute();
            $metrics['top_selling_products'] = $stmtTopProducts->fetchAll(PDO::FETCH_ASSOC);
            
            echo json_encode([
                'status' => 'success',
                'message' => 'Dashboard metrics retrieved successfully',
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

    
    // Get dashboard metrics with date range
    function getDashboardMetricsWithDateRange($json) {
        include "connection-pdo.php";

        try {
            // Validate date parameters
            $startDate = $json['start_date'] ?? date('Y-m-d');
            $endDate = $json['end_date'] ?? date('Y-m-d');
            
            $metrics = [];
            
            // 1. Total Products (not date-dependent)
            $sqlProducts = "SELECT COUNT(*) as total_products FROM products WHERE is_active = 1";
            $stmtProducts = $conn->prepare($sqlProducts);
            $stmtProducts->execute();
            $metrics['total_products'] = (int)$stmtProducts->fetch(PDO::FETCH_ASSOC)['total_products'];
            
            // 2. Total Revenue (within date range)
            $sqlRevenue = "SELECT COALESCE(SUM(total_amount), 0) as total_revenue 
                          FROM sales 
                          WHERE DATE(sale_date) BETWEEN :start_date AND :end_date";
            $stmtRevenue = $conn->prepare($sqlRevenue);
            $stmtRevenue->bindParam(":start_date", $startDate);
            $stmtRevenue->bindParam(":end_date", $endDate);
            $stmtRevenue->execute();
            $metrics['total_revenue'] = (float)$stmtRevenue->fetch(PDO::FETCH_ASSOC)['total_revenue'];
            
            // 3. Total Users (not date-dependent)
            $sqlUsers = "SELECT COUNT(*) as total_users FROM users WHERE is_active = 1";
            $stmtUsers = $conn->prepare($sqlUsers);
            $stmtUsers->execute();
            $metrics['total_users'] = (int)$stmtUsers->fetch(PDO::FETCH_ASSOC)['total_users'];
            
            // 4. Total Purchase Orders (within date range)
            $sqlPurchaseOrders = "SELECT COUNT(*) as total_purchase_orders 
                                 FROM purchase_orders 
                                 WHERE DATE(order_date) BETWEEN :start_date AND :end_date";
            $stmtPurchaseOrders = $conn->prepare($sqlPurchaseOrders);
            $stmtPurchaseOrders->bindParam(":start_date", $startDate);
            $stmtPurchaseOrders->bindParam(":end_date", $endDate);
            $stmtPurchaseOrders->execute();
            $metrics['total_purchase_orders'] = (int)$stmtPurchaseOrders->fetch(PDO::FETCH_ASSOC)['total_purchase_orders'];
            
            // 5. Total Low Stock per location (not date-dependent)
            $sqlLowStock = "SELECT 
                            l.location_id,
                            l.location_name,
                            COUNT(CASE WHEN ls.stock_quantity <= p.min_stock_level THEN 1 END) as low_stock_count
                        FROM locations l
                        LEFT JOIN location_stock ls ON l.location_id = ls.location_id
                        LEFT JOIN products p ON ls.product_id = p.product_id
                        WHERE l.is_active = 1 AND p.is_active = 1
                        GROUP BY l.location_id, l.location_name";
            $stmtLowStock = $conn->prepare($sqlLowStock);
            $stmtLowStock->execute();
            $metrics['low_stock_by_location'] = $stmtLowStock->fetchAll(PDO::FETCH_ASSOC);
            
            // 6. Total No Stock per location (not date-dependent)
            $sqlNoStock = "SELECT 
                            l.location_id,
                            l.location_name,
                            COUNT(CASE WHEN ls.stock_quantity = 0 OR ls.stock_quantity IS NULL THEN 1 END) as no_stock_count
                        FROM locations l
                        LEFT JOIN location_stock ls ON l.location_id = ls.location_id
                        LEFT JOIN products p ON ls.product_id = p.product_id
                        WHERE l.is_active = 1 AND p.is_active = 1
                        GROUP BY l.location_id, l.location_name";
            $stmtNoStock = $conn->prepare($sqlNoStock);
            $stmtNoStock->execute();
            $metrics['no_stock_by_location'] = $stmtNoStock->fetchAll(PDO::FETCH_ASSOC);
            
            // 7. Total In Stock across all locations (not date-dependent)
            $sqlTotalStock = "SELECT 
                                COALESCE(SUM(ls.stock_quantity), 0) as total_stock,
                                COUNT(DISTINCT ls.product_id) as unique_products
                            FROM location_stock ls
                            JOIN products p ON ls.product_id = p.product_id
                            JOIN locations l ON ls.location_id = l.location_id
                            WHERE p.is_active = 1 AND l.is_active = 1";
            $stmtTotalStock = $conn->prepare($sqlTotalStock);
            $stmtTotalStock->execute();
            $totalStock = $stmtTotalStock->fetch(PDO::FETCH_ASSOC);
            $metrics['total_in_stock'] = (int)$totalStock['total_stock'];
            $metrics['unique_products_in_stock'] = (int)$totalStock['unique_products'];
            
            // 8. Recent sales (within date range)
            $sqlRecentSales = "SELECT 
                                s.sale_code,
                                s.sale_date,
                                s.total_amount,
                                l.location_name,
                                u.full_name as cashier
                            FROM sales s
                            JOIN locations l ON s.location_id = l.location_id
                            JOIN users u ON s.user_id = u.user_id
                            WHERE DATE(s.sale_date) BETWEEN :start_date AND :end_date
                            ORDER BY s.sale_date DESC
                            LIMIT 5";
            $stmtRecentSales = $conn->prepare($sqlRecentSales);
            $stmtRecentSales->bindParam(":start_date", $startDate);
            $stmtRecentSales->bindParam(":end_date", $endDate);
            $stmtRecentSales->execute();
            $metrics['recent_sales'] = $stmtRecentSales->fetchAll(PDO::FETCH_ASSOC);
            
            // 9. Top selling products (within date range)
            $sqlTopProducts = "SELECT 
                                p.product_name,
                                SUM(si.quantity) as total_sold,
                                SUM(si.total_price) as total_revenue
                            FROM sales_items si
                            JOIN products p ON si.product_id = p.product_id
                            JOIN sales s ON si.sale_id = s.sale_id
                            WHERE DATE(s.sale_date) BETWEEN :start_date AND :end_date
                            GROUP BY p.product_id, p.product_name
                            ORDER BY total_sold DESC
                            LIMIT 5";
            $stmtTopProducts = $conn->prepare($sqlTopProducts);
            $stmtTopProducts->bindParam(":start_date", $startDate);
            $stmtTopProducts->bindParam(":end_date", $endDate);
            $stmtTopProducts->execute();
            $metrics['top_selling_products'] = $stmtTopProducts->fetchAll(PDO::FETCH_ASSOC);
            
            echo json_encode([
                'status' => 'success',
                'message' => 'Dashboard metrics retrieved successfully',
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

$dashboard = new Dashboard();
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
    case "getDashboardMetrics":
        echo $dashboard->getDashboardMetrics($data);
        break;
    case "getDashboardMetricsWithDateRange":
        echo $dashboard->getDashboardMetricsWithDateRange($data);
        break;
    default:
        echo json_encode([
            'status' => 'error',
            'message' => 'Invalid operation',
            'available_operations' => [
                'getDashboardMetrics', 
                'getDashboardMetricsWithDateRange'
            ]
        ]);
}
?>