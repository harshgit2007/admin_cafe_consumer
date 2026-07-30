// --- 1. FIREBASE CONNECTION ---
const firebaseConfig = {
    apiKey: "AIzaSyAblGUG8zByJUx11AuT6b-DvXVUy3t9OTY",
    authDomain: "admincafe-c0cb8.firebaseapp.com",
    databaseURL: "https://admincafe-c0cb8-default-rtdb.asia-southeast1.firebasedatabase.app",
    projectId: "admincafe-c0cb8",
    storageBucket: "admincafe-c0cb8.firebasestorage.app",
    messagingSenderId: "79241169886",
    appId: "1:79241169886:web:2e016f12a15c92f7bd2b4f",
    measurementId: "G-D77530XVCG"
};
firebase.initializeApp(firebaseConfig);
const db = firebase.database();

// --- 2. VARIABLES ---
let categories = [];
let menuItems = [];
let cart = {};
let currentCategory = 'All';

// --- 3. LIVE CLOUD SYNC ---
// Instantly updates the customer menu when the admin makes changes
db.ref('cafe/menu').on('value', (snapshot) => {
    if(snapshot.exists()) { 
        menuItems = snapshot.val(); 
        renderMenu(); 
    }
});

db.ref('cafe/cats').on('value', (snapshot) => {
    if(snapshot.exists()) { 
        categories = snapshot.val(); 
        renderMenu(); 
    }
});

// --- 4. PUBLIC MENU RENDER LOGIC ---
function renderMenu() {
    renderSpecials();
    
    const bar = document.getElementById('category-bar');
    let catHtml = `<button class="bubble ${currentCategory === 'All' ? 'active' : ''}" onclick="filterCategory('All')">All</button>`;
    
    if(categories && categories.length > 0) {
        categories.forEach(cat => {
            catHtml += `<button class="bubble ${currentCategory === cat ? 'active' : ''}" onclick="filterCategory('${cat}')">${cat}</button>`;
        });
    }
    bar.innerHTML = catHtml;

    const grid = document.getElementById('menu-grid');
    const filtered = currentCategory === 'All' ? menuItems : menuItems.filter(i => i.category === currentCategory);
    grid.innerHTML = filtered.map(item => createFoodCard(item)).join('');
    
    updateCartPill();
}

function createFoodCard(item, isSpecialRow = false) {
    const qty = cart[item.id]?.qty || 0;
    return `
    <div class="food-card ${isSpecialRow ? 'special-card' : ''}" style="opacity: ${item.inStock ? '1' : '0.6'}">
        ${isSpecialRow ? '<div class="special-badge">Must Try</div>' : ''}
        <img src="${item.image}" alt="${item.name}">
        <div class="item-info">
            <div>
                <h3>${item.name}</h3>
                ${!item.inStock ? '<span style="color:var(--danger);font-size:0.8rem;font-weight:600;">Out of Stock</span>' : ''}
            </div>
            <div class="price-row">
                <strong>₹${item.price}</strong>
                ${item.inStock 
                    ? `<button class="add-btn ${qty > 0 ? 'added' : ''}" onclick="addToCart(${item.id})">${qty > 0 ? qty + ' Added' : 'ADD'}</button>` 
                    : `<button class="add-btn" disabled>Sold</button>`}
            </div>
        </div>
    </div>`;
}

function renderSpecials() {
    const container = document.getElementById('specials-container');
    const specials = menuItems.filter(i => i.isSpecial);
    container.innerHTML = specials.map(i => createFoodCard(i, true)).join('');
}

function filterCategory(cat) { 
    currentCategory = cat; 
    renderMenu(); 
}

// --- 5. CART & CHECKOUT ---
function addToCart(id) {
    const item = menuItems.find(i => i.id === id);
    if (!cart[id]) cart[id] = { ...item, qty: 0 };
    cart[id].qty++;
    renderMenu();
}

function getCartTotal() { 
    return Object.values(cart).reduce((sum, item) => sum + (item.price * item.qty), 0); 
}

function updateCartPill() {
    const pill = document.getElementById('cart-pill');
    const totalQty = Object.values(cart).reduce((sum, item) => sum + item.qty, 0);
    if (totalQty > 0) {
        pill.style.display = 'flex';
        document.getElementById('pill-count').innerText = totalQty;
        document.getElementById('pill-total').innerText = `₹${getCartTotal()}`;
    } else {
        pill.style.display = 'none';
    }
}

function renderCheckout() {
    const summary = document.getElementById('order-summary');
    let html = '<h3 style="margin-bottom:1rem;">Bill Details</h3>';
    Object.values(cart).forEach(item => {
        html += `<div style="display:flex; justify-content:space-between; color:#555;"><span>${item.qty} x ${item.name}</span><span>₹${item.price * item.qty}</span></div>`;
    });
    html += `<hr style="margin:1rem 0; border:0; border-top:1px dashed #ccc;"><div style="display:flex; justify-content:space-between; font-weight:700; font-size:1.2rem; color:var(--primary);"><span>Total to Pay</span><span>₹${getCartTotal()}</span></div>`;
    summary.innerHTML = html;
    updatePayButtons();
}

function updatePayButtons() {
    const method = document.querySelector('input[name="pay-method"]:checked').value;
    const container = document.getElementById('pay-action-container');
    const total = getCartTotal();
    if (method === 'upi') {
        container.innerHTML = `<a href="upi://pay?pa=9301517676@fam&pn=Admin%27s%20Cafe&am=${total}&cu=INR&tn=Order_Payment" class="action-btn" style="background:#673AB7; color:white; margin-bottom:1rem;" onclick="confirmOrder('UPI')">Pay ₹${total} via UPI App</a>`;
    } else {
        container.innerHTML = `<button class="action-btn" style="background:var(--primary); color:white; margin-bottom:1rem;" onclick="confirmOrder('Cash')">Confirm Order</button>`;
    }
}

// Push order to Firebase Database securely
function confirmOrder(method) {
    const name = document.getElementById('cust-name').value;
    const table = document.getElementById('cust-table').value;
    const notes = document.getElementById('cust-notes').value;
    if (!name || !table) { alert('Please enter your Name and Table Number'); return; }
    
    const orderId = Date.now();
    const newOrder = {
        id: orderId,
        name, table, method, notes,
        items: Object.values(cart).map(i => `${i.qty}x ${i.name}`).join(', '),
        total: getCartTotal(),
        status: 'Received', 
        time: new Date().toLocaleTimeString([], {hour: '2-digit', minute:'2-digit'})
    };
    
    // Sends the order to the cloud so the Kitchen App sees it instantly
    db.ref('cafe/orders/' + orderId).set(newOrder);
    
    alert(`Order Sent to Kitchen!\nWe will prepare it shortly.`);
    cart = {};
    document.getElementById('cust-name').value = '';
    document.getElementById('cust-table').value = '';
    document.getElementById('cust-notes').value = '';
    navigate('menu');
}

// --- NAVIGATION ---
function navigate(viewId) {
    document.querySelectorAll('.view').forEach(v => v.classList.remove('active'));
    document.getElementById('view-' + viewId).classList.add('active');
    if (viewId === 'checkout') renderCheckout();
    window.scrollTo(0,0);
}

// Initialize rendering for UI setup
renderMenu();
