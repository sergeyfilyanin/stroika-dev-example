import React, { createContext, useContext, useState, useEffect, ReactNode } from 'react';
import { apiService } from '../services/apiService';
import { logger } from '../services/loggerService';
import { clearLegacyAuthData, debugAuthStatus } from '../utils/authUtils';

interface AuthContextType {
  isAuthenticated: boolean;
  login: (username: string, password: string) => Promise<boolean>;
  logout: () => Promise<void>;
  loading: boolean;
  user: { id: number; username: string } | null;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

interface AuthProviderProps {
  children: ReactNode;
}

export const AuthProvider: React.FC<AuthProviderProps> = ({ children }) => {
  const [isAuthenticated, setIsAuthenticated] = useState<boolean>(false);
  const [loading, setLoading] = useState<boolean>(true);
  const [user, setUser] = useState<{ id: number; username: string } | null>(null);

  useEffect(() => {
    // Очищаем устаревшие данные при запуске
    clearLegacyAuthData();
    
    // Отладочная информация
    if (process.env.NODE_ENV === 'development') {
      debugAuthStatus();
    }
    
    checkAuthStatus();
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  const checkAuthStatus = async () => {
    try {
      if (apiService.isAuthenticated()) {
        // Проверяем валидность токена через API
        try {
          const currentUser = await apiService.getCurrentUser();
          setIsAuthenticated(true);
          setUser(currentUser);
          logger.success('Пользователь аутентифицирован через API');
        } catch (error) {
          // Токен недействителен, очищаем его
          logger.warning('Токен недействителен, очищаем аутентификацию');
          apiService.clearToken();
          setIsAuthenticated(false);
          setUser(null);
        }
      } else {
        // Нет токена - пользователь не аутентифицирован
        setIsAuthenticated(false);
        setUser(null);
      }
    } catch (error) {
      logger.warning('Ошибка проверки статуса аутентификации, пользователь не аутентифицирован');
      setIsAuthenticated(false);
      setUser(null);
      apiService.clearToken();
    } finally {
      setLoading(false);
    }
  };

  const login = async (username: string, password: string): Promise<boolean> => {
    try {
      // Авторизация только через API
      const response = await apiService.login(username, password);
      setIsAuthenticated(true);
      setUser(response.user);
      logger.success('Успешная авторизация через API');
      return true;
    } catch (error: any) {
      logger.error('Ошибка авторизации:', error);
      setIsAuthenticated(false);
      setUser(null);
      
      // Пробрасываем ошибку с конкретным сообщением
      throw new Error(error.message || 'Ошибка авторизации');
    }
  };

  const logout = async (): Promise<void> => {
    try {
      await apiService.logout();
      logger.success('Успешный выход через API');
    } catch (error) {
      logger.warning('Ошибка выхода через API, очищаем локальные данные');
      // Очищаем токен даже при ошибке API
      apiService.clearToken();
    }
    
    // Очищаем локальное состояние
    setIsAuthenticated(false);
    setUser(null);
  };

  const value: AuthContextType = {
    isAuthenticated,
    login,
    logout,
    loading,
    user
  };

  return (
    <AuthContext.Provider value={value}>
      {children}
    </AuthContext.Provider>
  );
};

export const useAuth = (): AuthContextType => {
  const context = useContext(AuthContext);
  if (context === undefined) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
};