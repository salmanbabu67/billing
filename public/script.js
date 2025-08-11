// Global variables
let currentUser = { id: 1, username: 'demo_user', email: 'demo@example.com' };
let currentAdmin = null; // Store current admin info
let selectedProducts = new Map(); // Store selected products with quantities

// API Base URL
const API_BASE = '';

// Device fingerprinting function (moved to top for availability)
function getOrCreateDeviceId() {
    let deviceId = localStorage.getItem('deviceId');
    
    if (!deviceId) {
        // Create a simple device fingerprint
        const canvas = document.createElement('canvas');
        const ctx = canvas.getContext('2d');
        ctx.textBaseline = 'top';
        ctx.font = '14px Arial';
        ctx.fillText('Device fingerprint', 2, 2);
        
        const fingerprint = [
            navigator.userAgent,
            navigator.language,
            screen.width + 'x' + screen.height,
            new Date().getTimezoneOffset(),
            canvas.toDataURL()
        ].join('|');
        
        // Create a hash of the fingerprint
        deviceId = btoa(fingerprint).substring(0, 16);
        localStorage.setItem('deviceId', deviceId);
    }
    
    return deviceId;
}

/**
 * PASSWORD-BASED BRANCH DETECTION SYSTEM
 * ======================================
 * 
 * This system uses branch-specific passwords for automatic branch selection:
 * 
 * � BRANCH PASSWORDS
 *    - Each branch has a unique password
 *    - User enters password once, branch is auto-selected
 *    - Password is remembered for the session
 *    - Works offline, secure and simple
 */

// Branch password configuration
const BRANCH_PASSWORDS = {
    // Map passwords to branches
    'main123': 'Main Branch',
    'north456': 'North Branch',
    'downtown789': 'Downtown',
    'secondary999': 'Secondary Branch'
};

// Utility functions
function formatCurrency(amount) {
    return new Intl.NumberFormat('en-IN', {
        style: 'currency',
        currency: 'INR'
    }).format(amount);
}

function formatDate(dateString) {
    // SQLite CURRENT_TIMESTAMP returns UTC time in format: YYYY-MM-DD HH:MM:SS
    // We need to explicitly treat it as UTC and then convert to Indian time
    const date = new Date(dateString + ' UTC'); // Explicitly treat as UTC
    return date.toLocaleString('en-IN', {
        timeZone: 'Asia/Kolkata',
        year: 'numeric',
        month: '2-digit',
        day: '2-digit',
        hour: '2-digit',
        minute: '2-digit',
        second: '2-digit',
        hour12: true
    });
}

// API Functions
async function fetchAPI(endpoint, options = {}) {
    try {
        const response = await fetch(`${API_BASE}${endpoint}`, {
            headers: {
                'Content-Type': 'application/json',
                ...options.headers
            },
            ...options
        });
        
        if (!response.ok) {
            throw new Error(`HTTP error! status: ${response.status}`);
        }
        
        return await response.json();
    } catch (error) {
        console.error('API Error:', error);
        throw error;
    }
}

// Admin Authentication Functions
async function adminLogin(email) {
    try {
        const response = await fetchAPI('/api/admin/login', {
            method: 'POST',
            body: JSON.stringify({ email: email })
        });
        
        return response;
    } catch (error) {
        console.error('Admin login error:', error);
        throw error;
    }
}

function showDashboard(admin) {
    currentAdmin = admin;
    
    // Hide login section and show dashboard
    document.getElementById('loginSection').classList.add('hidden');
    document.getElementById('dashboardSection').classList.remove('hidden');
    
    // Update admin name in header
    const adminNameElement = document.getElementById('adminName');
    if (adminNameElement) {
        adminNameElement.textContent = admin.name;
    }
    
    // Store admin session in localStorage
    localStorage.setItem('adminSession', JSON.stringify(admin));
    
    // Load dashboard data
    loadDashboardStats();
    loadBills();
    loadProducts();
}

function logout() {
    // Clear admin session
    currentAdmin = null;
    localStorage.removeItem('adminSession');
    
    // Show login section and hide dashboard
    document.getElementById('loginSection').classList.remove('hidden');
    document.getElementById('dashboardSection').classList.add('hidden');
    
    // Clear login form
    document.getElementById('adminLoginForm').reset();
}

function logoutBranch() {
    // Clear branch session
    sessionStorage.removeItem('branchPassword');
    localStorage.removeItem('lastSelectedBranch');
    localStorage.removeItem('branchSelectionMethod');
    
    console.log('🔓 Branch session cleared');
    
    // Reload page to trigger new login
    window.location.reload();
}

function checkAdminSession() {
    const storedSession = localStorage.getItem('adminSession');
    if (storedSession) {
        try {
            const admin = JSON.parse(storedSession);
            showDashboard(admin);
            return true;
        } catch (error) {
            console.error('Error parsing stored admin session:', error);
            localStorage.removeItem('adminSession');
        }
    }
    return false;
}

function setupAdminLogin() {
    const loginForm = document.getElementById('adminLoginForm');
    const logoutBtn = document.getElementById('logoutBtn');
    
    if (loginForm) {
        loginForm.addEventListener('submit', async (e) => {
            e.preventDefault();
            
            const formData = new FormData(loginForm);
            const email = formData.get('email');
            
            if (!email) {
                alert('Please enter your email address.');
                return;
            }
            
            try {
                // Show loading state
                const submitBtn = loginForm.querySelector('button[type="submit"]');
                const originalText = submitBtn.textContent;
                submitBtn.textContent = 'Logging in...';
                submitBtn.disabled = true;
                
                const response = await adminLogin(email);
                
                if (response.success) {
                    showDashboard(response.admin);
                } else {
                    alert('Login failed: ' + (response.error || 'Unknown error'));
                }
                
            } catch (error) {
                console.error('Login error:', error);
                alert('Login failed: ' + error.message);
            } finally {
                // Reset button state
                const submitBtn = loginForm.querySelector('button[type="submit"]');
                submitBtn.textContent = 'Login';
                submitBtn.disabled = false;
            }
        });
    }
    
    // Cancel button functionality
    const cancelBtn = document.getElementById('adminCancelBtn');
    if (cancelBtn) {
        cancelBtn.addEventListener('click', () => {
            // Redirect to home page
            window.location.href = '/';
        });
    }
    
    if (logoutBtn) {
        logoutBtn.addEventListener('click', logout);
    }
}

// Dashboard functions
async function loadDashboardStats() {
    try {
        const bills = await fetchAPI('/bills');

        console.log('Dashboard stats - bills:', bills);

        // Update dashboard stats - Total Bills count
        const totalBillsDisplayElement = document.getElementById('totalBillsDisplay');
        if (totalBillsDisplayElement) totalBillsDisplayElement.textContent = bills.length;
        
        // Calculate total revenue from bill amounts
        const totalRevenue = bills.reduce((sum, bill) => sum + bill.total_amount, 0);
        const totalRevenueElement = document.getElementById('totalRevenue');
        if (totalRevenueElement) totalRevenueElement.textContent = formatCurrency(totalRevenue);
        
    } catch (error) {
        console.error('Error loading dashboard stats:', error);
    }
}

// Bills functions (renamed from bills)
async function loadBills() {
    try {
        const bills = await fetchAPI('/bills');
        displayBills(bills);
    } catch (error) {
        console.error('Error loading bills:', error);
    }
}

function displayBills(bills) {
    const tableBody = document.getElementById('billsTableBody');
    if (!tableBody) return;

    tableBody.innerHTML = '';

    bills.forEach(bill => {
        // Create description from items
        const itemDescriptions = bill.items.map(item => 
            `${item.product_name} (${item.quantity}x)`
        ).join(', ');
        
        const row = document.createElement('tr');
        row.className = 'hover:bg-gray-50';
        row.innerHTML = `
            <td class="px-6 py-4 text-sm text-gray-900">${bill.id}</td>
            <td class="px-6 py-4 text-sm font-semibold text-gray-900">${formatCurrency(bill.total_amount)}</td>
            <td class="px-6 py-4 text-sm text-gray-900">${itemDescriptions || 'No items'}</td>
            <td class="px-6 py-4 text-sm text-gray-900">${bill.branch || 'N/A'}</td>
            <td class="px-6 py-4 text-sm text-gray-900">${formatDate(bill.created_at)}</td>
        `;
        tableBody.appendChild(row);
    });
}

