// Конфигурация API
const API_BASE = 'http://localhost:5000/api';

// Глобальные переменные
let currentUser = null;
let currentClasses = [];

// Утилиты
function showAlert(message, type = 'info') {
    const alertDiv = document.createElement('div');
    alertDiv.className = `alert alert-${type} alert-dismissible fade show`;
    alertDiv.innerHTML = `
        ${message}
        <button type="button" class="btn-close" data-bs-dismiss="alert"></button>
    `;
    
    const container = document.querySelector('.container');
    container.insertBefore(alertDiv, container.firstChild);
    
    setTimeout(() => {
        alertDiv.remove();
    }, 5000);
}

function formatStatus(status) {
    const statusMap = {
        'Сдано': { class: 'status-submitted', text: 'Сдано' },
        'Не сдано': { class: 'status-not-submitted', text: 'Не сдано' },
        'Отказался': { class: 'status-refused', text: 'Отказался' },
        'Просрочено': { class: 'status-expired', text: 'Просрочено' }
    };
    
    const statusInfo = statusMap[status] || { class: 'status-not-submitted', text: status };
    return `<span class="status-badge ${statusInfo.class}">${statusInfo.text}</span>`;
}

function formatDate(dateString) {
    if (!dateString) return 'Не указан';
    const date = new Date(dateString);
    return date.toLocaleString('ru-RU');
}

// API функции
async function apiRequest(endpoint, options = {}) {
    try {
        const response = await fetch(`${API_BASE}${endpoint}`, {
            credentials: 'include',
            headers: {
                'Content-Type': 'application/json',
                ...options.headers
            },
            ...options
        });
        
        const data = await response.json();
        
        if (!response.ok) {
            throw new Error(data.error || 'Ошибка запроса');
        }
        
        return data;
    } catch (error) {
        console.error('API Error:', error);
        throw error;
    }
}

// Авторизация
async function login(telegramId) {
    try {
        const data = await apiRequest('/auth/login', {
            method: 'POST',
            body: JSON.stringify({ telegram_id: parseInt(telegramId) })
        });
        
        currentUser = data.user;
        showMainInterface();
        showAlert('Успешная авторизация', 'success');
    } catch (error) {
        showAlert(error.message, 'danger');
    }
}

async function logout() {
    try {
        await apiRequest('/auth/logout', { method: 'POST' });
        currentUser = null;
        showLoginForm();
        showAlert('Вы вышли из системы', 'info');
    } catch (error) {
        showAlert(error.message, 'danger');
    }
}

async function checkAuth() {
    try {
        const data = await apiRequest('/auth/me');
        currentUser = data.user;
        showMainInterface();
    } catch (error) {
        showLoginForm();
    }
}

// Интерфейс
function showLoginForm() {
    document.getElementById('login-form').style.display = 'block';
    document.getElementById('main-content').style.display = 'none';
    document.getElementById('user-info').style.display = 'none';
    document.getElementById('logout-btn').style.display = 'none';
}

function showMainInterface() {
    document.getElementById('login-form').style.display = 'none';
    document.getElementById('main-content').style.display = 'block';
    document.getElementById('user-info').style.display = 'block';
    document.getElementById('logout-btn').style.display = 'block';
    
    document.getElementById('user-role').textContent = currentUser.role;
    
    // Скрываем все панели
    document.getElementById('admin-panel').style.display = 'none';
    document.getElementById('teacher-panel').style.display = 'none';
    document.getElementById('parent-panel').style.display = 'none';
    
    // Показываем нужную панель
    switch (currentUser.role) {
        case 'Администратор':
            document.getElementById('admin-panel').style.display = 'block';
            break;
        case 'Учитель':
            document.getElementById('teacher-panel').style.display = 'block';
            loadTeacherData();
            break;
        case 'Родитель':
            document.getElementById('parent-panel').style.display = 'block';
            loadParentData();
            break;
    }
}

// Функции для администратора
async function addTeacher(telegramId) {
    try {
        await apiRequest('/admin/teachers', {
            method: 'POST',
            body: JSON.stringify({ telegram_id: parseInt(telegramId) })
        });
        showAlert('Учитель успешно добавлен', 'success');
        document.getElementById('add-teacher-form').reset();
    } catch (error) {
        showAlert(error.message, 'danger');
    }
}

