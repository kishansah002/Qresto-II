const planRank = {
    base: 1,
    mid: 2,
    pro: 3,
    pro_plus: 4
};

const getPlanChangeType = (currentPlan, newPlan) => {
    if (!planRank[currentPlan] || !planRank[newPlan]) {
        return null;
    }

    if (newPlan === currentPlan) {
        return 'renewal';
    }

    if (planRank[newPlan] > planRank[currentPlan]) {
        return 'upgrade';
    }

    return 'downgrade';
};

module.exports = {
    planRank,
    getPlanChangeType
};
