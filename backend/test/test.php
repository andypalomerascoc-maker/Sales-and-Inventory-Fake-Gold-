<?php
header("Access-Control-Allow-Origin: *");
header("Access-Control-Allow-Methods: POST, GET, PUT, DELETE, OPTIONS");
header("Access-Control-Allow-Headers: Content-Type, Authorization");
header("Content-Type: application/json");

// Handle OPTIONS request for CORS preflight
if ($_SERVER['REQUEST_METHOD'] == 'OPTIONS') {
  http_response_code(200);
  exit();
}

class Stock {
    
    // Get all stock data with aggregated product information
    function getAllStock($json) {
        include "connection-pdo.php";

        try {
            $sql = "SELECT 
                        p.product_id,
                        p.product_name,
                        p.barcode,
                        p.selling_price,
                        p.min_stock_level,
                        p.max_stock_level,
                        p.description,
                        c.category_name,
                        b.brand_name,
                        u.unit_name,
                        SUM(ls.stock_quantity) as total_stock_quantity,
                        AVG(COALESCE(ls.unit_price, p.selling_price)) as avg_unit_price,
                        SUM(ls.stock_quantity * COALESCE(ls.unit_price, p.selling_price)) as total_value,
                        COUNT(DISTINCT ls.location_id) as locations_count,
                        GROUP_CONCAT(
                            CONCAT(l.location_name, ':', ls.stock_quantity) 
                            ORDER BY l.location_name SEPARATOR ', '
                        ) as location_breakdown,
                        MAX(ls.last_updated) as last_updated
                    FROM products p
                    INNER JOIN location_stock ls ON p.product_id = ls.product_id
                    INNER JOIN locations l ON ls.location_id = l.location_id AND l.is_active = 1
                    INNER JOIN categories c ON p.category_id = c.category_id
                    INNER JOIN brands b ON p.brand_id = b.brand_id
                    INNER JOIN units u ON p.unit_id = u.unit_id
                    WHERE p.is_active = 1
                    GROUP BY p.product_id, p.product_name, p.barcode, p.selling_price, 
                             p.min_stock_level, p.max_stock_level, p.description,
                             c.category_name, b.brand_name, u.unit_name
                    ORDER BY p.product_name";
            
            $stmt = $conn->prepare($sql);
            $stmt->execute();
            $stock = $stmt->fetchAll(PDO::FETCH_ASSOC);

            // Process the results to handle null values and format data
            foreach ($stock as &$item) {
                $item['total_stock_quantity'] = $item['total_stock_quantity'] ?? 0;
                $item['avg_unit_price'] = $item['avg_unit_price'] ? number_format($item['avg_unit_price'], 2) : '0.00';
                $item['total_value'] = $item['total_value'] ? number_format($item['total_value'], 2) : '0.00';
                $item['locations_count'] = $item['locations_count'] ?? 0;
                
                // Determine stock status based on aggregated quantity
                $totalQty = (int)$item['total_stock_quantity'];
                $minLevel = (int)$item['min_stock_level'];
                
                if ($totalQty == 0) {
                    $item['stock_status'] = 'out-of-stock';
                } elseif ($totalQty <= $minLevel) {
                    $item['stock_status'] = 'low-stock';
                } else {
                    $item['stock_status'] = 'in-stock';
                }
            }

            echo json_encode([
                'status' => 'success',
                'message' => 'Stock data retrieved successfully',
                'data' => $stock
            ]);
        } catch (PDOException $e) {
            echo json_encode([
                'status' => 'error',
                'message' => 'Database error: ' . $e->getMessage()
            ]);
        }
    }