// Menu functions
let allProducts = []; // Store all products for filtering

async function loadProducts() {
    try {
        console.log('Loading products...');
        const products = await fetchAPI('/api/products');
        console.log('Products loaded:', products);
        
        if (!products) {
            throw new Error('No data received from server');
        }
        
        allProducts = products; // Store all products
        displayProducts(products);
        updateFilteredCount(products.length, products.length);
    } catch (error) {
        console.error('Error loading menu items:', error);
        // Show error message to user
        const tableBody = document.getElementById('productsTableBody');
        if (tableBody) {
            tableBody.innerHTML = `
                <tr>
                    <td colspan="7" class="px-6 py-8 text-center text-red-500">
                        Error loading menu items: ${error.message}. Please refresh the page.
                    </td>
                </tr>
            `;
        }
    }
}

function filterProductsByBranch(selectedBranch) {
    if (!selectedBranch) {
        // Show all products
        displayProducts(allProducts);
        updateFilteredCount(allProducts.length, allProducts.length);
    } else {
        // Filter products by selected branch
        const filteredProducts = allProducts.filter(product => product.branch === selectedBranch);
        displayProducts(filteredProducts);
        updateFilteredCount(filteredProducts.length, allProducts.length);
    }
}

function updateFilteredCount(showing, total) {
    const countElement = document.getElementById('filteredCount');
    if (countElement) {
        if (showing === total) {
            countElement.textContent = `Showing all ${total} items`;
        } else {
            countElement.textContent = `Showing ${showing} of ${total} items`;
        }
    }
}

function setupBranchFilter() {
    const branchFilter = document.getElementById('branchFilter');
    if (branchFilter) {
        branchFilter.addEventListener('change', (e) => {
            filterProductsByBranch(e.target.value);
        });
    }
}

function displayProducts(products) {
    console.log('Displaying products:', products);
    
    const tableBody = document.getElementById('productsTableBody');
    if (!tableBody) {
        console.error('Products table body not found!');
        return;
    }

    console.log('Found table body, clearing content...');
    tableBody.innerHTML = '';

    if (!Array.isArray(products)) {
        console.error('Products is not an array:', products);
        const row = document.createElement('tr');
        row.innerHTML = `
            <td colspan="7" class="px-6 py-8 text-center text-red-500">
                Error: Invalid data received from server
            </td>
        `;
        tableBody.appendChild(row);
        return;
    }

    if (products.length === 0) {
        console.log('No products to display');
        const row = document.createElement('tr');
        row.innerHTML = `
            <td colspan="7" class="px-6 py-8 text-center text-gray-500">
                No menu items found for selected branch.
            </td>
        `;
        tableBody.appendChild(row);
        return;
    }

    console.log(`Displaying ${products.length} products`);
    products.forEach(product => {
        console.log('Creating row for product:', product);
        
        // Validate product data
        if (!product.id || !product.name || product.price === undefined) {
            console.error('Invalid product data:', product);
            return;
        }
        
        const row = document.createElement('tr');
        row.className = 'hover:bg-gray-50';
        row.innerHTML = `
            <td class="px-6 py-4 text-sm text-gray-900">${product.id}</td>
            <td class="px-6 py-4 text-sm font-semibold text-gray-900">${product.name}</td>
            <td class="px-6 py-4 text-sm text-gray-900">${product.category || 'N/A'}</td>
            <td class="px-6 py-4 text-sm text-gray-900">${product.branch || 'N/A'}</td>
            <td class="px-6 py-4 text-sm font-semibold text-gray-900 bg-blue-50">${product.shortcut || 'N/A'}</td>
            <td class="px-6 py-4 text-sm font-semibold text-gray-900">₹${product.price.toFixed(2)}</td>
            <td class="px-6 py-4 text-sm text-gray-900">
                <button class="bg-red-500 hover:bg-red-600 text-white px-3 py-1 rounded text-xs font-semibold transition-colors" 
                        onclick="deleteProduct(${product.id}, '${product.name.replace(/'/g, "\\'")}')">
                    Delete
                </button>
            </td>
        `;
        tableBody.appendChild(row);
    });
    
    console.log('Finished displaying products');
}

// Configuration Helper Functions for Offline Setup
function showDeviceMappingHelper() {
    const deviceId = getOrCreateDeviceId();
    const currentBranch = localStorage.getItem('lastSelectedBranch') || 'Not set';
    
    const helpText = `
=== DEVICE MAPPING CONFIGURATION ===

Current Device ID: ${deviceId}
Current Branch: ${currentBranch}

To set up automatic branch detection:

1. DEVICE MAPPING (Works Offline):
   Add this line to DEVICE_BRANCH_MAPPING in script.js:
   '${deviceId}': 'Your Branch Name',

2. LOCATION MAPPING (Needs Internet):
   Add branch coordinates to BRANCH_LOCATIONS:
   'Your Branch Name': { 
     lat: YOUR_LATITUDE, 
     lng: YOUR_LONGITUDE, 
     radius: 1000 
   },

3. GET YOUR COORDINATES:
   - Use Google Maps: Right-click → "What's here?"
   - Use GPS coordinates from your phone
   - Search online for "[Your Address] coordinates"

Example Configuration:
DEVICE_BRANCH_MAPPING = {
  '${deviceId}': 'Main Branch',
};

BRANCH_LOCATIONS = {
  'Main Branch': { lat: 28.6139, lng: 77.2090, radius: 1000 },
};

Current Status: ${localStorage.getItem('branchSelectionMethod') || 'Not detected'}
=====================================
    `;
    
    console.log(helpText);
    
    // Also create a downloadable configuration file
    const configData = {
        deviceId: deviceId,
        suggestedMapping: {
            [deviceId]: 'Your Branch Name'
        },
        currentBranch: currentBranch,
        timestamp: new Date().toISOString()
    };
    
    console.log('Configuration Data:', configData);
    
    return configData;
}

function exportBranchConfiguration() {
    const config = showDeviceMappingHelper();
    const dataStr = JSON.stringify(config, null, 2);
    const dataBlob = new Blob([dataStr], {type: 'application/json'});
    
    const link = document.createElement('a');
    link.href = URL.createObjectURL(dataBlob);
    link.download = `branch-config-${config.deviceId}.json`;
    link.click();
    
    console.log('Configuration exported!');
}

// User menu selection functions
async function loadUserProducts() {
    try {
        console.log('Loading products for user...');
        const products = await fetchAPI('/api/products');
        console.log('Products loaded for user:', products);
        
        if (!products) {
            throw new Error('No data received from server');
        }
        
        displayUserProducts(products);
    } catch (error) {
        console.error('Error loading menu items for user:', error);
        // Show error message to user
        const tableBody = document.getElementById('productsTableBody');
        if (tableBody) {
            tableBody.innerHTML = `
                <tr>
                    <td colspan="5" class="px-6 py-8 text-center text-red-500">
                        Error loading menu items: ${error.message}. Please refresh the page.
                    </td>
                </tr>
            `;
        }
    }
}

function displayUserProducts(products) {
    const tableBody = document.getElementById('productsTableBody');
    if (!tableBody) return;

    tableBody.innerHTML = '';

    if (!Array.isArray(products)) {
        console.error('Products is not an array:', products);
        const row = document.createElement('tr');
        row.innerHTML = `
            <td colspan="5" class="px-6 py-8 text-center text-red-500">
                Error: Invalid data received from server
            </td>
        `;
        tableBody.appendChild(row);
        return;
    }

    if (products.length === 0) {
        const row = document.createElement('tr');
        row.innerHTML = `
            <td colspan="5" class="px-6 py-8 text-center text-gray-500">
                No menu items available.
            </td>
        `;
        tableBody.appendChild(row);
        return;
    }

    products.forEach(product => {
        const row = document.createElement('tr');
        row.className = 'hover:bg-gray-50';
        row.innerHTML = `
            <td class="px-6 py-4 text-sm font-semibold text-gray-900">${product.name}</td>
            <td class="px-6 py-4 text-sm text-gray-600">${product.category || 'N/A'}</td>
            <td class="px-6 py-4 text-sm font-semibold text-blue-600 bg-blue-50">${product.shortcut || 'N/A'}</td>
            <td class="px-6 py-4 text-sm font-semibold text-gray-900">₹${product.price.toFixed(2)}</td>
            <td class="px-6 py-4 text-sm text-gray-900">
                <input type="number" min="0" value="0" 
                       class="w-20 px-2 py-1 border border-gray-300 rounded text-sm"
                       onchange="updateProductQuantity(${product.id}, this.value, ${product.price}, '${product.name}')"
                       data-product-id="${product.id}">
            </td>
        `;
        tableBody.appendChild(row);
    });
}

