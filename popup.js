const keywordsTextarea = document.getElementById('keywords');
const saveBtn = document.getElementById('saveBtn');
const closeBtn = document.getElementById('closeBtn');
const clearSavedBtn = document.getElementById('clearSavedBtn');
const statusDiv = document.getElementById('status');
const savedInfoDiv = document.getElementById('savedInfo');

let hasSavedKeywords = false;

// Load saved keywords when popup opens
document.addEventListener('DOMContentLoaded', loadSavedKeywords);

async function loadSavedKeywords() {
    try {
        const result = await chrome.storage.sync.get(['customKeywords']);
        if (result.customKeywords) {
            keywordsTextarea.value = result.customKeywords;
            hasSavedKeywords = true;
            savedInfoDiv.textContent = `Используется ${countKeywords(result.customKeywords)} сохранённых ключевых слов`;
        } else {
            savedInfoDiv.textContent = 'Нет сохранённых ключевых слов';
        }
        updateButtonStates();
    } catch (error) {
        showStatus('Ошибка загрузки сохранённых настроек', 'error');
        console.error('Error loading keywords:', error);
    }
}

function countKeywords(keywords) {
    return keywords.split('\n')
        .map(k => k.trim())
        .filter(k => k).length;
}

function updateButtonStates() {
    const hasText = keywordsTextarea.value.trim().length > 0;
    saveBtn.disabled = !hasText;
    // Close button is enabled if we have saved keywords OR current text
    closeBtn.disabled = !(hasSavedKeywords || hasText);
    // Clear button is enabled only if there are saved keywords
    clearSavedBtn.disabled = !hasSavedKeywords;
}

async function saveKeywords() {
    const keywords = keywordsTextarea.value.trim();
    
    if (!keywords) {
        showStatus('Введите хотя бы один домен или ключевое слово', 'error');
        return;
    }
    
    try {
        await chrome.storage.sync.set({ customKeywords: keywords });
        hasSavedKeywords = true;
        savedInfoDiv.textContent = `Сохранено ${countKeywords(keywords)} ключевых слов`;
        showStatus('Настройки успешно сохранены!', 'success');
        updateButtonStates();
    } catch (error) {
        showStatus('Ошибка при сохранении настроек', 'ошибка');
        console.error('Ошибка при сохранении ключевых слов:', error);
    }
}

async function closeTabs() {
    let keywordsToUse = keywordsTextarea.value.trim();
    
    // If no current text but we have saved keywords, use the saved ones
    if (!keywordsToUse && hasSavedKeywords) {
        const result = await chrome.storage.sync.get(['customKeywords']);
        keywordsToUse = result.customKeywords || '';
    }
    
    if (!keywordsToUse) {
        showStatus('Введите хотя бы один домен или ключевое слово', 'ошибка');
        return;
    }
    
    try {
        // Save current keywords if they're different from saved ones
        if (keywordsToUse !== keywordsTextarea.value.trim()) {
            await chrome.storage.sync.set({ customKeywords: keywordsToUse });
            keywordsTextarea.value = keywordsToUse;
            hasSavedKeywords = true;
            savedInfoDiv.textContent = `Используется ${countKeywords(keywordsToUse)} сохранённых ключевых слов`;
        }
        
        // Get all tabs and filter matching ones
        const tabs = await chrome.tabs.query({});
        const tabIdsToClose = [];
        
        for (const tab of tabs) {
            if (tab.url && await shouldCloseTab(tab.url, keywordsToUse)) {
                tabIdsToClose.push(tab.id);
            }
        }
        
        if (tabIdsToClose.length > 0) {
            await chrome.tabs.remove(tabIdsToClose);
            showStatus(`Закрыто ${tabIdsToClose.length} вкладок`, 'success');
            
            // Close popup after successful operation
            setTimeout(() => window.close(), 1000);
        } else {
            showStatus('Подходящих вкладок не найдено', 'success');
        }
    } catch (error) {
        showStatus('Ошибка при закрытии вкладок', 'error');
        console.error('Error closing tabs:', error);
    }
}

async function clearSavedKeywords() {
    try {
        await chrome.storage.sync.remove('customKeywords');
        hasSavedKeywords = false;
        savedInfoDiv.textContent = 'Нет сохранённых ключевых слов';
        updateButtonStates();
        showStatus('Сохранённые ключевые слова очищены', 'success');
    } catch (error) {
        showStatus('Ошибка при очистке сохранённых ключевых слов', 'error');
        console.error('Error clearing keywords:', error);
    }
}

async function shouldCloseTab(url, customKeywords) {
    try {
        const urlObj = new URL(url);
        const hostname = urlObj.hostname.toLowerCase();
        const urlString = url.toLowerCase();
        
        // Check custom keywords
        if (customKeywords && customKeywords.trim()) {
            const keywords = customKeywords.toLowerCase().split('\n')
                .map(k => k.trim())
                .filter(k => k);
            
            const matchesCustom = keywords.some(keyword => 
                urlString.includes(keyword) || hostname.includes(keyword)
            );
            return matchesCustom;
        }
        
        return false;
    } catch (error) {
        console.error('Error checking URL:', url, error);
        return false;
    }
}

function showStatus(message, type) {
    statusDiv.textContent = message;
    statusDiv.className = `status ${type}`;
    
    setTimeout(() => {
        statusDiv.className = 'status';
    }, 3000);
}

// Event listeners
saveBtn.addEventListener('click', saveKeywords);
closeBtn.addEventListener('click', closeTabs);
clearSavedBtn.addEventListener('click', clearSavedKeywords);

// Update button states when text changes
keywordsTextarea.addEventListener('input', updateButtonStates);

// Initial button state update
updateButtonStates();