    // Get stock by location - Fixed to show aggregated data per location
    function getStockByLocation($json) {
        include "connection-pdo.php";
        
        try {
            if (empty($json['location_id'])) {
                echo json_encode([
                    'status' => 'error',
                    'message' => 'Missing required field: location_id'
                ]);
                return;
            }

            $sql = "SELECT 
                        p.product_id,
                        p.product_name,
                        p.barcode,
                        p.selling_price,
                        p.min_stock_level,
                        p.max_stock_level,
                        p.description,
                        c.category_name,
                        b.brand_name,
                        u.unit_name,
                        ls.stock_quantity as total_stock_quantity,
                        COALESCE(ls.unit_price, p.selling_price) as avg_unit_price,
                        (ls.stock_quantity * COALESCE(ls.unit_price, p.selling_price)) as total_value,
                        1 as locations_count,
                        CONCAT(l.location_name, ':', ls.stock_quantity) as location_breakdown,
                        l.location_name,
                        l.location_type,
                        ls.last_updated
                    FROM location_stock ls
                    INNER JOIN products p ON ls.product_id = p.product_id AND p.is_active = 1
                    INNER JOIN categories c ON p.category_id = c.category_id
                    INNER JOIN brands b ON p.brand_id = b.brand_id
                    INNER JOIN units u ON p.unit_id = u.unit_id
                    INNER JOIN locations l ON ls.location_id = l.location_id AND l.is_active = 1
                    WHERE ls.location_id = :location_id
                    ORDER BY p.product_name";
            
            $stmt = $conn->prepare($sql);
            $stmt->bindParam(":location_id", $json['location_id']);
            $stmt->execute();
            $stock = $stmt->fetchAll(PDO::FETCH_ASSOC);

            // Process results same as getAllStock
            foreach ($stock as &$item) {
                $item['total_stock_quantity'] = $item['total_stock_quantity'] ?? 0;
                $item['avg_unit_price'] = number_format($item['avg_unit_price'], 2);
                $item['total_value'] = number_format($item['total_value'], 2);
                
                $totalQty = (int)$item['total_stock_quantity'];
                $minLevel = (int)$item['min_stock_level'];
                
                if ($totalQty == 0) {
                    $item['stock_status'] = 'out-of-stock';
                } elseif ($totalQty <= $minLevel) {
                    $item['stock_status'] = 'low-stock';
                } else {
                    $item['stock_status'] = 'in-stock';
                }
            }

            echo json_encode([
                'status' => 'success',
                'message' => 'Location stock retrieved successfully',
                'data' => $stock
            ]);
        } catch (PDOException $e) {
            echo json_encode([
                'status' => 'error',
                'message' => 'Database error: ' . $e->getMessage()
            ]);
        }
    }

    // Get filtered stock data - Fixed with proper aggregation and section filter
    function getFilteredStock($json) {
        include "connection-pdo.php";

        try {
            $filters = ["p.is_active = 1", "l.is_active = 1"];
            $params = [];
            $joins = "";
            $having = [];
            
            // Build filter conditions
            if (!empty($json['location_id'])) {
                $filters[] = "ls.location_id = :location_id";
                $params[':location_id'] = $json['location_id'];
            }
            
            // Add location section filter
            if (!empty($json['section_id'])) {
                $joins .= " INNER JOIN location_sections sect ON ls.location_id = sect.location_id AND sect.is_active = 1";
                $filters[] = "sect.location_section_id = :section_id";
                $params[':section_id'] = $json['section_id'];
            }
            
            // Stock level filter applied to aggregated data
            if (!empty($json['stock_level'])) {
                switch ($json['stock_level']) {
                    case 'in-stock':
                        $having[] = "total_stock_quantity > p.min_stock_level";
                        break;
                    case 'low-stock':
                        $having[] = "total_stock_quantity > 0 AND total_stock_quantity <= p.min_stock_level";
                        break;
                    case 'out-of-stock':
                        $having[] = "total_stock_quantity = 0";
                        break;
                }
            }
            
            $whereClause = "WHERE " . implode(" AND ", $filters);
            $havingClause = !empty($having) ? "HAVING " . implode(" AND ", $having) : "";
            
            $sql = "SELECT 
                        p.product_id,
                        p.product_name,
                        p.barcode,
                        p.selling_price,
                        p.min_stock_level,
                        p.max_stock_level,
                        p.description,
                        c.category_name,
                        b.brand_name,
                        u.unit_name,
                        SUM(ls.stock_quantity) as total_stock_quantity,
                        AVG(COALESCE(ls.unit_price, p.selling_price)) as avg_unit_price,
                        SUM(ls.stock_quantity * COALESCE(ls.unit_price, p.selling_price)) as total_value,
                        COUNT(DISTINCT ls.location_id) as locations_count,
                        GROUP_CONCAT(
                            CONCAT(l.location_name, ':', ls.stock_quantity) 
                            ORDER BY l.location_name SEPARATOR ', '
                        ) as location_breakdown,
                        MAX(ls.last_updated) as last_updated
                    FROM products p
                    INNER JOIN location_stock ls ON p.product_id = ls.product_id
                    INNER JOIN locations l ON ls.location_id = l.location_id
                    INNER JOIN categories c ON p.category_id = c.category_id
                    INNER JOIN brands b ON p.brand_id = b.brand_id
                    INNER JOIN units u ON p.unit_id = u.unit_id
                    $joins
                    $whereClause
                    GROUP BY p.product_id, p.product_name, p.barcode, p.selling_price, 
                             p.min_stock_level, p.max_stock_level, p.description,
                             c.category_name, b.brand_name, u.unit_name
                    $havingClause
                    ORDER BY p.product_name";
            
            $stmt = $conn->prepare($sql);
            $stmt->execute($params);
            $stock = $stmt->fetchAll(PDO::FETCH_ASSOC);

            // Process results
            foreach ($stock as &$item) {
                $item['total_stock_quantity'] = $item['total_stock_quantity'] ?? 0;
                $item['avg_unit_price'] = number_format($item['avg_unit_price'], 2);
                $item['total_value'] = number_format($item['total_value'], 2);
                $item['locations_count'] = $item['locations_count'] ?? 0;
                
                $totalQty = (int)$item['total_stock_quantity'];
                $minLevel = (int)$item['min_stock_level'];
                
                if ($totalQty == 0) {
                    $item['stock_status'] = 'out-of-stock';
                } elseif ($totalQty <= $minLevel) {
                    $item['stock_status'] = 'low-stock';
                } else {
                    $item['stock_status'] = 'in-stock';
                }
            }

            echo json_encode([
                'status' => 'success',
                'message' => 'Filtered stock data retrieved successfully',
                'data' => $stock
            ]);
        } catch (PDOException $e) {
            echo json_encode([
                'status' => 'error',
                'message' => 'Database error: ' . $e->getMessage()
            ]);
        }
    }

