/**
 * Notifications - Short messages in the corner of the window
 */

/**
 * Show a message for three seconds
 * @param {string} message - Text to show
 * @param {string} type - 'info', 'success', 'warning' or 'error'
 */
export function showNotification(message, type = 'info') {
    let area = document.getElementById('notification-area');
    if (!area) {
        area = document.createElement('div');
        area.id = 'notification-area';
        area.setAttribute('role', 'status');
        area.setAttribute('aria-live', 'polite');
        document.body.appendChild(area);
    }

    const notification = document.createElement('div');
    notification.className = `notification ${type}`;
    notification.textContent = message;
    area.appendChild(notification);

    setTimeout(() => {
        notification.style.opacity = '0';
        setTimeout(() => notification.remove(), 300);
    }, 3000);
}
