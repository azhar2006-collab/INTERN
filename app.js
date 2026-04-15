// Supabase Configuration from the user
const SUPABASE_URL = 'https://sjvgidpfgadxnxggohqt.supabase.co';
const SUPABASE_ANON_KEY = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InNqdmdpZHBmZ2FkeG54Z2dvaHF0Iiwicm9sZSI6ImFub24iLCJpYXQiOjE3NzYyNjAyNDYsImV4cCI6MjA5MTgzNjI0Nn0.BlAGswcn6aer42s9OytjlSMrNa4MSNADzRbVybjlfnw';

// Initialize Supabase Client properly without naming conflicts
const supabaseClient = window.supabase.createClient(SUPABASE_URL, SUPABASE_ANON_KEY);

// State
let currentUser = null;
let tasks = [];
let isLoginMode = true;

// DOM Elements
const authContainer = document.getElementById('auth-container');
const dashboardContainer = document.getElementById('dashboard-container');
const authForm = document.getElementById('auth-form');
const formTitle = document.getElementById('form-title');
const formSubtitle = document.getElementById('form-subtitle');
const switchBtn = document.getElementById('switch-btn');
const switchText = document.getElementById('switch-text');
const authSubmitBtn = document.getElementById('auth-submit-btn');

const userEmailDisplay = document.getElementById('user-email-display');
const userInitial = document.getElementById('user-initial');
const logoutBtn = document.getElementById('logout-btn');

const taskGrid = document.getElementById('task-grid');
const loader = document.getElementById('loader');
const emptyState = document.getElementById('empty-state');
const dateDisplay = document.getElementById('date-display');

const statTotal = document.getElementById('stat-total');
const statCompleted = document.getElementById('stat-completed');
const statPending = document.getElementById('stat-pending');

const taskModal = document.getElementById('task-modal');
const taskForm = document.getElementById('task-form');
const openAddModalBtn = document.getElementById('open-add-modal-btn');
const closeModalBtn = document.getElementById('close-modal-btn');
const cancelModalBtn = document.getElementById('cancel-modal-btn');
const modalTitle = document.getElementById('modal-title');

