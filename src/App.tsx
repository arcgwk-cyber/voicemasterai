import { useState, useRef } from 'react';
import { UploadCloud, Settings, ListVideo, Play, Square, AudioLines, Sparkles, Download, CheckCircle2, Loader2, Save } from 'lucide-react';
import './index.css';

type FileStatus = 'ready' | 'processing' | 'done' | 'error';

interface ProcessFile {
  id: string;
  file: File;
  status: FileStatus;
  progress: number;
  outputPath?: string;
  errorMessage?: string;
}

function App() {
  const [files, setFiles] = useState<ProcessFile[]>([]);
  const [isDragging, setIsDragging] = useState(false);
  const [view, setView] = useState<'queue' | 'settings'>('queue');
  const [playingPreviewId, setPlayingPreviewId] = useState<string | null>(null);
  const [playingOriginalId, setPlayingOriginalId] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  
  // Settings State
  const [targetLoudness, setTargetLoudness] = useState(-14);
  const [exportFormat, setExportFormat] = useState('mp3');
  const [bitrate, setBitrate] = useState('320k');
  const [volumeBoost, setVolumeBoost] = useState(100);
  const [processingMode, setProcessingMode] = useState('noise_reduction');

  const handleDragOver = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(true);
  };

  const handleDragLeave = () => {
    setIsDragging(false);
  };

  const addFiles = (newFiles: File[]) => {
    if (newFiles.length === 0) return;
    const f = newFiles[0]; // Take only the first file
    
    const wrappedFile = {
      id: Math.random().toString(36).substr(2, 9),
      file: f,
      status: 'ready' as FileStatus,
      progress: 0
    };
    
    // Replace the files array so there's only ever 1 file
    setFiles([wrappedFile]);
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(false);
    if (e.dataTransfer.files && e.dataTransfer.files.length > 0) {
      addFiles([e.dataTransfer.files[0]]);
    }
  };

  const handleFileSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files.length > 0) {
      addFiles([e.target.files[0]]);
    }
  };

  const handleExport = (fileObj: ProcessFile) => {
    if (!fileObj.outputPath) return;
    const url = `http://127.0.0.1:8000/api/download?filename=${encodeURIComponent(fileObj.outputPath)}`;
    const a = document.createElement("a");
    a.href = url;
    a.download = `VoiceMaster_${fileObj.file.name.split('.')[0]}.${exportFormat}`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
  };

  const handleEnhanceAll = async () => {
    setView('queue');
    const filesToProcess = files.filter(f => f.status === 'ready' || f.status === 'error');
    if (filesToProcess.length === 0) return;

    for (const f of filesToProcess) {
      setFiles(prev => prev.map(item => item.id === f.id ? { ...item, status: 'processing', progress: 0, errorMessage: undefined } : item));
      
      const progressInterval = setInterval(() => {
        setFiles(prev => prev.map(item => {
          if (item.id === f.id && item.progress < 95) {
            // slower progress as it gets closer to 95
            const increment = item.progress < 50 ? 5 : (item.progress < 80 ? 2 : 0.5);
            return { ...item, progress: Math.min(95, item.progress + increment) };
          }
          return item;
        }));
      }, 1000);

      try {
        const formData = new FormData();
        formData.append('file', f.file);
        formData.append('target_loudness', targetLoudness.toString());
        formData.append('export_format', exportFormat);
        formData.append('volume_boost_percent', volumeBoost.toString());
        formData.append('processing_mode', processingMode);

        const response = await fetch('http://127.0.0.1:8000/api/process', {
          method: 'POST',
          body: formData
        });

        clearInterval(progressInterval);

        if (!response.ok) {
          throw new Error(`HTTP Error ${response.status}`);
        }

        const data = await response.json();
        
        if (data.status === 'success') {
          setFiles(prev => prev.map(item => item.id === f.id ? { ...item, status: 'done', progress: 100, outputPath: data.filename } : item));
        } else {
          setFiles(prev => prev.map(item => item.id === f.id ? { ...item, status: 'error', progress: 0, errorMessage: data.message || "Processing failed" } : item));
        }
      } catch (err: any) {
        clearInterval(progressInterval);
        setFiles(prev => prev.map(item => item.id === f.id ? { ...item, status: 'error', progress: 0, errorMessage: err.message || "Failed to connect to AI engine" } : item));
      }
    }
  };

  return (
    <div className="flex h-screen bg-[#0f172a] text-slate-200 font-sans">
      {/* Sidebar */}
      <div className="w-64 bg-[#1e293b] border-r border-[#334155] flex flex-col z-10">
        <div className="p-6 border-b border-[#334155] flex items-center gap-3">
          <div className="bg-primary p-2 rounded-lg text-white shadow-lg shadow-primary/20">
            <AudioLines size={24} />
          </div>
          <div>
            <h1 className="font-bold text-lg tracking-tight leading-tight">VoiceMaster</h1>
            <p className="text-xs text-slate-400 font-medium tracking-wide uppercase">AI Studio</p>
          </div>
        </div>

        <nav className="flex-1 p-4 space-y-2">
          <button 
            onClick={() => setView('queue')}
            className={`w-full flex items-center gap-3 px-4 py-3 rounded-xl transition-all ${view === 'queue' ? 'bg-[#334155]/50 text-white border border-[#334155] shadow-sm' : 'text-slate-400 hover:text-white hover:bg-[#334155]/30'}`}
          >
            <ListVideo size={18} className={view === 'queue' ? 'text-primary' : ''} />
            <span className="font-medium">Processing Queue</span>
          </button>
          <button 
            onClick={() => setView('settings')}
            className={`w-full flex items-center gap-3 px-4 py-3 rounded-xl transition-all ${view === 'settings' ? 'bg-[#334155]/50 text-white border border-[#334155] shadow-sm' : 'text-slate-400 hover:text-white hover:bg-[#334155]/30'}`}
          >
            <Settings size={18} className={view === 'settings' ? 'text-primary' : ''} />
            <span className="font-medium">Global Settings</span>
          </button>
        </nav>
        
        <div className="p-4 border-t border-[#334155]">
          <button 
            onClick={handleEnhanceAll}
            disabled={files.filter(f => f.status === 'ready' || f.status === 'error').length === 0}
            className="w-full flex items-center justify-center gap-2 bg-primary hover:bg-primary-hover disabled:bg-[#334155] disabled:text-slate-400 text-white py-3 rounded-xl font-medium transition-all shadow-lg shadow-primary/20 disabled:shadow-none"
          >
            <Sparkles size={18} />
            Enhance Audio
          </button>
        </div>
      </div>

      {/* Main Content */}
      <div className="flex-1 flex flex-col h-full overflow-hidden relative">
        {/* Header */}
        <header className="h-16 border-b border-[#334155] flex items-center justify-between px-8 bg-[#0f172a]/80 backdrop-blur-md z-10">
          <h2 className="text-lg font-semibold capitalize">{view}</h2>
          <div className="flex items-center gap-4 text-sm font-medium">
            <span className="text-slate-400">Target: {targetLoudness} LUFS</span>
            <div className="h-4 w-[1px] bg-[#334155]"></div>
            <span className="text-slate-400">Export: {exportFormat.toUpperCase()} ({bitrate})</span>
          </div>
        </header>

        {/* Content Area */}
        <main className="flex-1 p-8 overflow-y-auto">
          {view === 'settings' ? (
            <div className="max-w-2xl mx-auto space-y-8 animate-in fade-in slide-in-from-bottom-4 duration-500">
              <div className="bg-[#1e293b] border border-[#334155] rounded-2xl p-8 shadow-sm">
                <h3 className="text-xl font-semibold mb-6 flex items-center gap-2">
                  <Settings className="text-primary" size={24} />
                  Audio Processing Configuration
                </h3>
                
                <div className="space-y-6">
                  {/* Processing Mode */}
                  <div>
                    <label className="block text-sm font-medium text-slate-300 mb-2">Processing Mode</label>
                    <div className="flex gap-4">
                      <button
                        onClick={() => setProcessingMode('noise_reduction')}
                        className={`flex-1 py-3 rounded-xl border font-medium transition-all ${processingMode === 'noise_reduction' ? 'bg-primary/10 border-primary text-primary' : 'bg-[#0f172a] border-[#334155] text-slate-400 hover:border-[#475569]'}`}
                      >
                        Noise Reduction (AI)
                      </button>
                      <button
                        onClick={() => setProcessingMode('vocal_isolation')}
                        className={`flex-1 py-3 rounded-xl border font-medium transition-all ${processingMode === 'vocal_isolation' ? 'bg-primary/10 border-primary text-primary' : 'bg-[#0f172a] border-[#334155] text-slate-400 hover:border-[#475569]'}`}
                      >
                        Vocal Extraction (Demucs)
                      </button>
                    </div>
                  </div>

                  {/* Export Format */}
                  <div>
                    <label className="block text-sm font-medium text-slate-300 mb-2">Export Format</label>
                    <div className="flex gap-4">
                      {['mp3', 'wav', 'flac'].map(fmt => (
                        <button
                          key={fmt}
                          onClick={() => setExportFormat(fmt)}
                          className={`flex-1 py-3 rounded-xl border font-medium transition-all ${exportFormat === fmt ? 'bg-primary/10 border-primary text-primary' : 'bg-[#0f172a] border-[#334155] text-slate-400 hover:border-[#475569]'}`}
                        >
                          {fmt.toUpperCase()}
                        </button>
                      ))}
                    </div>
                  </div>

                  {/* Bitrate (only if MP3) */}
                  {exportFormat === 'mp3' && (
                    <div>
                      <label className="block text-sm font-medium text-slate-300 mb-2">MP3 Quality (Bitrate)</label>
                      <select 
                        value={bitrate} 
                        onChange={(e) => setBitrate(e.target.value)}
                        className="w-full bg-[#0f172a] border border-[#334155] rounded-xl px-4 py-3 text-white focus:outline-none focus:border-primary transition-colors appearance-none"
                      >
                        <option value="128k">128 kbps (Standard)</option>
                        <option value="192k">192 kbps (High)</option>
                        <option value="256k">256 kbps (Very High)</option>
                        <option value="320k">320 kbps (Maximum)</option>
                      </select>
                    </div>
                  )}

                  {/* Target Loudness */}
                  <div>
                    <div className="flex justify-between mb-2">
                      <label className="block text-sm font-medium text-slate-300">Target Loudness (LUFS)</label>
                      <span className="text-sm font-bold text-primary">{targetLoudness} LUFS</span>
                    </div>
                    <input 
                      type="range" 
                      min="-24" 
                      max="-8" 
                      step="1"
                      value={targetLoudness}
                      onChange={(e) => setTargetLoudness(parseInt(e.target.value))}
                      className="w-full accent-primary h-2 bg-[#0f172a] rounded-lg appearance-none cursor-pointer"
                    />
                    <p className="text-xs text-slate-400 mt-2">YouTube/Spotify standard is -14 LUFS.</p>
                  </div>

                  {/* Volume Boost */}
                  <div>
                    <div className="flex justify-between mb-2">
                      <label className="block text-sm font-medium text-slate-300">Volume Multiplier (Enhancement)</label>
                      <span className="text-sm font-bold text-primary">{volumeBoost}%</span>
                    </div>
                    <input 
                      type="range" 
                      min="100" 
                      max="500" 
                      step="10"
                      value={volumeBoost}
                      onChange={(e) => setVolumeBoost(parseInt(e.target.value))}
                      className="w-full accent-primary h-2 bg-[#0f172a] rounded-lg appearance-none cursor-pointer"
                    />
                    <p className="text-xs text-slate-400 mt-2">Boost extremely quiet audio recordings (300% - 500% recommended for low quality).</p>
                  </div>
                </div>

                <div className="mt-8 pt-6 border-t border-[#334155] flex justify-end">
                  <button 
                    onClick={() => setView('queue')}
                    className="flex items-center gap-2 bg-[#334155] hover:bg-[#475569] text-white px-6 py-3 rounded-xl font-medium transition-colors"
                  >
                    <Save size={18} />
                    Save & Return
                  </button>
                </div>
              </div>
            </div>
          ) : (
            // QUEUE VIEW
            <>
              {/* Hidden File Input available to all views in the queue */}
              <input 
                type="file" 
                className="hidden" 
                ref={fileInputRef} 
                onChange={handleFileSelect}
                accept="video/*,audio/*"
              />
              
              {files.length === 0 ? (
                <div 
                  className={`h-full border-2 border-dashed rounded-2xl flex flex-col items-center justify-center transition-all duration-300 ${isDragging ? 'border-primary bg-primary/5 scale-[0.98]' : 'border-[#334155] bg-[#1e293b]/30'}`}
                  onDragOver={handleDragOver}
                  onDragLeave={handleDragLeave}
                  onDrop={handleDrop}
                >
                  <div className={`bg-[#1e293b] p-6 rounded-full mb-6 shadow-xl shadow-black/20 border border-[#334155] transition-transform duration-300 ${isDragging ? 'scale-110 text-primary' : 'text-slate-400'}`}>
                    <UploadCloud size={48} />
                  </div>
                  <h3 className="text-2xl font-semibold mb-2">Drag & Drop Media</h3>
                  <p className="text-slate-400 mb-8 max-w-md text-center">
                    Supported formats: MP4, MKV, MOV, AVI, MP3, WAV. We process everything locally.
                  </p>
                  <button 
                    onClick={() => fileInputRef.current?.click()}
                    className="px-6 py-3 bg-[#334155] hover:bg-[#475569] text-white rounded-xl font-medium transition-colors"
                  >
                    Browse Files
                  </button>
                </div>
              ) : (
                <div className="space-y-4 max-w-5xl mx-auto animate-in fade-in duration-500">
                  {files.map((fileObj) => (
                    <div key={fileObj.id} className="bg-[#1e293b] border border-[#334155] rounded-xl p-5 flex items-center gap-6 shadow-sm hover:border-[#475569] transition-all relative overflow-hidden group">
                      
                      {/* Background Progress Bar */}
                      {fileObj.status === 'processing' && (
                        <div 
                          className="absolute left-0 top-0 bottom-0 bg-primary/10 transition-all duration-300 ease-out"
                          style={{ width: `${fileObj.progress}%` }}
                        />
                      )}

                      <div 
                        onClick={() => {
                          if (fileObj.status !== 'done') {
                            setPlayingOriginalId(playingOriginalId === fileObj.id ? null : fileObj.id);
                          }
                        }}
                        className={`relative z-10 h-12 w-12 rounded-lg bg-[#0f172a] border border-[#334155] flex items-center justify-center transition-transform ${fileObj.status !== 'done' ? 'cursor-pointer hover:bg-[#1e293b] hover:border-primary text-primary group-hover:scale-105' : 'text-primary'}`}
                      >
                        {fileObj.status === 'done' ? <CheckCircle2 size={24} className="text-emerald-400" /> : (playingOriginalId === fileObj.id ? <Square size={16} className="text-primary fill-primary" /> : <Play size={20} className="ml-1 opacity-90" />)}
                      </div>
                      
                      <div className="flex-1 relative z-10">
                        <h4 className="font-semibold text-white mb-1 truncate pr-4">{fileObj.file.name}</h4>
                        <div className="flex items-center gap-3 text-xs font-medium">
                          <span className="text-slate-400">{(fileObj.file.size / (1024 * 1024)).toFixed(2)} MB</span>
                          <div className="h-3 w-[1px] bg-[#334155]"></div>
                          {fileObj.status === 'ready' && <span className="text-slate-400">Ready for processing</span>}
                          {fileObj.status === 'processing' && <span className="text-primary animate-pulse">Processing AI Pipeline ({Math.floor(fileObj.progress)}%)</span>}
                          {fileObj.status === 'done' && <span className="text-emerald-400">Enhancement Complete</span>}
                          {fileObj.status === 'error' && <span className="text-red-400 truncate max-w-[250px]" title={fileObj.errorMessage}>{fileObj.errorMessage || "Error occurred"}</span>}
                        </div>
                        
                        {/* Original Audio Preview Player */}
                        {playingOriginalId === fileObj.id && fileObj.status === 'ready' && (
                          <div className="mt-3 w-full pr-4">
                            <audio 
                              controls 
                              autoPlay 
                              src={URL.createObjectURL(fileObj.file)} 
                              className="h-8 w-full outline-none opacity-80"
                              onEnded={() => setPlayingOriginalId(null)}
                            />
                          </div>
                        )}
                      </div>
                      
                      {/* Status / Actions */}
                      <div className="relative z-10 flex items-center gap-3">
                         {fileObj.status === 'processing' && (
                           <Loader2 size={20} className="text-primary animate-spin" />
                         )}
                         {fileObj.status === 'done' && (
                           <>
                             {playingPreviewId === fileObj.id ? (
                               <audio 
                                 controls 
                                 autoPlay 
                                 src={URL.createObjectURL(fileObj.file)} 
                                 className="h-10 w-48 rounded outline-none"
                                 onEnded={() => setPlayingPreviewId(null)}
                                 onPause={() => setPlayingPreviewId(null)}
                               />
                             ) : (
                               <button 
                                 onClick={() => setPlayingPreviewId(fileObj.id)}
                                 className="flex items-center gap-2 bg-blue-500/20 text-blue-400 hover:bg-blue-500/30 px-4 py-2 rounded-lg transition-colors font-medium text-sm"
                               >
                                  <Play size={16} />
                                  Preview
                               </button>
                             )}
                             <button 
                               onClick={() => handleExport(fileObj)}
                               className="flex items-center gap-2 bg-emerald-500/20 text-emerald-400 hover:bg-emerald-500/30 px-4 py-2 rounded-lg transition-colors font-medium text-sm"
                             >
                                <Download size={16} />
                                Export
                             </button>
                           </>
                         )}
                      </div>
                    </div>
                  ))}
                  
                  {/* Add more button */}
                  <div className="pt-4">
                    <button 
                      onClick={() => fileInputRef.current?.click()}
                      className="w-full py-4 border-2 border-dashed border-[#334155] hover:border-[#475569] hover:bg-[#1e293b]/50 rounded-xl flex items-center justify-center gap-2 text-slate-400 hover:text-white transition-all font-medium"
                    >
                      <UploadCloud size={18} />
                      Replace Media
                    </button>
                  </div>
                </div>
              )}
            </>
          )}
        </main>
      </div>
    </div>
  );
}

export default App;
