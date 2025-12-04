import { dbService } from './services/db.js';
import { formatCurrency, formatDate } from './utils/format.js';
import { exportToCSV } from './services/export.js';
import { importFromCSV, downloadTemplate } from './services/import.js';

const app = {
    currentRoute: '',

    async init() {
        try {
            await dbService.open();
            this.setupTheme();
            this.setupRouter();
            this.setupGlobalListeners();
            this.navigate(window.location.hash || '#dashboard');
        } catch (error) {
            console.error('App Init Error:', error);
            alert('Failed to initialize database.');
        }
    },

    setupTheme() {
        const savedTheme = localStorage.getItem('theme') || 'light';
        document.documentElement.setAttribute('data-theme', savedTheme);
        this.updateThemeIcon(savedTheme);

        document.getElementById('theme-toggle').addEventListener('click', () => {
            const current = document.documentElement.getAttribute('data-theme');
            const next = current === 'light' ? 'dark' : 'light';
            document.documentElement.setAttribute('data-theme', next);
            localStorage.setItem('theme', next);
            this.updateThemeIcon(next);
        });
    },

    updateThemeIcon(theme) {
        const icon = document.querySelector('#theme-toggle i');
        icon.className = theme === 'light' ? 'ph ph-moon' : 'ph ph-sun';
    },

    setupRouter() {
        window.addEventListener('hashchange', () => {
            this.navigate(window.location.hash);
        });
    },

    setupGlobalListeners() {
        // Global click delegation if needed
    },

    async navigate(hash) {
        this.currentRoute = hash;
        const main = document.getElementById('main-content');
        main.innerHTML = '<div class="text-center mt-2">Loading...</div>';

        // Update Nav Active State
        document.querySelectorAll('.nav-item').forEach(el => {
            el.classList.remove('active');
            if (el.getAttribute('href') === hash) el.classList.add('active');
        });

        const route = hash.replace('#', '') || 'dashboard';

        switch (route) {
            case 'dashboard': await this.renderDashboard(main); break;
            case 'transactions': await this.renderTransactions(main); break;
            case 'add': await this.renderAdd(main); break;
            case 'accounts': await this.renderAccounts(main); break;
            case 'settings': await this.renderSettings(main); break;
            default: await this.renderDashboard(main);
        }
    },

    // --- VIEWS ---

    async renderDashboard(container) {
        const accounts = await dbService.getAll('accounts');
        const transactions = await dbService.getAll('transactions');

        const totalBalance = accounts.reduce((sum, acc) => sum + acc.balance, 0);
        const recentTx = transactions.sort((a, b) => new Date(b.date) - new Date(a.date)).slice(0, 5);

        let accountsHtml = accounts.map(acc => `
            <div class="card" style="min-width: 150px; margin-right: 1rem;">
                <div class="text-muted" style="font-size: 0.8rem;">${acc.name}</div>
                <div style="font-size: 1.2rem; font-weight: bold;">${formatCurrency(acc.balance, acc.currency)}</div>
                <div class="text-muted" style="font-size: 0.8rem; text-transform: capitalize;">${acc.type}</div>
            </div>
        `).join('');

        let txHtml = recentTx.length ? recentTx.map(tx => this.renderTransactionItem(tx, accounts)).join('') : '<p class="text-center text-muted">No recent transactions</p>';

        container.innerHTML = `
            <div class="mb-2">
                <div class="card" style="background: var(--gradient-primary); color: white;">
                    <div style="opacity: 0.9;">Total Balance</div>
                    <div style="font-size: 2rem; font-weight: bold;">${formatCurrency(totalBalance)}</div>
                </div>
            </div>

            <h3 class="mb-1">Accounts</h3>
            <div class="flex mb-2" style="overflow-x: auto; padding-bottom: 0.5rem;">
                ${accountsHtml}
            </div>

            <h3 class="mb-1">Recent Transactions</h3>
            <div class="flex flex-col gap-1">
                ${txHtml}
            </div>
        `;
    },

    async renderTransactions(container) {
        const transactions = await dbService.getAll('transactions');
        const accounts = await dbService.getAll('accounts');

        transactions.sort((a, b) => new Date(b.date) - new Date(a.date));

        container.innerHTML = `
            <div class="flex justify-between items-center mb-2">
                <h2>Transactions</h2>
                <button id="export-tx-btn" class="primary-btn" style="width: auto; padding: 0.5rem 1rem; font-size: 0.8rem;">Export CSV</button>
            </div>
            <div class="flex flex-col gap-1" id="tx-list">
                ${transactions.map(tx => this.renderTransactionItem(tx, accounts, true)).join('')}
            </div>
        `;

        document.getElementById('export-tx-btn').addEventListener('click', () => {
            exportToCSV(transactions, 'transactions.csv');
        });

        // Delete Handlers
        container.querySelectorAll('.delete-btn').forEach(btn => {
            btn.addEventListener('click', async (e) => {
                if (confirm('Delete this transaction?')) {
                    const id = parseInt(e.target.closest('.delete-btn').dataset.id);
                    await this.deleteTransaction(id);
                    this.navigate('#transactions');
                }
            });
        });

        // Edit Handlers
        container.querySelectorAll('.edit-btn').forEach(btn => {
            btn.addEventListener('click', (e) => {
                const id = e.target.closest('.edit-btn').dataset.id;
                window.location.hash = `#add?id=${id}`;
            });
        });
    },

    renderTransactionItem(tx, accounts, showActions = false) {
        const accountName = accounts.find(a => a.id === parseInt(tx.accountId))?.name || 'Unknown';
        const isExpense = tx.type === 'expense';
        const colorClass = isExpense ? 'text-danger' : 'text-success';
        const sign = isExpense ? '-' : '+';

        return `
            <div class="card flex justify-between items-center" style="padding: 1rem; margin-bottom: 0.5rem;">
                <div class="flex items-center gap-2">
                    <div style="background: var(--background-color); padding: 0.5rem; border-radius: 50%;">
                        <i class="ph ph-${tx.type === 'income' ? 'arrow-down-left' : (tx.type === 'expense' ? 'arrow-up-right' : 'arrows-left-right')}"></i>
                    </div>
                    <div>
                        <div style="font-weight: 600;">${tx.note || tx.type}</div>
                        <div class="text-muted" style="font-size: 0.8rem;">${formatDate(tx.date)} • ${accountName}</div>
                    </div>
                </div>
                <div class="text-center">
                    <div class="${colorClass}" style="font-weight: bold;">${sign}${formatCurrency(tx.amount)}</div>
                    ${showActions ? `
                        <div class="flex gap-1 justify-end mt-1">
                            <button class="edit-btn text-muted" data-id="${tx.id}" style="background:none; border:none; font-size: 0.8rem; cursor:pointer;">Edit</button>
                            <button class="delete-btn text-danger" data-id="${tx.id}" style="background:none; border:none; font-size: 0.8rem; cursor:pointer;">Delete</button>
                        </div>
                    ` : ''}
                </div>
            </div>
        `;
    },

    async renderAdd(container) {
        const urlParams = new URLSearchParams(window.location.hash.split('?')[1]);
        const editId = urlParams.get('id');

        let editTx = null;
        if (editId) {
            editTx = await dbService.get('transactions', parseInt(editId));
        }

        const accounts = await dbService.getAll('accounts');
        const allCategories = await dbService.getAll('categories');

        const currentType = editTx ? editTx.type : 'expense';
        const filteredCategories = allCategories.filter(c => c.type === currentType);

        container.innerHTML = `
            <h2>${editTx ? 'Edit' : 'Add'} Transaction</h2>
            <form id="add-tx-form" class="mt-2">
                <input type="hidden" name="id" value="${editTx ? editTx.id : ''}">
                <div class="flex gap-2 mb-1">
                    <button type="button" class="type-btn primary-btn" data-type="expense" style="opacity: ${currentType === 'expense' ? '1' : '0.5'};">Expense</button>
                    <button type="button" class="type-btn primary-btn" data-type="income" style="opacity: ${currentType === 'income' ? '1' : '0.5'}; background: var(--success-color);">Income</button>
                    <button type="button" class="type-btn primary-btn" data-type="transfer" style="opacity: ${currentType === 'transfer' ? '1' : '0.5'}; background: var(--text-secondary);">Transfer</button>
                </div>
                <input type="hidden" name="type" id="tx-type" value="${currentType}">

                <label>Amount</label>
                <input type="number" name="amount" required step="0.01" placeholder="0.00" value="${editTx ? editTx.amount : ''}">

                <label>Date</label>
                <input type="date" name="date" required value="${editTx ? editTx.date : new Date().toISOString().split('T')[0]}">

                <label>Account</label>
                <select name="accountId" required>
                    ${accounts.map(a => `<option value="${a.id}" ${editTx && parseInt(editTx.accountId) === a.id ? 'selected' : ''}>${a.name} (${formatCurrency(a.balance)})</option>`).join('')}
                </select>

                <div id="transfer-target" class="${currentType === 'transfer' ? '' : 'hidden'}">
                    <label>To Account</label>
                    <select name="toAccountId">
                        ${accounts.map(a => `<option value="${a.id}" ${editTx && parseInt(editTx.toAccountId) === a.id ? 'selected' : ''}>${a.name}</option>`).join('')}
                    </select>
                </div>

                <div id="category-select" class="${currentType === 'transfer' ? 'hidden' : ''}">
                    <label>Category</label>
                    <select name="categoryId" id="category-dropdown">
                        ${filteredCategories.map(c => `<option value="${c.id}" ${editTx && parseInt(editTx.categoryId) === c.id ? 'selected' : ''}>${c.name}</option>`).join('')}
                    </select>
                </div>

                <label>Note</label>
                <input type="text" name="note" placeholder="Description" value="${editTx ? editTx.note || '' : ''}">

                <button type="submit" class="primary-btn mt-2">${editTx ? 'Update' : 'Save'} Transaction</button>
            </form>
        `;

        // Type Toggles
        const typeBtns = container.querySelectorAll('.type-btn');
        const typeInput = container.querySelector('#tx-type');
        const transferTarget = container.querySelector('#transfer-target');
        const categorySelect = container.querySelector('#category-select');
        const categoryDropdown = container.querySelector('#category-dropdown');

        const updateCategories = (type) => {
            const filtered = allCategories.filter(c => c.type === type);
            categoryDropdown.innerHTML = filtered.map(c => `<option value="${c.id}">${c.name}</option>`).join('');
        };

        typeBtns.forEach(btn => {
            btn.addEventListener('click', () => {
                const type = btn.dataset.type;
                typeInput.value = type;

                typeBtns.forEach(b => b.style.opacity = '0.5');
                btn.style.opacity = '1';

                if (type === 'transfer') {
                    transferTarget.classList.remove('hidden');
                    categorySelect.classList.add('hidden');
                } else {
                    transferTarget.classList.add('hidden');
                    categorySelect.classList.remove('hidden');
                    updateCategories(type);
                }
            });
        });

        // Form Submit
        container.querySelector('#add-tx-form').addEventListener('submit', async (e) => {
            e.preventDefault();
            const formData = new FormData(e.target);
            const data = Object.fromEntries(formData.entries());

            if (data.id) {
                await this.updateTransaction(data);
            } else {
                await this.addTransaction(data);
            }
            this.navigate('#dashboard');
        });
    },

    async renderAccounts(container) {
        const accounts = await dbService.getAll('accounts');

        container.innerHTML = `
            <div class="flex justify-between items-center mb-2">
                <h2>Accounts</h2>
                <button id="add-acc-btn" class="primary-btn" style="width: auto; padding: 0.5rem 1rem;">+ Add</button>
            </div>
            
            <div id="add-acc-form-container" class="card hidden">
                <h3>New Account</h3>
                <form id="add-acc-form">
                    <label>Name</label>
                    <input type="text" name="name" required placeholder="e.g. Bank Alfalah">
                    
                    <label>Type</label>
                    <select name="type">
                        <option value="cash">Cash</option>
                        <option value="bank">Bank</option>
                        <option value="credit">Credit Card</option>
                        <option value="wallet">Digital Wallet</option>
                    </select>
                    
                    <label>Initial Balance</label>
                    <input type="number" name="balance" value="0" step="0.01">
                    
                    <div class="flex gap-1">
                        <button type="button" id="cancel-acc-btn" class="primary-btn" style="background: var(--text-secondary);">Cancel</button>
                        <button type="submit" class="primary-btn">Save</button>
                    </div>
                </form>
            </div>

            <div class="flex flex-col gap-1">
                ${accounts.map(acc => `
                    <div class="card flex justify-between items-center">
                        <div>
                            <div style="font-weight: bold;">${acc.name}</div>
                            <div class="text-muted" style="font-size: 0.8rem; text-transform: capitalize;">${acc.type}</div>
                        </div>
                        <div style="font-weight: bold;">${formatCurrency(acc.balance, acc.currency)}</div>
                    </div>
                `).join('')}
            </div>
        `;

        const formContainer = container.querySelector('#add-acc-form-container');

        container.querySelector('#add-acc-btn').addEventListener('click', () => {
            formContainer.classList.remove('hidden');
        });

        container.querySelector('#cancel-acc-btn').addEventListener('click', () => {
            formContainer.classList.add('hidden');
        });

        container.querySelector('#add-acc-form').addEventListener('submit', async (e) => {
            e.preventDefault();
            const formData = new FormData(e.target);
            const data = Object.fromEntries(formData.entries());

            await dbService.add('accounts', {
                name: data.name,
                type: data.type,
                balance: parseFloat(data.balance) || 0,
                currency: localStorage.getItem('currency') || 'PKR'
            });

            this.renderAccounts(container);
        });
    },

    async renderSettings(container) {
        container.innerHTML = `
            <h2>Settings</h2>
            
            <div class="card mt-2">
                <h3>Data Import/Export</h3>
                <div class="flex gap-1 mt-1">
                    <button id="export-csv-btn" class="primary-btn" style="flex:1;">Export CSV</button>
                    <button id="download-template-btn" class="primary-btn" style="flex:1; background: var(--text-secondary);">Get Template</button>
                </div>
                
                <div class="mt-2">
                    <label>Import CSV</label>
                    <div class="flex gap-1">
                        <input type="file" id="import-file" accept=".csv" style="flex:1;">
                        <button id="import-btn" class="primary-btn" style="width: auto;">Import</button>
                    </div>
                </div>
            </div>

            <div class="card mt-2">
                <h3>Preferences</h3>
                <label>Currency</label>
                <select id="currency-select">
                    <option value="PKR">PKR (Rs)</option>
                    <option value="USD">USD ($)</option>
                    <option value="EUR">EUR (€)</option>
                    <option value="GBP">GBP (£)</option>
                    <option value="INR">INR (₹)</option>
                    <option value="AED">AED (Dh)</option>
                    <option value="SAR">SAR (SR)</option>
                </select>
            </div>

            <div class="card mt-2">
                <h3>Data Management</h3>
                <button id="clear-db-btn" class="primary-btn mt-1" style="background: var(--danger-color);">Clear All Data</button>
                <div class="text-muted mt-1" style="font-size: 0.8rem;">Warning: This action cannot be undone.</div>
            </div>
            
             <div class="card mt-2">
                <h3>Install App</h3>
                <button id="install-app-btn" class="primary-btn mt-1" style="display:none;">Install to Home Screen</button>
                <div id="install-msg" class="text-muted mt-1" style="font-size: 0.8rem;">App is already installed or not supported.</div>
            </div>
        `;

        // Export
        container.querySelector('#export-csv-btn').addEventListener('click', async () => {
            const transactions = await dbService.getAll('transactions');
            exportToCSV(transactions, 'hisaabee_export.csv');
        });

        // Template
        container.querySelector('#download-template-btn').addEventListener('click', () => {
            downloadTemplate();
        });

        // Import
        container.querySelector('#import-btn').addEventListener('click', async () => {
            const fileInput = container.querySelector('#import-file');
            const file = fileInput.files[0];
            if (!file) {
                alert('Please select a CSV file first.');
                return;
            }

            try {
                const count = await importFromCSV(file);
                alert(`Successfully imported ${count} transactions!`);
                window.location.reload();
            } catch (err) {
                alert('Import Failed: ' + err.message);
            }
        });

        container.querySelector('#clear-db-btn').addEventListener('click', async () => {
            if (confirm('Are you sure you want to delete ALL data?')) {
                await dbService.clearDatabase();
                alert('Database cleared. Reloading...');
                window.location.reload();
            }
        });

        // Install Button Logic
        const installBtn = container.querySelector('#install-app-btn');
        const installMsg = container.querySelector('#install-msg');

        if (window.deferredPrompt) {
            installBtn.style.display = 'block';
            installMsg.style.display = 'none';

            installBtn.addEventListener('click', async () => {
                window.deferredPrompt.prompt();
                const { outcome } = await window.deferredPrompt.userChoice;
                console.log('User choice:', outcome);
                window.deferredPrompt = null;
                installBtn.style.display = 'none';
            });
        }

        // Currency Logic
        const currencySelect = container.querySelector('#currency-select');
        currencySelect.value = localStorage.getItem('currency') || 'PKR';

        currencySelect.addEventListener('change', (e) => {
            localStorage.setItem('currency', e.target.value);
            alert('Currency updated. Reloading...');
            window.location.reload();
        });
    },

    // --- LOGIC ---

    async addTransaction(data) {
        const amount = parseFloat(data.amount);
        const tx = {
            ...data,
            amount: amount,
            date: data.date,
            created: new Date().toISOString()
        };

        // Remove ID if empty to allow auto-increment
        if (!tx.id) delete tx.id;

        // Save Transaction
        await dbService.add('transactions', tx);

        // Update Account Balance
        const account = await dbService.get('accounts', parseInt(data.accountId));

        if (data.type === 'income') {
            account.balance += amount;
        } else if (data.type === 'expense') {
            account.balance -= amount;
        } else if (data.type === 'transfer') {
            account.balance -= amount;
            const toAccount = await dbService.get('accounts', parseInt(data.toAccountId));
            toAccount.balance += amount;
            await dbService.update('accounts', toAccount);
        }

        await dbService.update('accounts', account);
    },

    async deleteTransaction(id) {
        const tx = await dbService.get('transactions', id);
        if (!tx) return;

        // Revert Balance
        const account = await dbService.get('accounts', parseInt(tx.accountId));
        if (account) {
            if (tx.type === 'income') {
                account.balance -= tx.amount;
            } else if (tx.type === 'expense') {
                account.balance += tx.amount;
            } else if (tx.type === 'transfer') {
                account.balance += tx.amount;
                const toAccount = await dbService.get('accounts', parseInt(tx.toAccountId));
                if (toAccount) {
                    toAccount.balance -= tx.amount;
                    await dbService.update('accounts', toAccount);
                }
            }
            await dbService.update('accounts', account);
        }

        await dbService.delete('transactions', id);
    },

    async updateTransaction(data) {
        const id = parseInt(data.id);
        // First delete the old one (reverting balances)
        await this.deleteTransaction(id);

        // Then add the new one (applying new balances)
        // We need to remove the ID so it generates a new one? 
        // Actually, we should keep the ID if possible, but delete/add is safer for balance logic.
        // To keep ID, we'd need to manually handle the update.
        // For simplicity: Delete then Add with SAME ID if possible, or just Add new.
        // Let's just Add new for now, but that changes ID. 
        // Better: Revert balance manually, then update record.

        // REVERT OLD
        // We already called deleteTransaction above, which reverts balance AND deletes record.
        // So we just need to Add it back.
        // But we want to keep the same ID? 
        // If we use deleteTransaction, the record is gone.
        // Let's modify deleteTransaction to optionally NOT delete the record?
        // No, let's just do it manually here.

        // 1. Get Old Tx
        // We can't get it because we called deleteTransaction? No, wait.
        // I haven't called it yet in this block.

        // Strategy:
        // 1. Revert balances of OLD transaction.
        // 2. Update transaction record with NEW data.
        // 3. Apply balances of NEW transaction.

        const oldTx = await dbService.get('transactions', id);
        if (!oldTx) return;

        // Revert Old Balance
        const oldAccount = await dbService.get('accounts', parseInt(oldTx.accountId));
        if (oldAccount) {
            if (oldTx.type === 'income') oldAccount.balance -= oldTx.amount;
            else if (oldTx.type === 'expense') oldAccount.balance += oldTx.amount;
            else if (oldTx.type === 'transfer') {
                oldAccount.balance += oldTx.amount;
                const oldTo = await dbService.get('accounts', parseInt(oldTx.toAccountId));
                if (oldTo) {
                    oldTo.balance -= oldTx.amount;
                    await dbService.update('accounts', oldTo);
                }
            }
            await dbService.update('accounts', oldAccount);
        }

        // Apply New Balance
        const amount = parseFloat(data.amount);
        const newAccount = await dbService.get('accounts', parseInt(data.accountId));

        if (data.type === 'income') newAccount.balance += amount;
        else if (data.type === 'expense') newAccount.balance -= amount;
        else if (data.type === 'transfer') {
            newAccount.balance -= amount;
            const newTo = await dbService.get('accounts', parseInt(data.toAccountId));
            newTo.balance += amount;
            await dbService.update('accounts', newTo);
        }
        await dbService.update('accounts', newAccount);

        // Update Transaction Record
        const updatedTx = {
            ...oldTx,
            ...data,
            amount: amount,
            id: id // Ensure ID stays same
        };
        await dbService.update('transactions', updatedTx);
    }
};

// Capture install prompt globally
window.addEventListener('beforeinstallprompt', (e) => {
    e.preventDefault();
    window.deferredPrompt = e;
});

document.addEventListener('DOMContentLoaded', () => {
    app.init();
});