async function getStatistics() {
    try {
        const data = await apiRequest('/reports/statistics');
        document.getElementById('statistics-report').innerHTML = 
            `<div class="report-content">${data.report}</div>`;
    } catch (error) {
        showAlert(error.message, 'danger');
    }
}

// Функции для учителя
async function loadTeacherData() {
    await loadClasses();
}

async function loadClasses() {
    try {
        const data = await apiRequest('/teacher/classes');
        currentClasses = data.classes;
        
        const classesList = document.getElementById('classes-list');
        const studentClassSelect = document.getElementById('student-class-select');
        const consentClassSelect = document.getElementById('consent-class-select');
        
        // Очищаем списки
        classesList.innerHTML = '';
        studentClassSelect.innerHTML = '<option value="">Выберите класс</option>';
        consentClassSelect.innerHTML = '<option value="">Выберите класс</option>';
        
        if (data.classes.length === 0) {
            classesList.innerHTML = '<p class="text-muted">Нет созданных классов</p>';
            return;
        }
        
        data.classes.forEach(cls => {
            // Список классов
            const classItem = document.createElement('div');
            classItem.className = 'list-group-item d-flex justify-content-between align-items-center';
            classItem.innerHTML = `
                <span>${cls.name}</span>
                <button class="btn btn-sm btn-outline-primary" onclick="loadStudents(${cls.id})">
                    <i class="fas fa-users"></i>
                </button>
            `;
            classesList.appendChild(classItem);
            
            // Селекты
            studentClassSelect.innerHTML += `<option value="${cls.id}">${cls.name}</option>`;
            consentClassSelect.innerHTML += `<option value="${cls.id}">${cls.name}</option>`;
        });
    } catch (error) {
        showAlert(error.message, 'danger');
    }
}

async function addClass(name) {
    try {
        await apiRequest('/teacher/classes', {
            method: 'POST',
            body: JSON.stringify({ name })
        });
        showAlert('Класс успешно создан', 'success');
        document.getElementById('add-class-form').reset();
        await loadClasses();
    } catch (error) {
        showAlert(error.message, 'danger');
    }
}

async function loadStudents(classId) {
    try {
        const data = await apiRequest(`/teacher/classes/${classId}/students`);
        const studentsList = document.getElementById('students-list');
        
        studentsList.innerHTML = '';
        
        if (data.students.length === 0) {
            studentsList.innerHTML = '<p class="text-muted">Нет учеников в классе</p>';
            return;
        }
        
        data.students.forEach(student => {
            const studentItem = document.createElement('div');
            studentItem.className = 'list-group-item';
            studentItem.innerHTML = `<small>${student.full_name}</small>`;
            studentsList.appendChild(studentItem);
        });
    } catch (error) {
        showAlert(error.message, 'danger');
    }
}

async function addStudent(classId, studentName, parentName) {
    try {
        await apiRequest(`/teacher/classes/${classId}/students`, {
            method: 'POST',
            body: JSON.stringify({
                class_id: parseInt(classId),
                student_name: studentName,
                parent_name: parentName
            })
        });
        showAlert('Ученик успешно добавлен', 'success');
        document.getElementById('add-student-form').reset();
        await loadStudents(classId);
    } catch (error) {
        showAlert(error.message, 'danger');
    }
}

async function createConsent(classId, name, filePath, deadline) {
    try {
        await apiRequest('/teacher/consents', {
            method: 'POST',
            body: JSON.stringify({
                class_id: parseInt(classId),
                name,
                file_path: filePath,
                deadline
            })
        });
        showAlert('Согласие успешно создано', 'success');
        document.getElementById('add-consent-form').reset();
    } catch (error) {
        showAlert(error.message, 'danger');
    }
}

async function getStatusReport(consentId) {
    try {
        const data = await apiRequest(`/reports/status/${consentId}`);
        document.getElementById('status-report').innerHTML = 
            `<div class="report-content">${data.report}</div>`;
    } catch (error) {
        showAlert(error.message, 'danger');
    }
}

// Функции для родителя
async function loadParentData() {
    await loadParentConsents();
}

