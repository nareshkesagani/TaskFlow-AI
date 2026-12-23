require("dotenv").config();

const express = require("express");
const cors = require("cors");
const pool = require("./db");
const Groq = require("groq-sdk");

const authMiddleware = require("./middleware/authMiddleware");
const userProfileMiddleware = require("./middleware/userProfileMiddleware");
const app = express();
const groq = new Groq({
    apiKey: process.env.GROQ_API_KEY
});

app.use(cors({
    origin: "http://localhost:5173",
    methods: ["GET", "POST", "PUT", "DELETE"],
    allowedHeaders: ["Content-Type", "Authorization"]
}));

app.use(express.json());

const PORT = process.env.PORT || 5000;


// =====================================
// 1. HOME API
// =====================================

app.get("/", (req, res) => {
    res.send("AI Task Management System Backend is Running!");
});

// =====================================
// 2. DATABASE TEST API
// =====================================

app.get("/db-test", async (req, res) => {
    try {
        await pool.query("SELECT NOW()");
        res.send("Database connected successfully!");
    } catch (error) {
        console.error(error.message);
        res.status(500).send("Database connection failed");
    }
});

// =====================================
// 3. GET TASKS - PROTECTED
// =====================================

app.get(
    "/api/tasks",
    authMiddleware,
    userProfileMiddleware,
    async (req, res) => {
        try {
            const result = await pool.query(
                `SELECT
                    tasks.id,
                    tasks.title,
                    tasks.description,
                    tasks.project_id,
                    tasks.assigned_to,
                    projects.name AS project_name,
                    users.name AS assigned_user,
                    tasks.priority,
                    tasks.status,
                    tasks.due_date
                 FROM tasks
                 JOIN projects
                    ON tasks.project_id = projects.id
                 JOIN project_members
                    ON projects.id = project_members.project_id
                 LEFT JOIN users
                    ON tasks.assigned_to = users.id
                 WHERE project_members.user_id = $1
                 ORDER BY tasks.id`,
                [req.profile.id]
            );

            res.json(result.rows);

        } catch (error) {
            console.error("Fetch tasks error:", error.message);
            res.status(500).json({
                message: "Failed to fetch tasks"
            });
        }
    }
);

// =====================================
// 4. GET PROJECTS - PROTECTED
// =====================================

app.get(
    "/api/projects",
    authMiddleware,
    userProfileMiddleware,
    async (req, res) => {
        try {
            const result = await pool.query(
                `SELECT
                    projects.id,
                    projects.name,
                    projects.description,
                    projects.created_by,
                    users.name AS creator_name,
                    projects.created_at
                 FROM projects
                 JOIN project_members
                    ON projects.id = project_members.project_id
                 LEFT JOIN users
                    ON projects.created_by = users.id
                 WHERE project_members.user_id = $1
                 ORDER BY projects.id`,
                [req.profile.id]
            );

            res.json(result.rows);

        } catch (error) {
            console.error("Fetch projects error:", error.message);
            res.status(500).json({
                message: "Failed to fetch projects"
            });
        }
    }
);

// =====================================
// 5. CREATE PROJECT - PROTECTED
// =====================================

app.post(
    "/api/projects",
    authMiddleware,
    userProfileMiddleware,
    async (req, res) => {
        let client;

        try {
            const { name, description } = req.body;

            if (!name || !name.trim()) {
                return res.status(400).json({
                    message: "Project name is required"
                });
            }

            const userId = req.profile.id;

            client = await pool.connect();

            await client.query("BEGIN");

            const projectResult = await client.query(
                `INSERT INTO projects
                    (name, description, created_by)
                 VALUES ($1, $2, $3)
                 RETURNING *`,
                [name.trim(), description || null, userId]
            );

            const project = projectResult.rows[0];

            await client.query(
                `INSERT INTO project_members
                    (project_id, user_id)
                 VALUES ($1, $2)`,
                [project.id, userId]
            );

            await client.query("COMMIT");

            res.status(201).json({
                message: "Project created successfully",
                project
            });

        } catch (error) {
            if (client) {
                await client.query("ROLLBACK");
            }

            console.error("Create project error:", error.message);

            res.status(500).json({
                message: "Failed to create project"
            });

        } finally {
            if (client) {
                client.release();
            }
        }
    }
);

