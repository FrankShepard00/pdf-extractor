// ========================================
// PDF Extractor - Main Application
// ========================================

// Application State
const state = {
    files: [],
    selectedFile: null,
    currentPage: 1,
    totalPages: 0,
    pdfDocument: null,
    extractedTexts: new Map(),
    stats: {
        files: 0,
        pages: 0,
        characters: 0
    }
};

// DOM Elements
const elements = {
    dropZone: document.getElementById('drop-zone'),
    fileInput: document.getElementById('file-input'),
    fileList: document.getElementById('file-list'),
    fileItems: document.getElementById('file-items'),
    fileCount: document.getElementById('file-count'),
    previewSection: document.getElementById('preview-section'),
    previewTitle: document.getElementById('preview-title'),
    previewPdfPanel: document.getElementById('preview-pdf-panel'),
    previewTextPanel: document.getElementById('preview-text-panel'),
    resizer: document.getElementById('resizer'),
    pdfCanvas: document.getElementById('pdf-canvas'),
    pdfCanvasContainer: document.getElementById('pdf-canvas-container'),
    textContent: document.getElementById('text-content'),
    pageIndicator: document.getElementById('page-indicator'),
    btnPrevPage: document.getElementById('btn-prev-page'),
    btnNextPage: document.getElementById('btn-next-page'),
    searchInput: document.getElementById('search-input'),
    statsBar: document.getElementById('stats-bar'),
    statFiles: document.getElementById('stat-files'),
    statPages: document.getElementById('stat-pages'),
    statCharacters: document.getElementById('stat-characters'),
    statAvg: document.getElementById('stat-avg'),
    loadingOverlay: document.getElementById('loading-overlay'),
    toastContainer: document.getElementById('toast-container'),
    btnExplorar: document.getElementById('btn-explorar'),
    btnGuardarTodos: document.getElementById('btn-guardar-todos'),
    btnGuardarUno: document.getElementById('btn-guardar-uno')
};

// ========================================
// Toast Notifications
// ========================================

function showToast(message, type = 'success') {
    const toast = document.createElement('div');
    toast.className = `toast ${type}`;
    
    const icons = {
        success: '✅',
        error: '❌',
        warning: '⚠️'
    };
    
    toast.innerHTML = `
        <span class="toast-icon">${icons[type]}</span>
        <span class="toast-message">${message}</span>
    `;
    
    elements.toastContainer.appendChild(toast);
    
    setTimeout(() => {
        toast.style.animation = 'slideIn 0.3s ease reverse';
        setTimeout(() => toast.remove(), 300);
    }, 3000);
}

// ========================================
// Loading States
// ========================================

function showLoading(text = 'Procesando...') {
    elements.loadingOverlay.querySelector('.loading-text').textContent = text;
    elements.loadingOverlay.classList.add('active');
}

function hideLoading() {
    elements.loadingOverlay.classList.remove('active');
}

// ========================================
// File Handling
// ========================================

function handleFiles(files) {
    const pdfFiles = Array.from(files).filter(file => file.type === 'application/pdf' || file.name.toLowerCase().endsWith('.pdf'));
    
    if (pdfFiles.length === 0) {
        showToast('No se encontraron archivos PDF', 'warning');
        return;
    }
    
    showLoading('Cargando archivos PDF...');
    
    pdfFiles.forEach(file => {
        const fileId = Date.now() + Math.random().toString(36).substr(2, 9);
        
        state.files.push({
            id: fileId,
            file: file,
            name: file.name,
            size: file.size,
            processed: false
        });
    });
    
    renderFileList();
    updateStats();
    
    setTimeout(() => {
        hideLoading();
        showToast(`${pdfFiles.length} archivo(s) PDF cargado(s)`, 'success');
    }, 500);
}

function renderFileList() {
    if (state.files.length === 0) {
        elements.fileList.style.display = 'none';
        return;
    }
    
    elements.fileList.style.display = 'block';
    elements.fileCount.textContent = `${state.files.length} archivo${state.files.length !== 1 ? 's' : ''}`;
    
    elements.fileItems.innerHTML = state.files.map((file, index) => `
        <div class="file-item ${state.selectedFile?.id === file.id ? 'selected' : ''}" data-id="${file.id}">
            <span class="file-icon">📄</span>
            <div class="file-info">
                <div class="file-name">${file.name}</div>
                <div class="file-meta">
                    <span>${formatFileSize(file.size)}</span>
                    ${file.processed ? '<span style="color: var(--success);">✓ Procesado</span>' : '<span style="color: var(--text-light);">Sin procesar</span>'}
                </div>
            </div>
            <div class="file-actions">
                <button class="btn-icon remove" onclick="removeFile('${file.id}')" title="Eliminar">🗑️</button>
            </div>
        </div>
    `).join('');
    
    // Add click handlers
    document.querySelectorAll('.file-item').forEach(item => {
        item.addEventListener('click', (e) => {
            if (!e.target.closest('.btn-icon')) {
                const fileId = item.dataset.id;
                selectFile(fileId);
            }
        });
    });
}

