import pkg from 'pg';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import bcrypt from 'bcryptjs';

const { Pool } = pkg;
const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

let pool = null;

// Конфигурация подключения к PostgreSQL
const createDbConfig = () => ({
  user: process.env.DB_USER || 'stroika_user',
  host: process.env.DB_HOST || 'localhost',
  database: process.env.DB_NAME || 'stroika_db',
  password: process.env.DB_PASSWORD || 'stroika_password',
  port: parseInt(process.env.DB_PORT) || 5432,
  max: 20, // максимум подключений в пуле
  idleTimeoutMillis: 30000,
  connectionTimeoutMillis: 5000,
  statement_timeout: 30000,
  query_timeout: 30000,
  // Явно устанавливаем кодировку UTF-8
  options: '-c client_encoding=UTF8',
});

export async function initializeDatabase() {
  try {
    const dbConfig = createDbConfig();
    
    console.log('🐘 Инициализация PostgreSQL...');
    console.log(`📡 Подключение: ${dbConfig.host}:${dbConfig.port}`);
    console.log(`🗃️ База данных: ${dbConfig.database}`);
    console.log(`👤 Пользователь: ${dbConfig.user}`);

    pool = new Pool(dbConfig);

    // Проверяем подключение
    const client = await pool.connect();
    console.log('✅ Подключение к PostgreSQL установлено');
    
    // Проверяем версию PostgreSQL
    const versionResult = await client.query('SELECT version()');
    console.log(`📋 PostgreSQL версия: ${versionResult.rows[0].version.split(' ')[1]}`);
    
    client.release();

    // Выполняем миграции
    await runMigrations();
    
    // Создаем администратора по умолчанию
    await createDefaultAdmin();
    
    console.log('🏗️ PostgreSQL инициализирован успешно');
    return pool;

  } catch (error) {
    console.error('❌ Ошибка инициализации PostgreSQL:', error);
    throw error;
  }
}

async function runMigrations() {
  console.log('🔄 Выполнение миграций...');
  
  try {
    const schemaPath = path.join(__dirname, 'schema.sql');
    const schemaSql = fs.readFileSync(schemaPath, 'utf8');
    
    await pool.query(schemaSql);
    console.log('✅ Схема базы данных обновлена');
    
  } catch (error) {
    console.error('❌ Ошибка выполнения миграций:', error);
    throw error;
  }
}

async function createDefaultAdmin() {
  try {
    const defaultUsername = process.env.DEFAULT_ADMIN_USERNAME || 'admin';
    const defaultPassword = process.env.DEFAULT_ADMIN_PASSWORD || 'admin123';
    
    console.log('👤 Проверка администратора по умолчанию...');
    
    // Проверяем, существует ли админ
    const existingAdmin = await pool.query(
      'SELECT id FROM users WHERE username = $1',
      [defaultUsername]
    );
    
    if (existingAdmin.rows.length === 0) {
      // Создаем админа
      const saltRounds = parseInt(process.env.BCRYPT_ROUNDS) || 12;
      const passwordHash = await bcrypt.hash(defaultPassword, saltRounds);
      
      const result = await pool.query(
        'INSERT INTO users (username, password_hash) VALUES ($1, $2) RETURNING id',
        [defaultUsername, passwordHash]
      );
      
      console.log(`✅ Создан администратор: ${defaultUsername} (ID: ${result.rows[0].id})`);
    } else {
      console.log(`✅ Администратор уже существует: ${defaultUsername}`);
    }
  } catch (error) {
    console.error('❌ Ошибка создания администратора:', error);
    // Не прерываем запуск, если не удалось создать админа
  }
}

// Функция для выполнения запросов с параметрами
export async function query(text, params = []) {
  const start = Date.now();
  
  try {
    const result = await pool.query(text, params);
    const duration = Date.now() - start;
    
    if (process.env.NODE_ENV === 'development') {
      console.log('📊 SQL Query:', { 
        text: text.substring(0, 100) + (text.length > 100 ? '...' : ''),
        duration: `${duration}ms`, 
        rows: result.rowCount 
      });
    }
    
    return result;
  } catch (error) {
    const duration = Date.now() - start;
    console.error('❌ Database query error:', {
      text: text.substring(0, 100) + (text.length > 100 ? '...' : ''),
      duration: `${duration}ms`,
      error: error.message
    });
    throw error;
  }
}

// Функция для выполнения транзакций
export async function transaction(callback) {
  const client = await pool.connect();
  
  try {
    await client.query('BEGIN');
    const result = await callback(client);
    await client.query('COMMIT');
    return result;
  } catch (error) {
    await client.query('ROLLBACK');
    throw error;
  } finally {
    client.release();
  }
}

// Получение пула соединений
export function getPool() {
  if (!pool) {
    throw new Error('Database pool not initialized. Call initializeDatabase() first.');
  }
  return pool;
}

// Graceful shutdown
export async function closeDatabase() {
  if (pool) {
    await pool.end();
    console.log('🐘 PostgreSQL pool закрыт');
  }
}

// Мониторинг подключений в development режиме
if (process.env.NODE_ENV === 'development') {
  setInterval(() => {
    if (pool) {
      console.log(`📊 PostgreSQL Pool Stats: 
        Total: ${pool.totalCount}
        Idle: ${pool.idleCount}
        Waiting: ${pool.waitingCount}`);
    }
  }, 60000); // каждую минуту
}