// Set Date
const options = { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric' };
dateDisplay.innerText = new Date().toLocaleDateString('en-US', options);

// Check current session on load
async function checkUser() {
    try {
        const { data: { session }, error } = await supabaseClient.auth.getSession();
        
        if (session) {
            currentUser = session.user;
            showDashboard();
        } else {
            showAuth();
        }
    } catch(err) {
        console.error(err);
        showAuth();
    }
}

// -------------------------------------------------------------
// UI TOGGLES
// -------------------------------------------------------------

function showDashboard() {
    authContainer.classList.add('hidden');
    dashboardContainer.classList.remove('hidden');
    
    // Set user details
    userEmailDisplay.innerText = currentUser.email;
    userInitial.innerText = currentUser.email.charAt(0).toUpperCase();
    
    fetchTasks();
}

function showAuth() {
    dashboardContainer.classList.add('hidden');
    authContainer.classList.remove('hidden');
    currentUser = null;
    tasks = [];
}

switchBtn.addEventListener('click', (e) => {
    e.preventDefault();
    isLoginMode = !isLoginMode;
    
    if (isLoginMode) {
        formTitle.innerText = 'Welcome Back';
        formSubtitle.innerText = 'Login to access your tasks.';
        authSubmitBtn.innerText = 'Login';
        switchText.innerText = "Don't have an account?";
        switchBtn.innerText = "Sign up";
    } else {
        formTitle.innerText = 'Create Account';
        formSubtitle.innerText = 'Sign up to start organizing.';
        authSubmitBtn.innerText = 'Sign Up';
        switchText.innerText = "Already have an account?";
        switchBtn.innerText = "Login";
    }
});

// Toast Notification
function showToast(message, type = 'success') {
    const toast = document.getElementById('toast');
    const toastMessage = document.getElementById('toast-message');
    
    toast.className = `toast show ${type}`;
    toastMessage.innerText = message;
    
    setTimeout(() => {
        toast.className = 'toast hidden';
    }, 3000);
}

// -------------------------------------------------------------
// AUTHENTICATION
// -------------------------------------------------------------

authForm.addEventListener('submit', async (e) => {
    e.preventDefault();
    
    const email = document.getElementById('email').value;
    const password = document.getElementById('password').value;
    
    authSubmitBtn.disabled = true;
    authSubmitBtn.innerText = 'Processing...';

    try {
        if (isLoginMode) {
            const { data, error } = await supabaseClient.auth.signInWithPassword({
                email,
                password,
            });
            if (error) throw error;
            showToast('Logged in successfully');
            checkUser(); // Update session
        } else {
            const { data, error } = await supabaseClient.auth.signUp({
                email,
                password,
            });
            if (error) throw error;
            
            showToast('Signup successful! You can now log in.');
            // Switch to login mode
            isLoginMode = true;
            switchBtn.click(); switchBtn.click(); // Hacky toggle reset
        }
    } catch (error) {
        showToast(error.message, 'error');
    } finally {
        authSubmitBtn.disabled = false;
        authSubmitBtn.innerText = isLoginMode ? 'Login' : 'Sign Up';
    }
});

logoutBtn.addEventListener('click', async () => {
    try {
        const { error } = await supabaseClient.auth.signOut();
        if (error) throw error;
        showToast('Logged out successfully');
        showAuth();
    } catch (error) {
        showToast(error.message, 'error');
    }
});

// -------------------------------------------------------------
// DATABASE CRUD / TASKS
// -------------------------------------------------------------

async function fetchTasks() {
    loader.classList.remove('hidden');
    emptyState.classList.add('hidden');
    taskGrid.innerHTML = '';
    
    try {
        const { data, error } = await supabaseClient
            .from('tasks')
            .select('*')
            .order('created_at', { ascending: false });
            
        if (error) throw error;
        
        tasks = data;
        renderTasks();
        updateStats();

    } catch (error) {
        // Handle when table doesn't exist yet gracefully
        if(error.code === '42P01') {
            showToast('Please execute the Setup SQL Script in Supabase Dashboard!', 'error');
        } else {
            showToast('Error loading tasks: ' + error.message, 'error');
        }
    } finally {
        loader.classList.add('hidden');
    }
}

function updateStats() {
    const total = tasks.length;
    const completed = tasks.filter(t => t.is_complete).length;
    
    statTotal.innerText = total;
    statCompleted.innerText = completed;
    statPending.innerText = total - completed;
}

function renderTasks() {
    taskGrid.innerHTML = '';
    
    if (tasks.length === 0) {
        emptyState.classList.remove('hidden');
        return;
    }
    
    emptyState.classList.add('hidden');
    
    tasks.forEach(task => {
        const card = document.createElement('div');
        card.className = `task-card glass-panel ${task.is_complete ? 'completed' : ''}`;
        
        const dueDateStr = task.due_date ? new Date(task.due_date).toLocaleDateString() : 'No due date';
        const badgeClass = task.priority === 'high' ? 'badge-high' : task.priority === 'medium' ? 'badge-medium' : 'badge-low';
        
        card.innerHTML = `
            <div class="task-header">
                <span class="task-badge ${badgeClass}">${task.priority}</span>
                <div class="task-actions">
                    <button class="action-btn complete" onclick="toggleTaskStatus('${task.id}', ${!task.is_complete})" title="Mark complete/incomplete">
                        <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><polyline points="20 6 9 17 4 12"></polyline></svg>
                    </button>
                    <button class="action-btn edit" onclick="openEditModal('${task.id}')" title="Edit task">
                        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7"></path><path d="M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z"></path></svg>
                    </button>
                    <button class="action-btn delete" onclick="deleteTask('${task.id}')" title="Delete task">
                        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><polyline points="3 6 5 6 21 6"></polyline><path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"></path></svg>
                    </button>
                </div>
            </div>
            
            <h3 class="task-title">${task.title}</h3>
            ${task.description ? `<p class="task-desc">${task.description}</p>` : ''}
            
            <div class="task-footer">
                <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="3" y="4" width="18" height="18" rx="2" ry="2"></rect><line x1="16" y1="2" x2="16" y2="6"></line><line x1="8" y1="2" x2="8" y2="6"></line><line x1="3" y1="10" x2="21" y2="10"></line></svg>
                ${dueDateStr}
            </div>
        `;
        
        taskGrid.appendChild(card);
    });
}

// -------------------------------------------------------------
// MODAL & FORM LOGIC
// -------------------------------------------------------------

function openModal() {
    taskModal.classList.remove('hidden');
}

function closeModal() {
    taskModal.classList.add('hidden');
    taskForm.reset();
    document.getElementById('task-id').value = '';
    modalTitle.innerText = 'Create New Task';
}

openAddModalBtn.addEventListener('click', openModal);
closeModalBtn.addEventListener('click', closeModal);
cancelModalBtn.addEventListener('click', closeModal);

window.addEventListener('click', (e) => {
    if (e.target === taskModal) {
        closeModal();
    }
});

// Create or Update Task
taskForm.addEventListener('submit', async (e) => {
    e.preventDefault();
    
    const id = document.getElementById('task-id').value;
    const title = document.getElementById('task-title').value;
    const description = document.getElementById('task-desc').value;
    const priority = document.getElementById('task-priority').value;
    let due_date = document.getElementById('task-due').value;
    
    if (!due_date) due_date = null;

    const taskData = {
        title,
        description,
        priority,
        due_date,
        user_id: currentUser.id // Security: associate with logged in user
    };

    const saveBtn = document.getElementById('save-task-btn');
    saveBtn.disabled = true;
    saveBtn.innerText = 'Saving...';

    try {
        if (id) {
            // Update existing
            const { error } = await supabaseClient
                .from('tasks')
                .update(taskData)
                .eq('id', id);
            
            if (error) throw error;
            showToast('Task updated successfully');
        } else {
            // Create new
            const { error } = await supabaseClient
                .from('tasks')
                .insert([taskData]);
            
            if (error) throw error;
            showToast('Task created successfully');
        }
        
        closeModal();
        fetchTasks();
        
    } catch (error) {
        showToast(error.message, 'error');
    } finally {
        saveBtn.disabled = false;
        saveBtn.innerText = 'Save Task';
    }
});

window.openEditModal = (id) => {
    const task = tasks.find(t => t.id === id);
    if (!task) return;
    
    document.getElementById('task-id').value = task.id;
    document.getElementById('task-title').value = task.title;
    document.getElementById('task-desc').value = task.description || '';
    document.getElementById('task-priority').value = task.priority;
    document.getElementById('task-due').value = task.due_date || '';
    
    modalTitle.innerText = 'Edit Task';
    openModal();
};

window.toggleTaskStatus = async (id, status) => {
    try {
        // Optimistic UI update
        const taskElementIndex = tasks.findIndex(t => t.id === id);
        tasks[taskElementIndex].is_complete = status;
        renderTasks();
        updateStats();

        // Server update
        const { error } = await supabaseClient
            .from('tasks')
            .update({ is_complete: status })
            .eq('id', id);
            
        if (error) {
            // Revert on fail
            tasks[taskElementIndex].is_complete = !status;
            renderTasks();
            updateStats();
            throw error;
        }
    } catch (error) {
        showToast('Failed to update status', 'error');
    }
};

window.deleteTask = async (id) => {
    if (!confirm('Are you sure you want to delete this task?')) return;
    
    try {
        const { error } = await supabaseClient
            .from('tasks')
            .delete()
            .eq('id', id);
            
        if (error) throw error;
        showToast('Task deleted');
        fetchTasks();
    } catch (error) {
        showToast('Failed to delete task', 'error');
    }
};

// Start
checkUser();