async function loadParentConsents() {
    try {
        const data = await apiRequest('/parent/consents');
        const consentsList = document.getElementById('parent-consents-list');
        
        consentsList.innerHTML = '';
        
        if (data.consents.length === 0) {
            consentsList.innerHTML = '<p class="text-muted">Нет согласий для отображения</p>';
            return;
        }
        
        data.consents.forEach(consent => {
            const consentItem = document.createElement('div');
            consentItem.className = 'list-group-item';
            consentItem.innerHTML = `
                <div class="d-flex justify-content-between align-items-start">
                    <div>
                        <h6 class="mb-1">${consent.consent_name}</h6>
                        <p class="mb-1">Дедлайн: ${formatDate(consent.deadline)}</p>
                        <small>Статус: ${formatStatus(consent.submission_status)}</small>
                    </div>
                    <div>
                        ${consent.submission_status === 'Не сдано' ? 
                            `<button class="btn btn-sm btn-primary" onclick="openUploadModal(${consent.consent_submission_id})">
                                <i class="fas fa-upload"></i> Загрузить
                            </button>` : ''
                        }
                    </div>
                </div>
            `;
            consentsList.appendChild(consentItem);
        });
    } catch (error) {
        showAlert(error.message, 'danger');
    }
}

function openUploadModal(submissionId) {
    document.getElementById('upload-submission-id').value = submissionId;
    const modal = new bootstrap.Modal(document.getElementById('uploadModal'));
    modal.show();
}

async function uploadConsent(submissionId, file) {
    try {
        // В реальном приложении здесь должна быть загрузка файла
        // Пока что просто обновляем статус
        await apiRequest(`/parent/consents/${submissionId}/status`, {
            method: 'PUT',
            body: JSON.stringify({
                status: 'Сдано',
                file_path: `uploads/${file.name}`
            })
        });
        showAlert('Файл успешно загружен', 'success');
        await loadParentConsents();
    } catch (error) {
        showAlert(error.message, 'danger');
    }
}

// Обработчики событий
document.addEventListener('DOMContentLoaded', function() {
    // Проверяем авторизацию при загрузке
    checkAuth();
    
    // Форма авторизации
    document.getElementById('auth-form').addEventListener('submit', function(e) {
        e.preventDefault();
        const telegramId = document.getElementById('telegram-id').value;
        login(telegramId);
    });
    
    // Кнопка выхода
    document.getElementById('logout-btn').addEventListener('click', logout);
    
    // Формы администратора
    document.getElementById('add-teacher-form')?.addEventListener('submit', function(e) {
        e.preventDefault();
        const telegramId = document.getElementById('teacher-telegram-id').value;
        addTeacher(telegramId);
    });
    
    document.getElementById('get-statistics')?.addEventListener('click', getStatistics);
    
    // Формы учителя
    document.getElementById('add-class-form')?.addEventListener('submit', function(e) {
        e.preventDefault();
        const name = document.getElementById('class-name').value;
        addClass(name);
    });
    
    document.getElementById('add-student-form')?.addEventListener('submit', function(e) {
        e.preventDefault();
        const classId = document.getElementById('student-class-select').value;
        const studentName = document.getElementById('student-name').value;
        const parentName = document.getElementById('parent-name').value;
        addStudent(classId, studentName, parentName);
    });
    
    document.getElementById('add-consent-form')?.addEventListener('submit', function(e) {
        e.preventDefault();
        const classId = document.getElementById('consent-class-select').value;
        const name = document.getElementById('consent-name').value;
        const file = document.getElementById('consent-file').files[0];
        const deadline = document.getElementById('consent-deadline').value;
        
        if (file) {
            // В реальном приложении здесь должна быть загрузка файла
            createConsent(classId, name, `uploads/${file.name}`, deadline);
        }
    });
    
    document.getElementById('status-report-form')?.addEventListener('submit', function(e) {
        e.preventDefault();
        const consentId = document.getElementById('report-consent-id').value;
        getStatusReport(consentId);
    });
    
    // Форма загрузки файла родителем
    document.getElementById('upload-submit')?.addEventListener('click', function() {
        const submissionId = document.getElementById('upload-submission-id').value;
        const file = document.getElementById('upload-file').files[0];
        
        if (file) {
            uploadConsent(submissionId, file);
            const modal = bootstrap.Modal.getInstance(document.getElementById('uploadModal'));
            modal.hide();
        }
    });
});