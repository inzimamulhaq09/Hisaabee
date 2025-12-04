const DB_NAME = 'HisaabeeDB';
const DB_VERSION = 1;

export const dbService = {
    db: null,

    async open() {
        return new Promise((resolve, reject) => {
            const request = indexedDB.open(DB_NAME, DB_VERSION);

            request.onerror = (event) => reject('Database error: ' + event.target.errorCode);

            request.onsuccess = (event) => {
                this.db = event.target.result;
                resolve(this.db);
            };

            request.onupgradeneeded = (event) => {
                const db = event.target.result;

                // Accounts Store
                if (!db.objectStoreNames.contains('accounts')) {
                    const accountsStore = db.createObjectStore('accounts', { keyPath: 'id', autoIncrement: true });
                    accountsStore.createIndex('name', 'name', { unique: false });

                    // Seed Default Account
                    accountsStore.transaction.oncomplete = () => {
                        const accountTransaction = db.transaction('accounts', 'readwrite').objectStore('accounts');
                        accountTransaction.add({ name: 'Cash', type: 'cash', balance: 0, currency: 'PKR' });
                    };
                }

                // Categories Store
                if (!db.objectStoreNames.contains('categories')) {
                    const categoriesStore = db.createObjectStore('categories', { keyPath: 'id', autoIncrement: true });

                    // Seed Default Categories
                    categoriesStore.transaction.oncomplete = () => {
                        const categoryTransaction = db.transaction('categories', 'readwrite').objectStore('categories');
                        const defaults = [
                            { name: 'Salary', type: 'income', icon: 'money' },
                            { name: 'Food', type: 'expense', icon: 'pizza' },
                            { name: 'Transport', type: 'expense', icon: 'car' },
                            { name: 'Shopping', type: 'expense', icon: 'shopping-bag' },
                            { name: 'Bills', type: 'expense', icon: 'receipt' }
                        ];
                        defaults.forEach(cat => categoryTransaction.add(cat));
                    };
                }

                // Transactions Store
                if (!db.objectStoreNames.contains('transactions')) {
                    const transactionsStore = db.createObjectStore('transactions', { keyPath: 'id', autoIncrement: true });
                    transactionsStore.createIndex('accountId', 'accountId', { unique: false });
                    transactionsStore.createIndex('date', 'date', { unique: false });
                }
            };
        });
    },

    async getAll(storeName) {
        return new Promise((resolve, reject) => {
            const transaction = this.db.transaction([storeName], 'readonly');
            const store = transaction.objectStore(storeName);
            const request = store.getAll();

            request.onsuccess = () => resolve(request.result);
            request.onerror = () => reject(request.error);
        });
    },

    async add(storeName, item) {
        return new Promise((resolve, reject) => {
            const transaction = this.db.transaction([storeName], 'readwrite');
            const store = transaction.objectStore(storeName);
            const request = store.add(item);

            request.onsuccess = () => resolve(request.result);
            request.onerror = () => reject(request.error);
        });
    },

    async update(storeName, item) {
        return new Promise((resolve, reject) => {
            const transaction = this.db.transaction([storeName], 'readwrite');
            const store = transaction.objectStore(storeName);
            const request = store.put(item);

            request.onsuccess = () => resolve(request.result);
            request.onerror = () => reject(request.error);
        });
    },

    async delete(storeName, id) {
        return new Promise((resolve, reject) => {
            const transaction = this.db.transaction([storeName], 'readwrite');
            const store = transaction.objectStore(storeName);
            const request = store.delete(id);

            request.onsuccess = () => resolve(request.result);
            request.onerror = () => reject(request.error);
        });
    },

    async get(storeName, id) {
        return new Promise((resolve, reject) => {
            const transaction = this.db.transaction([storeName], 'readonly');
            const store = transaction.objectStore(storeName);
            const request = store.get(id);

            request.onsuccess = () => resolve(request.result);
            request.onerror = () => reject(request.error);
        });
    },

    async clearDatabase() {
        return new Promise((resolve, reject) => {
            if (this.db) {
                this.db.close();
            }
            const req = indexedDB.deleteDatabase(DB_NAME);
            req.onsuccess = () => resolve();
            req.onerror = () => reject();
            req.onblocked = () => reject('blocked');
        });
    }
};