function updateProductQuantity(productId, quantity, price, productName) {
    quantity = parseInt(quantity) || 0;
    
    if (quantity > 0) {
        selectedProducts.set(productId, {
            id: productId,
            name: productName,
            price: price,
            quantity: quantity,
            subtotal: price * quantity
        });
    } else {
        selectedProducts.delete(productId);
    }
    
    updateTotalAmount();
    updateGenerateBillButton();
}

function updateTotalAmount() {
    const subtotal = Array.from(selectedProducts.values()).reduce((sum, product) => sum + product.subtotal, 0);
    const cgst = subtotal * 0.025; // 2.5% CGST
    const sgst = subtotal * 0.025; // 2.5% SGST
    const totalTax = cgst + sgst; // Total 5% tax
    const total = subtotal + totalTax;
    
    const totalElement = document.getElementById('totalAmount');
    if (totalElement) {
        totalElement.textContent = formatCurrency(total);
    }
    
    // Update bill display with tax breakdown
    updateBillTaxDisplay(subtotal, cgst, sgst, totalTax, total);
}

function updateBillTaxDisplay(subtotal, cgst, sgst, totalTax, total) {
    const billTotalSection = document.querySelector('.border-t.border-gray-200.p-4.space-y-4');
    if (!billTotalSection) return;
    
    // Find or create tax breakdown section
    let taxBreakdown = billTotalSection.querySelector('#taxBreakdown');
    if (!taxBreakdown) {
        taxBreakdown = document.createElement('div');
        taxBreakdown.id = 'taxBreakdown';
        taxBreakdown.className = 'text-sm space-y-1 border-t border-gray-100 pt-2';
        
        // Insert before the total amount
        const totalRow = billTotalSection.querySelector('.flex.justify-between.items-center.text-lg.font-semibold');
        billTotalSection.insertBefore(taxBreakdown, totalRow);
    }
    
    if (selectedProducts.size > 0) {
        taxBreakdown.innerHTML = `
            <div class="flex justify-between text-gray-600">
                <span>Subtotal:</span>
                <span>${formatCurrency(subtotal)}</span>
            </div>
            <div class="flex justify-between text-gray-600">
                <span>CGST (2.5%):</span>
                <span>${formatCurrency(cgst)}</span>
            </div>
            <div class="flex justify-between text-gray-600">
                <span>SGST (2.5%):</span>
                <span>${formatCurrency(sgst)}</span>
            </div>
        `;
        taxBreakdown.style.display = 'block';
    } else {
        taxBreakdown.style.display = 'none';
    }
}

function updateGenerateBillButton() {
    const button = document.getElementById('generateBillBtn');
    if (button) {
        button.disabled = selectedProducts.size === 0;
    }
}

async function generateBill() {
    if (selectedProducts.size === 0) {
        alert('Please select at least one menu item.');
        return;
    }

    try {
        // Convert selectedProducts Map to array format for API
        const items = Array.from(selectedProducts.values()).map(product => ({
            productId: product.id,
            quantity: product.quantity
        }));

        // Calculate totals with tax
        const subtotal = Array.from(selectedProducts.values()).reduce((sum, product) => sum + product.subtotal, 0);
        const cgst = subtotal * 0.025; // 2.5% CGST
        const sgst = subtotal * 0.025; // 2.5% SGST
        const totalTax = cgst + sgst; // Total 5% tax
        const totalWithTax = subtotal + totalTax;

        // Call the new /bill endpoint
        const response = await fetchAPI('/bill', {
            method: 'POST',
            body: JSON.stringify({
                items: items,
                user_id: currentUser.id,
                subtotal: subtotal,
                tax: totalTax,
                cgst: cgst,
                sgst: sgst,
                total: totalWithTax
            })
        });

        // Show bill receipt modal
        showBillReceiptModal({
            billId: response.billId,
            items: Array.from(selectedProducts.values()),
            subtotal: subtotal,
            cgst: cgst,
            sgst: sgst,
            tax: totalTax,
            total: totalWithTax,
            dateTime: new Date()
        });
        
        // Reset current order and menu items
        resetCurrentOrder();
        
        // Reload user bills to show the new bill
        loadUserBills();
        
    } catch (error) {
        console.error('Error generating bill:', error);
        alert('Error generating bill. Please try again.');
    }
}

async function deleteProduct(productId, productName) {
    if (!confirm(`Are you sure you want to delete "${productName}"?`)) {
        return;
    }

    try {
        await fetchAPI(`/api/products/${productId}`, {
            method: 'DELETE'
        });

        alert('Menu item deleted successfully!');
        loadProducts();
    } catch (error) {
        console.error('Error deleting menu item:', error);
        alert('Error deleting menu item. Please try again.');
    }
}

// User bills functions
async function loadUserBills() {
    try {
        const bills = await fetchAPI('/bills');
        const userBills = bills.filter(bill => bill.user_id === currentUser.id);
        displayUserBills(userBills);
        updateUserBalance(userBills);
    } catch (error) {
        console.error('Error loading user bills:', error);
    }
}

function displayUserBills(bills) {
    const tableBody = document.getElementById('billsTableBody');
    if (!tableBody) return;

    tableBody.innerHTML = '';

    bills.forEach(bill => {
        // Create description from items
        const itemDescriptions = bill.items.map(item => 
            `${item.product_name} (${item.quantity}x)`
        ).join(', ');
        
        const row = document.createElement('tr');
        row.className = 'hover:bg-gray-50';
        row.innerHTML = `
            <td class="px-6 py-4 text-sm text-gray-900">${bill.id}</td>
            <td class="px-6 py-4 text-sm font-semibold text-gray-900">${formatCurrency(bill.total_amount)}</td>
            <td class="px-6 py-4 text-sm text-gray-900">${itemDescriptions || 'No items'}</td>
            <td class="px-6 py-4 text-sm text-gray-900">${bill.branch || 'N/A'}</td>
            <td class="px-6 py-4 text-sm text-gray-900">${formatDate(bill.created_at)}</td>
        `;
        tableBody.appendChild(row);
    });
}

function updateUserBalance(bills) {
    const totalAmount = bills.reduce((sum, bill) => sum + bill.total_amount, 0);
    
    const balanceElement = document.getElementById('accountBalance');
    if (balanceElement) {
        balanceElement.textContent = formatCurrency(totalAmount);
    }
}

// Form handlers
async function loadCategories() {
    try {
        const categories = await fetchAPI('/api/categories');
        const categorySelect = document.getElementById('productCategory');
        
        if (categorySelect) {
            // Clear existing options except the first one
            categorySelect.innerHTML = '<option value="">Select Category</option>';
            
            categories.forEach(category => {
                const option = document.createElement('option');
                option.value = category.name;
                option.textContent = category.name;
                categorySelect.appendChild(option);
            });
        }
    } catch (error) {
        console.error('Error loading categories:', error);
    }
}

function setupCategoryModal() {
    const addCategoryBtn = document.getElementById('addCategoryBtn');
    const categoryModal = document.getElementById('categoryModal');
    const closeCategoryModal = document.getElementById('closeCategoryModal');
    const cancelCategoryModal = document.getElementById('cancelCategoryModal');
    const addCategoryForm = document.getElementById('addCategoryForm');
    
    if (addCategoryBtn && categoryModal) {
        addCategoryBtn.addEventListener('click', () => {
            categoryModal.classList.remove('hidden');
        });
    }
    
    if (closeCategoryModal && categoryModal) {
        closeCategoryModal.addEventListener('click', () => {
            categoryModal.classList.add('hidden');
        });
    }
    
    if (cancelCategoryModal && categoryModal) {
        cancelCategoryModal.addEventListener('click', () => {
            categoryModal.classList.add('hidden');
        });
    }
    
    // Close modal when clicking outside
    if (categoryModal) {
        categoryModal.addEventListener('click', (e) => {
            if (e.target === categoryModal) {
                categoryModal.classList.add('hidden');
            }
        });
    }
    
    if (addCategoryForm) {
        addCategoryForm.addEventListener('submit', async (e) => {
            e.preventDefault();
            
            const categoryNameInput = document.getElementById('newCategoryName');
            const categoryName = categoryNameInput.value.trim();
            
            if (!categoryName) {
                alert('Please enter a category name');
                return;
            }
            
            try {
                const response = await fetchAPI('/api/categories', {
                    method: 'POST',
                    body: JSON.stringify({ name: categoryName })
                });
                
                alert('Category added successfully!');
                categoryNameInput.value = '';
                categoryModal.classList.add('hidden');
                loadCategories(); // Refresh category dropdown
                
            } catch (error) {
                console.error('Error adding category:', error);
                alert('Error adding category: ' + error.message);
            }
        });
    }
}

