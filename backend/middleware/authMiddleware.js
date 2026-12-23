
const { createClient } = require("@supabase/supabase-js");
require("dotenv").config();

// Connect the backend to Supabase
const supabase = createClient(
    process.env.SUPABASE_URL,
    process.env.SUPABASE_PUBLISHABLE_KEY
);

// Authentication middleware
async function authMiddleware(req, res, next) {

    try {
        // Read the token from the request header
        const authHeader = req.headers.authorization;

        if (!authHeader || !authHeader.startsWith("Bearer ")) {
            return res.status(401).json({
                message: "Access denied. Please log in."
            });
        }

        // Extract the token
        const token = authHeader.split(" ")[1];

        // Ask Supabase to verify the token
        const { data, error } = await supabase.auth.getUser(token);

        if (error || !data.user) {
            return res.status(401).json({
                message: "Invalid or expired login token."
            });
        }

        // Attach the verified user to the request
        req.user = data.user;

        // Continue to the requested API
        next();

    } catch (error) {
        console.error("Authentication error:", error.message);

        return res.status(500).json({
            message: "Authentication server error."
        });
    }
}

module.exports = authMiddleware;