    // Search stock data - Fixed with aggregation
    function searchStock($json) {
        include "connection-pdo.php";
        
        try {
            if (empty($json['search_term'])) {
                echo json_encode([
                    'status' => 'error',
                    'message' => 'Missing required field: search_term'
                ]);
                return;
            }

            $searchTerm = '%' . $json['search_term'] . '%';
            $filters = ["p.is_active = 1", "l.is_active = 1"];
            $params = [':search_term1' => $searchTerm, ':search_term2' => $searchTerm, ':search_term3' => $searchTerm];
            $joins = "";
            $having = [];
            
            // Add search conditions
            $searchConditions = [
                "p.product_name LIKE :search_term1",
                "b.brand_name LIKE :search_term2", 
                "c.category_name LIKE :search_term3"
            ];
            
            // Add additional filters if provided
            if (!empty($json['location_id'])) {
                $filters[] = "ls.location_id = :location_id";
                $params[':location_id'] = $json['location_id'];
            }
            
            if (!empty($json['section_id'])) {
                $joins .= " INNER JOIN location_sections sect ON ls.location_id = sect.location_id AND sect.is_active = 1";
                $filters[] = "sect.location_section_id = :section_id";
                $params[':section_id'] = $json['section_id'];
            }
            
            if (!empty($json['stock_level'])) {
                switch ($json['stock_level']) {
                    case 'in-stock':
                        $having[] = "total_stock_quantity > p.min_stock_level";
                        break;
                    case 'low-stock':
                        $having[] = "total_stock_quantity > 0 AND total_stock_quantity <= p.min_stock_level";
                        break;
                    case 'out-of-stock':
                        $having[] = "total_stock_quantity = 0";
                        break;
                }
            }
            
            $whereClause = "WHERE (" . implode(" OR ", $searchConditions) . ") AND " . implode(" AND ", $filters);
            $havingClause = !empty($having) ? "HAVING " . implode(" AND ", $having) : "";
            
            $sql = "SELECT 
                        p.product_id,
                        p.product_name,
                        p.barcode,
                        p.selling_price,
                        p.min_stock_level,
                        p.max_stock_level,
                        p.description,
                        c.category_name,
                        b.brand_name,
                        u.unit_name,
                        SUM(ls.stock_quantity) as total_stock_quantity,
                        AVG(COALESCE(ls.unit_price, p.selling_price)) as avg_unit_price,
                        SUM(ls.stock_quantity * COALESCE(ls.unit_price, p.selling_price)) as total_value,
                        COUNT(DISTINCT ls.location_id) as locations_count,
                        GROUP_CONCAT(
                            CONCAT(l.location_name, ':', ls.stock_quantity) 
                            ORDER BY l.location_name SEPARATOR ', '
                        ) as location_breakdown,
                        MAX(ls.last_updated) as last_updated
                    FROM products p
                    INNER JOIN location_stock ls ON p.product_id = ls.product_id
                    INNER JOIN locations l ON ls.location_id = l.location_id
                    INNER JOIN categories c ON p.category_id = c.category_id
                    INNER JOIN brands b ON p.brand_id = b.brand_id
                    INNER JOIN units u ON p.unit_id = u.unit_id
                    $joins
                    $whereClause
                    GROUP BY p.product_id, p.product_name, p.barcode, p.selling_price, 
                             p.min_stock_level, p.max_stock_level, p.description,
                             c.category_name, b.brand_name, u.unit_name
                    $havingClause
                    ORDER BY p.product_name
                    LIMIT 50";
            
            $stmt = $conn->prepare($sql);
            $stmt->execute($params);
            $stock = $stmt->fetchAll(PDO::FETCH_ASSOC);

            // Process results
            foreach ($stock as &$item) {
                $item['total_stock_quantity'] = $item['total_stock_quantity'] ?? 0;
                $item['avg_unit_price'] = number_format($item['avg_unit_price'], 2);
                $item['total_value'] = number_format($item['total_value'], 2);
                $item['locations_count'] = $item['locations_count'] ?? 0;
                
                $totalQty = (int)$item['total_stock_quantity'];
                $minLevel = (int)$item['min_stock_level'];
                
                if ($totalQty == 0) {
                    $item['stock_status'] = 'out-of-stock';
                } elseif ($totalQty <= $minLevel) {
                    $item['stock_status'] = 'low-stock';
                } else {
                    $item['stock_status'] = 'in-stock';
                }
            }

            echo json_encode([
                'status' => 'success',
                'message' => 'Stock search completed',
                'data' => $stock
            ]);
        } catch (PDOException $e) {
            echo json_encode([
                'status' => 'error',
                'message' => 'Database error: ' . $e->getMessage()
            ]);
        }
    }