// =====================================
// 6. ADD PROJECT MEMBER - OWNER ONLY
// =====================================

app.post(
    "/api/projects/:id/members",
    authMiddleware,
    userProfileMiddleware,
    async (req, res) => {
        try {
            const projectId = Number(req.params.id);
            const memberId = Number(req.body.user_id);
            const ownerId = req.profile.id;

            if (
                !Number.isInteger(projectId) ||
                projectId <= 0 ||
                !Number.isInteger(memberId) ||
                memberId <= 0
            ) {
                return res.status(400).json({
                    message: "Valid project ID and user ID are required"
                });
            }

            const projectCheck = await pool.query(
                `SELECT id
                 FROM projects
                 WHERE id = $1 AND created_by = $2`,
                [projectId, ownerId]
            );

            if (projectCheck.rows.length === 0) {
                return res.status(404).json({
                    message: "Project not found or you are not the owner"
                });
            }

            const userCheck = await pool.query(
                `SELECT id, name, email
                 FROM users
                 WHERE id = $1
                   AND supabase_user_id IS NOT NULL`,
                [memberId]
            );

            if (userCheck.rows.length === 0) {
                return res.status(404).json({
                    message: "Registered user not found"
                });
            }

            const result = await pool.query(
                `INSERT INTO project_members
                    (project_id, user_id)
                 VALUES ($1, $2)
                 ON CONFLICT (project_id, user_id) DO NOTHING
                 RETURNING *`,
                [projectId, memberId]
            );

            if (result.rows.length === 0) {
                return res.status(409).json({
                    message: "User is already a member of this project"
                });
            }

            res.status(201).json({
                message: "Project member added successfully",
                member: {
                    ...result.rows[0],
                    name: userCheck.rows[0].name,
                    email: userCheck.rows[0].email
                }
            });

        } catch (error) {
            console.error("Add project member error:", error.message);

            res.status(500).json({
                message: "Failed to add project member"
            });
        }
    }
);

// =====================================
// 7. GET PROJECT MEMBERS - MEMBER ONLY
// =====================================

app.get(
    "/api/projects/:id/members",
    authMiddleware,
    userProfileMiddleware,
    async (req, res) => {
        try {
            const projectId = Number(req.params.id);
            const userId = req.profile.id;

            if (!Number.isInteger(projectId) || projectId <= 0) {
                return res.status(400).json({
                    message: "Valid project ID is required"
                });
            }

            const membershipCheck = await pool.query(
                `SELECT id
                 FROM project_members
                 WHERE project_id = $1 AND user_id = $2`,
                [projectId, userId]
            );

            if (membershipCheck.rows.length === 0) {
                return res.status(403).json({
                    message: "You are not a member of this project"
                });
            }

            const result = await pool.query(
                `SELECT
                    users.id AS user_id,
                    users.name,
                    users.email,
                    project_members.joined_at
                 FROM project_members
                 JOIN users
                    ON project_members.user_id = users.id
                 WHERE project_members.project_id = $1
                 ORDER BY project_members.joined_at`,
                [projectId]
            );

            res.json({
                message: "Project members fetched successfully",
                members: result.rows
            });

        } catch (error) {
            console.error("Get project members error:", error.message);

            res.status(500).json({
                message: "Failed to fetch project members"
            });
        }
    }
);

// =====================================
// 8. UPDATE PROJECT - OWNER ONLY
// =====================================

app.put(
    "/api/projects/:id",
    authMiddleware,
    userProfileMiddleware,
    async (req, res) => {
        try {
            const { id } = req.params;
            const { name, description } = req.body;
            const userId = req.profile.id;

            if (!name || !name.trim() || description === undefined) {
                return res.status(400).json({
                    message: "Project name and description are required"
                });
            }

            const result = await pool.query(
                `UPDATE projects
                 SET name = $1, description = $2
                 WHERE id = $3 AND created_by = $4
                 RETURNING *`,
                [name.trim(), description, id, userId]
            );

            if (result.rows.length === 0) {
                return res.status(404).json({
                    message: "Project not found or you are not the owner"
                });
            }

            res.json({
                message: "Project updated successfully",
                project: result.rows[0]
            });

        } catch (error) {
            console.error("Update project error:", error.message);

            res.status(500).json({
                message: "Failed to update project"
            });
        }
    }
);

