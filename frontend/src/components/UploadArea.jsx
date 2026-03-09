import React, { useCallback } from 'react';
import { useDropzone } from 'react-dropzone';

const ALLOWED = ['JPG', 'PNG', 'JPEG', 'PDF'];

export default function UploadArea({ onUpload }) {
    const onDrop = useCallback((accepted) => {
        if (accepted.length > 0) onUpload(accepted[0]);
    }, [onUpload]);

    const { getRootProps, getInputProps, isDragActive } = useDropzone({
        onDrop,
        accept: { 'image/*': [], 'application/pdf': [] },
        multiple: false,
    });

    return (
        <div {...getRootProps()} className={`upload-zone ${isDragActive ? 'active' : ''}`}>
            <input {...getInputProps()} />
            <div className="upload-icon-ring">
                {isDragActive ? (
                    <svg width="32" height="32" fill="none" viewBox="0 0 24 24" stroke="#6366f1" strokeWidth={2}>
                        <path strokeLinecap="round" strokeLinejoin="round" d="M7 16a4 4 0 01-.88-7.903A5 5 0 1115.9 6L16 6a5 5 0 011 9.9M15 13l-3-3m0 0l-3 3m3-3v12" />
                    </svg>
                ) : (
                    <svg width="32" height="32" fill="none" viewBox="0 0 24 24" stroke="#6366f1" strokeWidth={2}>
                        <path strokeLinecap="round" strokeLinejoin="round" d="M4 16v1a3 3 0 003 3h10a3 3 0 003-3v-1m-4-8l-4-4m0 0L8 8m4-4v12" />
                    </svg>
                )}
            </div>

            {isDragActive ? (
                <div>
                    <p style={{ color: 'var(--primary)', fontWeight: 700, fontSize: 16 }}>Release to upload</p>
                </div>
            ) : (
                <div>
                    <p style={{ fontWeight: 600, fontSize: 15, color: 'var(--text-primary)' }}>
                        Drag & drop invoice here
                    </p>
                    <p style={{ color: 'var(--text-secondary)', fontSize: 13, marginTop: 4 }}>
                        or click to browse — supports {ALLOWED.join(', ')}
                    </p>
                </div>
            )}

            <div style={{ display: 'flex', gap: 8, marginTop: 8 }}>
                {ALLOWED.map(fmt => (
                    <span key={fmt} style={{
                        fontSize: 11, fontWeight: 600, padding: '2px 8px',
                        borderRadius: 4, background: 'rgba(255,255,255,0.1)', color: 'var(--text-secondary)',
                        border: '1px solid var(--border)'
                    }}>{fmt}</span>
                ))}
            </div>
        </div>
    );
}