    // Get stock statistics - Fixed aggregation
    function getStockStatistics($json) {
        include "connection-pdo.php";

        try {
            $locationFilter = "";
            $params = [];
            $joins = "";
            
            if (!empty($json['location_id'])) {
                $locationFilter = "AND ls.location_id = :location_id";
                $params[':location_id'] = $json['location_id'];
            }
            
            if (!empty($json['section_id'])) {
                $joins .= " INNER JOIN location_sections sect ON ls.location_id = sect.location_id AND sect.is_active = 1";
                $locationFilter .= " AND sect.location_section_id = :section_id";
                $params[':section_id'] = $json['section_id'];
            }
            
            $sql = "SELECT 
                        COUNT(DISTINCT p.product_id) as total_products,
                        SUM(CASE WHEN stock_totals.total_qty > p.min_stock_level THEN 1 ELSE 0 END) as in_stock,
                        SUM(CASE WHEN stock_totals.total_qty > 0 AND stock_totals.total_qty <= p.min_stock_level THEN 1 ELSE 0 END) as low_stock,
                        SUM(CASE WHEN stock_totals.total_qty = 0 THEN 1 ELSE 0 END) as out_of_stock,
                        SUM(stock_totals.total_value) as total_value
                    FROM (
                        SELECT 
                            p.product_id,
                            p.min_stock_level,
                            SUM(ls.stock_quantity) as total_qty,
                            SUM(ls.stock_quantity * COALESCE(ls.unit_price, p.selling_price)) as total_value
                        FROM products p
                        INNER JOIN location_stock ls ON p.product_id = ls.product_id
                        INNER JOIN locations l ON ls.location_id = l.location_id
                        $joins
                        WHERE p.is_active = 1 AND l.is_active = 1 $locationFilter
                        GROUP BY p.product_id, p.min_stock_level
                    ) stock_totals
                    INNER JOIN products p ON stock_totals.product_id = p.product_id";
            
            $stmt = $conn->prepare($sql);
            $stmt->execute($params);
            $stats = $stmt->fetch(PDO::FETCH_ASSOC);

            // Ensure numeric values
            $stats['total_products'] = (int)($stats['total_products'] ?? 0);
            $stats['in_stock'] = (int)($stats['in_stock'] ?? 0);
            $stats['low_stock'] = (int)($stats['low_stock'] ?? 0);
            $stats['out_of_stock'] = (int)($stats['out_of_stock'] ?? 0);
            $stats['total_value'] = number_format($stats['total_value'] ?? 0, 2);

            echo json_encode([
                'status' => 'success',
                'message' => 'Stock statistics retrieved successfully',
                'data' => $stats
            ]);
        } catch (PDOException $e) {
            echo json_encode([
                'status' => 'error',
                'message' => 'Database error: ' . $e->getMessage()
            ]);
        }
    }

