/**
 * Утилиты для работы с аутентификацией
 */

import { logger } from '../services/loggerService';

/**
 * Очищает старые данные аутентификации из localStorage
 * Вызывается при запуске приложения для миграции от старой системы аутентификации
 */
export function clearLegacyAuthData(): void {
  const legacyKeys = [
    'isAuthenticated',
    'stroika_projects', // Очищаем старые проекты, будем использовать только API
  ];

  let clearedCount = 0;
  
  legacyKeys.forEach(key => {
    if (localStorage.getItem(key) !== null) {
      localStorage.removeItem(key);
      clearedCount++;
      logger.info(`Очищен устаревший ключ localStorage: ${key}`);
    }
  });

  if (clearedCount > 0) {
    logger.success(`Очищено ${clearedCount} устаревших записей localStorage`);
  }
}

/**
 * Проверяет и показывает информацию о текущей аутентификации
 */
export function debugAuthStatus(): void {
  const authToken = localStorage.getItem('auth_token');
  
  if (authToken) {
    try {
      // Декодируем JWT payload (без проверки подписи)
      const payload = JSON.parse(atob(authToken.split('.')[1]));
      const expirationDate = new Date(payload.exp * 1000);
      const now = new Date();
      
      logger.info('Auth Debug Info:', {
        hasToken: true,
        username: payload.username,
        userId: payload.userId,
        expiresAt: expirationDate.toISOString(),
        isExpired: now > expirationDate,
        timeUntilExpiry: expirationDate.getTime() - now.getTime()
      });
    } catch (error) {
      logger.warning('Не удалось декодировать JWT токен:', error);
    }
  } else {
    logger.info('Auth Debug Info: Токен отсутствует');
  }
}
