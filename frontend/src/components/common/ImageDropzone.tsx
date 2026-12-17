import React, { useRef, useState } from 'react';
import { Dialog, DialogContent, DialogTitle, IconButton } from '@mui/material';
import CloudUploadOutlinedIcon from '@mui/icons-material/CloudUploadOutlined';
import CloseOutlinedIcon from '@mui/icons-material/CloseOutlined';
import DeleteOutlineOutlinedIcon from '@mui/icons-material/DeleteOutlineOutlined';
import ImageOutlinedIcon from '@mui/icons-material/ImageOutlined';
import VisibilityOutlinedIcon from '@mui/icons-material/VisibilityOutlined';
import ZoomInOutlinedIcon from '@mui/icons-material/ZoomInOutlined';
import { hotToastMessage } from '../../utils/hotToast';
import {
    IMAGE_ACCEPT_ATTR,
    MAX_IMAGE_SIZE_MB,
    SUPPORTED_IMAGE_FORMATS_LABEL,
    validateImageFile,
} from '../../utils/validateFile';

export interface ImageDropzoneProps {
    label?: string;
    required?: boolean;
    helperText?: string;
    previewUrl?: string | null;
    fileName?: string | null;
    error?: string;
    onFileSelect: (file: File) => void;
    onClear?: () => void;
    disabled?: boolean;
    compact?: boolean;
    previewShape?: 'rounded' | 'circle' | 'banner';
    previewAlt?: string;
    placeholderIcon?: React.ReactNode;
    uploadButtonLabel?: string;
}

