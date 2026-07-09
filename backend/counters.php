<?php
header('Content-Type: application/json');
header("Access-Control-Allow-Origin: *");
header("Access-Control-Allow-Methods: GET, POST, OPTIONS");
header("Access-Control-Allow-Headers: Content-Type, Authorization");

class CounterAPI {
    
    // Get single counter (default/main counter)
    function getSingleCounter() {
        include "connection-pdo.php";
        
        try {
            $counterSql = "SELECT counter_id, counter_name 
                    FROM counters 
                    WHERE is_active = TRUE 
                    ORDER BY counter_name 
                    LIMIT 1";
            
            $counterStmt = $conn->prepare($counterSql);
            $counterStmt->execute();
            $counter = $counterStmt->fetch(PDO::FETCH_ASSOC);
            
            if(!$counter) {
                echo json_encode([
                    'status' => 'error',
                    'message' => 'No active counter found in the system'
                ]);
                return;
            }
            
            echo json_encode([
                'status' => 'success',
                'message' => 'Single counter information retrieved successfully',
                'data' => $counter
            ]);
            
        } catch (PDOException $e) {
            echo json_encode([
                'status' => 'error',
                'message' => 'Database error: ' . $e->getMessage()
            ]);
        }
    }

    // Get counter by ID with location details
    function getCounterById($json) {
        include "connection-pdo.php";
        
        try {
            $data = json_decode($json, true);
            
            if(empty($data['counter_id'])) {
                echo json_encode([
                    'status' => 'error',
                    'message' => 'Missing required field: counter_id'
                ]);
                return;
            }
            
            $counterId = $data['counter_id'];
            
            $sql = "SELECT 
                    c.counter_id,
                    c.counter_name,
                    c.location_id,
                    l.location_name,
                    l.location_type,
                    l.address as location_address,
                    c.is_active,
                    c.created_at,
                    c.updated_at
                FROM counters c
                LEFT JOIN locations l ON c.location_id = l.location_id
                WHERE c.counter_id = :counter_id AND c.is_active = TRUE";
            
            $stmt = $conn->prepare($sql);
            $stmt->bindValue(':counter_id', $counterId);
            $stmt->execute();
            $counter = $stmt->fetch(PDO::FETCH_ASSOC);
            
            if(!$counter) {
                echo json_encode([
                    'status' => 'error',
                    'message' => 'Counter not found or is not active'
                ]);
                return;
            }
            
            echo json_encode([
                'status' => 'success',
                'message' => 'Counter information retrieved successfully',
                'data' => $counter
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
    
    $json = json_encode($data);
}

$counterAPI = new CounterAPI();

switch($operation) {
    case "getCounter":
        $counterAPI->getSingleCounter();
        break;
    case "getCounterById":
        $counterAPI->getCounterById($json);
        break;
    default:
        echo json_encode([
            'status' => 'error',
            'message' => 'Invalid operation'
        ]);
}
?>