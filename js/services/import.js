import { dbService } from './db.js';

export async function importFromCSV(file) {
    return new Promise((resolve, reject) => {
        const reader = new FileReader();

        reader.onload = async (e) => {
            try {
                const text = e.target.result;
                const lines = text.split('\n');
                const headers = lines[0].split(',').map(h => h.trim().toLowerCase());

                // Basic validation of headers
                const required = ['date', 'amount', 'type', 'category', 'account', 'note'];
                const missing = required.filter(r => !headers.includes(r));

                if (missing.length > 0) {
                    throw new Error(`Missing columns: ${missing.join(', ')}`);
                }

                let count = 0;
                const accounts = await dbService.getAll('accounts');
                const categories = await dbService.getAll('categories');

                // Process lines (skip header)
                for (let i = 1; i < lines.length; i++) {
                    const line = lines[i].trim();
                    if (!line) continue;

                    const values = line.split(',');
                    const data = {};

                    headers.forEach((h, index) => {
                        data[h] = values[index]?.trim();
                    });

                    // Validate and Transform
                    if (!data.date || !data.amount || !data.type) continue;

                    // Find or Create Account
                    let accountId = accounts.find(a => a.name.toLowerCase() === (data.account || '').toLowerCase())?.id;
                    if (!accountId) {
                        const newAcc = {
                            name: data.account || 'Imported Account',
                            type: 'cash',
                            balance: 0,
                            currency: 'USD'
                        };
                        accountId = await dbService.add('accounts', newAcc);
                        accounts.push({ ...newAcc, id: accountId });
                    }

                    // Find or Create Category
                    let categoryId = null;
                    if (data.category) {
                        categoryId = categories.find(c => c.name.toLowerCase() === data.category.toLowerCase())?.id;
                        if (!categoryId) {
                            const newCat = { name: data.category, type: data.type };
                            categoryId = await dbService.add('categories', newCat);
                            categories.push({ ...newCat, id: categoryId });
                        }
                    }

                    const tx = {
                        date: data.date,
                        amount: parseFloat(data.amount),
                        type: data.type.toLowerCase(),
                        accountId: accountId,
                        categoryId: categoryId,
                        note: data.note || '',
                        created: new Date().toISOString()
                    };

                    // Add Transaction
                    await dbService.add('transactions', tx);

                    // Update Balance
                    const account = await dbService.get('accounts', accountId);
                    if (tx.type === 'income') account.balance += tx.amount;
                    else if (tx.type === 'expense') account.balance -= tx.amount;

                    await dbService.update('accounts', account);
                    count++;
                }

                resolve(count);
            } catch (err) {
                reject(err);
            }
        };

        reader.onerror = () => reject(new Error('Failed to read file'));
        reader.readAsText(file);
    });
}

export function downloadTemplate() {
    const headers = ['Date', 'Amount', 'Type', 'Category', 'Account', 'Note'];
    const row = ['2023-01-01', '100.00', 'expense', 'Food', 'Cash', 'Lunch'];
    const csvContent = "data:text/csv;charset=utf-8,"
        + headers.join(",") + "\n"
        + row.join(",");

    const encodedUri = encodeURI(csvContent);
    const link = document.createElement("a");
    link.setAttribute("href", encodedUri);
    link.setAttribute("download", "hisaabee_template.csv");
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
}
