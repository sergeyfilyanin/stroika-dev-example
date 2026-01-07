import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { Plus, Trash2, Calendar, FileText, ShoppingCart } from 'lucide-react';
import { Project } from '../types';
import { useLanguage } from '../contexts/LanguageContext';
import toast from 'react-hot-toast';

interface ProjectListProps {
  projects: Project[];
  loading?: boolean;
  onCreateProject: (project: Omit<Project, 'id' | 'createdAt' | 'updatedAt'>) => void;
  onDeleteProject: (id: string) => void;
}

const ProjectList: React.FC<ProjectListProps> = ({ projects, loading = false, onCreateProject, onDeleteProject }) => {
  const { t, language } = useLanguage();
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [newProject, setNewProject] = useState({
    name: '',
    description: '',
  });

  const handleCreateProject = (e: React.FormEvent) => {
    e.preventDefault();
    
    if (!newProject.name.trim()) {
      toast.error(t.enterProjectName);
      return;
    }

    onCreateProject({
      name: newProject.name.trim(),
      description: newProject.description.trim(),
      tasks: [],
      chatHistory: [],
      images: [],
      documents: [],
    });

    setNewProject({ name: '', description: '' });
    setShowCreateModal(false);
    toast.success(t.projectCreated);
  };

  const handleDeleteProject = (id: string, name: string) => {
    if (window.confirm(`${t.deleteProject} "${name}"?`)) {
      onDeleteProject(id);
      toast.success(t.projectDeleted);
    }
  };

  const formatDate = (date: Date) => {
    return new Intl.DateTimeFormat(language === 'ru' ? 'ru-RU' : language === 'de' ? 'de-DE' : 'en-US', {
      day: '2-digit',
      month: '2-digit',
      year: 'numeric',
    }).format(date);
  };

  return (
    <div>
      <div className="flex items-center justify-between mb-8">
        <h1 className="text-3xl font-bold text-gray-900">{t.myProjects}</h1>
        <div className="flex space-x-3">
          <Link
            to="/prices"
            className="btn-secondary flex items-center space-x-2"
          >
            <ShoppingCart className="w-5 h-5" />
            <span>Поиск цен</span>
          </Link>
          <button
            onClick={() => setShowCreateModal(true)}
            className="btn-primary flex items-center space-x-2"
          >
            <Plus className="w-5 h-5" />
            <span>{t.newProject}</span>
          </button>
        </div>
      </div>

      {loading ? (
        <div className="text-center py-12">
          <div className="animate-spin rounded-full h-16 w-16 border-b-2 border-blue-600 mx-auto mb-4"></div>
          <p className="text-gray-500">Загружаем проекты...</p>
        </div>
      ) : projects.length === 0 ? (
        <div className="text-center py-12">
          <FileText className="w-16 h-16 text-gray-400 mx-auto mb-4" />
          <h3 className="text-lg font-medium text-gray-900 mb-2">{t.noProjects}</h3>
          <p className="text-gray-500 mb-6">{t.createFirstProject}</p>
          <button
            onClick={() => setShowCreateModal(true)}
            className="btn-primary"
          >
            {t.createProject}
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {projects.map((project) => (
            <div key={project.id} className="card hover:shadow-md transition-shadow">
              <div className="flex items-start justify-between mb-4">
                <h3 className="text-lg font-semibold text-gray-900 truncate">
                  {project.name}
                </h3>
                <button
                  onClick={() => handleDeleteProject(project.id, project.name)}
                  className="text-gray-400 hover:text-red-500 transition-colors"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
              
              <p className="text-gray-600 text-sm mb-4 line-clamp-2">
                {project.description || t.noDescription}
              </p>
              
              <div className="flex items-center justify-between text-sm text-gray-500 mb-4">
                <div className="flex items-center space-x-1">
                  <Calendar className="w-4 h-4" />
                  <span>{formatDate(project.updatedAt)}</span>
                </div>
                <span>{project.tasks.length} {t.tasks}</span>
              </div>
              
              <Link
                to={`/project/${project.id}`}
                className="btn-primary w-full text-center"
              >
                {t.openProject}
              </Link>
            </div>
          ))}
        </div>
      )}

      {/* Модальное окно создания проекта */}
      {showCreateModal && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50">
          <div className="bg-white rounded-lg p-6 w-full max-w-md mx-4">
            <h3 className="text-lg font-semibold mb-4">{t.newProject}</h3>
            
            <form onSubmit={handleCreateProject}>
              <div className="mb-4">
                <label className="block text-sm font-medium text-gray-700 mb-2">
                  {t.projectName} *
                </label>
                <input
                  type="text"
                  value={newProject.name}
                  onChange={(e) => setNewProject(prev => ({ ...prev, name: e.target.value }))}
                  placeholder="e.g., Kitchen Renovation"
                  className="input-field"
                  required
                />
              </div>
              
              <div className="mb-6">
                <label className="block text-sm font-medium text-gray-700 mb-2">
                  {t.description}
                </label>
                <textarea
                  value={newProject.description}
                  onChange={(e) => setNewProject(prev => ({ ...prev, description: e.target.value }))}
                  placeholder="Brief project description..."
                  className="input-field resize-none h-24"
                />
              </div>

              <div className="flex space-x-3">
                <button
                  type="submit"
                  className="btn-primary flex-1"
                >
                  {t.createProject}
                </button>
                <button
                  type="button"
                  onClick={() => setShowCreateModal(false)}
                  className="btn-secondary flex-1"
                >
                  {t.cancel}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};

export default ProjectList; 