// Form handlers
function setupCreateProductForm() {
    const form = document.getElementById('createProductForm');
    if (!form) {
        console.error('Create product form not found!');
        return;
    }

    console.log('Setting up create product form...');

    // Load categories when the page loads
    loadCategories();
    
    // Setup category modal
    setupCategoryModal();

    // Setup branch filter
    setupBranchFilter();

    // Auto-uppercase shortcut input
    const shortcutInput = document.getElementById('productShortcut');
    if (shortcutInput) {
        shortcutInput.addEventListener('input', function() {
            this.value = this.value.toUpperCase();
        });
    }

    form.addEventListener('submit', async (e) => {
        e.preventDefault();
        
        console.log('Form submitted');
        
        const formData = new FormData(form);
        const productData = {
            name: formData.get('productName'),
            category: formData.get('productCategory'),
            branch: formData.get('productBranch'),
            shortcut: formData.get('productShortcut').toUpperCase(),
            price: parseFloat(formData.get('productPrice'))
        };

        console.log('Product data:', productData);

        try {
            const response = await fetchAPI('/api/products', {
                method: 'POST',
                body: JSON.stringify(productData)
            });

            console.log('Product created:', response);
            alert('Menu item added successfully!');
            form.reset();
            
            // Reload products after a short delay to ensure database is updated
            setTimeout(() => {
                loadProducts();
            }, 100);
            
        } catch (error) {
            console.error('Error creating menu item:', error);
            alert('Error creating menu item. Please try again.');
        }
    });
}

// Page initialization
function initializePage() {
    console.log('Initializing page...');
    const currentPath = window.location.pathname;
    console.log('Current path:', currentPath);
    
    // Initialize offline capabilities
    initializeOfflineMode();
    
    if (currentPath === '/admin') {
        console.log('Setting up admin page...');
        setupAdminLogin();
        
        // Check if admin is already logged in
        const hasSession = checkAdminSession();
        if (!hasSession) {
            // Show login form if no valid session
            document.getElementById('loginSection').classList.remove('hidden');
            document.getElementById('dashboardSection').classList.add('hidden');
        }
        
        setupCreateProductForm();
    } else if (currentPath === '/user') {
        console.log('Setting up user page...');
        setupUserInterface();
        loadUserBills();
    } else {
        console.log('Setting up home page...');
        // For home page, we might want to load products for display
        loadProducts();
    }
}

function initializeOfflineMode() {
    console.log('🔧 Initializing offline mode...');
    
    // Setup device fingerprinting
    const deviceId = getOrCreateDeviceId();
    console.log('Device ID:', deviceId);
    
    // Add helpful console commands for configuration
    window.BranchConfig = {
        showConfig: showDeviceMappingHelper,
        exportConfig: exportBranchConfiguration,
        testBranchDetection: determineBranchAutomatically,
        refreshBranch: () => {
            console.log('🔄 Manually refreshing branch detection...');
            setupBranchSelector();
        },
        clearCache: () => {
            localStorage.removeItem('lastSelectedBranch');
            localStorage.removeItem('branchSelectionMethod');
            localStorage.removeItem('lastKnownLocation');
            console.log('Branch cache cleared');
        },
        // New password management commands
        clearPassword: clearSavedPassword,
        showPasswordStatus: showPasswordStatus
    };
    
    console.log('💡 Helpful commands available:');
    console.log('- BranchConfig.showDeviceId() - Get current device ID');
    console.log('- BranchConfig.showConfig() - Show configuration helper');
    console.log('- BranchConfig.exportConfig() - Download config file');
    console.log('- BranchConfig.testLocation() - Test location detection');
    console.log('- BranchConfig.testBranchDetection() - Test full detection');
    console.log('- BranchConfig.refreshBranch() - Manually refresh branch detection');
    console.log('- BranchConfig.clearCache() - Clear saved settings');
    console.log('- BranchConfig.clearPassword() - Clear saved password');
    console.log('- BranchConfig.showPasswordStatus() - Show current password status');
}

// New User Interface Functions
function setupUserInterface() {
    setupMenuSearch();
    setupBranchSelector();
    setupBillsModal();
    setupBillReceiptModal();
    setupClearOrderButton();
    setupGenerateBillButton();
    setupChangeBranchButton();
}

// Menu Search Functions
let allMenuItems = []; // Store all menu items for searching
let selectedSearchIndex = -1; // Track selected search result
let currentSearchItems = []; // Store current search results

function setupMenuSearch() {
    const searchInput = document.getElementById('menuSearchInput');
    const searchResults = document.getElementById('searchResults');
    
    if (!searchInput || !searchResults) return;
    
    // Load all menu items for searching
    loadAllMenuItems();
    
    // Search input event listener
    searchInput.addEventListener('input', (e) => {
        const query = e.target.value.trim();
        if (query.length >= 1) {
            performSearch(query);
        } else {
            hideSearchResults();
        }
    });
    
    // Keyboard navigation event listener
    searchInput.addEventListener('keydown', (e) => {
        if (!searchResults.classList.contains('hidden')) {
            const resultItems = searchResults.querySelectorAll('.search-result-item');
            
            switch (e.key) {
                case 'ArrowDown':
                    e.preventDefault();
                    selectedSearchIndex = Math.min(selectedSearchIndex + 1, resultItems.length - 1);
                    updateSearchSelection(resultItems);
                    break;
                    
                case 'ArrowUp':
                    e.preventDefault();
                    selectedSearchIndex = Math.max(selectedSearchIndex - 1, -1);
                    updateSearchSelection(resultItems);
                    break;
                    
                case 'Enter':
                    e.preventDefault();
                    if (selectedSearchIndex >= 0 && selectedSearchIndex < currentSearchItems.length) {
                        addItemFromSearch(currentSearchItems[selectedSearchIndex].id);
                    }
                    break;
                    
                case 'Escape':
                    hideSearchResults();
                    break;
            }
        }
    });
    
    // Hide search results when clicking outside
    document.addEventListener('click', (e) => {
        if (!searchInput.contains(e.target) && !searchResults.contains(e.target)) {
            hideSearchResults();
        }
    });
    
    // Show search results when focusing on input
    searchInput.addEventListener('focus', () => {
        if (searchInput.value.trim().length >= 1) {
            performSearch(searchInput.value.trim());
        }
    });
}

function updateSearchSelection(resultItems) {
    // Remove previous selection
    resultItems.forEach((item, index) => {
        if (index === selectedSearchIndex) {
            item.classList.add('bg-blue-100', 'border-blue-300');
            item.classList.remove('hover:bg-gray-50');
        } else {
            item.classList.remove('bg-blue-100', 'border-blue-300');
            item.classList.add('hover:bg-gray-50');
        }
    });
}

async function loadAllMenuItems() {
    try {
        const products = await fetchAPI('/api/products');
        allMenuItems = products;
    } catch (error) {
        console.error('Error loading menu items for search:', error);
    }
}

function performSearch(query) {
    const searchResults = document.getElementById('searchResults');
    if (!searchResults) return;
    
    // Reset selection when performing new search
    selectedSearchIndex = -1;
    
    const lowercaseQuery = query.toLowerCase();
    
    // Get currently selected branch from display element
    const selectedBranchElement = document.getElementById('selectedBranch');
    const selectedBranch = selectedBranchElement ? selectedBranchElement.textContent : '';
    
    // Don't filter by branch if it's still detecting or failed
    const isValidBranch = selectedBranch && 
                         selectedBranch !== 'Detecting...' && 
                         selectedBranch !== 'Unable to detect branch' && 
                         selectedBranch !== 'Detection failed';
    
    // Search by name, shortcut, or category and filter by selected branch
    const matchedItems = allMenuItems.filter(item => {
        // First check if item matches search criteria
        const matchesSearch = item.name.toLowerCase().includes(lowercaseQuery) ||
            (item.shortcut && item.shortcut.toLowerCase().includes(lowercaseQuery)) ||
            (item.category && item.category.toLowerCase().includes(lowercaseQuery));
        
        // Then check if item belongs to selected branch (or show all if no valid branch)
        const matchesBranch = !isValidBranch || item.branch === selectedBranch;
        
        return matchesSearch && matchesBranch;
    });
    
    // Store current search items for keyboard navigation
    currentSearchItems = matchedItems.slice(0, 8); // Limit to 8 results
    
    if (matchedItems.length > 0) {
        displaySearchResults(matchedItems);
    } else {
        displayNoResults();
    }
}

