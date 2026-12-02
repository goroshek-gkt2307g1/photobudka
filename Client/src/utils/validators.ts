// ============ ВАЛИДАТОРЫ ============

export const isValidEmail = (email: string): boolean => {
    const re = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    return re.test(email.trim());
};

export const isValidUrl = (url: string): boolean => {
    if (!url.trim()) return true; // пустой URL допустим (необязательное поле)
    try {
        new URL(url);
        return true;
    } catch {
        return false;
    }
};

export const isValidPassword = (password: string): boolean => {
    return password.length >= 8;
};

export const isValidPhoneOrEmail = (contact: string): boolean => {
    const trimmed = contact.trim();
    if (!trimmed) return false;
    // email
    if (isValidEmail(trimmed)) return true;
    // phone: +7..., 8..., digits with spaces/dashes/parens
    const phoneRe = /^[+]?[\d\s\-()]{7,20}$/;
    return phoneRe.test(trimmed);
};

export const isValidPrice = (price: number | null): boolean => {
    if (price === null) return true; // необязательное
    return price >= 0 && Number.isFinite(price);
};

export const isValidDate = (dateStr: string): boolean => {
    if (!dateStr) return false;
    const d = new Date(dateStr);
    return !isNaN(d.getTime());
};

export const isNotEmpty = (str: string): boolean => {
    return str.trim().length > 0;
};

export const minLength = (str: string, min: number): boolean => {
    return str.trim().length >= min;
};

export const maxLength = (str: string, max: number): boolean => {
    return str.trim().length <= max;
};