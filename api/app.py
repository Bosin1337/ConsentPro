from flask import Flask, request, jsonify, session
from flask_cors import CORS
from werkzeug.security import generate_password_hash, check_password_hash
from functools import wraps
import os
import sys
import logging

# Добавляем корневую папку в PATH для импорта моделей
sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))

from models.user import get_user_by_telegram_id, create_user, assign_role_to_user
from models.class_ import create_class, get_classes_by_teacher
from models.student import add_student_and_parent, get_students_by_class
from models.consent import create_consent, get_consents_by_class, get_consents_by_parent, update_submission_status
from utils.reports import generate_status_report, generate_class_statistics_report
from db.connection import get_db_connection

app = Flask(__name__)
app.secret_key = os.getenv('SECRET_KEY', 'your-secret-key-here')
CORS(app, supports_credentials=True)

logging.basicConfig(level=logging.INFO)
logger = logging.getLogger(__name__)

# Декоратор для проверки авторизации
def login_required(f):
    @wraps(f)
    def decorated_function(*args, **kwargs):
        if 'user_id' not in session:
            return jsonify({'error': 'Требуется авторизация'}), 401
        return f(*args, **kwargs)
    return decorated_function

# Декоратор для проверки роли
def role_required(roles):
    def decorator(f):
        @wraps(f)
        def decorated_function(*args, **kwargs):
            if 'user_role' not in session or session['user_role'] not in roles:
                return jsonify({'error': 'Недостаточно прав'}), 403
            return f(*args, **kwargs)
        return decorated_function
    return decorator

@app.route('/api/auth/login', methods=['POST'])
def login():
    """Авторизация пользователя"""
    data = request.get_json()
    telegram_id = data.get('telegram_id')
    
    if not telegram_id:
        return jsonify({'error': 'Требуется telegram_id'}), 400
    
    user_data = get_user_by_telegram_id(telegram_id)
    if not user_data:
        return jsonify({'error': 'Пользователь не найден'}), 404
    
    session['user_id'] = user_data['id']
    session['telegram_id'] = user_data['telegram_id']
    session['user_role'] = user_data['role_name']
    
    return jsonify({
        'message': 'Успешная авторизация',
        'user': {
            'id': user_data['id'],
            'telegram_id': user_data['telegram_id'],
            'role': user_data['role_name']
        }
    })

@app.route('/api/auth/logout', methods=['POST'])
@login_required
def logout():
    """Выход из системы"""
    session.clear()
    return jsonify({'message': 'Успешный выход'})

@app.route('/api/auth/me', methods=['GET'])
@login_required
def get_current_user():
    """Получение информации о текущем пользователе"""
    return jsonify({
        'user': {
            'id': session['user_id'],
            'telegram_id': session['telegram_id'],
            'role': session['user_role']
        }
    })

# API для администратора
@app.route('/api/admin/teachers', methods=['POST'])
@login_required
@role_required(['Администратор'])
def add_teacher():
    """Назначение роли учителя"""
    data = request.get_json()
    telegram_id = data.get('telegram_id')
    
    if not telegram_id:
        return jsonify({'error': 'Требуется telegram_id'}), 400
    
    user_data = get_user_by_telegram_id(telegram_id)
    if not user_data:
        return jsonify({'error': 'Пользователь не найден'}), 404
    
    assign_role_to_user(telegram_id, 2)  # 2 - роль учителя
    return jsonify({'message': 'Роль учителя назначена'})

@app.route('/api/admin/teachers/<int:telegram_id>', methods=['DELETE'])
@login_required
@role_required(['Администратор'])
def remove_teacher(telegram_id):
    """Удаление роли учителя"""
    user_data = get_user_by_telegram_id(telegram_id)
    if not user_data:
        return jsonify({'error': 'Пользователь не найден'}), 404
    
    assign_role_to_user(telegram_id, 3)  # 3 - роль родителя
    return jsonify({'message': 'Роль учителя удалена'})

# API для учителя
@app.route('/api/teacher/classes', methods=['GET'])
@login_required
@role_required(['Учитель'])
def get_teacher_classes():
    """Получение классов учителя"""
    classes = get_classes_by_teacher(session['user_id'])
    return jsonify({'classes': classes})

