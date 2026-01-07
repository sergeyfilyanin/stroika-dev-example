import express from 'express';
import bcrypt from 'bcryptjs';
import { query } from '../database/connection.js';
import { createToken, authenticateToken } from '../middleware/auth.js';
import { validate, authSchema } from '../middleware/validation.js';

const router = express.Router();

// Вход в систему
router.post('/login', validate(authSchema.login), async (req, res) => {
  try {
    const { username, password } = req.body;

    // Ищем пользователя
    const result = await query(
      'SELECT id, username, password_hash FROM users WHERE username = $1',
      [username]
    );

    if (result.rows.length === 0) {
      return res.status(401).json({ 
        error: 'Неверные учетные данные',
        code: 'INVALID_CREDENTIALS'
      });
    }

    const user = result.rows[0];

    // Проверяем пароль
    const isPasswordValid = await bcrypt.compare(password, user.password_hash);
    
    if (!isPasswordValid) {
      return res.status(401).json({ 
        error: 'Неверные учетные данные',
        code: 'INVALID_CREDENTIALS'
      });
    }

    // Создаем JWT токен
    const token = createToken(user);

    console.log(`✅ Пользователь ${username} успешно вошел в систему`);

    res.json({
      message: 'Успешный вход',
      token,
      user: { 
        id: user.id, 
        username: user.username 
      }
    });

  } catch (error) {
    console.error('Ошибка входа:', error);
    res.status(500).json({ 
      error: 'Ошибка сервера при входе',
      code: 'SERVER_ERROR'
    });
  }
});

// Регистрация пользователя
router.post('/register', validate(authSchema.register), async (req, res) => {
  try {
    const { username, password, email, firstName, lastName } = req.body;

    // Проверяем, существует ли пользователь
    const existingUser = await query(
      'SELECT id FROM users WHERE username = $1 OR ($2 IS NOT NULL AND email = $2)',
      [username, email]
    );

    if (existingUser.rows.length > 0) {
      return res.status(409).json({ 
        error: 'Пользователь с таким именем или email уже существует',
        code: 'USER_EXISTS'
      });
    }

    // Хешируем пароль
    const saltRounds = parseInt(process.env.BCRYPT_ROUNDS) || 12;
    const passwordHash = await bcrypt.hash(password, saltRounds);

    // Создаем пользователя
    const result = await query(`
      INSERT INTO users (username, password_hash, email, first_name, last_name)
      VALUES ($1, $2, $3, $4, $5)
      RETURNING id, username, email, first_name, last_name
    `, [username, passwordHash, email, firstName, lastName]);

    const newUser = result.rows[0];

    // Создаем базовые настройки пользователя
    await query(`
      INSERT INTO user_settings (user_id, setting_key, setting_value)
      VALUES 
        ($1, 'theme', '"light"'),
        ($1, 'language', '"ru"'),
        ($1, 'notifications', '{"email": true, "push": true}')
    `, [newUser.id]);

    // Создаем JWT токен
    const token = createToken(newUser);

    console.log(`✅ Зарегистрирован новый пользователь: ${username} (ID: ${newUser.id})`);

    res.status(201).json({
      message: 'Пользователь успешно зарегистрирован',
      token,
      user: {
        id: newUser.id,
        username: newUser.username,
        email: newUser.email,
        firstName: newUser.first_name,
        lastName: newUser.last_name
      }
    });

  } catch (error) {
    console.error('Ошибка регистрации:', error);
    res.status(500).json({ 
      error: 'Ошибка сервера при регистрации',
      code: 'SERVER_ERROR'
    });
  }
});

// Проверка токена и получение текущего пользователя
router.get('/me', authenticateToken, async (req, res) => {
  try {
    const result = await query(`
      SELECT u.id, u.username, u.email, u.first_name, u.last_name, u.created_at,
             COUNT(DISTINCT p.id) as projects_count,
             COUNT(DISTINCT ai.id) as ai_sessions_count
      FROM users u
      LEFT JOIN projects p ON u.id = p.user_id
      LEFT JOIN ai_sessions ai ON u.id = ai.user_id
      WHERE u.id = $1
      GROUP BY u.id, u.username, u.email, u.first_name, u.last_name, u.created_at
    `, [req.user.userId]);

    if (result.rows.length === 0) {
      return res.status(404).json({ 
        error: 'Пользователь не найден',
        code: 'USER_NOT_FOUND'
      });
    }

    const user = result.rows[0];

    res.json({
      user: {
        id: user.id,
        username: user.username,
        email: user.email,
        firstName: user.first_name,
        lastName: user.last_name,
        createdAt: user.created_at,
        stats: {
          projectsCount: parseInt(user.projects_count),
          aiSessionsCount: parseInt(user.ai_sessions_count)
        }
      }
    });

  } catch (error) {
    console.error('Ошибка получения пользователя:', error);
    res.status(500).json({ 
      error: 'Ошибка сервера при получении данных пользователя',
      code: 'SERVER_ERROR'
    });
  }
});

// Выход из системы (на клиентской стороне просто удаляется токен)
router.post('/logout', authenticateToken, (req, res) => {
  // В текущей реализации JWT токены stateless, 
  // так что logout происходит на клиенте
  // В будущем можно добавить blacklist токенов
  
  console.log(`✅ Пользователь ${req.user.username} вышел из системы`);
  
  res.json({ 
    message: 'Успешный выход',
    code: 'LOGOUT_SUCCESS'
  });
});

// Обновление профиля пользователя
router.patch('/profile', authenticateToken, async (req, res) => {
  try {
    const { email, firstName, lastName } = req.body;
    const userId = req.user.userId;

    // Проверяем, что email не занят другим пользователем
    if (email) {
      const emailCheck = await query(
        'SELECT id FROM users WHERE email = $1 AND id != $2',
        [email, userId]
      );

      if (emailCheck.rows.length > 0) {
        return res.status(409).json({
          error: 'Этот email уже используется другим пользователем',
          code: 'EMAIL_EXISTS'
        });
      }
    }

    // Обновляем профиль
    const result = await query(`
      UPDATE users 
      SET email = COALESCE($1, email),
          first_name = COALESCE($2, first_name),
          last_name = COALESCE($3, last_name),
          updated_at = CURRENT_TIMESTAMP
      WHERE id = $4
      RETURNING id, username, email, first_name, last_name
    `, [email, firstName, lastName, userId]);

    const updatedUser = result.rows[0];

    console.log(`✅ Профиль пользователя ${req.user.username} обновлен`);

    res.json({
      message: 'Профиль успешно обновлен',
      user: {
        id: updatedUser.id,
        username: updatedUser.username,
        email: updatedUser.email,
        firstName: updatedUser.first_name,
        lastName: updatedUser.last_name
      }
    });

  } catch (error) {
    console.error('Ошибка обновления профиля:', error);
    res.status(500).json({
      error: 'Ошибка сервера при обновлении профиля',
      code: 'SERVER_ERROR'
    });
  }
});

export default router;