    // Get low stock items - Fixed with aggregation
    function getLowStock($json) {
        include "connection-pdo.php";

        try {
            $locationFilter = "";
            $params = [];
            $joins = "";
            
            if (!empty($json['location_id'])) {
                $locationFilter = "AND ls.location_id = :location_id";
                $params[':location_id'] = $json['location_id'];
            }
            
            if (!empty($json['section_id'])) {
                $joins .= " INNER JOIN location_sections sect ON ls.location_id = sect.location_id AND sect.is_active = 1";
                $locationFilter .= " AND sect.location_section_id = :section_id";
                $params[':section_id'] = $json['section_id'];
            }
            
            $sql = "SELECT 
                        p.product_id,
                        p.product_name,
                        p.barcode,
                        p.selling_price,
                        p.min_stock_level,
                        p.max_stock_level,
                        p.description,
                        c.category_name,
                        b.brand_name,
                        u.unit_name,
                        SUM(ls.stock_quantity) as total_stock_quantity,
                        AVG(COALESCE(ls.unit_price, p.selling_price)) as avg_unit_price,
                        SUM(ls.stock_quantity * COALESCE(ls.unit_price, p.selling_price)) as total_value,
                        COUNT(DISTINCT ls.location_id) as locations_count,
                        GROUP_CONCAT(
                            CONCAT(l.location_name, ':', ls.stock_quantity) 
                            ORDER BY l.location_name SEPARATOR ', '
                        ) as location_breakdown,
                        MAX(ls.last_updated) as last_updated
                    FROM products p
                    INNER JOIN location_stock ls ON p.product_id = ls.product_id
                    INNER JOIN locations l ON ls.location_id = l.location_id
                    INNER JOIN categories c ON p.category_id = c.category_id
                    INNER JOIN brands b ON p.brand_id = b.brand_id
                    INNER JOIN units u ON p.unit_id = u.unit_id
                    $joins
                    WHERE p.is_active = 1 AND l.is_active = 1 $locationFilter
                    GROUP BY p.product_id, p.product_name, p.barcode, p.selling_price, 
                             p.min_stock_level, p.max_stock_level, p.description,
                             c.category_name, b.brand_name, u.unit_name
                    HAVING SUM(ls.stock_quantity) > 0 AND SUM(ls.stock_quantity) <= p.min_stock_level
                    ORDER BY total_stock_quantity ASC, p.product_name";
            
            $stmt = $conn->prepare($sql);
            $stmt->execute($params);
            $stock = $stmt->fetchAll(PDO::FETCH_ASSOC);

            // Process results
            foreach ($stock as &$item) {
                $item['total_stock_quantity'] = $item['total_stock_quantity'] ?? 0;
                $item['avg_unit_price'] = number_format($item['avg_unit_price'], 2);
                $item['total_value'] = number_format($item['total_value'], 2);
                $item['locations_count'] = $item['locations_count'] ?? 0;
                $item['stock_status'] = 'low-stock';
            }

            echo json_encode([
                'status' => 'success',
                'message' => 'Low stock items retrieved successfully',
                'data' => $stock
            ]);
        } catch (PDOException $e) {
            echo json_encode([
                'status' => 'error',
                'message' => 'Database error: ' . $e->getMessage()
            ]);
        }
    }

