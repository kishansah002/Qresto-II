const con = require('../config/database');

class TableController {
    static async bulkCreateTables(req, res) {
        const email = req.user.email;
        const { tableCount } = req.body;

        const parsedCount = parseInt(tableCount, 10);
        if (!Number.isInteger(parsedCount) || parsedCount <= 0 || parsedCount > 500) {
            return res.status(400).json({ message: 'tableCount must be an integer between 1 and 500' });
        }

        let connection;
        try {
            connection = await con.promise().getConnection();
            await connection.beginTransaction();

            // Get restaurant_id from user email
            const [userResult] = await connection.query(
                'SELECT restaurant_id FROM users WHERE email = ?',
                [email]
            );

            if (userResult.length === 0) {
                await connection.rollback();
                return res.status(404).json({ message: 'User not found' });
            }

            const restaurantId = userResult[0].restaurant_id;

            // Get current table count
            const [existingTables] = await connection.query(
                'SELECT table_id, table_number FROM `tables` WHERE restaurant_id = ? ORDER BY table_number ASC',
                [restaurantId]
            );

            const currentCount = existingTables.length;

            if (parsedCount > currentCount) {
                // Add missing tables
                const tablesToAdd = parsedCount - currentCount;
                const values = Array.from({ length: tablesToAdd }, (_, index) => {
                    const tableNumber = currentCount + index + 1;
                    const tableCode = `T${restaurantId}-${tableNumber}`;
                    return [restaurantId, tableNumber, tableCode, 'idle'];
                });

                await connection.query(
                    'INSERT INTO `tables` (restaurant_id, table_number, table_code, status) VALUES ?',
                    [values]
                );
            } else if (parsedCount < currentCount) {
                // Delete extra tables (from the end)
                const tablesToDelete = currentCount - parsedCount;
                const tableIdsToDelete = existingTables.slice(-tablesToDelete).map(t => t.table_id);

                for (const tableId of tableIdsToDelete) {
                    await connection.query(
                        'DELETE FROM `tables` WHERE table_id = ?',
                        [tableId]
                    );
                }
            }
            // If parsedCount === currentCount, do nothing

            await connection.commit();
            res.json({ message: 'Tables updated successfully', count: parsedCount });
        } catch (error) {
            if (connection) {
                await connection.rollback();
            }
            console.error('Error updating tables:', error);
            res.status(500).json({ message: 'Internal server error' });
        } finally {
            if (connection) {
                connection.release();
            }
        }
    }

    static async getAllTables(req, res) {
        const email = req.user.email;

        try {
            // Get restaurant_id from user email
            const [userResult] = await con.promise().query(
                'SELECT restaurant_id FROM users WHERE email = ?',
                [email]
            );

            if (userResult.length === 0) {
                return res.status(404).json({ message: 'User not found' });
            }

            const restaurantId = userResult[0].restaurant_id;

            // Fetch all tables for this restaurant
            const [tables] = await con.promise().query(
                'SELECT table_id, restaurant_id, table_number, table_code, status FROM `tables` WHERE restaurant_id = ? ORDER BY table_number ASC',
                [restaurantId]
            );

            res.json({ tables, count: tables.length });
        } catch (error) {
            console.error('Error fetching tables:', error);
            res.status(500).json({ message: 'Internal server error' });
        }
    }

    static async validateTable(req, res) {
        const { restaurantId, tableCode } = req.params;

        try {
            const [results] = await con.promise().query(
                'SELECT table_number FROM `tables` WHERE restaurant_id = ? AND table_code = ?',
                [restaurantId, tableCode]
            );

            if (results.length > 0) {
                return res.json({ valid: true, tableNumber: results[0].table_number });
            } else {
                return res.status(404).json({ valid: false, message: 'Table not found' });
            }
        } catch (error) {
            console.error('Error validating table:', error);
            res.status(500).json({ valid: false, message: 'Internal server error' });
        }
    }

    static async occupyTable(req, res) {
        const { restaurantId, tableCode } = req.params;

        try {
            const [results] = await con.promise().query(
                'SELECT table_number, status FROM `tables` WHERE restaurant_id = ? AND table_code = ? LIMIT 1',
                [restaurantId, tableCode]
            );

            if (results.length === 0) {
                return res.status(404).json({ valid: false, message: 'Table not found' });
            }

            const table = results[0];

            if (table.status === 'occupied') {
                return res.status(409).json({ valid: false, occupied: true, message: 'Table is occupied' });
            }

            await con.promise().query(
                'UPDATE `tables` SET status = ? WHERE restaurant_id = ? AND table_code = ?',
                ['occupied', restaurantId, tableCode]
            );

            return res.json({ valid: true, occupied: false, tableNumber: table.table_number });
        } catch (error) {
            console.error('Error occupying table:', error);
            res.status(500).json({ valid: false, message: 'Internal server error' });
        }
    }
}

module.exports = TableController;