// =====================================
// 9. DELETE PROJECT - OWNER ONLY
// =====================================

app.delete(
    "/api/projects/:id",
    authMiddleware,
    userProfileMiddleware,
    async (req, res) => {
        try {
            const { id } = req.params;
            const userId = req.profile.id;

            const result = await pool.query(
                `DELETE FROM projects
                 WHERE id = $1 AND created_by = $2
                 RETURNING *`,
                [id, userId]
            );

            if (result.rows.length === 0) {
                return res.status(404).json({
                    message: "Project not found or you are not the owner"
                });
            }

            res.json({
                message: "Project deleted successfully",
                project: result.rows[0]
            });

        } catch (error) {
            console.error("Delete project error:", error.message);

            res.status(500).json({
                message: "Failed to delete project"
            });
        }
    }
);

// =====================================
// 10. CREATE TASK - PROJECT MEMBER ONLY
// =====================================

app.post(
    "/api/tasks",
    authMiddleware,
    userProfileMiddleware,
    async (req, res) => {
        try {
            const {
                title,
                description,
                project_id,
                assigned_to,
                priority,
                status,
                due_date
            } = req.body;

            const userId = req.profile.id;

            if (!title || !project_id) {
                return res.status(400).json({
                    message: "Task title and project ID are required"
                });
            }

            const membership = await pool.query(
                `SELECT id
                 FROM project_members
                 WHERE project_id = $1 AND user_id = $2`,
                [project_id, userId]
            );

            if (membership.rows.length === 0) {
                return res.status(403).json({
                    message: "You are not a member of this project"
                });
            }

            if (assigned_to) {
                const assigneeMembership = await pool.query(
                    `SELECT id
                     FROM project_members
                     WHERE project_id = $1 AND user_id = $2`,
                    [project_id, assigned_to]
                );

                if (assigneeMembership.rows.length === 0) {
                    return res.status(400).json({
                        message: "Assignee must be a member of this project"
                    });
                }
            }

            const result = await pool.query(
                `INSERT INTO tasks
                    (title, description, project_id, assigned_to,
                     priority, status, due_date)
                 VALUES ($1, $2, $3, $4, $5, $6, $7)
                 RETURNING *`,
                [
                    title,
                    description || null,
                    project_id,
                    assigned_to || null,
                    priority || "Medium",
                    status || "To Do",
                    due_date || null
                ]
            );

            res.status(201).json({
                message: "Task created successfully",
                task: result.rows[0]
            });

        } catch (error) {
            console.error("Create task error:", error.message);

            res.status(500).json({
                message: "Failed to create task"
            });
        }
    }
);

// =====================================
// 11. UPDATE TASK - PROJECT MEMBER ONLY
// =====================================

app.put(
    "/api/tasks/:id",
    authMiddleware,
    userProfileMiddleware,
    async (req, res) => {
        try {
            const { id } = req.params;

            const {
                title,
                description,
                project_id,
                assigned_to,
                priority,
                status,
                due_date
            } = req.body;

            const userId = req.profile.id;

            if (!title || !project_id || !priority || !status) {
                return res.status(400).json({
                    message: "Title, project ID, priority, and status are required"
                });
            }

            const taskCheck = await pool.query(
                `SELECT tasks.id
                 FROM tasks
                 JOIN project_members
                    ON tasks.project_id = project_members.project_id
                 WHERE tasks.id = $1
                   AND project_members.user_id = $2`,
                [id, userId]
            );

            if (taskCheck.rows.length === 0) {
                return res.status(404).json({
                    message: "Task not found or you do not have access"
                });
            }

            const projectCheck = await pool.query(
                `SELECT id
                 FROM project_members
                 WHERE project_id = $1 AND user_id = $2`,
                [project_id, userId]
            );

            if (projectCheck.rows.length === 0) {
                return res.status(403).json({
                    message: "You are not a member of the destination project"
                });
            }

            if (assigned_to) {
                const assigneeCheck = await pool.query(
                    `SELECT id
                     FROM project_members
                     WHERE project_id = $1 AND user_id = $2`,
                    [project_id, assigned_to]
                );

                if (assigneeCheck.rows.length === 0) {
                    return res.status(400).json({
                        message: "Assignee must be a member of this project"
                    });
                }
            }

            const result = await pool.query(
                `UPDATE tasks
                 SET title = $1,
                     description = $2,
                     project_id = $3,
                     assigned_to = $4,
                     priority = $5,
                     status = $6,
                     due_date = $7
                 WHERE id = $8
                 RETURNING *`,
                [
                    title,
                    description || null,
                    project_id,
                    assigned_to || null,
                    priority,
                    status,
                    due_date || null,
                    id
                ]
            );

            res.json({
                message: "Task updated successfully",
                task: result.rows[0]
            });

        } catch (error) {
            console.error("Update task error:", error.message);

            res.status(500).json({
                message: "Failed to update task"
            });
        }
    }
);

