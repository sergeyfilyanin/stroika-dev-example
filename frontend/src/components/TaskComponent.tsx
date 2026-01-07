import React, { useState, useEffect } from 'react';
import { CheckCircle, Clock, AlertCircle, Edit2, Save, X, Trash2 } from 'lucide-react';
import { Task } from '../types';

interface TaskComponentProps {
  task: Task;
  onUpdate: (taskId: string, updates: Partial<Task>) => void;
  onDelete: (taskId: string) => void;
}

const TaskComponent: React.FC<TaskComponentProps> = ({ task, onUpdate, onDelete }) => {
  const [isEditing, setIsEditing] = useState(false);
  const [showDeleteConfirm, setShowDeleteConfirm] = useState(false);
  const [editData, setEditData] = useState({
    title: task.title,
    description: task.description,
  });

  const getStatusIcon = (status: Task['status']) => {
    switch (status) {
      case 'completed':
        return <CheckCircle className="w-5 h-5 text-green-500" />;
      case 'in-progress':
        return <Clock className="w-5 h-5 text-blue-500" />;
      default:
        return <AlertCircle className="w-5 h-5 text-gray-400" />;
    }
  };

  const getStatusText = (status: Task['status']) => {
    switch (status) {
      case 'completed':
        return 'Завершено';
      case 'in-progress':
        return 'В работе';
      default:
        return 'Ожидает';
    }
  };

  const getStatusColor = (status: Task['status']) => {
    switch (status) {
      case 'completed':
        return 'bg-green-100 text-green-800';
      case 'in-progress':
        return 'bg-blue-100 text-blue-800';
      default:
        return 'bg-gray-100 text-gray-800';
    }
  };

  const handleSave = () => {
    onUpdate(task.id, {
      title: editData.title.trim(),
      description: editData.description.trim(),
    });
    setIsEditing(false);
  };

  const handleCancel = () => {
    setEditData({
      title: task.title,
      description: task.description,
    });
    setIsEditing(false);
  };

  const handleStatusChange = (newStatus: Task['status']) => {
    onUpdate(task.id, { status: newStatus });
  };

  // Обработчик клавиши Escape для закрытия модального окна
  useEffect(() => {
    const handleEscape = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && showDeleteConfirm) {
        setShowDeleteConfirm(false);
      }
    };

    if (showDeleteConfirm) {
      document.addEventListener('keydown', handleEscape);
      return () => document.removeEventListener('keydown', handleEscape);
    }
  }, [showDeleteConfirm]);

  return (
    <div className="card">
      <div className="flex items-start justify-between">
        <div className="flex items-start space-x-3 flex-1">
          {getStatusIcon(task.status)}
          
          <div className="flex-1">
            {isEditing ? (
              <div className="space-y-3">
                <input
                  type="text"
                  value={editData.title}
                  onChange={(e) => setEditData(prev => ({ ...prev, title: e.target.value }))}
                  className="input-field font-medium"
                />
                <textarea
                  value={editData.description}
                  onChange={(e) => setEditData(prev => ({ ...prev, description: e.target.value }))}
                  className="input-field resize-none h-20"
                />
                <div className="flex space-x-2">
                  <button
                    onClick={handleSave}
                    className="btn-primary flex items-center space-x-1"
                  >
                    <Save className="w-4 h-4" />
                    <span>Сохранить</span>
                  </button>
                  <button
                    onClick={handleCancel}
                    className="btn-secondary flex items-center space-x-1"
                  >
                    <X className="w-4 h-4" />
                    <span>Отмена</span>
                  </button>
                </div>
              </div>
            ) : (
              <div>
                <h3 className="font-medium text-gray-900 mb-1">{task.title}</h3>
                {task.description && (
                  <p className="text-gray-600 text-sm mb-3">{task.description}</p>
                )}
                
                <div className="flex items-center space-x-4">
                  <span className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium ${getStatusColor(task.status)}`}>
                    {getStatusText(task.status)}
                  </span>
                  
                  <div className="flex space-x-1">
                    <button
                      onClick={() => handleStatusChange('pending')}
                      className={`px-2 py-1 text-xs rounded ${
                        task.status === 'pending' 
                          ? 'bg-gray-200 text-gray-800' 
                          : 'text-gray-500 hover:bg-gray-100'
                      }`}
                    >
                      Ожидает
                    </button>
                    <button
                      onClick={() => handleStatusChange('in-progress')}
                      className={`px-2 py-1 text-xs rounded ${
                        task.status === 'in-progress' 
                          ? 'bg-blue-200 text-blue-800' 
                          : 'text-gray-500 hover:bg-gray-100'
                      }`}
                    >
                      В работе
                    </button>
                    <button
                      onClick={() => handleStatusChange('completed')}
                      className={`px-2 py-1 text-xs rounded ${
                        task.status === 'completed' 
                          ? 'bg-green-200 text-green-800' 
                          : 'text-gray-500 hover:bg-gray-100'
                      }`}
                    >
                      Завершено
                    </button>
                  </div>
                </div>
              </div>
            )}
          </div>
        </div>
        
        {!isEditing && (
          <div className="flex space-x-2">
            <button
              onClick={() => setIsEditing(true)}
              className="text-gray-400 hover:text-gray-600 transition-colors"
              title="Редактировать задачу"
            >
              <Edit2 className="w-4 h-4" />
            </button>
            <button
              onClick={() => setShowDeleteConfirm(true)}
              className="text-gray-400 hover:text-red-500 transition-colors"
              title="Удалить задачу"
            >
              <Trash2 className="w-4 h-4" />
            </button>
          </div>
        )}
      </div>
      
      {task.images && task.images.length > 0 && (
        <div className="mt-4">
          <h4 className="text-sm font-medium text-gray-700 mb-2">Изображения:</h4>
          <div className="flex space-x-2 overflow-x-auto">
            {task.images.map((image, index) => (
              <img
                key={index}
                src={image}
                alt={`Изображение ${index + 1}`}
                className="w-16 h-16 object-cover rounded border"
              />
            ))}
          </div>
        </div>
      )}
      
      <div className="mt-4 pt-3 border-t border-gray-200">
        <p className="text-xs text-gray-500">
          Создано: {new Date(task.createdAt).toLocaleDateString('ru-RU')}
          {task.updatedAt !== task.createdAt && (
            <span className="ml-4">
              Обновлено: {new Date(task.updatedAt).toLocaleDateString('ru-RU')}
            </span>
          )}
        </p>
      </div>

      {/* Модальное окно подтверждения удаления */}
      {showDeleteConfirm && (
        <div 
          className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50"
          onClick={() => setShowDeleteConfirm(false)}
        >
          <div 
            className="bg-white rounded-lg p-6 w-full max-w-md mx-4 shadow-xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center mb-4">
              <div className="flex-shrink-0 w-10 h-10 bg-red-100 rounded-full flex items-center justify-center">
                <Trash2 className="w-5 h-5 text-red-600" />
              </div>
              <div className="ml-4">
                <h3 className="text-lg font-semibold text-gray-900">Удалить задачу</h3>
                <p className="text-sm text-gray-500">Это действие нельзя отменить</p>
              </div>
            </div>
            
            <p className="text-gray-700 mb-6">
              Вы уверены, что хотите удалить задачу <strong>"{task.title}"</strong>?
            </p>
            
            <div className="flex space-x-3">
              <button
                onClick={() => {
                  onDelete(task.id);
                  setShowDeleteConfirm(false);
                }}
                className="flex-1 bg-red-600 text-white px-4 py-2 rounded-lg hover:bg-red-700 transition-colors font-medium"
              >
                Удалить
              </button>
              <button
                onClick={() => setShowDeleteConfirm(false)}
                className="flex-1 bg-gray-200 text-gray-800 px-4 py-2 rounded-lg hover:bg-gray-300 transition-colors font-medium"
              >
                Отмена
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default TaskComponent; 