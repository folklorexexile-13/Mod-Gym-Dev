<?php
header("Content-Type: application/json; charset=UTF-8");

$host = "localhost";
$dbname = "modgym_db";
$username = "root";
$password = ""; // XAMPP MySQL default password is empty

try {
    $pdo = new PDO(
        "mysql:host=$host;dbname=$dbname;charset=utf8mb4",
        $username,
        $password,
        [PDO::ATTR_ERRMODE => PDO::ERRMODE_EXCEPTION]
    );
} catch (PDOException $e) {
    http_response_code(500);
    echo json_encode(["error" => "Database connection failed: " . $e->getMessage()]);
    exit;
}