function formatFileSize(bytes) {
    if (bytes === 0) return '0 Bytes';
    const k = 1024;
    const sizes = ['Bytes', 'KB', 'MB', 'GB'];
    const i = Math.floor(Math.log(bytes) / Math.log(k));
    return parseFloat((bytes / Math.pow(k, i)).toFixed(2)) + ' ' + sizes[i];
}

function removeFile(fileId) {
    state.files = state.files.filter(f => f.id !== fileId);
    state.extractedTexts.delete(fileId);
    
    if (state.selectedFile?.id === fileId) {
        state.selectedFile = null;
        elements.previewSection.classList.remove('active');
    }
    
    renderFileList();
    updateStats();
    showToast('Archivo eliminado', 'success');
}

function selectFile(fileId) {
    const fileData = state.files.find(f => f.id === fileId);
    if (!fileData) return;
    
    state.selectedFile = fileData;
    state.currentPage = 1;
    
    renderFileList();
    loadPDFPreview(fileData.file);
    
    if (state.extractedTexts.has(fileId)) {
        displayExtractedText(fileId);
    } else {
        extractTextFromPDF(fileData.file, fileId);
    }
}

// ========================================
// PDF Rendering
// ========================================

async function loadPDFPreview(file) {
    try {
        showLoading('Cargando PDF...');
        
        const arrayBuffer = await file.arrayBuffer();
        state.pdfDocument = await pdfjsLib.getDocument({ data: arrayBuffer }).promise;
        
        state.totalPages = state.pdfDocument.numPages;
        
        await renderPage(state.currentPage);
        
        elements.previewSection.classList.add('active');
        elements.previewTitle.textContent = file.name;
        
        updatePageControls();
        hideLoading();
        
    } catch (error) {
        console.error('Error loading PDF:', error);
        hideLoading();
        showToast('Error al cargar el PDF', 'error');
    }
}

async function renderPage(pageNum) {
    try {
        const page = await state.pdfDocument.getPage(pageNum);
        
        const scale = 1.5;
        const viewport = page.getViewport({ scale });
        
        const canvas = elements.pdfCanvas;
        const context = canvas.getContext('2d');
        
        canvas.height = viewport.height;
        canvas.width = viewport.width;
        
        await page.render({
            canvasContext: context,
            viewport: viewport
        }).promise;
        
    } catch (error) {
        console.error('Error rendering page:', error);
        showToast('Error al renderizar la página', 'error');
    }
}

function updatePageControls() {
    elements.pageIndicator.textContent = `${state.currentPage} / ${state.totalPages}`;
    elements.btnPrevPage.disabled = state.currentPage <= 1;
    elements.btnNextPage.disabled = state.currentPage >= state.totalPages;
}

// ========================================
// Text Extraction (Using PDF.js)
// ========================================

async function extractTextFromPDF(file, fileId) {
    try {
        showLoading('Extrayendo texto...');
        
        const arrayBuffer = await file.arrayBuffer();
        const pdf = await pdfjsLib.getDocument({ data: arrayBuffer }).promise;
        
        let fullText = '';
        const pages = pdf.numPages;
        
        for (let i = 1; i <= pages; i++) {
            const page = await pdf.getPage(i);
            const textContent = await page.getTextContent();
            
            const pageText = textContent.items.map(item => item.str).join(' ');
            fullText += pageText + '\n\n';
        }
        
        // Apply cleaning logic similar to Python script
        const cleanedText = cleanExtractedText(fullText);
        
        state.extractedTexts.set(fileId, {
            text: cleanedText,
            pages: pages,
            characters: cleanedText.length
        });
        
        // Mark file as processed
        const fileData = state.files.find(f => f.id === fileId);
        if (fileData) {
            fileData.processed = true;
        }
        
        displayExtractedText(fileId);
        renderFileList();
        updateStats();
        
        hideLoading();
        showToast('Texto extraído exitosamente', 'success');
        
    } catch (error) {
        console.error('Error extracting text:', error);
        hideLoading();
        showToast('Error al extraer texto del PDF', 'error');
    }
}

