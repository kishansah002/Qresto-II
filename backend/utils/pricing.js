const pricing = {
    base: {
        1: 19900,
        3: 54900,
        6: 109900,
        12: 99900
    },
    mid: {
        1: 49900,
        3: 144900,
        6: 294900,
        12: 499900
    },
    pro: {
        1: 99900,
        3: 294900,
        6: 594900,
        12: 999900
    },
    pro_plus: {
        1: 149900,
        3: 399900,
        6: 749900,
        12: 1299900
    }
};

const getPriceInPaise = (plan, durationMonths) => {
    const duration = Number(durationMonths);
    if (!pricing[plan]) return null;
    return pricing[plan][duration] || null;
};

const isValidPlan = (plan) => Boolean(pricing[plan]);

const isValidDurationForPlan = (plan, durationMonths) => {
    return Boolean(getPriceInPaise(plan, durationMonths));
};

module.exports = {
    pricing,
    getPriceInPaise,
    isValidPlan,
    isValidDurationForPlan
};
