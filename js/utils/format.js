export const formatCurrency = (amount, currency = null) => {
    const code = currency || localStorage.getItem('currency') || 'PKR';
    return new Intl.NumberFormat('en-US', {
        style: 'currency',
        currency: code
    }).format(amount);
};

export const formatDate = (dateString) => {
    if (!dateString) return '';
    return new Date(dateString).toLocaleDateString('en-US', {
        year: 'numeric',
        month: 'short',
        day: 'numeric'
    });
};
