import React, { useState, useEffect } from 'react';
import { BrowserRouter as Router, Routes, Route, Navigate } from 'react-router-dom';
import { Toaster } from 'react-hot-toast';
import { LanguageProvider } from './contexts/LanguageContext';
import { AuthProvider, useAuth } from './contexts/AuthContext';
import ProtectedRoute from './components/ProtectedRoute';
import Header from './components/Header';
import ProjectList from './components/ProjectList';
import ProjectDetail from './components/ProjectDetail';
import PriceSearchPage from './components/PriceSearchPage';
import LogViewer from './components/LogViewer';
import ErrorBoundary from './components/ErrorBoundary';
import { storageService } from './services/storageService';
import { logger } from './services/loggerService';
import { Project } from './types';

function AppContent() {
  const { isAuthenticated, loading } = useAuth();
  const [projects, setProjects] = useState<Project[]>([]);
  const [projectsLoading, setProjectsLoading] = useState(true);
  const [apiKey, setApiKey] = useState<string>('');
  const [showLogs, setShowLogs] = useState(false);

  useEffect(() => {
    const initializeApp = async () => {
      // Логируем запуск приложения
      logger.success('Приложение запущено');
      logger.info('Система логирования инициализирована');
      logger.info('Все компоненты загружены успешно');
      
      // Загружаем API ключ из localStorage
      const savedApiKey = localStorage.getItem('openai_api_key');
      if (savedApiKey) {
        setApiKey(savedApiKey);
        logger.info('API ключ загружен из localStorage');
      } else {
        logger.warning('API ключ не найден в localStorage');
      }
    };

    initializeApp();
  }, []);

  // Загружаем проекты после успешной аутентификации
  useEffect(() => {
    const loadProjects = async () => {
      if (isAuthenticated && !loading) {
        setProjectsLoading(true);
        try {
          logger.info('Загружаем проекты после аутентификации...');
          const loadedProjects = await storageService.getAllProjects();
          setProjects(loadedProjects);
          logger.success(`Загружено ${loadedProjects.length} проектов`);
        } catch (error) {
          logger.error('Ошибка загрузки проектов:', error);
          setProjects([]); // Очищаем проекты при ошибке
        } finally {
          setProjectsLoading(false);
        }
      } else if (!isAuthenticated && !loading) {
        // Очищаем проекты при выходе из системы
        setProjects([]);
        setProjectsLoading(false);
        logger.info('Проекты очищены - пользователь не аутентифицирован');
      }
    };

    loadProjects();
  }, [isAuthenticated, loading]);

  const handleCreateProject = async (projectData: Omit<Project, 'id' | 'createdAt' | 'updatedAt'>) => {
    try {
      const newProject = await storageService.createProject(projectData);
      setProjects(prev => [...prev, newProject]);
      logger.success(`Создан новый проект: ${newProject.name}`);
    } catch (error) {
      logger.error('Ошибка создания проекта:', error);
    }
  };

  const handleDeleteProject = async (projectId: string) => {
    const project = projects.find(p => p.id === projectId);
    try {
      await storageService.deleteProject(projectId);
      setProjects(prev => prev.filter(p => p.id !== projectId));
      logger.info(`Проект удален: ${project?.name || projectId}`);
    } catch (error) {
      logger.error(`Ошибка удаления проекта: ${projectId}`, error);
    }
  };

  const handleUpdateProject = async (projectId: string, updates: Partial<Project>) => {
    try {
      const updatedProject = await storageService.updateProject(projectId, updates);
      if (updatedProject) {
        setProjects(prev => prev.map(p => p.id === projectId ? updatedProject : p));
      }
    } catch (error) {
      logger.error(`Ошибка обновления проекта: ${projectId}`, error);
    }
  };

  const handleSaveApiKey = (key: string) => {
    setApiKey(key);
    localStorage.setItem('openai_api_key', key);
    logger.success('API ключ сохранен');
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-gray-50 flex items-center justify-center">
        <div className="text-center">
          <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary-600 mx-auto mb-4"></div>
          <p className="text-gray-600">Загрузка...</p>
        </div>
      </div>
    );
  }

  return (
    <LanguageProvider>
      <Router>
        <ProtectedRoute>
          <div className="min-h-screen bg-gray-50">
              <Header 
                apiKey={apiKey} 
                onSaveApiKey={handleSaveApiKey}
                onOpenLogs={() => setShowLogs(true)}
              />
              
              <main className="container mx-auto px-4 py-8">
                <Routes>
                  <Route 
                    path="/" 
                    element={
                      <ProjectList 
                        projects={projects}
                        loading={projectsLoading}
                        onCreateProject={handleCreateProject}
                        onDeleteProject={handleDeleteProject}
                      />
                    } 
                  />
                  <Route 
                    path="/project/:id" 
                    element={
                      <ErrorBoundary>
                        <ProjectDetail 
                          projects={projects}
                          apiKey={apiKey}
                          onUpdateProject={handleUpdateProject}
                        />
                      </ErrorBoundary>
                    } 
                  />
                  <Route 
                    path="/prices" 
                    element={<PriceSearchPage />} 
                  />
                  <Route path="*" element={<Navigate to="/" replace />} />
                </Routes>
              </main>

              <Toaster 
                position="top-right"
                toastOptions={{
                  duration: 4000,
                  style: {
                    background: '#363636',
                    color: '#fff',
                  },
                }}
              />
              
              <LogViewer 
                isOpen={showLogs}
                onClose={() => setShowLogs(false)}
              />
            </div>
          </ProtectedRoute>
        </Router>
    </LanguageProvider>
  );
}

function App() {
  return (
    <AuthProvider>
      <AppContent />
    </AuthProvider>
  );
}

export default App; 