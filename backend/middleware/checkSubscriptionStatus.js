const con = require('../connection');

const checkSubscriptionStatus = async (req, res, next) => {
    try {
        console.log('checkSubscriptionStatus middleware called');
        const email = req.user.email;

        // Fetch user details from the database
        const [userData] = await con.promise().query(
            'SELECT startdate, enddate, active_status FROM users WHERE email = ?',
            [email]
        );

        // If no user found
        if (userData.length === 0) {
            console.log('User not found');
            return res.status(404).json({ message: 'User not found' });
        }

        const today = new Date();
        const startdate = new Date(userData[0].startdate);
        const enddate = new Date(userData[0].enddate);

        // Calculate correct active status
        let calculatedStatus = (today >= startdate && today < enddate) ? 1 : 0;

        // Log current and calculated active status
        console.log(`Current active_status in DB: ${userData[0].active_status}, Calculated active_status: ${calculatedStatus}`);

        // Update the status if it differs from the database value
        if (calculatedStatus !== userData[0].active_status) {
            console.log(`Updating active status to ${calculatedStatus}`);
            try {
                await con.promise().query(
                    'UPDATE users SET active_status = ? WHERE email = ?',
                    [calculatedStatus, email]
                );
                console.log('Active status updated successfully');
            } catch (updateError) {
                console.error('Error updating active_status:', updateError);
            }
        }

        // If subscription expired, unpublish all categories regardless of active_status change
        if (calculatedStatus === 0) {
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

        // Fetch updated active_status and attach to req.user
        const [updatedUserData] = await con.promise().query(
            'SELECT active_status FROM users WHERE email = ?',
            [email]
        );
        if (updatedUserData.length > 0) {
            req.user.active_status = updatedUserData[0].active_status;
            console.log('Updated active_status attached to req.user:', req.user.active_status);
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
