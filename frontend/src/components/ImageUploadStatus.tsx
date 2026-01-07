import React from 'react';
import { Image as ImageIcon, CheckCircle } from 'lucide-react';

interface ImageUploadStatusProps {
  images: string[];
  isUploading?: boolean;
  uploadProgress?: number;
}

const ImageUploadStatus: React.FC<ImageUploadStatusProps> = ({
  images,
  isUploading = false,
  uploadProgress = 0
}) => {
  if (images.length === 0) {
    return null;
  }

  return (
    <div className="bg-blue-50 border border-blue-200 rounded-lg p-3 mb-3">
      <div className="flex items-center justify-between">
        <div className="flex items-center space-x-2">
          <ImageIcon className="w-4 h-4 text-blue-600" />
          <span className="text-sm font-medium text-blue-800">
            {isUploading ? 'Отправка изображений...' : `${images.length} изображений готово`}
          </span>
        </div>
        <div className="flex items-center space-x-1">
          <CheckCircle className="w-4 h-4 text-green-500" />
        </div>
      </div>
      
      {isUploading && (
        <div className="mt-2">
          <div className="w-full bg-blue-200 rounded-full h-2">
            <div 
              className="bg-blue-600 h-2 rounded-full transition-all duration-300"
              style={{ width: `${uploadProgress}%` }}
            ></div>
          </div>
        </div>
      )}
      
      <div className="mt-2 flex flex-wrap gap-1">
        {images.map((image, index) => (
          <div key={index} className="relative">
            <img
              src={image}
              alt={`Изображение ${index + 1}`}
              className="w-8 h-8 object-cover rounded border border-blue-300"
            />
            {isUploading && (
              <div className="absolute inset-0 bg-blue-500 bg-opacity-50 rounded flex items-center justify-center">
                <div className="w-3 h-3 border border-white border-t-transparent rounded-full animate-spin"></div>
              </div>
            )}
          </div>
        ))}
      </div>
    </div>
  );
};

export default ImageUploadStatus; 