// =====================================
// 12. DELETE TASK - PROJECT MEMBER ONLY
// =====================================

app.delete(
    "/api/tasks/:id",
    authMiddleware,
    userProfileMiddleware,
    async (req, res) => {
        try {
            const { id } = req.params;
            const userId = req.profile.id;

            const result = await pool.query(
                `DELETE FROM tasks
                 WHERE id = $1
                   AND project_id IN (
                       SELECT project_id
                       FROM project_members
                       WHERE user_id = $2
                   )
                 RETURNING *`,
                [id, userId]
            );

            if (result.rows.length === 0) {
                return res.status(404).json({
                    message: "Task not found or you do not have access"
                });
            }

            res.json({
                message: "Task deleted successfully",
                task: result.rows[0]
            });

        } catch (error) {
            console.error("Delete task error:", error.message);

            res.status(500).json({
                message: "Failed to delete task"
            });
        }
    }
);

// =====================================
// 13. DASHBOARD STATISTICS - PROTECTED
// =====================================

app.get(
    "/api/dashboard/stats",
    authMiddleware,
    userProfileMiddleware,
    async (req, res) => {
        try {
            const userId = req.profile.id;

            const result = await pool.query(
                `SELECT
                    COUNT(DISTINCT tasks.id)::INTEGER AS total_tasks,

                    COUNT(DISTINCT tasks.id)
                        FILTER (WHERE tasks.status = 'Completed')::INTEGER
                        AS completed_tasks,

                    COUNT(DISTINCT tasks.id)
                        FILTER (WHERE tasks.status = 'In Progress')::INTEGER
                        AS in_progress_tasks,

                    COUNT(DISTINCT tasks.id)
                        FILTER (
                            WHERE tasks.due_date < CURRENT_DATE
                              AND tasks.status != 'Completed'
                        )::INTEGER AS overdue_tasks,

                    COUNT(DISTINCT projects.id)::INTEGER AS total_projects

                 FROM project_members

                 JOIN projects
                    ON project_members.project_id = projects.id

                 LEFT JOIN tasks
                    ON projects.id = tasks.project_id

                 WHERE project_members.user_id = $1`,
                [userId]
            );

            res.json({
                message: "Dashboard statistics fetched successfully",
                stats: result.rows[0]
            });

        } catch (error) {
            console.error("Dashboard statistics error:", error.message);

            res.status(500).json({
                message: "Failed to fetch dashboard statistics"
            });
        }
    }
);

// =====================================
// 14. PROTECTED AUTHENTICATION TEST
// =====================================

app.get("/api/protected-test", authMiddleware, (req, res) => {
    res.json({
        message: "Authentication successful!",
        user: {
            id: req.user.id,
            email: req.user.email
        }
    });
});

// =====================================
// 15. PROTECTED USER PROFILE TEST
// =====================================

app.get(
    "/api/profile-test",
    authMiddleware,
    userProfileMiddleware,
    (req, res) => {
        res.json({
            message: "User profile connected successfully!",
            profile: {
                id: req.profile.id,
                name: req.profile.name,
                email: req.profile.email,
                supabase_user_id: req.profile.supabase_user_id
            }
        });
    }
);
// =====================================
// 16. AI SUBTASK GENERATOR
// =====================================

