<?php
require_once "db.php";


if ($_SERVER['REQUEST_METHOD'] === 'POST') {
    $data = json_decode(file_get_contents("php://input"), true);
    if (is_array($data)) {
        $stmt = $pdo->prepare("UPDATE gyms SET pos_x = ?, pos_y = ? WHERE id = ?");
        foreach ($data as $gym) {
            $stmt->execute([$gym['pos_x'], $gym['pos_y'], $gym['id']]);
        }
        echo json_encode(["status" => "success"]);
    }
    exit;
}


$stmt = $pdo->query("SELECT * FROM gyms");
echo json_encode($stmt->fetchAll(PDO::FETCH_ASSOC), JSON_UNESCAPED_UNICODE);
?>
