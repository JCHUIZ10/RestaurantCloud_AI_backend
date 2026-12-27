<?php

namespace App\Support;

use PDO;

/**
 * Sustituto de Redis para un hosting compartido, donde no se puede levantar uno (REDIS_CLIENT=sqlite).
 *
 * Implementa solo los comandos que usa la aplicación, con las mismas respuestas que la fachada `Redis`, sobre
 * un archivo SQLite privado. No usa la base principal a propósito: así una transacción revertida no deshace
 * contadores ni sesiones (igual que con Redis) y no se gastan conexiones de MariaDB.
 */
class AlmacenClaves
{
    private ?PDO $pdo = null;

    public function __construct(private readonly string $ruta) {}

    public function get(string $clave): ?string
    {
        $fila = $this->ejecutar('SELECT valor FROM claves WHERE clave = ? AND (vence IS NULL OR vence > ?)', [$clave, time()])->fetch(PDO::FETCH_NUM);

        return $fila === false ? null : (string) $fila[0];
    }

    public function set(string $clave, mixed $valor, ?string $unidad = null, ?int $segundos = null, ?string $condicion = null): bool
    {
        $vence = strtoupper((string) $unidad) === 'EX' ? time() + (int) $segundos : null;

        if (strtoupper((string) $condicion) === 'NX') {
            // Atómico: solo escribe si la clave no existe o ya venció.
            return $this->ejecutar(
                'INSERT INTO claves (clave, valor, vence) VALUES (?, ?, ?)
                 ON CONFLICT (clave) DO UPDATE SET valor = excluded.valor, vence = excluded.vence
                 WHERE claves.vence IS NOT NULL AND claves.vence <= ?',
                [$clave, (string) $valor, $vence, time()],
            )->rowCount() > 0;
        }

        $this->ejecutar(
            'INSERT INTO claves (clave, valor, vence) VALUES (?, ?, ?)
             ON CONFLICT (clave) DO UPDATE SET valor = excluded.valor, vence = excluded.vence',
            [$clave, (string) $valor, $vence],
        );

        return true;
    }

    public function setex(string $clave, int $segundos, mixed $valor): bool
    {
        // Limpieza ocasional de lo vencido, para que el archivo no crezca sin fin.
        if (random_int(1, 100) === 1) {
            $this->ejecutar('DELETE FROM claves WHERE vence IS NOT NULL AND vence <= ?', [time()]);
        }

        return $this->set($clave, $valor, 'EX', $segundos);
    }

    /**
     * @param  string|array<int, string>  ...$claves
     */
    public function del(string|array ...$claves): int
    {
        $borradas = 0;
        foreach ($claves as $grupo) {
            foreach ((array) $grupo as $clave) {
                $borradas += $this->ejecutar('DELETE FROM claves WHERE clave = ?', [$clave])->rowCount();
            }
        }

        return $borradas;
    }

    public function exists(string $clave): int
    {
        return $this->get($clave) === null ? 0 : 1;
    }

    public function getdel(string $clave): ?string
    {
        // RETURNING hace la lectura y el borrado en una sola operación: un token de un uso no se canjea dos veces.
        $filas = $this->ejecutar('DELETE FROM claves WHERE clave = ? RETURNING valor, vence', [$clave])->fetchAll(PDO::FETCH_NUM);

        return $filas !== [] && ($filas[0][1] === null || (int) $filas[0][1] > time()) ? (string) $filas[0][0] : null;
    }

    public function incr(string $clave): int
    {
        // Una clave vencida empieza de nuevo en 1 y sin vencimiento, como en Redis.
        $filas = $this->ejecutar(
            "INSERT INTO claves (clave, valor, vence) VALUES (?1, '1', NULL)
             ON CONFLICT (clave) DO UPDATE SET
                valor = CASE WHEN vence IS NOT NULL AND vence <= ?2 THEN '1' ELSE CAST(CAST(valor AS INTEGER) + 1 AS TEXT) END,
                vence = CASE WHEN vence IS NOT NULL AND vence <= ?2 THEN NULL ELSE vence END
             RETURNING valor",
            [$clave, time()],
        )->fetchAll(PDO::FETCH_NUM);

        return (int) $filas[0][0];
    }

    public function expire(string $clave, int $segundos): bool
    {
        return $this->ejecutar(
            'UPDATE claves SET vence = ? WHERE clave = ? AND (vence IS NULL OR vence > ?)',
            [time() + $segundos, $clave, time()],
        )->rowCount() > 0;
    }

    /** Segundos restantes; -1 si no vence y -2 si no existe. */
    public function ttl(string $clave): int
    {
        $fila = $this->ejecutar('SELECT vence FROM claves WHERE clave = ? AND (vence IS NULL OR vence > ?)', [$clave, time()])->fetch(PDO::FETCH_NUM);

        return match (true) {
            $fila === false => -2,
            $fila[0] === null => -1,
            default => (int) $fila[0] - time(),
        };
    }

    public function zadd(string $clave, int|float $puntaje, string $miembro): int
    {
        $this->ejecutar(
            'INSERT INTO conjuntos (clave, miembro, puntaje) VALUES (?, ?, ?)
             ON CONFLICT (clave, miembro) DO UPDATE SET puntaje = excluded.puntaje',
            [$clave, $miembro, $puntaje],
        );

        return 1;
    }

    public function zrem(string $clave, string $miembro): int
    {
        return $this->ejecutar('DELETE FROM conjuntos WHERE clave = ? AND miembro = ?', [$clave, $miembro])->rowCount();
    }

    /**
     * @param  array<int, mixed>  $valores
     */
    private function ejecutar(string $sql, array $valores): \PDOStatement
    {
        $sentencia = $this->conexion()->prepare($sql);
        foreach ($valores as $i => $valor) {
            $sentencia->bindValue($i + 1, $valor, match (true) {
                $valor === null => PDO::PARAM_NULL,
                is_int($valor) => PDO::PARAM_INT,
                default => PDO::PARAM_STR,
            });
        }
        $sentencia->execute();

        return $sentencia;
    }

    private function conexion(): PDO
    {
        if ($this->pdo === null) {
            $this->pdo = new PDO('sqlite:'.$this->ruta, options: [PDO::ATTR_ERRMODE => PDO::ERRMODE_EXCEPTION, PDO::ATTR_TIMEOUT => 5]);
            $this->pdo->exec('PRAGMA journal_mode = WAL; PRAGMA synchronous = NORMAL;');
            $this->pdo->exec('CREATE TABLE IF NOT EXISTS claves (clave TEXT PRIMARY KEY, valor TEXT NOT NULL, vence INTEGER) WITHOUT ROWID');
            $this->pdo->exec('CREATE TABLE IF NOT EXISTS conjuntos (clave TEXT, miembro TEXT, puntaje REAL, PRIMARY KEY (clave, miembro)) WITHOUT ROWID');
        }

        return $this->pdo;
    }
}
