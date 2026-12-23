
const pool = require("../db");

async function userProfileMiddleware(req, res, next) {

    try {
        const supabaseUserId = req.user.id;
        const email = req.user.email;
        const name =
            req.user.user_metadata?.full_name || email.split("@")[0];

        // Find an existing user profile
        const existingUser = await pool.query(
            "SELECT * FROM users WHERE supabase_user_id = $1",
            [supabaseUserId]
        );

        let user;

        if (existingUser.rows.length > 0) {

            user = existingUser.rows[0];

        } else {

            // Create a new user profile
            const result = await pool.query(
                `INSERT INTO users (name, email, supabase_user_id)
                 VALUES ($1, $2, $3)
                 RETURNING *`,
                [name, email, supabaseUserId]
            );

            user = result.rows[0];
        }

        // Attach Neon profile to request
        req.profile = user;

        next();

    } catch (error) {

        console.error("Profile error:", error.message);

        res.status(500).json({
            message: "Could not load user profile."
        });

    }
}

module.exports = userProfileMiddleware;