const ImageDropzone: React.FC<ImageDropzoneProps> = ({
    label,
    required = false,
    helperText,
    previewUrl,
    fileName,
    error,
    onFileSelect,
    onClear,
    disabled = false,
    compact = false,
    previewShape = 'rounded',
    previewAlt = 'Selected image preview',
    placeholderIcon,
    uploadButtonLabel,
}) => {
    const fileInputRef = useRef<HTMLInputElement | null>(null);
    const dragDepthRef = useRef(0);
    const [isDragging, setIsDragging] = useState(false);
    const [localError, setLocalError] = useState<string | null>(null);
    const [isPreviewOpen, setIsPreviewOpen] = useState(false);

    const effectiveError = error || localError;
    const hasPreview = Boolean(previewUrl);

    const handlePickedFile = (file?: File): void => {
        if (!file || disabled) return;
        const validation = validateImageFile(file);
        if (!validation.valid) {
            setLocalError(validation.message);
            hotToastMessage(validation.message, 'error');
            return;
        }
        setLocalError(null);
        onFileSelect(file);
    };

    const handleInputChange = (e: React.ChangeEvent<HTMLInputElement>): void => {
        const file = e.target.files?.[0];
        handlePickedFile(file);
        e.target.value = '';
    };

    const isFileTransfer = (e: React.DragEvent<HTMLDivElement>): boolean =>
        Array.from(e.dataTransfer?.types ?? []).includes('Files');

    const handleDragEnter = (e: React.DragEvent<HTMLDivElement>): void => {
        if (!isFileTransfer(e)) return;
        e.preventDefault();
        e.stopPropagation();
        if (disabled) return;
        dragDepthRef.current += 1;
        setIsDragging(true);
    };

    const handleDragOver = (e: React.DragEvent<HTMLDivElement>): void => {
        if (!isFileTransfer(e)) return;
        e.preventDefault();
        e.stopPropagation();
        if (disabled) return;
        e.dataTransfer.dropEffect = 'copy';
        if (!isDragging) setIsDragging(true);
    };

    const handleDragLeave = (e: React.DragEvent<HTMLDivElement>): void => {
        if (!isFileTransfer(e)) return;
        e.preventDefault();
        e.stopPropagation();
        dragDepthRef.current = Math.max(0, dragDepthRef.current - 1);
        if (dragDepthRef.current === 0) {
            setIsDragging(false);
        }
    };

    const handleDrop = (e: React.DragEvent<HTMLDivElement>): void => {
        if (!isFileTransfer(e)) return;
        e.preventDefault();
        e.stopPropagation();
        dragDepthRef.current = 0;
        setIsDragging(false);
        if (disabled) return;

        const file = e.dataTransfer.files?.[0];
        handlePickedFile(file);
    };

    const openFileBrowser = (): void => {
        if (!disabled) {
            fileInputRef.current?.click();
        }
    };

    const previewContainerClass =
        previewShape === 'circle'
            ? compact
                ? 'w-14 h-14 rounded-full'
                : 'w-16 h-16 rounded-full'
            : previewShape === 'banner'
              ? 'w-full h-36 rounded-xl'
              : compact
                ? 'w-16 h-16 rounded-xl'
                : 'w-20 h-20 rounded-xl';

    const dropzoneContainerClass = [
        'relative rounded-2xl border-2 border-dashed transition-all duration-150',
        compact ? 'p-3.5' : 'p-4',
        disabled
            ? 'opacity-60 cursor-not-allowed bg-slate-100 border-slate-200 dark:bg-slate-900 dark:border-slate-800'
            : '',
        isDragging
            ? 'border-indigo-500 bg-indigo-50/80 ring-4 ring-indigo-500/15 dark:border-indigo-400 dark:bg-indigo-500/20'
            : effectiveError
              ? 'border-rose-300 bg-rose-50/40 dark:border-rose-500/40 dark:bg-rose-500/10'
              : 'border-slate-300 bg-slate-50/80 hover:border-slate-400 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900/70 dark:hover:border-slate-500 dark:hover:bg-slate-900',
    ]
        .filter(Boolean)
        .join(' ');

    return (
        <div className="space-y-1.5">
            {label && (
                <div className="flex items-center justify-between gap-2">
                    <p className="text-xs font-semibold text-slate-800">
                        {label} {required && <span className="text-rose-500">*</span>}
                    </p>
                    <span className="text-[11px] font-medium text-slate-500">
                        {SUPPORTED_IMAGE_FORMATS_LABEL} · Max {MAX_IMAGE_SIZE_MB} MB
                    </span>
                </div>
            )}

            <input
                ref={fileInputRef}
                type="file"
                accept={IMAGE_ACCEPT_ATTR}
                onChange={handleInputChange}
                className="hidden"
                disabled={disabled}
            />

            <div
                onDragEnter={handleDragEnter}
                onDragOver={handleDragOver}
                onDragLeave={handleDragLeave}
                onDrop={handleDrop}
                className={dropzoneContainerClass}
            >
                {previewShape === 'banner' && hasPreview && (
                    <div className="mb-3">
                        <button
                            type="button"
                            onClick={() => setIsPreviewOpen(true)}
                            className={`group relative block overflow-hidden border border-slate-200 bg-slate-100 ${previewContainerClass}`}
                            title="Click to inspect full preview"
                        >
                            <img
                                src={previewUrl || ''}
                                alt={previewAlt}
                                draggable={false}
                                className="w-full h-full object-cover"
                            />
                            <span className="absolute inset-0 bg-slate-900/0 group-hover:bg-slate-900/35 transition-colors flex items-center justify-center">
                                <span className="opacity-0 group-hover:opacity-100 transition-opacity inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-slate-950/80 text-white text-xs font-semibold">
                                    <ZoomInOutlinedIcon sx={{ fontSize: 15 }} />
                                    Preview
                                </span>
                            </span>
                        </button>
                    </div>
                )}

                <div
                    className={`flex ${
                        previewShape === 'banner' ? 'flex-col sm:flex-row sm:items-center' : 'items-center'
                    } gap-3.5`}
                >
                    {previewShape !== 'banner' && (
                        <div className="shrink-0">
                            {hasPreview ? (
                                <button
                                    type="button"
                                    onClick={() => setIsPreviewOpen(true)}
                                    title="Click to inspect full preview"
                                    className={`group relative overflow-hidden border border-slate-200 bg-white shadow-sm flex items-center justify-center ${previewContainerClass}`}
                                >
                                    <img
                                        src={previewUrl || ''}
                                        alt={previewAlt}
                                        className="w-full h-full object-cover"
                                    />
                                    <span className="absolute inset-0 bg-slate-900/0 group-hover:bg-slate-900/40 transition-colors flex items-center justify-center">
                                        <ZoomInOutlinedIcon
                                            sx={{ fontSize: 18 }}
                                            className="text-white opacity-0 group-hover:opacity-100 transition-opacity"
                                        />
                                    </span>
                                </button>
                            ) : (
                                <div
                                    className={`border border-slate-200 bg-white text-indigo-600 dark:border-slate-700 dark:bg-slate-800 dark:text-indigo-300 flex items-center justify-center ${previewContainerClass}`}
                                >
                                    {placeholderIcon || <ImageOutlinedIcon fontSize="medium" />}
                                </div>
                            )}
                        </div>
                    )}

                    <div className="flex-1 min-w-0">
                        <p className="text-xs font-semibold text-slate-800">
                            {isDragging
                                ? 'Drop your image here to upload'
                                : fileName
                                  ? fileName
                                  : hasPreview
                                    ? 'Drag & drop a replacement photo here'
                                    : 'Drag & drop an image here, or browse'}
                        </p>

                        {helperText && (
                            <p className="text-[11px] text-slate-500 mt-0.5 leading-snug">{helperText}</p>
                        )}

                        <p className="text-[11px] text-slate-500 mt-0.5">
                            Supported formats:{' '}
                            <strong className="font-semibold">{SUPPORTED_IMAGE_FORMATS_LABEL}</strong> · Max{' '}
                            <strong className="font-semibold">{MAX_IMAGE_SIZE_MB} MB</strong>
                        </p>

                        <div className="flex flex-wrap items-center gap-2 mt-2.5">
                            <button
                                type="button"
                                onClick={openFileBrowser}
                                disabled={disabled}
                                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white border border-slate-300 text-xs font-semibold text-slate-700 hover:bg-slate-100 dark:bg-slate-800 dark:border-slate-600 dark:text-slate-100 dark:hover:bg-slate-700 disabled:opacity-50 cursor-pointer transition-colors"
                            >
                                <CloudUploadOutlinedIcon sx={{ fontSize: 15 }} />
                                {uploadButtonLabel || (hasPreview ? 'Change Image' : 'Choose Image')}
                            </button>

                            {hasPreview && (
                                <button
                                    type="button"
                                    onClick={() => setIsPreviewOpen(true)}
                                    className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-indigo-50 border border-indigo-200 text-xs font-semibold text-indigo-700 hover:bg-indigo-100 dark:bg-indigo-500/20 dark:border-indigo-400/35 dark:text-indigo-200 dark:hover:bg-indigo-500/30 cursor-pointer transition-colors"
                                >
                                    <VisibilityOutlinedIcon sx={{ fontSize: 15 }} />
                                    Preview
                                </button>
                            )}

                            {hasPreview && onClear && (
                                <button
                                    type="button"
                                    onClick={() => {
                                        setLocalError(null);
                                        onClear();
                                    }}
                                    disabled={disabled}
                                    className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-rose-50 border border-rose-200 text-xs font-semibold text-rose-700 hover:bg-rose-100 dark:bg-rose-500/20 dark:border-rose-400/35 dark:text-rose-200 dark:hover:bg-rose-500/30 disabled:opacity-50 cursor-pointer transition-colors"
                                >
                                    <DeleteOutlineOutlinedIcon sx={{ fontSize: 15 }} />
                                    Remove
                                </button>
                            )}
                        </div>
                    </div>
                </div>
            </div>

            {effectiveError && <p className="text-xs font-medium text-rose-600">{effectiveError}</p>}

            <Dialog
                open={isPreviewOpen && hasPreview}
                onClose={() => setIsPreviewOpen(false)}
                maxWidth="md"
                fullWidth
                PaperProps={{ sx: { borderRadius: 3 } }}
            >
                <DialogTitle
                    sx={{
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'space-between',
                        gap: 2,
                        py: 1.5,
                        px: 2.5,
                        borderBottom: 1,
                        borderColor: 'divider',
                    }}
                >
                    <div className="min-w-0">
                        <p className="text-sm font-bold text-slate-900 truncate">
                            {label || 'Image Preview'}
                        </p>
                        {fileName && <p className="text-xs text-slate-500 truncate">{fileName}</p>}
                    </div>
                    <IconButton
                        size="small"
                        onClick={() => setIsPreviewOpen(false)}
                        aria-label="Close image preview"
                    >
                        <CloseOutlinedIcon fontSize="small" />
                    </IconButton>
                </DialogTitle>
                <DialogContent
                    sx={{
                        p: 2.5,
                        bgcolor: '#0f172a',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                    }}
                >
                    <img
                        src={previewUrl || ''}
                        alt={previewAlt}
                        className="max-h-[75vh] max-w-full w-auto object-contain rounded-lg shadow-lg"
                    />
                </DialogContent>
            </Dialog>
        </div>
    );
};

export default ImageDropzone;