app.post(
    "/api/ai/generate-subtasks",
    authMiddleware,
    userProfileMiddleware,
    async (req, res) => {
        try {
            const { taskId } = req.body;

            if (!taskId) {
                return res.status(400).json({
                    message: "Task ID is required"
                });
            }

            const taskResult = await pool.query(
                `SELECT tasks.title, tasks.description
                 FROM tasks
                 INNER JOIN project_members
                 ON tasks.project_id = project_members.project_id
                 WHERE tasks.id = $1
                 AND project_members.user_id = $2`,
                [taskId, req.profile.id]
            );

            if (taskResult.rows.length === 0) {
                return res.status(404).json({
                    message: "Task not found or access denied"
                });
            }

            const task = taskResult.rows[0];

            const completion = await groq.chat.completions.create({
               model: "openai/gpt-oss-120b",
                messages: [
                    {
                        role: "system",
                        content: "You are a project management assistant. Suggest 5 practical subtasks. Return only a JSON array of strings."
                    },
                    {
                        role: "user",
                        content: `Task: ${task.title}\nDescription: ${task.description || "No description"}`
                    }
                ],
                temperature: 0.7
            });

            const content = completion.choices[0].message.content;

            const subtasks = JSON.parse(
                content.replace(/```json|```/g, "").trim()
            );

            res.json({
                message: "AI subtasks generated successfully",
                subtasks
            });

        } catch (error) {
            console.error("AI subtask error:", error.message);

            res.status(500).json({
                message: "Failed to generate subtasks"
            });
        }
    }
);
// =====================================
// 17. AI PROJECT SUMMARY
// =====================================

app.post(
    "/api/ai/project-summary",
    authMiddleware,
    userProfileMiddleware,
    async (req, res) => {
        try {
            const { projectId } = req.body;

            if (!projectId) {
                return res.status(400).json({
                    message: "Project ID is required"
                });
            }

            // Check project membership
            const projectResult = await pool.query(
                `SELECT projects.id, projects.name
                 FROM projects
                 INNER JOIN project_members
                 ON projects.id = project_members.project_id
                 WHERE projects.id = $1
                 AND project_members.user_id = $2`,
                [projectId, req.profile.id]
            );

            if (projectResult.rows.length === 0) {
                return res.status(404).json({
                    message: "Project not found or access denied"
                });
            }

            const project = projectResult.rows[0];

            // Fetch actual project tasks
            const taskResult = await pool.query(
                `SELECT title, description, status, priority, due_date
                 FROM tasks
                 WHERE project_id = $1
                 ORDER BY created_at DESC`,
                [projectId]
            );

            const tasks = taskResult.rows;

            const completion = await groq.chat.completions.create({
             model: "openai/gpt-oss-120b",
                messages: [
                    {
                        role: "system",
                     content: `You are a professional AI project management assistant.

Create a well-structured project report using only the supplied project and task data.

Follow this exact structure:

1. PROJECT OVERVIEW
Write a short introduction about the project.

2. TASK STATISTICS
Mention total tasks, completed tasks, in-progress tasks, and pending tasks.

3. COMPLETED WORK
List completed tasks using bullet points.

4. ONGOING WORK
List tasks currently in progress using bullet points.

5. PENDING WORK
List tasks that have not started using bullet points.

6. RECOMMENDED NEXT ACTIONS
Provide 3 practical recommendations.

Use clear headings, short paragraphs, and bullet points.
Keep the report professional and easy to read.
Do not invent data or information.
If a category has no tasks, clearly mention "No tasks available".`
                    },
                    {
                        role: "user",
                        content: `Project Name: ${project.name}

                        Project Tasks:
                        ${JSON.stringify(tasks, null, 2)}

                        Provide a clear and useful project summary.`
                    }
                ],
                temperature: 0.5
            });

            const summary = completion.choices[0].message.content;

            res.json({
                message: "Project summary generated successfully",
                projectName: project.name,
                totalTasks: tasks.length,
                summary
            });

        } catch (error) {
            console.error("AI project summary error:", error.message);

            res.status(500).json({
                message: "Failed to generate project summary"
            });
        }
    }
);

// =====================================
// 16. START SERVER
// =====================================

app.listen(PORT, () => {
    console.log(`Server running on http://localhost:${PORT}`);
});
