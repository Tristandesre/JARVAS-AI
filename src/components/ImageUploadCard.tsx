import React, { useRef, useState } from 'react';
import { Upload, CheckCircle2, Camera, RefreshCw } from 'lucide-react';
import { STUDIO_CHARACTERS } from '../data/choreographyCatalog';

interface ImageUploadCardProps {
  imageSrc: string | null;
  onImageSelected: (src: string, file?: File) => void;
  detectedMeta?: {
    detectedHair?: string;
    detectedWardrobe?: string;
  };
  preserveFace?: boolean;
  preserveClothing?: boolean;
}

export const ImageUploadCard: React.FC<ImageUploadCardProps> = ({
  imageSrc,
  onImageSelected,
  detectedMeta,
  preserveFace = true,
  preserveClothing = true,
}) => {
  const fileInputRef = useRef<HTMLInputElement>(null);
  const cameraInputRef = useRef<HTMLInputElement>(null);
  const [isDragging, setIsDragging] = useState(false);
  const [uploadError, setUploadError] = useState<string | null>(null);

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    processFile(file);
  };

  const processFile = (file: File) => {
    if (!file.type.match(/^image\//i)) {
      setUploadError('Please upload a valid JPG, PNG, or WEBP image file.');
      return;
    }

    setUploadError(null);
    const reader = new FileReader();
    reader.onload = (event) => {
      if (typeof event.target?.result === 'string') {
        onImageSelected(event.target.result, file);
      }
    };
    reader.readAsDataURL(file);
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(false);
    const file = e.dataTransfer.files?.[0];
    if (file) {
      processFile(file);
    }
  };

  const selectedCharacter = STUDIO_CHARACTERS.find((c) => c.imagePath === imageSrc);

  return (
    <div className="studio-panel rounded-2xl p-4 sm:p-5 flex flex-col h-full">
      {/* Header */}
      <div className="flex items-center justify-between pb-3 border-b border-white/10 gap-2">
        <div className="flex items-center gap-2.5 min-w-0">
          <div className="w-8 h-8 rounded-lg bg-violet-500/15 border border-violet-500/30 flex items-center justify-center text-violet-300 font-mono text-xs font-bold shrink-0">
            02
          </div>
          <div className="min-w-0">
            <h3 className="text-sm font-bold text-white tracking-wide uppercase truncate">
              Target Person Photo
            </h3>
            <p className="text-xs text-slate-400 truncate">
              Upload full-body or portrait photo to animate with dance motion
            </p>
          </div>
        </div>

        {imageSrc && (
          <div className="flex items-center gap-1.5 text-xs text-emerald-400 font-medium shrink-0">
            <CheckCircle2 className="w-4 h-4" />
            <span>Loaded</span>
          </div>
        )}
      </div>

      {uploadError && (
        <div className="mt-3 p-2.5 rounded-xl bg-red-950/40 border border-red-500/40 text-xs text-red-200">
          {uploadError}
        </div>
      )}

      {/* Main Preview / Dropzone */}
      <div className="mt-4 flex-1 flex flex-col">
        {imageSrc ? (
          <div
            onDragOver={(e) => {
              e.preventDefault();
              setIsDragging(true);
            }}
            onDragLeave={() => setIsDragging(false)}
            onDrop={handleDrop}
            className={`relative rounded-xl overflow-hidden bg-black/80 border flex items-center justify-center min-h-[260px] sm:min-h-[300px] max-h-[360px] transition-colors ${
              isDragging ? 'border-violet-400' : 'border-white/10'
            }`}
          >
            <img
              src={imageSrc}
              alt="Target person for dance motion transfer"
              className="w-full h-full object-contain max-h-[360px]"
            />

            {/* Top Action Overlay */}
            <div className="absolute top-3 inset-x-3 flex items-center justify-between gap-2">
              <div className="px-2.5 py-1 rounded-lg bg-black/80 backdrop-blur-md border border-white/10 text-[11px] font-mono text-slate-200 truncate">
                {selectedCharacter ? selectedCharacter.name : 'Uploaded Subject'}
              </div>

              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  className="px-3 py-1.5 text-xs font-semibold text-white bg-violet-600/90 hover:bg-violet-500 rounded-lg border border-violet-400/40 transition-colors min-h-[34px] flex items-center gap-1.5 whitespace-nowrap"
                >
                  <RefreshCw className="w-3.5 h-3.5" />
                  <span>Replace Photo</span>
                </button>
                <button
                  type="button"
                  onClick={() => cameraInputRef.current?.click()}
                  className="px-2.5 py-1.5 text-xs text-slate-200 bg-black/80 hover:bg-slate-800 rounded-lg border border-white/15 transition-colors min-h-[34px] sm:hidden"
                  title="Take photo with camera"
                >
                  <Camera className="w-3.5 h-3.5 text-violet-300" />
                </button>
              </div>
            </div>

            {/* Bottom Preservation Summary */}
            <div className="absolute bottom-3 inset-x-3 p-2.5 rounded-xl bg-black/85 backdrop-blur-md border border-white/10 text-[11px] text-slate-300 flex items-center justify-between gap-2">
              <span className="truncate">
                {detectedMeta?.detectedWardrobe || selectedCharacter?.clothing || 'Custom Person Photo'}
              </span>
              <span className="font-mono text-violet-300 whitespace-nowrap shrink-0">
                Face: {preserveFace ? 'Locked' : 'Flex'} · Outfit: {preserveClothing ? 'Locked' : 'Flex'}
              </span>
            </div>
          </div>
        ) : (
          <div
            onDragOver={(e) => {
              e.preventDefault();
              setIsDragging(true);
            }}
            onDragLeave={() => setIsDragging(false)}
            onDrop={handleDrop}
            className={`border-2 border-dashed rounded-xl p-6 sm:p-8 flex flex-col items-center justify-center text-center transition-all min-h-[260px] flex-1 ${
              isDragging
                ? 'border-violet-400 bg-violet-950/20'
                : 'border-white/15 hover:border-violet-500/40 bg-[#0b0d15]'
            }`}
          >
            <div className="w-12 h-12 rounded-2xl bg-violet-600/15 border border-violet-500/30 flex items-center justify-center text-violet-300 mb-3">
              <Upload className="w-6 h-6" />
            </div>
            <h4 className="text-sm font-semibold text-white mb-1">
              Upload Target Person Photo
            </h4>
            <p className="text-xs text-slate-400 max-w-xs mb-4">
              JPG, PNG, or WEBP from your device gallery or camera. Preserves face, hair, and clothing.
            </p>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className="px-4 py-2.5 text-xs font-bold text-white bg-gradient-to-r from-violet-600 to-indigo-600 hover:from-violet-500 hover:to-indigo-500 rounded-xl transition-all min-h-[42px]"
              >
                Choose Photo
              </button>
              <button
                type="button"
                onClick={() => cameraInputRef.current?.click()}
                className="px-3 py-2.5 text-xs font-medium text-slate-200 bg-white/5 hover:bg-white/10 rounded-xl border border-white/10 transition-colors min-h-[42px] flex items-center gap-1.5"
              >
                <Camera className="w-4 h-4 text-indigo-400" />
                <span>Camera</span>
              </button>
            </div>
          </div>
        )}

        {/* Hidden inputs */}
        <input
          ref={fileInputRef}
          type="file"
          accept="image/*"
          onChange={handleFileChange}
          className="hidden"
        />
        <input
          ref={cameraInputRef}
          type="file"
          accept="image/*"
          capture="user"
          onChange={handleFileChange}
          className="hidden"
        />

        {/* Sample Studio Subjects */}
        <div className="mt-4 pt-3 border-t border-white/10">
          <div className="flex items-center justify-between mb-2">
            <span className="text-[11px] font-semibold text-slate-400 uppercase tracking-wider font-mono">
              Studio Sample Subjects
            </span>
            <span className="text-[11px] text-slate-500 font-mono">1-Click Load</span>
          </div>

          <div className="grid grid-cols-2 gap-2">
            {STUDIO_CHARACTERS.slice(0, 4).map((preset) => (
              <button
                key={preset.id}
                type="button"
                onClick={() => {
                  setUploadError(null);
                  onImageSelected(preset.imagePath);
                }}
                className={`p-2 rounded-xl border text-left flex items-center gap-2.5 transition-all min-h-[52px] ${
                  imageSrc === preset.imagePath
                    ? 'border-violet-400/60 bg-violet-950/30'
                    : 'border-white/10 hover:border-white/20 bg-[#0c0f18]'
                }`}
              >
                <img
                  src={preset.imagePath}
                  alt={preset.name}
                  className="w-9 h-9 rounded-lg object-cover object-top border border-white/10 shrink-0"
                />
                <div className="overflow-hidden min-w-0">
                  <div className="text-xs font-semibold text-white truncate">{preset.name}</div>
                  <div className="text-[10px] text-slate-400 truncate">{preset.tag}</div>
                </div>
              </button>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
};
