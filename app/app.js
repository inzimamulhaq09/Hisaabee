// State
let transactions = JSON.parse(localStorage.getItem('transactions')) || [];

// DOM Elements
const balanceEl = document.getElementById('totalBalance');
const incomeEl = document.getElementById('totalIncome');
const expenseEl = document.getElementById('totalExpense');
const listEl = document.getElementById('transactionList');
const countEl = document.getElementById('transactionCount');
const form = document.getElementById('transactionForm');
const descInput = document.getElementById('descInput');
const amountInput = document.getElementById('amountInput');
const typeInput = document.getElementById('typeInput');

// Modal Elements
const modal = document.getElementById('transactionModal');
const addBtn = document.getElementById('addBtn');
const closeBtn = document.getElementById('closeModal');

// Format Currency
function formatMoney(amount) {
    return '$' + amount.toFixed(2).replace(/\d(?=(\d{3})+\.)/g, '$&,');
}

// Update UI
function updateUI() {
    // Calculate totals
    const amounts = transactions.map(t => t.amount * (t.type === 'expense' ? -1 : 1));
    const total = amounts.reduce((acc, item) => acc + item, 0);

    const income = transactions
        .filter(t => t.type === 'income')
        .reduce((acc, t) => acc + t.amount, 0);

    const expense = transactions
        .filter(t => t.type === 'expense')
        .reduce((acc, t) => acc + t.amount, 0);

    // Update DOM
    balanceEl.innerText = formatMoney(total);
    incomeEl.innerText = `+${formatMoney(income)}`;
    expenseEl.innerText = `-${formatMoney(expense)}`;
    countEl.innerText = `${transactions.length} items`;

    // Render List
    listEl.innerHTML = '';

    if (transactions.length === 0) {
        listEl.innerHTML = '<li style="text-align:center;color:var(--text-secondary);padding:2rem;">No transactions yet.</li>';
        return;
    }

    transactions.slice().reverse().forEach(transaction => {
        const item = document.createElement('li');
        item.classList.add('transaction-item');

        const sign = transaction.type === 'expense' ? '-' : '+';
        const colorClass = transaction.type === 'expense' ? 'text-danger' : 'text-success';

        item.innerHTML = `
            <div class="t-info">
                <span class="t-title">${transaction.desc}</span>
                <span class="t-date">${new Date(transaction.id).toLocaleDateString()}</span>
            </div>
            <div class="t-amount ${colorClass}">
                ${sign}${formatMoney(transaction.amount)}
            </div>
        `;

        // Long press to delete (simple implementation: click to confirm delete)
        item.addEventListener('click', () => {
            if (confirm(`Delete "${transaction.desc}"?`)) {
                removeTransaction(transaction.id);
            }
        });

        listEl.appendChild(item);
    });
}

// Add Transaction
function addTransaction(e) {
    e.preventDefault();

    if (descInput.value.trim() === '' || amountInput.value.trim() === '') {
        alert('Please add a description and amount');
        return;
    }

    const transaction = {
        id: Date.now(),
        desc: descInput.value,
        amount: +amountInput.value,
        type: typeInput.value
    };

    transactions.push(transaction);
    updateLocalStorage();
    updateUI();
    closeModal();

    // Reset form
    descInput.value = '';
    amountInput.value = '';
}

// Remove Transaction
function removeTransaction(id) {
    transactions = transactions.filter(t => t.id !== id);
    updateLocalStorage();
    updateUI();
}

// Local Storage
function updateLocalStorage() {
    localStorage.setItem('transactions', JSON.stringify(transactions));
}

// Modal Logic
function openModal() {
    modal.classList.add('active');
    descInput.focus();
}

function closeModal() {
    modal.classList.remove('active');
}

// Event Listeners
form.addEventListener('submit', addTransaction);
addBtn.addEventListener('click', openModal);
closeBtn.addEventListener('click', closeModal);

// Close modal on outside click
modal.addEventListener('click', (e) => {
    if (e.target === modal) {
        closeModal();
    }
});

// Init
updateUI();