function displaySearchResults(items) {
    const searchResults = document.getElementById('searchResults');
    if (!searchResults) return;
    
    searchResults.innerHTML = '';
    searchResults.classList.remove('hidden');
    
    items.slice(0, 8).forEach((item, index) => { // Limit to 8 results
        const resultItem = document.createElement('div');
        resultItem.className = 'search-result-item p-3 hover:bg-gray-50 cursor-pointer border-b border-gray-100 last:border-b-0';
        resultItem.innerHTML = `
            <div class="flex justify-between items-center">
                <div class="flex-1">
                    <div class="font-medium text-gray-900">${item.name}</div>
                    <div class="text-sm text-gray-500">
                        ${item.shortcut ? `Shortcut: ${item.shortcut}` : ''} 
                        ${item.category ? `• ${item.category}` : ''} 
                        ${item.branch ? `• ${item.branch}` : ''}
                    </div>
                </div>
                <div class="text-right">
                    <div class="font-semibold text-primary">${formatCurrency(item.price)}</div>
                    <button class="mt-1 bg-primary text-white px-2 py-1 rounded text-xs hover:bg-opacity-90 transition-colors"
                            onclick="addItemFromSearch(${item.id})">
                        Add to Bill
                    </button>
                </div>
            </div>
        `;
        
        // Add click event to the entire item
        resultItem.addEventListener('click', (e) => {
            if (e.target.tagName !== 'BUTTON') {
                addItemFromSearch(item.id);
            }
        });
        
        // Add mouse enter event to update selection index
        resultItem.addEventListener('mouseenter', () => {
            selectedSearchIndex = index;
            updateSearchSelection(document.querySelectorAll('.search-result-item'));
        });
        
        searchResults.appendChild(resultItem);
    });
}

function displayNoResults() {
    const searchResults = document.getElementById('searchResults');
    if (!searchResults) return;
    
    // Reset current search items since no results
    currentSearchItems = [];
    selectedSearchIndex = -1;
    
    searchResults.innerHTML = `
        <div class="p-4 text-center text-gray-500 text-sm">
            No menu items found matching your search.
        </div>
    `;
    searchResults.classList.remove('hidden');
}

function hideSearchResults() {
    const searchResults = document.getElementById('searchResults');
    if (searchResults) {
        searchResults.classList.add('hidden');
    }
    
    // Reset selection index when hiding results
    selectedSearchIndex = -1;
    currentSearchItems = [];
}

function addItemFromSearch(productId) {
    // Find the product in allMenuItems
    const product = allMenuItems.find(item => item.id === productId);
    if (!product) return;
    
    // Add or increment the product in selectedProducts
    if (selectedProducts.has(productId)) {
        // Item already exists, increment quantity
        const existingProduct = selectedProducts.get(productId);
        existingProduct.quantity += 1;
        existingProduct.subtotal = existingProduct.quantity * existingProduct.price;
        selectedProducts.set(productId, existingProduct);
    } else {
        // New item, add to selectedProducts
        const productForBill = {
            id: product.id,
            name: product.name,
            price: product.price,
            quantity: 1,
            subtotal: product.price,
            shortcut: product.shortcut || '',
            category: product.category || '',
            branch: product.branch || ''
        };
        selectedProducts.set(productId, productForBill);
    }
    
    // Update UI
    updateBillDisplay();
    updateTotalAmount();
    updateGenerateBillButton();
    
    // Update quantity display if the item is visible in the grid
    const qtyElement = document.getElementById(`qty-${productId}`);
    if (qtyElement) {
        const currentProduct = selectedProducts.get(productId);
        qtyElement.textContent = currentProduct.quantity;
    }
    
    // Hide search results and clear search input
    hideSearchResults();
    const searchInput = document.getElementById('menuSearchInput');
    if (searchInput) {
        searchInput.value = '';
    }
    
    // Show success feedback
    showAddToCartFeedback(product.name);
}

function showAddToCartFeedback(itemName) {
    // Create temporary feedback element
    const feedback = document.createElement('div');
    feedback.className = 'fixed top-4 right-4 bg-green-500 text-white px-4 py-2 rounded-lg shadow-lg z-50 transform transition-transform duration-300';
    feedback.textContent = `${itemName} added to bill!`;
    
    document.body.appendChild(feedback);
    
    // Animate and remove
    setTimeout(() => {
        feedback.style.transform = 'translateY(-100%)';
        feedback.style.opacity = '0';
        setTimeout(() => {
            document.body.removeChild(feedback);
        }, 300);
    }, 2000);
}

// Password-based branch detection
function detectBranchByPassword() {
    const savedPassword = sessionStorage.getItem('branchPassword');
    
    if (savedPassword && BRANCH_PASSWORDS[savedPassword]) {
        console.log(`✅ Password-based detection: ${BRANCH_PASSWORDS[savedPassword]}`);
        return BRANCH_PASSWORDS[savedPassword];
    }
    
    return null;
}

// Function to force password re-entry (for testing/debugging)
function clearSavedPassword() {
    sessionStorage.removeItem('branchPassword');
    localStorage.removeItem('lastSelectedBranch');
    localStorage.removeItem('branchSelectionMethod');
    console.log('🧹 Cleared saved password - will prompt on next load');
}

// Function to show current password status
function showPasswordStatus() {
    const savedPassword = sessionStorage.getItem('branchPassword');
    const savedBranch = localStorage.getItem('lastSelectedBranch');
    
    if (savedPassword && BRANCH_PASSWORDS[savedPassword]) {
        console.log(`🔐 Current session: Password "${savedPassword}" → Branch "${BRANCH_PASSWORDS[savedPassword]}"`);
    } else if (savedBranch) {
        console.log(`💾 Cached branch: "${savedBranch}" (no password in session)`);
    } else {
        console.log('❌ No saved password or branch - modal should appear');
    }
}

function promptForBranchPassword() {
    return new Promise((resolve) => {
        // Create password input modal
        const modal = document.createElement('div');
        modal.className = 'fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50';
        modal.innerHTML = `
            <div class="bg-white p-8 rounded-lg shadow-lg max-w-md w-full mx-4">
                <h2 class="text-2xl font-bold mb-4 text-center text-gray-800">🔐 Branch Access</h2>
                <p class="text-gray-600 mb-6 text-center">Enter your branch password to continue</p>
                
                <div class="mb-4">
                    <input 
                        type="password" 
                        id="branchPasswordInput" 
                        placeholder="Enter branch password"
                        class="w-full p-3 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
                        autocomplete="off"
                    >
                </div>
                
                <div id="passwordError" class="text-red-500 text-sm mb-4 hidden">
                    ❌ Invalid password. Please try again.
                </div>
                
                <div class="flex gap-3">
                    <button 
                        id="loginBtn" 
                        class="flex-1 bg-blue-500 text-white py-3 px-4 rounded-lg hover:bg-blue-600 transition-colors font-semibold"
                    >
                        🔓 Login
                    </button>
                    <button 
                        id="cancelBtn" 
                        class="flex-1 bg-gray-300 text-gray-700 py-3 px-4 rounded-lg hover:bg-gray-400 transition-colors font-semibold"
                    >
                        ❌ Cancel
                    </button>
                </div>
                
                <div class="mt-4 p-3 bg-gray-50 rounded-lg">
                    <p class="text-xs text-gray-500 text-center">
                        💡 Contact your manager for branch passwords
                    </p>
                </div>
            </div>
        `;
        
        document.body.appendChild(modal);
        
        const passwordInput = document.getElementById('branchPasswordInput');
        const loginBtn = document.getElementById('loginBtn');
        const cancelBtn = document.getElementById('cancelBtn');
        const errorDiv = document.getElementById('passwordError');
        
        // Focus on input
        passwordInput.focus();
        
        function attemptLogin() {
            const password = passwordInput.value.trim();
            
            if (!password) {
                showError('Please enter a password');
                return;
            }
            
            if (BRANCH_PASSWORDS[password]) {
                // Valid password
                sessionStorage.setItem('branchPassword', password);
                const branch = BRANCH_PASSWORDS[password];
                
                // Success animation
                loginBtn.innerHTML = '✅ Success!';
                loginBtn.className = 'flex-1 bg-green-500 text-white py-3 px-4 rounded-lg font-semibold';
                
                setTimeout(() => {
                    document.body.removeChild(modal);
                    resolve(branch);
                }, 1000);
            } else {
                showError('Invalid password. Please try again.');
                passwordInput.value = '';
                passwordInput.focus();
            }
        }
        
        function showError(message) {
            errorDiv.textContent = message;
            errorDiv.classList.remove('hidden');
            passwordInput.className = 'w-full p-3 border border-red-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-red-500';
            
            setTimeout(() => {
                errorDiv.classList.add('hidden');
                passwordInput.className = 'w-full p-3 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500';
            }, 3000);
        }
        
        // Event listeners
        loginBtn.addEventListener('click', attemptLogin);
        
        passwordInput.addEventListener('keypress', (e) => {
            if (e.key === 'Enter') {
                attemptLogin();
            }
        });
        
        cancelBtn.addEventListener('click', () => {
            document.body.removeChild(modal);
            resolve(null);
        });
        
        // Close on outside click
        modal.addEventListener('click', (e) => {
            if (e.target === modal) {
                document.body.removeChild(modal);
                resolve(null);
            }
        });
    });
}

