import jwt from 'jsonwebtoken';
import { query } from '../database/connection.js';

const JWT_SECRET = process.env.JWT_SECRET || 'stroika_secret_key_v2';

// Middleware для проверки JWT токена
export function authenticateToken(req, res, next) {
  const authHeader = req.headers['authorization'];
  const token = authHeader && authHeader.split(' ')[1];

  if (!token) {
    return res.status(401).json({ 
      error: 'Токен доступа отсутствует',
      code: 'NO_TOKEN'
    });
  }

  jwt.verify(token, JWT_SECRET, async (err, decoded) => {
    if (err) {
      console.log('JWT verification error:', err.message);
      return res.status(403).json({ 
        error: 'Недействительный токен',
        code: 'INVALID_TOKEN'
      });
    }

    try {
      // Проверяем, что пользователь все еще существует
      const userResult = await query(
        'SELECT id, username FROM users WHERE id = $1',
        [decoded.userId]
      );

      if (userResult.rows.length === 0) {
        return res.status(403).json({ 
          error: 'Пользователь не найден',
          code: 'USER_NOT_FOUND'
        });
      }

      // Добавляем информацию о пользователе в request
      req.user = {
        userId: decoded.userId,
        username: decoded.username,
        ...userResult.rows[0]
      };

      next();
    } catch (error) {
      console.error('Error verifying user in database:', error);
      return res.status(500).json({ 
        error: 'Ошибка проверки пользователя',
        code: 'DB_ERROR'
      });
    }
  });
}

// Middleware для проверки владельца проекта
export async function checkProjectOwnership(req, res, next) {
  try {
    const projectId = req.params.projectId || req.params.id;
    const userId = req.user.userId;

    if (!projectId) {
      return res.status(400).json({ 
        error: 'ID проекта не указан',
        code: 'NO_PROJECT_ID'
      });
    }

    const result = await query(
      'SELECT id, user_id FROM projects WHERE id = $1',
      [projectId]
    );

    if (result.rows.length === 0) {
      return res.status(404).json({ 
        error: 'Проект не найден',
        code: 'PROJECT_NOT_FOUND'
      });
    }

    const project = result.rows[0];
    if (project.user_id !== userId) {
      return res.status(403).json({ 
        error: 'Доступ к проекту запрещен',
        code: 'ACCESS_DENIED'
      });
    }

    // Добавляем проект в request для дальнейшего использования
    req.project = project;
    next();

  } catch (error) {
    console.error('Error checking project ownership:', error);
    return res.status(500).json({ 
      error: 'Ошибка проверки доступа к проекту',
      code: 'DB_ERROR'
    });
  }
}

// Функция создания JWT токена
export function createToken(user) {
  return jwt.sign(
    { 
      userId: user.id, 
      username: user.username 
    },
    JWT_SECRET,
    { 
      expiresIn: process.env.JWT_EXPIRES_IN || '7d' 
    }
  );
}

// Функция проверки токена без middleware (для внутреннего использования)
export function verifyToken(token) {
  try {
    return jwt.verify(token, JWT_SECRET);
  } catch (error) {
    return null;
  }
}