    // Get out of stock items - Fixed with aggregation
    function getOutOfStock($json) {
        include "connection-pdo.php";

        try {
            $locationFilter = "";
            $params = [];
            $joins = "";
            
            if (!empty($json['location_id'])) {
                $locationFilter = "AND ls.location_id = :location_id";
                $params[':location_id'] = $json['location_id'];
            }
            
            if (!empty($json['section_id'])) {
                $joins .= " INNER JOIN location_sections sect ON ls.location_id = sect.location_id AND sect.is_active = 1";
                $locationFilter .= " AND sect.location_section_id = :section_id";
                $params[':section_id'] = $json['section_id'];
            }
            
            $sql = "SELECT 
                        p.product_id,
                        p.product_name,
                        p.barcode,
                        p.selling_price,
                        p.min_stock_level,
                        p.max_stock_level,
                        p.description,
                        c.category_name,
                        b.brand_name,
                        u.unit_name,
                        SUM(ls.stock_quantity) as total_stock_quantity,
                        AVG(COALESCE(ls.unit_price, p.selling_price)) as avg_unit_price,
                        SUM(ls.stock_quantity * COALESCE(ls.unit_price, p.selling_price)) as total_value,
                        COUNT(DISTINCT ls.location_id) as locations_count,
                        GROUP_CONCAT(
                            CONCAT(l.location_name, ':', ls.stock_quantity) 
                            ORDER BY l.location_name SEPARATOR ', '
                        ) as location_breakdown,
                        MAX(ls.last_updated) as last_updated
                    FROM products p
                    INNER JOIN location_stock ls ON p.product_id = ls.product_id
                    INNER JOIN locations l ON ls.location_id = l.location_id
                    INNER JOIN categories c ON p.category_id = c.category_id
                    INNER JOIN brands b ON p.brand_id = b.brand_id
                    INNER JOIN units u ON p.unit_id = u.unit_id
                    $joins
                    WHERE p.is_active = 1 AND l.is_active = 1 $locationFilter
                    GROUP BY p.product_id, p.product_name, p.barcode, p.selling_price, 
                             p.min_stock_level, p.max_stock_level, p.description,
                             c.category_name, b.brand_name, u.unit_name
                    HAVING SUM(ls.stock_quantity) = 0
                    ORDER BY p.product_name";
            
            $stmt = $conn->prepare($sql);
            $stmt->execute($params);
            $stock = $stmt->fetchAll(PDO::FETCH_ASSOC);

            // Process results
            foreach ($stock as &$item) {
                $item['total_stock_quantity'] = 0;
                $item['avg_unit_price'] = number_format($item['avg_unit_price'], 2);
                $item['total_value'] = '0.00';
                $item['locations_count'] = $item['locations_count'] ?? 0;
                $item['stock_status'] = 'out-of-stock';
            }

            echo json_encode([
                'status' => 'success',
                'message' => 'Out of stock items retrieved successfully',
                'data' => $stock
            ]);
        } catch (PDOException $e) {
            echo json_encode([
                'status' => 'error',
                'message' => 'Database error: ' . $e->getMessage()
            ]);
        }
    }

    // Get stock summary by location - Fixed aggregation
    function getStockSummaryByLocation() {
        include "connection-pdo.php";

        try {
            $sql = "SELECT 
                        l.location_id,
                        l.location_name,
                        l.location_type,
                        COUNT(DISTINCT ls.product_id) as total_products,
                        SUM(CASE WHEN ls.stock_quantity > p.min_stock_level THEN 1 ELSE 0 END) as in_stock,
                        SUM(CASE WHEN ls.stock_quantity > 0 AND ls.stock_quantity <= p.min_stock_level THEN 1 ELSE 0 END) as low_stock,
                        SUM(CASE WHEN ls.stock_quantity = 0 THEN 1 ELSE 0 END) as out_of_stock,
                        SUM(ls.stock_quantity * COALESCE(ls.unit_price, p.selling_price)) as total_value
                    FROM locations l
                    LEFT JOIN location_stock ls ON l.location_id = ls.location_id
                    LEFT JOIN products p ON ls.product_id = p.product_id AND p.is_active = 1
                    WHERE l.is_active = 1
                    GROUP BY l.location_id, l.location_name, l.location_type
                    ORDER BY l.location_type, l.location_name";
            
            $stmt = $conn->prepare($sql);
            $stmt->execute();
            $summary = $stmt->fetchAll(PDO::FETCH_ASSOC);

            // Process results
            foreach ($summary as &$item) {
                $item['total_products'] = (int)($item['total_products'] ?? 0);
                $item['in_stock'] = (int)($item['in_stock'] ?? 0);
                $item['low_stock'] = (int)($item['low_stock'] ?? 0);
                $item['out_of_stock'] = (int)($item['out_of_stock'] ?? 0);
                $item['total_value'] = number_format($item['total_value'] ?? 0, 2);
            }

            echo json_encode([
                'status' => 'success',
                'message' => 'Stock summary by location retrieved successfully',
                'data' => $summary
            ]);
        } catch (PDOException $e) {
            echo json_encode([
                'status' => 'error',
                'message' => 'Database error: ' . $e->getMessage()
            ]);
        }
    }