async function determineBranchAutomatically() {
    console.log('🔍 Starting password-based branch detection...');
    
    // Password-based Detection
    console.log('� Checking saved password...');
    const passwordBranch = detectBranchByPassword();
    if (passwordBranch) {
        localStorage.setItem('lastSelectedBranch', passwordBranch);
        localStorage.setItem('branchSelectionMethod', 'password-based');
        return passwordBranch;
    }
    
    // Fallback to cached branch
    console.log('💾 Checking cached branch...');
    const cachedBranch = localStorage.getItem('lastSelectedBranch');
    if (cachedBranch) {
        console.log('✅ Using cached branch:', cachedBranch);
        localStorage.setItem('branchSelectionMethod', 'cached');
        return cachedBranch;
    }
    
    // No password found - prompt user
    console.log('🔐 No saved password - prompting user...');
    const userBranch = await promptForBranchPassword();
    if (userBranch) {
        localStorage.setItem('lastSelectedBranch', userBranch);
        localStorage.setItem('branchSelectionMethod', 'password-login');
        return userBranch;
    }
    
    // User cancelled - manual selection required
    console.log('🤷 User cancelled - manual selection required');
    localStorage.setItem('branchSelectionMethod', 'manual');
    return null;
}

function setupBranchSelector() {
    // Simple auto-detect using password authentication
    console.log('🚀 Starting password-based branch detection...');
    
    // Clear any stale cache if it's from a different session
    const sessionPassword = sessionStorage.getItem('branchPassword');
    const cachedBranch = localStorage.getItem('lastSelectedBranch');
    
    if (cachedBranch && !sessionPassword) {
        console.log('⚠️ Found cached branch but no session password - clearing cache');
        localStorage.removeItem('lastSelectedBranch');
        localStorage.removeItem('branchSelectionMethod');
    }
    
    // Auto-detect branch using password method
    setTimeout(async () => {
        try {
            const detectedBranch = await determineBranchAutomatically();
            
            if (detectedBranch) {
                console.log('✅ Auto-detected branch:', detectedBranch);
                
                // Update selected branch display
                const selectedBranchElement = document.getElementById('selectedBranch');
                if (selectedBranchElement) {
                    selectedBranchElement.textContent = detectedBranch;
                }
                
                // Load categories for the detected branch
                await loadCategoriesForBranch(detectedBranch);
            } else {
                console.log('❌ No branch could be detected');
                
                // Show error state
                const selectedBranchElement = document.getElementById('selectedBranch');
                if (selectedBranchElement) {
                    selectedBranchElement.textContent = 'Unable to detect branch';
                }
                
                clearCategoriesDisplay();
                clearProductsDisplay();
            }
        } catch (error) {
            console.error('❌ Branch detection error:', error);
            
            // Show error state
            const selectedBranchElement = document.getElementById('selectedBranch');
            if (selectedBranchElement) {
                selectedBranchElement.textContent = 'Detection failed';
            }
            
            clearCategoriesDisplay();
            clearProductsDisplay();
        }
    }, 500); // Delay to ensure page is loaded
}

async function loadCategoriesForBranch(branch) {
    try {
        // Get all products for the selected branch
        const allProducts = await fetchAPI('/api/products');
        const branchProducts = allProducts.filter(product => product.branch === branch);
        
        // Get unique categories
        const categories = [...new Set(branchProducts.map(product => product.category))].filter(Boolean);
        
        displayCategories(categories, branch);
    } catch (error) {
        console.error('Error loading categories for branch:', error);
    }
}

function displayCategories(categories, branch) {
    const categoriesList = document.getElementById('categoriesList');
    if (!categoriesList) return;
    
    categoriesList.innerHTML = '';
    
    if (categories.length === 0) {
        categoriesList.innerHTML = '<div class="text-gray-500 text-sm">No categories available</div>';
        return;
    }
    
    categories.forEach(category => {
        const categoryButton = document.createElement('button');
        categoryButton.className = 'w-full text-left px-4 py-3 rounded-lg hover:bg-gray-100 transition-colors border border-gray-200 hover:border-primary focus:border-primary focus:bg-blue-50';
        categoryButton.textContent = category;
        categoryButton.addEventListener('click', () => {
            // Remove active state from other buttons
            categoriesList.querySelectorAll('button').forEach(btn => {
                btn.classList.remove('bg-primary', 'text-white', 'border-primary');
                btn.classList.add('hover:bg-gray-100', 'border-gray-200');
            });
            
            // Add active state to clicked button
            categoryButton.classList.add('bg-primary', 'text-white', 'border-primary');
            categoryButton.classList.remove('hover:bg-gray-100', 'border-gray-200');
            
            loadProductsForCategory(branch, category);
        });
        
        categoriesList.appendChild(categoryButton);
    });
}

async function loadProductsForCategory(branch, category) {
    try {
        const allProducts = await fetchAPI('/api/products');
        const filteredProducts = allProducts.filter(product => 
            product.branch === branch && product.category === category
        );
        
        displayProductsGrid(filteredProducts, category);
    } catch (error) {
        console.error('Error loading products for category:', error);
    }
}

function displayProductsGrid(products, category) {
    const productsGrid = document.getElementById('productsGrid');
    const categoryTitle = document.getElementById('categoryTitle');
    
    if (!productsGrid) return;
    
    // Update category title
    if (categoryTitle) {
        categoryTitle.textContent = `${category} Items`;
    }
    
    productsGrid.innerHTML = '';
    
    if (products.length === 0) {
        productsGrid.innerHTML = `
            <div class="col-span-full text-center py-12 text-gray-500">
                No items available in ${category}
            </div>
        `;
        return;
    }
    
    products.forEach(product => {
        // Check if this product is already in the bill
        const existingProduct = selectedProducts.get(product.id);
        const currentQuantity = existingProduct ? existingProduct.quantity : 0;
        
        const productCard = document.createElement('div');
        productCard.className = 'bg-white rounded-lg shadow-md p-6 hover:shadow-lg transition-shadow border border-gray-200';
        productCard.innerHTML = `
            <div class="flex flex-col h-full">
                <div class="flex-1">
                    <h3 class="text-lg font-semibold text-gray-800 mb-2">${product.name}</h3>
                    <p class="text-sm text-gray-600 mb-2">Shortcut: <span class="font-mono bg-gray-100 px-2 py-1 rounded">${product.shortcut || 'N/A'}</span></p>
                    <p class="text-xl font-bold text-primary mb-4">₹${product.price.toFixed(2)}</p>
                </div>
                <div class="flex items-center justify-center">
                    <div class="flex items-center gap-1">
                        <button onclick="decrementProduct(${product.id})" 
                                class="w-6 h-6 bg-red-500 text-white rounded-full hover:bg-red-600 transition-colors flex items-center justify-center text-sm font-bold">
                            −
                        </button>
                        <span id="qty-${product.id}" class="w-8 text-center font-semibold text-sm">${currentQuantity}</span>
                        <button onclick="incrementProduct(${product.id}, '${product.name.replace(/'/g, "\\'")}', ${product.price})" 
                                class="w-6 h-6 bg-green-500 text-white rounded-full hover:bg-green-600 transition-colors flex items-center justify-center text-sm font-bold">
                            +
                        </button>
                    </div>
                </div>
            </div>
        `;
        
        productsGrid.appendChild(productCard);
    });
}

