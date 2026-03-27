const con = require('../connection');

const checkSubscriptionStatus = async (req, res, next) => {
    try {
        console.log('checkSubscriptionStatus middleware called');
        const email = req.user.email;

        // First, get restaurant_id from email
        const [userResult] = await con.promise().query(
            'SELECT restaurant_id FROM users WHERE email = ?',
            [email]
        );

        if (userResult.length === 0) {
            console.log('User not found');
            return res.status(404).json({ message: 'User not found' });
        }

        const restaurantId = userResult[0].restaurant_id;
        console.log('Found restaurant_id:', restaurantId);

        // Fetch subscription details from the subscriptions table using restaurant_id
        const [subscriptionData] = await con.promise().query(
            'SELECT subscription_id, status, start_date, end_date, plan FROM subscriptions WHERE restaurant_id = ? ORDER BY subscription_id DESC LIMIT 1',
            [restaurantId]
        );

        // If no subscription found, treat as expired/base plan
        if (subscriptionData.length === 0) {
            console.log('No subscription found for restaurant_id, defaulting to expired status');
            req.user.subscription_status = 'expired';
            req.user.subscription_plan = 'base'; // Default to base for old users
            req.user.restaurant_id = restaurantId;
            console.log('Using default subscription data');
            return next();
        }

        const subscription = subscriptionData[0];
        const now = new Date();
        const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
        const startDate = subscription.start_date ? new Date(subscription.start_date) : null;
        const endDate = subscription.end_date ? new Date(subscription.end_date) : null;
        const startDay = startDate ? new Date(startDate.getFullYear(), startDate.getMonth(), startDate.getDate()) : null;
        const endDay = endDate ? new Date(endDate.getFullYear(), endDate.getMonth(), endDate.getDate()) : null;

        // Calculate correct subscription status using both start_date and end_date
        let calculatedStatus = 'expired';
        if (
            startDay &&
            endDay &&
            !Number.isNaN(startDate.getTime()) &&
            !Number.isNaN(endDate.getTime()) &&
            today >= startDay &&
            today <= endDay
        ) {
            calculatedStatus = 'active';
        }

        // Log current and calculated subscription status
        console.log(`Current subscription status in DB: ${subscription.status}, Calculated status: ${calculatedStatus}`);

        // Update the subscription status if it differs from the database value
        if (calculatedStatus !== subscription.status) {
            console.log(`Updating subscription status to ${calculatedStatus}`);
            try {
                await con.promise().query(
                    'UPDATE subscriptions SET status = ? WHERE subscription_id = ?',
                    [calculatedStatus, subscription.subscription_id]
                );
                console.log('Subscription status updated successfully');
            } catch (updateError) {
                console.error('Error updating subscription status:', updateError);
            }
        }

        // If subscription expired, unpublish all categories
        if (calculatedStatus === 'expired') {
            try {
                console.log('Subscription expired, unpublishing all categories');
                await con.promise().query(
                    'UPDATE category SET show_category = 0 WHERE email = ?',
                    [email]
                );
                console.log('Categories unpublished successfully');
            } catch (unpublishError) {
                console.error('Error unpublishing categories:', unpublishError);
            }
        }

        // Fetch updated subscription data and attach to req.user
        const [updatedSubscriptionData] = await con.promise().query(
            'SELECT status, plan FROM subscriptions WHERE subscription_id = ?',
            [subscription.subscription_id]
        );
        if (updatedSubscriptionData.length > 0) {
            req.user.subscription_status = updatedSubscriptionData[0].status;
            req.user.subscription_plan = updatedSubscriptionData[0].plan;
            req.user.restaurant_id = restaurantId;
            console.log('Updated subscription attached to req.user:', {
                status: req.user.subscription_status,
                plan: req.user.subscription_plan,
                restaurant_id: req.user.restaurant_id
            });
        }

        // Always proceed to next middleware
        console.log('Proceeding to next middleware');
        next();

    } catch (err) {
        console.error('Error checking subscription status:', err);
        res.status(500).json({ message: 'Internal server error' });
    }
};

module.exports = checkSubscriptionStatus;