function cleanExtractedText(text) {
    let lines = text.split(/\r?\n/);
    let cleaned = [];
    
    for (let line of lines) {
        line = line.trim();
        
        // Skip empty lines
        if (!line) continue;
        
        // Skip pure numbers
        if (/^\d+$/.test(line)) continue;
        
        // Skip page markers
        if (line.toLowerCase().includes('page ')) continue;
        if (line.toLowerCase().includes('página ')) continue;
        
        // Normalize whitespace
        line = line.replace(/\s+/g, ' ');
        
        cleaned.push(line);
    }
    
    let result = cleaned.join('\n');
    
    // Join single line breaks but preserve paragraph breaks
    result = result.replace(/(?<!\n)\n(?!\n)/g, ' ');
    result = result.replace(/\s{2,}/g, ' ');
    
    return result.trim();
}

function displayExtractedText(fileId) {
    const data = state.extractedTexts.get(fileId);
    if (!data) return;
    
    elements.textContent.textContent = data.text;
    
    // Re-render if search is active
    if (elements.searchInput.value.trim()) {
        highlightSearchTerm(elements.searchInput.value.trim());
    }
}

// ========================================
// Search Functionality
// ========================================

function highlightSearchTerm(term) {
    const text = state.extractedTexts.get(state.selectedFile?.id);
    if (!text) return;
    
    const regex = new RegExp(`(${escapeRegex(term)})`, 'gi');
    const highlighted = text.text.replace(regex, '<mark style="background: #FFD700; padding: 0 2px;">$1</mark>');
    
    elements.textContent.innerHTML = highlighted;
}