function incrementProduct(productId, productName, price) {
    const qtyElement = document.getElementById(`qty-${productId}`);
    if (!qtyElement) return;
    
    const currentQty = parseInt(qtyElement.textContent) || 0;
    const newQty = currentQty + 1;
    qtyElement.textContent = newQty;
    
    // Update selected products
    selectedProducts.set(productId, {
        id: productId,
        name: productName,
        price: price,
        quantity: newQty,
        subtotal: price * newQty
    });
    
    updateBillDisplay();
    updateTotalAmount();
    updateGenerateBillButton();
}

function decrementProduct(productId) {
    const qtyElement = document.getElementById(`qty-${productId}`);
    if (!qtyElement) return;
    
    const currentQty = parseInt(qtyElement.textContent) || 0;
    if (currentQty <= 0) return;
    
    const newQty = currentQty - 1;
    qtyElement.textContent = newQty;
    
    if (newQty === 0) {
        selectedProducts.delete(productId);
    } else {
        const product = selectedProducts.get(productId);
        if (product) {
            product.quantity = newQty;
            product.subtotal = product.price * newQty;
            selectedProducts.set(productId, product);
        }
    }
    
    updateBillDisplay();
    updateTotalAmount();
    updateGenerateBillButton();
}

function updateBillDisplay() {
    const billItems = document.getElementById('billItems');
    if (!billItems) return;
    
    if (selectedProducts.size === 0) {
        billItems.innerHTML = `
            <div class="text-center py-8 text-gray-500">
                <div class="text-4xl mb-2">🍽️</div>
                <div>Your order is empty</div>
                <div class="text-sm">Add items to get started</div>
            </div>
        `;
        return;
    }
    
    billItems.innerHTML = '';
    
    selectedProducts.forEach(product => {
        const itemElement = document.createElement('div');
        itemElement.className = 'p-3 bg-gray-50 rounded-lg';
        itemElement.innerHTML = `
            <div class="flex justify-between items-center">
                <div class="flex-1">
                    <div class="font-semibold text-gray-800">${product.name}</div>
                    <div class="text-sm text-gray-600">${formatCurrency(product.price)} each</div>
                    ${product.shortcut ? `<div class="text-xs text-gray-500">Shortcut: ${product.shortcut}</div>` : ''}
                </div>
                <div class="text-right">
                    <div class="font-semibold text-primary mb-2">${formatCurrency(product.subtotal)}</div>
                    <div class="flex items-center gap-2">
                        <button onclick="decrementBillItem(${product.id})" 
                                class="w-8 h-8 bg-red-500 text-white rounded-full hover:bg-red-600 transition-colors flex items-center justify-center text-sm font-bold">
                            −
                        </button>
                        <span class="w-8 text-center font-semibold">${product.quantity}</span>
                        <button onclick="incrementBillItem(${product.id})" 
                                class="w-8 h-8 bg-green-500 text-white rounded-full hover:bg-green-600 transition-colors flex items-center justify-center text-sm font-bold">
                            +
                        </button>
                    </div>
                </div>
            </div>
        `;
        
        billItems.appendChild(itemElement);
    });
}

function removeFromBill(productId) {
    selectedProducts.delete(productId);
    
    // Update quantity display in product grid
    const qtyElement = document.getElementById(`qty-${productId}`);
    if (qtyElement) {
        qtyElement.textContent = '0';
    }
    
    updateBillDisplay();
    updateTotalAmount();
    updateGenerateBillButton();
}

function incrementBillItem(productId) {
    const product = selectedProducts.get(productId);
    if (product) {
        product.quantity += 1;
        product.subtotal = product.quantity * product.price;
        selectedProducts.set(productId, product);
        
        // Update quantity display in product grid
        const qtyElement = document.getElementById(`qty-${productId}`);
        if (qtyElement) {
            qtyElement.textContent = product.quantity;
        }
        
        updateBillDisplay();
        updateTotalAmount();
        updateGenerateBillButton();
    }
}

function decrementBillItem(productId) {
    const product = selectedProducts.get(productId);
    if (product) {
        if (product.quantity > 1) {
            product.quantity -= 1;
            product.subtotal = product.quantity * product.price;
            selectedProducts.set(productId, product);
            
            // Update quantity display in product grid
            const qtyElement = document.getElementById(`qty-${productId}`);
            if (qtyElement) {
                qtyElement.textContent = product.quantity;
            }
            
            updateBillDisplay();
            updateTotalAmount();
            updateGenerateBillButton();
        } else {
            // If quantity becomes 0, remove the item completely
            removeFromBill(productId);
        }
    }
}

function setupClearOrderButton() {
    const clearOrderBtn = document.getElementById('clearOrderBtn');
    if (clearOrderBtn) {
        clearOrderBtn.addEventListener('click', () => {
            if (selectedProducts.size === 0) return;
            
            if (confirm('Are you sure you want to clear your entire order?')) {
                resetCurrentOrder();
            }
        });
    }
}

// Function to reset current order and menu items
function resetCurrentOrder() {
    // Clear selected products
    selectedProducts.clear();
    
    // Reset all quantity displays
    document.querySelectorAll('[id^="qty-"]').forEach(qtyElement => {
        qtyElement.textContent = '0';
    });
    
    // Update displays
    updateBillDisplay();
    updateTotalAmount();
    updateGenerateBillButton();
}

function setupBillsModal() {
    const viewBillsBtn = document.getElementById('viewBillsBtn');
    const billsModal = document.getElementById('billsModal');
    const closeBillsModal = document.getElementById('closeBillsModal');
    
    if (viewBillsBtn && billsModal) {
        viewBillsBtn.addEventListener('click', () => {
            billsModal.classList.remove('hidden');
            loadUserBills(); // Refresh bills when opening modal
        });
    }
    
    if (closeBillsModal && billsModal) {
        closeBillsModal.addEventListener('click', () => {
            billsModal.classList.add('hidden');
        });
        
        // Close modal when clicking outside
        billsModal.addEventListener('click', (e) => {
            if (e.target === billsModal) {
                billsModal.classList.add('hidden');
            }
        });
    }
}

function clearCategoriesDisplay() {
    const categoriesList = document.getElementById('categoriesList');
    if (categoriesList) {
        categoriesList.innerHTML = '<div class="text-gray-500 text-sm">Select a branch to view categories</div>';
    }
}

function clearProductsDisplay() {
    const productsGrid = document.getElementById('productsGrid');
    const categoryTitle = document.getElementById('categoryTitle');
    
    if (productsGrid) {
        productsGrid.innerHTML = `
            <div class="col-span-full text-center py-12 text-gray-500">
                Select a branch and category to view menu items
            </div>
        `;
    }
    
    if (categoryTitle) {
        categoryTitle.textContent = 'Select a branch and category to view menu items';
    }
}

// Bill Receipt Modal Functions
function showBillReceiptModal(billData) {
    const modal = document.getElementById('billReceiptModal');
    
    // Populate bill data
    document.getElementById('receiptBillNo').textContent = `#${billData.billId}`;
    document.getElementById('receiptDate').textContent = billData.dateTime.toLocaleDateString('en-IN');
    document.getElementById('receiptTime').textContent = billData.dateTime.toLocaleTimeString('en-IN', { 
        hour: '2-digit', 
        minute: '2-digit' 
    });
    
    // Populate items table
    const itemsTable = document.getElementById('receiptItemsTable');
    itemsTable.innerHTML = '';
    
    billData.items.forEach(item => {
        const row = document.createElement('tr');
        row.innerHTML = `
            <td class="py-1">${item.name}</td>
            <td class="py-1 text-center">${item.quantity}</td>
            <td class="py-1 text-right">${formatCurrency(item.price)}</td>
            <td class="py-1 text-right">${formatCurrency(item.subtotal)}</td>
        `;
        itemsTable.appendChild(row);
    });
    
    // Populate totals
    document.getElementById('receiptSubtotal').textContent = formatCurrency(billData.subtotal);
    document.getElementById('receiptCGST').textContent = formatCurrency(billData.cgst);
    document.getElementById('receiptSGST').textContent = formatCurrency(billData.sgst);
    document.getElementById('receiptTotal').textContent = formatCurrency(billData.total);
    
    // Reset print button state
    const printBtn = document.getElementById('printBillBtn');
    if (printBtn) {
        printBtn.disabled = false;
        printBtn.innerHTML = '🖨️ Print Bill';
        printBtn.classList.remove('opacity-50', 'cursor-not-allowed');
    }
    
    // Show modal
    modal.classList.remove('hidden');
}