    // Get detailed stock report for printing - Fixed for real-world usage
    function getStockReport($json) {
        include "connection-pdo.php";

        try {
            $filters = ["p.is_active = 1", "l.is_active = 1"];
            $params = [];
            $joins = "";
            $having = [];
            
            // Add location filter if specified
            if (!empty($json['location_id'])) {
                $filters[] = "ls.location_id = :location_id";
                $params[':location_id'] = $json['location_id'];
            }
            
            // Add section filter if specified
            if (!empty($json['section_id'])) {
                $joins .= " INNER JOIN location_sections sect ON ls.location_id = sect.location_id AND sect.is_active = 1";
                $filters[] = "sect.location_section_id = :section_id";
                $params[':section_id'] = $json['section_id'];
            }
            
            // Add product_id filter for single item reports
            if (!empty($json['product_id'])) {
                $filters[] = "p.product_id = :product_id";
                $params[':product_id'] = $json['product_id'];
            }
            
            // Add stock level filter if specified
            if (!empty($json['stock_level'])) {
                switch ($json['stock_level']) {
                    case 'in-stock':
                        $having[] = "total_stock_quantity > p.min_stock_level";
                        break;
                    case 'low-stock':
                        $having[] = "total_stock_quantity > 0 AND total_stock_quantity <= p.min_stock_level";
                        break;
                    case 'out-of-stock':
                        $having[] = "total_stock_quantity = 0";
                        break;
                }
            }
            
            $whereClause = "WHERE " . implode(" AND ", $filters);
            $havingClause = !empty($having) ? "HAVING " . implode(" AND ", $having) : "";
            
            $sql = "SELECT 
                        p.product_id,
                        p.product_name,
                        p.barcode,
                        p.selling_price,
                        p.min_stock_level,
                        p.max_stock_level,
                        p.description as product_description,
                        c.category_name,
                        b.brand_name,
                        u.unit_name,
                        SUM(ls.stock_quantity) as total_stock_quantity,
                        AVG(COALESCE(ls.unit_price, p.selling_price)) as avg_unit_price,
                        SUM(ls.stock_quantity * COALESCE(ls.unit_price, p.selling_price)) as total_value,
                        COUNT(DISTINCT ls.location_id) as locations_count,
                        GROUP_CONCAT(
                            CONCAT(l.location_name, ':', ls.stock_quantity) 
                            ORDER BY l.location_name SEPARATOR ', '
                        ) as location_breakdown,
                        GROUP_CONCAT(DISTINCT l.location_name ORDER BY l.location_name SEPARATOR ', ') as location_names,
                        GROUP_CONCAT(DISTINCT l.location_type ORDER BY l.location_type SEPARATOR ', ') as location_types,
                        GROUP_CONCAT(DISTINCT l.address ORDER BY l.address SEPARATOR '; ') as location_addresses,
                        MAX(ls.last_updated) as last_updated
                    FROM products p
                    INNER JOIN location_stock ls ON p.product_id = ls.product_id
                    INNER JOIN locations l ON ls.location_id = l.location_id
                    INNER JOIN categories c ON p.category_id = c.category_id
                    INNER JOIN brands b ON p.brand_id = b.brand_id
                    INNER JOIN units u ON p.unit_id = u.unit_id
                    $joins
                    $whereClause
                    GROUP BY p.product_id, p.product_name, p.barcode, p.selling_price, 
                             p.min_stock_level, p.max_stock_level, p.description,
                             c.category_name, b.brand_name, u.unit_name
                    $havingClause
                    ORDER BY p.product_name";
            
            $stmt = $conn->prepare($sql);
            $stmt->execute($params);
            $stock = $stmt->fetchAll(PDO::FETCH_ASSOC);

            // Process results for report
            foreach ($stock as &$item) {
                $item['total_stock_quantity'] = $item['total_stock_quantity'] ?? 0;
                $item['avg_unit_price'] = number_format($item['avg_unit_price'], 2);
                $item['total_value'] = number_format($item['total_value'], 2);
                $item['locations_count'] = $item['locations_count'] ?? 0;
                
                // Determine stock status
                $totalQty = (int)$item['total_stock_quantity'];
                $minLevel = (int)$item['min_stock_level'];
                
                if ($totalQty == 0) {
                    $item['stock_status'] = 'out-of-stock';
                    $item['stock_status_label'] = 'Out of Stock';
                } elseif ($totalQty <= $minLevel) {
                    $item['stock_status'] = 'low-stock';
                    $item['stock_status_label'] = 'Low Stock';
                } else {
                    $item['stock_status'] = 'in-stock';
                    $item['stock_status_label'] = 'In Stock';
                }
            }

            echo json_encode([
                'status' => 'success',
                'message' => 'Stock report data retrieved successfully',
                'data' => $stock
            ]);
        } catch (PDOException $e) {
            echo json_encode([
                'status' => 'error',
                'message' => 'Database error: ' . $e->getMessage()
            ]);
        }
    }

