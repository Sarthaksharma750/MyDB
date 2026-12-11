<?php
$host = '127.0.0.1';
$port = 3307; // Default MyDB port
$user = 'root';
$pass = '';
$db   = 'trydemo';

$conn = new mysqli($host, $user, $pass, $db, $port);
if ($conn->connect_error) {
    die('Connection failed: ' . htmlspecialchars($conn->connect_error));
}

$result = $conn->query('SELECT * FROM `wa`');
$rows = $result ? $result->fetch_all(MYSQLI_ASSOC) : [];
?>
<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <title>trydemo.wa — MyDB PHP Demo</title>
  <style>
    body { font-family: system-ui, sans-serif; background: #0b0f14; color: #f0f4f8; padding: 2rem; }
    h1 { font-size: 1.3rem; margin-bottom: 1rem; color: #10b981; }
    table { width: 100%; border-collapse: collapse; background: #151b23; border: 1px solid #232a35; }
    th, td { text-align: left; padding: 0.65rem 0.9rem; border-bottom: 1px solid #232a35; }
    th { background: #11161d; color: #10b981; text-transform: uppercase; font-size: 0.75rem; }
  </style>
</head>
<body>
  <h1>trydemo.wa (<?= count($rows) ?> rows)</h1>
  <?php if (empty($rows)): ?>
    <p>No rows found in <code>trydemo.wa</code>.</p>
  <?php else: ?>
    <table>
      <thead>
        <tr>
          <?php foreach (array_keys($rows[0]) as $col): ?>
            <th><?= htmlspecialchars($col) ?></th>
          <?php endforeach; ?>
        </tr>
      </thead>
      <tbody>
        <?php foreach ($rows as $row): ?>
          <tr>
            <?php foreach ($row as $val): ?>
              <td><?= htmlspecialchars((string)($val ?? '')) ?></td>
            <?php endforeach; ?>
          </tr>
        <?php endforeach; ?>
      </tbody>
    </table>
  <?php endif; ?>
</body>
</html>
<?php $conn->close(); ?>