function setupBillReceiptModal() {
    const modal = document.getElementById('billReceiptModal');
    const closeBtn = document.getElementById('closeBillReceiptModal');
    const printBtn = document.getElementById('printBillBtn');
    
    if (closeBtn) {
        closeBtn.addEventListener('click', () => {
            modal.classList.add('hidden');
        });
    }
    
    if (printBtn) {
        printBtn.addEventListener('click', () => {
            // Disable the print button to prevent multiple copies
            printBtn.disabled = true;
            printBtn.innerHTML = '🖨️ Printed';
            printBtn.classList.add('opacity-50', 'cursor-not-allowed');
            
            printBillReceipt();
        });
    }
    
    // Close modal when clicking outside
    modal.addEventListener('click', (e) => {
        if (e.target === modal) {
            modal.classList.add('hidden');
        }
    });
}

function printBillReceipt() {
    const receiptContent = document.getElementById('billReceiptContent');
    
    // Create a controlled print window
    const printWindow = window.open('', '', 'height=600,width=800,menubar=no,toolbar=no,location=no,status=no,scrollbars=yes');
    
    printWindow.document.write(`
        <!DOCTYPE html>
        <html>
        <head>
            <title>Bill Receipt - SINGLE COPY ONLY</title>
            <style>
                body { font-family: 'Courier New', monospace; font-size: 12px; margin: 20px; }
                .text-center { text-align: center; }
                .text-right { text-align: right; }
                .font-bold { font-weight: bold; }
                .text-lg { font-size: 16px; }
                .mb-2 { margin-bottom: 8px; }
                .mb-4 { margin-bottom: 16px; }
                .py-2 { padding: 8px 0; }
                .border-b { border-bottom: 1px solid #ccc; }
                .border-t { border-top: 1px solid #ccc; }
                .border-dashed { border-style: dashed; }
                table { width: 100%; border-collapse: collapse; }
                th, td { padding: 4px 8px; }
                .flex { display: flex; }
                .justify-between { justify-content: space-between; }
                .text-gray-600 { color: #666; }
                .text-xs { font-size: 10px; }
                
                @media print {
                    body { margin: 0; }
                    .no-print { display: none !important; }
                    body::after {
                        content: "⚠️ AUTHORIZED SINGLE COPY - ID: PRINT-${Date.now()}";
                        position: fixed;
                        bottom: 10px;
                        right: 10px;
                        font-size: 8px;
                        color: #999;
                    }
                }
                
                .print-warning {
                    background: #f44336;
                    color: white;
                    padding: 15px;
                    margin: 15px 0;
                    border-radius: 8px;
                    text-align: center;
                    font-weight: bold;
                }
                
                .print-button {
                    background: #2196f3;
                    color: white;
                    border: none;
                    padding: 15px 30px;
                    border-radius: 8px;
                    font-size: 16px;
                    cursor: pointer;
                    margin: 15px 10px;
                    font-weight: bold;
                }
                .print-button:disabled {
                    background: #4caf50;
                    cursor: not-allowed;
                }
                .close-button {
                    background: #f44336;
                    color: white;
                    border: none;
                    padding: 12px 24px;
                    border-radius: 8px;
                    cursor: pointer;
                    margin: 15px 10px;
                }
            </style>
        </head>
        <body>
            <div class="print-warning no-print">
                🚨 PRINT MONITORING ACTIVE - Multiple copy attempts will be detected and blocked
            </div>
            
            <div class="no-print" style="text-align: center; margin-bottom: 30px;">
                <button id="printBtn" class="print-button" onclick="controlledPrint()">
                    🔒 PRINT RECEIPT (Monitored)
                </button>
                <br>
                <button class="close-button" onclick="window.close()">
                    ❌ Close Window
                </button>
            </div>
            
            <div style="background: white; border: 2px solid #ddd; border-radius: 10px; padding: 20px; margin: 20px 0;">
                ${receiptContent.innerHTML}
            </div>
            
            <script>
                let printExecuted = false;
                let printCount = 0;
                
                function controlledPrint() {
                    if (printExecuted) {
                        alert('❌ ALREADY PRINTED\\nThis receipt can only be printed once.');
                        return;
                    }
                    
                    const printBtn = document.getElementById('printBtn');
                    printBtn.disabled = true;
                    printBtn.innerHTML = '🔒 Print Monitoring Active...';
                    
                    // Monitor for actual print execution
                    const afterPrintHandler = () => {
                        printCount++;
                        console.log('Print count:', printCount);
                        
                        if (printCount > 1) {
                            alert('🚨 MULTIPLE COPY VIOLATION DETECTED!\\nAttempted to print multiple copies.\\nThis is against policy and has been logged.');
                            printBtn.innerHTML = '❌ VIOLATION - Multiple Copies Blocked';
                            printBtn.style.background = '#f44336';
                            window.print = function() { 
                                alert('❌ Printing permanently disabled due to policy violation'); 
                                return false; 
                            };
                            return;
                        }
                        
                        // First successful print
                        printExecuted = true;
                        printBtn.innerHTML = '✅ Print Successful - Disabled';
                        printBtn.style.background = '#4caf50';
                        
                        // Disable all future printing
                        window.print = function() { 
                            alert('❌ Receipt already printed - Only one copy allowed'); 
                            return false; 
                        };
                        
                        setTimeout(() => {
                            if (confirm('Print successful! Close this window?')) {
                                window.close();
                            }
                        }, 2000);
                        
                        window.removeEventListener('afterprint', afterPrintHandler);
                    };
                    
                    window.addEventListener('afterprint', afterPrintHandler);
                    
                    // Execute print
                    setTimeout(() => {
                        if (!printExecuted) {
                            window.print();
                        }
                    }, 100);
                }
                
                // Block shortcuts and right-click
                document.addEventListener('keydown', function(e) {
                    if ((e.ctrlKey || e.metaKey) && e.key === 'p') {
                        e.preventDefault();
                        alert('❌ Use the controlled print button only');
                        return false;
                    }
                });
                
                document.addEventListener('contextmenu', function(e) {
                    e.preventDefault();
                    return false;
                });
                
                window.onload = function() {
                    document.getElementById('printBtn').focus();
                };
            </script>
        </body>
        </html>
    `);
    
    printWindow.document.close();
    printWindow.focus();
}

function setupGenerateBillButton() {
    const button = document.getElementById('generateBillBtn');
    if (button) {
        button.addEventListener('click', generateBill);
    }
}

function setupChangeBranchButton() {
    const button = document.getElementById('changeBranchBtn');
    if (button) {
        button.addEventListener('click', async () => {
            // Clear saved password and force new login
            sessionStorage.removeItem('branchPassword');
            localStorage.removeItem('lastSelectedBranch');
            
            // Prompt for new password
            const newBranch = await promptForBranchPassword();
            if (newBranch) {
                // Update UI
                const selectedBranchElement = document.getElementById('selectedBranch');
                if (selectedBranchElement) {
                    selectedBranchElement.textContent = newBranch;
                }
                
                // Reload categories and products for new branch
                await loadCategoriesForBranch(newBranch);
                
                // Clear current order since it's for different branch
                selectedProducts.clear();
                updateBillDisplay();
            }
        });
    }
}

// Initialize when DOM is loaded
document.addEventListener('DOMContentLoaded', initializePage);

// Export functions for global access
window.deleteProduct = deleteProduct;
window.updateProductQuantity = updateProductQuantity;
window.generateBill = generateBill;
window.adminLogin = adminLogin;
window.logout = logout;
window.logoutBranch = logoutBranch;
window.incrementProduct = incrementProduct;
window.decrementProduct = decrementProduct;
window.removeFromBill = removeFromBill;
window.addItemFromSearch = addItemFromSearch;
window.incrementBillItem = incrementBillItem;
window.decrementBillItem = decrementBillItem;