@app.route('/api/teacher/classes', methods=['POST'])
@login_required
@role_required(['Учитель'])
def create_teacher_class():
    """Создание нового класса"""
    data = request.get_json()
    class_name = data.get('name')
    
    if not class_name:
        return jsonify({'error': 'Требуется название класса'}), 400
    
    class_id = create_class(class_name, session['user_id'])
    if class_id:
        return jsonify({'message': 'Класс создан', 'class_id': class_id})
    else:
        return jsonify({'error': 'Ошибка создания класса'}), 500

@app.route('/api/teacher/classes/<int:class_id>/students', methods=['GET'])
@login_required
@role_required(['Учитель'])
def get_class_students(class_id):
    """Получение учеников класса"""
    students = get_students_by_class(class_id)
    return jsonify({'students': students})

@app.route('/api/teacher/classes/<int:class_id>/students', methods=['POST'])
@login_required
@role_required(['Учитель'])
def add_student():
    """Добавление ученика"""
    data = request.get_json()
    student_name = data.get('student_name')
    parent_name = data.get('parent_name')
    class_id = data.get('class_id')
    
    if not all([student_name, parent_name, class_id]):
        return jsonify({'error': 'Требуются все поля'}), 400
    
    student_id = add_student_and_parent(class_id, student_name, parent_name)
    if student_id:
        return jsonify({'message': 'Ученик добавлен', 'student_id': student_id})
    else:
        return jsonify({'error': 'Ошибка добавления ученика'}), 500

@app.route('/api/teacher/classes/<int:class_id>/consents', methods=['GET'])
@login_required
@role_required(['Учитель'])
def get_class_consents(class_id):
    """Получение согласий класса"""
    consents = get_consents_by_class(class_id)
    return jsonify({'consents': consents})

@app.route('/api/teacher/consents', methods=['POST'])
@login_required
@role_required(['Учитель'])
def create_teacher_consent():
    """Создание согласия"""
    data = request.get_json()
    name = data.get('name')
    file_path = data.get('file_path')
    deadline = data.get('deadline')
    class_id = data.get('class_id')
    
    if not all([name, file_path, deadline, class_id]):
        return jsonify({'error': 'Требуются все поля'}), 400
    
    consent_id = create_consent(name, file_path, deadline, class_id)
    if consent_id:
        return jsonify({'message': 'Согласие создано', 'consent_id': consent_id})
    else:
        return jsonify({'error': 'Ошибка создания согласия'}), 500

# API для родителя
@app.route('/api/parent/consents', methods=['GET'])
@login_required
@role_required(['Родитель'])
def get_parent_consents():
    """Получение согласий родителя"""
    consents = get_consents_by_parent(session['user_id'])
    return jsonify({'consents': consents})

@app.route('/api/parent/consents/<int:submission_id>/status', methods=['PUT'])
@login_required
@role_required(['Родитель'])
def update_consent_status(submission_id):
    """Обновление статуса согласия"""
    data = request.get_json()
    status = data.get('status')
    file_path = data.get('file_path')
    
    if not status:
        return jsonify({'error': 'Требуется статус'}), 400
    
    update_submission_status(submission_id, status, file_path)
    return jsonify({'message': 'Статус обновлен'})

# API для отчетов
@app.route('/api/reports/status/<int:consent_id>', methods=['GET'])
@login_required
@role_required(['Учитель', 'Администратор'])
def get_status_report(consent_id):
    """Получение отчета по статусам"""
    report = generate_status_report(consent_id)
    return jsonify({'report': report})

@app.route('/api/reports/statistics', methods=['GET'])
@login_required
@role_required(['Администратор'])
def get_statistics_report():
    """Получение статистического отчета"""
    report = generate_class_statistics_report()
    return jsonify({'report': report})

# API для синхронизации с ботом
@app.route('/api/sync/user', methods=['POST'])
def sync_user():
    """Синхронизация пользователя с ботом"""
    data = request.get_json()
    telegram_id = data.get('telegram_id')
    role_id = data.get('role_id', 3)  # По умолчанию родитель
    
    if not telegram_id:
        return jsonify({'error': 'Требуется telegram_id'}), 400
    
    user_data = get_user_by_telegram_id(telegram_id)
    if not user_data:
        create_user(telegram_id, role_id)
        return jsonify({'message': 'Пользователь создан'})
    else:
        return jsonify({'message': 'Пользователь уже существует'})

if __name__ == '__main__':
    app.run(debug=True, host='0.0.0.0', port=5000)