    // Get all location sections for filter dropdown
    function getLocationSections($json) {
        include "connection-pdo.php";

        try {
            $locationFilter = "";
            $params = [];
            
            if (!empty($json['location_id'])) {
                $locationFilter = "WHERE ls.location_id = :location_id AND ls.is_active = 1";
                $params[':location_id'] = $json['location_id'];
            } else {
                $locationFilter = "WHERE ls.is_active = 1";
            }
            
            $sql = "SELECT 
                        ls.location_section_id,
                        ls.section_name,
                        ls.description,
                        ls.location_id,
                        l.location_name,
                        l.location_type
                    FROM location_sections ls
                    INNER JOIN locations l ON ls.location_id = l.location_id AND l.is_active = 1
                    $locationFilter
                    ORDER BY l.location_name, ls.section_name";
            
            $stmt = $conn->prepare($sql);
            $stmt->execute($params);
            $sections = $stmt->fetchAll(PDO::FETCH_ASSOC);

            echo json_encode([
                'status' => 'success',
                'message' => 'Location sections retrieved successfully',
                'data' => $sections
            ]);
        } catch (PDOException $e) {
            echo json_encode([
                'status' => 'error',
                'message' => 'Database error: ' . $e->getMessage()
            ]);
        }
    }
}

$stock = new Stock();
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
    case "getAllStock":
        echo $stock->getAllStock($data);
        break;
    case "getStockByLocation":
        echo $stock->getStockByLocation($data);
        break;
    case "getFilteredStock":
        echo $stock->getFilteredStock($data);
        break;
    case "searchStock":
        echo $stock->searchStock($data);
        break;
    case "getStockStatistics":
        echo $stock->getStockStatistics($data);
        break;
    case "getLowStock":
        echo $stock->getLowStock($data);
        break;
    case "getOutOfStock":
        echo $stock->getOutOfStock($data);
        break;
    case "getStockSummaryByLocation":
        echo $stock->getStockSummaryByLocation();
        break;
    case "getStockReport":
        echo $stock->getStockReport($data);
        break;
    case "getLocationSections":
        echo $stock->getLocationSections($data);
        break;
    default:
        echo json_encode([
            'status' => 'error',
            'message' => 'Invalid operation',
            'available_operations' => [
                'getAllStock',
                'getStockByLocation', 
                'getFilteredStock',
                'searchStock',
                'getStockStatistics',
                'getLowStock',
                'getOutOfStock',
                'getStockSummaryByLocation',
                'getStockReport',
                'getLocationSections'
            ]
        ]);
}
?>