function escapeRegex(string) {
    return string.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

// ========================================
// Statistics
// ========================================

function updateStats() {
    state.stats.files = state.files.length;
    state.stats.pages = 0;
    state.stats.characters = 0;
    
    for (const [_, data] of state.extractedTexts) {
        state.stats.pages += data.pages;
        state.stats.characters += data.characters;
    }
    
    const avg = state.stats.pages > 0 ? Math.round(state.stats.characters / state.stats.pages) : 0;
    
    if (state.files.length > 0) {
        elements.statsBar.style.display = 'flex';
        elements.statFiles.textContent = state.stats.files;
        elements.statPages.textContent = state.stats.pages;
        elements.statCharacters.textContent = state.stats.characters.toLocaleString();
        elements.statAvg.textContent = avg;
    } else {
        elements.statsBar.style.display = 'none';
    }
}

// ========================================
// Save Functionality - Download TXT Files
// ========================================

async function saveAllTXTFiles() {
    if (state.extractedTexts.size === 0) {
        showToast('No hay textos para guardar', 'warning');
        return;
    }
    
    showLoading('Preparando descarga...');
    
    try {
        // Create a zip-like download by creating multiple files
        // Since we can't create folders in browser, we'll download files one by one
        const folderName = generateFolderName();
        
        for (const [fileId, data] of state.extractedTexts) {
            const fileData = state.files.find(f => f.id === fileId);
            if (!fileData) continue;
            
            // Create text content with header
            const content = generateTXTContent(fileData.name, data);
            
            // Download file
            downloadTXTFile(fileData.name, content);
            
            // Small delay between downloads
            await new Promise(resolve => setTimeout(resolve, 500));
        }
        
        hideLoading();
        showToast(`Descarga iniciada. Carpeta sugerida: ${folderName}`, 'success');
        
    } catch (error) {
        console.error('Error saving files:', error);
        hideLoading();
        showToast('Error al guardar los archivos', 'error');
    }
}

async function saveCurrentTXTFile() {
    if (!state.selectedFile || !state.extractedTexts.has(state.selectedFile.id)) {
        showToast('No hay texto para guardar del archivo actual', 'warning');
        return;
    }
    
    const data = state.extractedTexts.get(state.selectedFile.id);
    const content = generateTXTContent(state.selectedFile.name, data);
    
    downloadTXTFile(state.selectedFile.name, content);
    showToast('Archivo TXT descargado', 'success');
}

function generateTXTContent(filename, data) {
    const header = `=======================================
EXTRACTOR DE PDF
=======================================
Archivo: ${filename}
Fecha: ${new Date().toLocaleString('es-MX')}
Páginas: ${data.pages}
Caracteres: ${data.characters}
=======================================

`;
    return header + data.text;
}

function downloadTXTFile(pdfFilename, content) {
    const txtFilename = pdfFilename.replace(/\.pdf$/i, '.txt');
    const blob = new Blob([content], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    
    const a = document.createElement('a');
    a.href = url;
    a.download = txtFilename;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
}

function generateFolderName() {
    const now = new Date();
    const year = now.getFullYear();
    const month = String(now.getMonth() + 1).padStart(2, '0');
    const day = String(now.getDate()).padStart(2, '0');
    const hours = String(now.getHours()).padStart(2, '0');
    const minutes = String(now.getMinutes()).padStart(2, '0');
    const seconds = String(now.getSeconds()).padStart(2, '0');
    
    return `PDF_Extractor_${year}-${month}-${day}_${hours}-${minutes}-${seconds}`;
}

// ========================================
// Panel Resizer
// ========================================

function initResizer() {
    let isResizing = false;
    let startX = 0;
    let startPdfWidth = 0;

    elements.resizer.addEventListener('mousedown', (e) => {
        isResizing = true;
        startX = e.clientX;
        startPdfWidth = elements.previewPdfPanel.offsetWidth;
        elements.resizer.classList.add('active');
        document.body.style.cursor = 'col-resize';
        document.body.style.userSelect = 'none';
    });

    document.addEventListener('mousemove', (e) => {
        if (!isResizing) return;
        
        const diff = e.clientX - startX;
        const newWidth = startPdfWidth + diff;
        
        // Set minimum and maximum widths
        const minWidth = 250;
        const maxWidth = window.innerWidth - 300;
        
        if (newWidth >= minWidth && newWidth <= maxWidth) {
            elements.previewPdfPanel.style.width = `${newWidth}px`;
        }
    });

    document.addEventListener('mouseup', () => {
        if (isResizing) {
            isResizing = false;
            elements.resizer.classList.remove('active');
            document.body.style.cursor = '';
            document.body.style.userSelect = '';
        }
    });
}

// ========================================
// Event Listeners
// ========================================

function initEventListeners() {
    // Initialize resizer
    initResizer();
    
    // Drop Zone Events
    elements.dropZone.addEventListener('click', () => elements.fileInput.click());
    
    elements.dropZone.addEventListener('dragover', (e) => {
        e.preventDefault();
        elements.dropZone.classList.add('drag-over');
    });
    
    elements.dropZone.addEventListener('dragleave', () => {
        elements.dropZone.classList.remove('drag-over');
    });
    
    elements.dropZone.addEventListener('drop', (e) => {
        e.preventDefault();
        elements.dropZone.classList.remove('drag-over');
        handleFiles(e.dataTransfer.files);
    });
    
    elements.fileInput.addEventListener('change', (e) => {
        handleFiles(e.target.files);
    });
    
    // Button Events
    elements.btnExplorar.addEventListener('click', () => elements.fileInput.click());
    elements.btnGuardarTodos.addEventListener('click', saveAllTXTFiles);
    elements.btnGuardarUno.addEventListener('click', saveCurrentTXTFile);
    
    // Page Navigation
    elements.btnPrevPage.addEventListener('click', async () => {
        if (state.currentPage > 1) {
            state.currentPage--;
            await renderPage(state.currentPage);
            updatePageControls();
        }
    });
    
    elements.btnNextPage.addEventListener('click', async () => {
        if (state.currentPage < state.totalPages) {
            state.currentPage++;
            await renderPage(state.currentPage);
            updatePageControls();
        }
    });
    
    // Search
    elements.searchInput.addEventListener('input', (e) => {
        const term = e.target.value.trim();
        if (term && state.selectedFile) {
            highlightSearchTerm(term);
        } else if (state.selectedFile) {
            displayExtractedText(state.selectedFile.id);
        }
    });
    
    // Keyboard shortcuts
    document.addEventListener('keydown', (e) => {
        if (!state.selectedFile) return;
        
        if (e.key === 'ArrowLeft' || e.key === 'PageUp') {
            if (state.currentPage > 1) {
                state.currentPage--;
                renderPage(state.currentPage).then(updatePageControls);
            }
        } else if (e.key === 'ArrowRight' || e.key === 'PageDown') {
            if (state.currentPage < state.totalPages) {
                state.currentPage++;
                renderPage(state.currentPage).then(updatePageControls);
            }
        }
    });
}

// ========================================
// Initialize Application
// ========================================

document.addEventListener('DOMContentLoaded', () => {
    initEventListeners();
    showToast('Aplicación lista. Arrastra archivos PDF para comenzar.', 'success');
});