
import { useEffect, useState } from "react";
import { supabase } from "../lib/supabaseClient";

function Projects() {
        const styles = {
        primaryButton: {
            padding: "11px 18px",
            border: "none",
            borderRadius: "8px",
            background: "linear-gradient(110deg, #8B5CF6, #06B6D4)",
            color: "#FFFFFF",
            fontWeight: "600",
            cursor: "pointer"
        }
    };
    const [projects, setProjects] = useState([]);
    const [name, setName] = useState("");
    const [description, setDescription] = useState("");
    const [editingId, setEditingId] = useState(null);

    const [memberInputs, setMemberInputs] = useState({});
    const [membersByProject, setMembersByProject] = useState({});
    const [expandedProject, setExpandedProject] = useState(null);
    // Project task management
const [projectTasks, setProjectTasks] = useState([]);
const [taskTitle, setTaskTitle] = useState("");
const [taskDescription, setTaskDescription] = useState("");
const [taskAssignedTo, setTaskAssignedTo] = useState("");
const [taskPriority, setTaskPriority] = useState("Medium");
const [taskStatus, setTaskStatus] = useState("To Do");
const [taskDueDate, setTaskDueDate] = useState("");
const [taskSaving, setTaskSaving] = useState(false);
const [showTaskForm, setShowTaskForm] = useState(false);
// Edit project task states
const [editingTaskId, setEditingTaskId] = useState(null);
const [editTaskTitle, setEditTaskTitle] = useState("");
const [editTaskDescription, setEditTaskDescription] = useState("");
const [editTaskPriority, setEditTaskPriority] = useState("Medium");
const [editTaskStatus, setEditTaskStatus] = useState("To Do");

    const [loading, setLoading] = useState(false);
    const [saving, setSaving] = useState(false);
    const [error, setError] = useState("");
    const [message, setMessage] = useState("");

    // Get current user's access token
    async function getAccessToken() {
        const { data, error } = await supabase.auth.getSession();

        if (error || !data.session) {
            throw new Error("Please log in again.");
        }

        return data.session.access_token;
    }

    // Fetch projects
    async function fetchProjects() {
        try {
            setLoading(true);
            setError("");

            const token = await getAccessToken();

            const response = await fetch(
                "http://localhost:5000/api/projects",
                {
                    headers: {
                        Authorization: `Bearer ${token}`
                    }
                }
            );

            const result = await response.json();

            if (!response.ok) {
                throw new Error(result.message || "Failed to fetch projects.");
            }

            setProjects(
                Array.isArray(result)
                    ? result
                    : result.projects || []
            );

        } catch (error) {
            setError(error.message);
        } finally {
            setLoading(false);
        }
    }
    // Fetch tasks belonging to a selected project
async function fetchProjectTasks(projectId) {
    try {
        const token = await getAccessToken();

        const response = await fetch(
            "http://localhost:5000/api/tasks",
            {
                headers: {
                    Authorization: `Bearer ${token}`
                }
            }
        );

        const result = await response.json();

        if (!response.ok) {
            throw new Error(result.message || "Failed to fetch tasks.");
        }

        const allTasks = Array.isArray(result)
            ? result
            : result.tasks || [];

        const filteredTasks = allTasks.filter(
            task => Number(task.project_id) === Number(projectId)
        );

        setProjectTasks(filteredTasks);

    } catch (error) {
        setError(error.message);
    }
}
// Create a task inside the selected project
async function handleCreateProjectTask(projectId) {
    if (!taskTitle.trim()) {
        setError("Task title is required.");
        return;
    }
    // Load task details into edit fields
function startEditingTask(task) {
    setEditingTaskId(task.id);
    setEditTaskTitle(task.title || "");
    setEditTaskDescription(task.description || "");
    setEditTaskPriority(task.priority || "Medium");
    setEditTaskStatus(task.status || "To Do");

    setShowTaskForm(false);
    setError("");
    setMessage("");
}
    // Update an existing project task
async function handleUpdateProjectTask(taskId, projectId, updatedTask) {
    try {
        setTaskSaving(true);
        setError("");
        setMessage("");

        const token = await getAccessToken();

        const response = await fetch(
            `http://localhost:5000/api/tasks/${taskId}`,
            {
                method: "PUT",
                headers: {
                    "Content-Type": "application/json",
                    Authorization: `Bearer ${token}`
                },
                body: JSON.stringify(updatedTask)
            }
            
        );

        const result = await response.json();

        if (!response.ok) {
            throw new Error(result.message || "Failed to update task.");
        }

        setMessage("Task updated successfully!");
        await fetchProjectTasks(projectId);

    } catch (error) {
        setError(error.message);
    } finally {
        setTaskSaving(false);
    }
}
async function handleDeleteProjectTask(taskId, projectId) {
    const confirmed = window.confirm(
        "Are you sure you want to delete this task?"
    );

    if (!confirmed) return;

    try {
        setError("");
        setMessage("");

        const token = await getAccessToken();

        const response = await fetch(
            `http://localhost:5000/api/tasks/${taskId}`,
            {
                method: "DELETE",
                headers: {
                    Authorization: `Bearer ${token}`
                }
            }
        );

        const result = await response.json();

        if (!response.ok) {
            throw new Error(result.message || "Failed to delete task.");
        }

        setMessage("Task deleted successfully!");
        await fetchProjectTasks(projectId);

    } catch (error) {
        setError(error.message);
    }
}

    try {
        setTaskSaving(true);
        setError("");
        setMessage("");

        const token = await getAccessToken();

        const response = await fetch(
            "http://localhost:5000/api/tasks",
            {
                method: "POST",
                headers: {
                    "Content-Type": "application/json",
                    Authorization: `Bearer ${token}`
                },
                body: JSON.stringify({
                    title: taskTitle.trim(),
                    description: taskDescription.trim(),
                    project_id: projectId,
                    assigned_to: taskAssignedTo || null,
                    priority: taskPriority,
                    status: taskStatus,
                    due_date: taskDueDate || null
                })
            }
        );

        const result = await response.json();

        if (!response.ok) {
            throw new Error(result.message || "Failed to create task.");
        }

        setTaskTitle("");
        setTaskDescription("");
        setTaskAssignedTo("");
        setTaskPriority("Medium");
        setTaskStatus("To Do");
        setTaskDueDate("");

        setMessage("Task created successfully!");

        await fetchProjectTasks(projectId);

    } catch (error) {
        setError(error.message);
    } finally {
        setTaskSaving(false);
    }
}

    useEffect(() => {
        fetchProjects();
    }, []);

    // Create or update project
    async function handleSubmit(event) {
        event.preventDefault();

        if (!name.trim()) {
            setError("Project name is required.");
            return;
        }

        try {
            setSaving(true);
            setError("");
            setMessage("");

            const token = await getAccessToken();
            const isEditing = editingId !== null;

            const response = await fetch(
                isEditing
                    ? `http://localhost:5000/api/projects/${editingId}`
                    : "http://localhost:5000/api/projects",
                {
                    method: isEditing ? "PUT" : "POST",
                    headers: {
                        "Content-Type": "application/json",
                        Authorization: `Bearer ${token}`
                    },
                    body: JSON.stringify({
                        name: name.trim(),
                        description: description.trim()
                    })
                }
            );

            const result = await response.json();

            if (!response.ok) {
                throw new Error(result.message || "Project operation failed.");
            }

            setName("");
            setDescription("");
            setEditingId(null);

            setMessage(
                isEditing
                    ? "Project updated successfully!"
                    : "Project created successfully!"
            );

            await fetchProjects();

        } catch (error) {
            setError(error.message);
        } finally {
            setSaving(false);
        }
    }

    // Edit project
   function handleEdit(project) {
    setEditingId(project.id);
    setName(project.name);
    setDescription(project.description || "");

    setError("");
    setMessage("");

    setShowTaskForm(false);
    setTaskTitle("");
    setTaskDescription("");

    fetchProjectTasks(project.id);
    fetchMembers(project.id);
}

    // Cancel editing
    function cancelEdit() {
        setEditingId(null);
        setName("");
        setDescription("");
        setError("");
    }

    // Delete project
    async function handleDelete(projectId) {
        const confirmed = window.confirm(
            "Are you sure you want to delete this project?"
        );

        if (!confirmed) return;

        try {
            setError("");
            setMessage("");

            const token = await getAccessToken();

            const response = await fetch(
                `http://localhost:5000/api/projects/${projectId}`,
                {
                    method: "DELETE",
                    headers: {
                        Authorization: `Bearer ${token}`
                    }
                }
            );

            const result = await response.json();

            if (!response.ok) {
                throw new Error(result.message || "Failed to delete project.");
            }

            if (editingId === projectId) {
                cancelEdit();
            }

            setMessage("Project deleted successfully!");
            await fetchProjects();

        } catch (error) {
            setError(error.message);
        }
    }

    // Fetch members of a project
    async function fetchMembers(projectId) {
        try {
            setError("");

            const token = await getAccessToken();

            const response = await fetch(
                `http://localhost:5000/api/projects/${projectId}/members`,
                {
                    headers: {
                        Authorization: `Bearer ${token}`
                    }
                }
            );

            const result = await response.json();

            if (!response.ok) {
                throw new Error(result.message || "Failed to fetch members.");
            }

            setMembersByProject(previous => ({
                ...previous,
                [projectId]: result.members || []
            }));

        } catch (error) {
            setError(error.message);
        }
    }

    // Show or hide project members
    async function toggleMembers(projectId) {
        if (expandedProject === projectId) {
            setExpandedProject(null);
            return;
        }

        setExpandedProject(projectId);
        await fetchMembers(projectId);
    }

    // Add a registered user to a project
    async function handleAddMember(projectId) {
        const memberId = Number(memberInputs[projectId]);

        if (!Number.isInteger(memberId) || memberId <= 0) {
            setError("Enter a valid registered user ID.");
            return;
        }

        try {
            setError("");
            setMessage("");

            const token = await getAccessToken();

            const response = await fetch(
                `http://localhost:5000/api/projects/${projectId}/members`,
                {
                    method: "POST",
                    headers: {
                        "Content-Type": "application/json",
                        Authorization: `Bearer ${token}`
                    },
                    body: JSON.stringify({
                        user_id: memberId
                    })
                }
            );

            const result = await response.json();

            if (!response.ok) {
                throw new Error(result.message || "Failed to add member.");
            }

            setMemberInputs(previous => ({
                ...previous,
                [projectId]: ""
            }));

            setMessage("Project member added successfully!");

            await fetchMembers(projectId);

        } catch (error) {
            setError(error.message);
        }
    }

   return (
    <div style={{ marginTop: "10px" }}>

        {/* Page Header */}
        <div style={{ marginBottom: "30px" }}>
            <p style={{
                color: "#22D3EE",
                fontSize: "12px",
                fontWeight: "700",
                letterSpacing: "2px"
            }}>
                WORKSPACE MANAGEMENT
            </p>

            <h1 style={{ color: "#F8FAFC", fontSize: "30px" }}>
                My Projects
            </h1>

            <p style={{ color: "#94A3B8" }}>
                Create projects, organize your team and manage your work.
            </p>
        </div>

        {/* Create Project Form */}
        <form
            onSubmit={handleSubmit}
            style={{
                maxWidth: "600px",
                padding: "25px",
                background: "linear-gradient(145deg, #18213A, #11182B)",
                border: "1px solid rgba(139,92,246,0.3)",
                borderRadius: "16px",
                marginBottom: "35px",
                boxShadow: "0 8px 25px rgba(0,0,0,0.2)"
            }}
        >
            <h2 style={{ color: "#DDD6FE", marginTop: 0 }}>
                {editingId ? "✎ Edit Project" : "＋ Create New Project"}
            </h2>

            <label style={{ color: "#C4B5FD" }}>Project Name</label>

            <input
                type="text"
                placeholder="Enter project name"
                value={name}
                onChange={event => setName(event.target.value)}
                style={{
                    width: "100%",
                    padding: "12px",
                    marginTop: "8px",
                    marginBottom: "18px",
                    boxSizing: "border-box",
                    borderRadius: "8px"
                }}
            />

            <label style={{ color: "#C4B5FD" }}>Description</label>

            <textarea
                placeholder="Describe your project..."
                value={description}
                onChange={event => setDescription(event.target.value)}
                rows="3"
                style={{
                    width: "100%",
                    padding: "12px",
                    marginTop: "8px",
                    marginBottom: "18px",
                    boxSizing: "border-box",
                    borderRadius: "8px",
                    resize: "vertical"
                }}
            />

            <button
                type="submit"
                disabled={saving}
                style={styles.primaryButton}
            >
                {saving
                    ? "Please wait..."
                    : editingId
                        ? "Update Project"
                        : "Create Project"}
            </button>

            {editingId && (
                <button
                    type="button"
                    onClick={cancelEdit}
                    style={{
                        marginLeft: "10px",
                        padding: "11px 18px",
                        borderRadius: "8px",
                        cursor: "pointer"
                    }}
                >
                    Cancel
                </button>
            )}
        </form>
        {/* Project Tasks Workspace */}
{editingId && (
    <div style={{
        maxWidth: "900px",
        padding: "25px",
        marginBottom: "35px",
        background: "linear-gradient(145deg, #18213A, #11182B)",
        border: "1px solid rgba(6,182,212,0.3)",
        borderRadius: "16px"
    }}>

        <h2 style={{ color: "#22D3EE" }}>
            Project Tasks
        </h2>

        <p style={{ color: "#94A3B8" }}>
            Manage tasks for this project.
        </p>

        <button
            type="button"
            onClick={() => setShowTaskForm(!showTaskForm)}
            style={styles.primaryButton}
        >
            {showTaskForm ? "Close Task Form" : "+ Create Task"}
        </button>

        {showTaskForm && (
            <form
                onSubmit={(event) => {
                    event.preventDefault();
                    handleCreateProjectTask(editingId);
                }}
                style={{
                    marginTop: "20px",
                    padding: "20px",
                    background: "#0D1428",
                    borderRadius: "12px"
                }}
            >

                <label style={{ color: "#C4B5FD" }}>
                    Task Title
                </label>

                <input
                    type="text"
                    value={taskTitle}
                    onChange={event => setTaskTitle(event.target.value)}
                    placeholder="Enter task title"
                    required
                    style={{
                        width: "100%",
                        padding: "11px",
                        margin: "8px 0 16px",
                        boxSizing: "border-box",
                        borderRadius: "8px"
                    }}
                />

                <label style={{ color: "#C4B5FD" }}>
                    Description
                </label>

                <textarea
                    value={taskDescription}
                    onChange={event => setTaskDescription(event.target.value)}
                    placeholder="Enter task description"
                    rows="3"
                    style={{
                        width: "100%",
                        padding: "11px",
                        margin: "8px 0 16px",
                        boxSizing: "border-box",
                        borderRadius: "8px"
                    }}
                />

                <label style={{ color: "#C4B5FD" }}>
                    Assign To
                </label>

                <select
                    value={taskAssignedTo}
                    onChange={event => setTaskAssignedTo(event.target.value)}
                    style={{
                        width: "100%",
                        padding: "11px",
                        margin: "8px 0 16px",
                        borderRadius: "8px"
                    }}
                >
                    <option value="">Unassigned</option>

                    {(membersByProject[editingId] || []).map(member => (
                        <option
                            key={member.user_id}
                            value={member.user_id}
                        >
                            {member.name}
                        </option>
                    ))}
                </select>

                <label style={{ color: "#C4B5FD" }}>
                    Priority
                </label>

                <select
                    value={taskPriority}
                    onChange={event => setTaskPriority(event.target.value)}
                    style={{
                        width: "100%",
                        padding: "11px",
                        margin: "8px 0 16px",
                        borderRadius: "8px"
                    }}
                >
                    <option value="Low">Low</option>
                    <option value="Medium">Medium</option>
                    <option value="High">High</option>
                    <option value="Urgent">Urgent</option>
                </select>

                <label style={{ color: "#C4B5FD" }}>
                    Status
                </label>

                <select
                    value={taskStatus}
                    onChange={event => setTaskStatus(event.target.value)}
                    style={{
                        width: "100%",
                        padding: "11px",
                        margin: "8px 0 16px",
                        borderRadius: "8px"
                    }}
                >
                    <option value="To Do">To Do</option>
                    <option value="In Progress">In Progress</option>
                    <option value="Completed">Completed</option>
                </select>

                <label style={{ color: "#C4B5FD" }}>
                    Due Date
                </label>

                <input
                    type="date"
                    value={taskDueDate}
                    onChange={event => setTaskDueDate(event.target.value)}
                    style={{
                        width: "100%",
                        padding: "11px",
                        margin: "8px 0 18px",
                        boxSizing: "border-box",
                        borderRadius: "8px"
                    }}
                />

                <button
                    type="submit"
                    disabled={taskSaving}
                    style={styles.primaryButton}
                >
                    {taskSaving ? "Creating..." : "Save Task"}
                </button>

            </form>
        )}

        <h3 style={{ color: "#DDD6FE", marginTop: "28px" }}>
            Existing Tasks ({projectTasks.length})
        </h3>

        {projectTasks.length === 0 && (
            <p style={{ color: "#94A3B8" }}>
                No tasks in this project yet.
            </p>
        )}

        {projectTasks.map(task => (
            <div
                key={task.id}
                style={{
                    padding: "16px",
                    marginTop: "12px",
                    background: "#0D1428",
                    border: "1px solid #334155",
                    borderRadius: "10px"
                }}
            >
                <h3 style={{ color: "#F8FAFC" }}>
                    {task.title}
                </h3>
                {editingTaskId === task.id && (
    <div style={{
        marginTop: "15px",
        padding: "15px",
        background: "#18213A",
        borderRadius: "10px"
    }}>

        <h4 style={{ color: "#22D3EE" }}>
            Edit Task Details
        </h4>

        <input
            value={editTaskTitle}
            onChange={event => setEditTaskTitle(event.target.value)}
            placeholder="Task title"
            style={{
                width: "100%",
                padding: "10px",
                marginBottom: "12px",
                boxSizing: "border-box"
            }}
        />

        <textarea
            value={editTaskDescription}
            onChange={event => setEditTaskDescription(event.target.value)}
            placeholder="Task description"
            rows="3"
            style={{
                width: "100%",
                padding: "10px",
                marginBottom: "12px",
                boxSizing: "border-box"
            }}
        />

        <label style={{ color: "#C4B5FD" }}>Priority</label>

        <select
            value={editTaskPriority}
            onChange={event => setEditTaskPriority(event.target.value)}
            style={{
                width: "100%",
                padding: "10px",
                margin: "8px 0 12px"
            }}
        >
            <option value="Low">Low</option>
            <option value="Medium">Medium</option>
            <option value="High">High</option>
            <option value="Urgent">Urgent</option>
        </select>

        <label style={{ color: "#C4B5FD" }}>Status</label>

        <select
            value={editTaskStatus}
            onChange={event => setEditTaskStatus(event.target.value)}
            style={{
                width: "100%",
                padding: "10px",
                margin: "8px 0 12px"
            }}
        >
            <option value="To Do">To Do</option>
            <option value="In Progress">In Progress</option>
            <option value="Completed">Completed</option>
        </select>

        <button
            type="button"
            disabled={taskSaving}
            onClick={async () => {
                if (!editTaskTitle.trim()) {
                    setError("Task title is required.");
                    return;
                }

                await handleUpdateProjectTask(
                    task.id,
                    editingId,
                    {
                        title: editTaskTitle.trim(),
                        description: editTaskDescription.trim(),
                        priority: editTaskPriority,
                        status: editTaskStatus
                    }
                );

                setEditingTaskId(null);
            }}
            style={styles.primaryButton}
        >
            {taskSaving ? "Updating..." : "Save Changes"}
        </button>

        <button
            type="button"
            onClick={() => setEditingTaskId(null)}
            style={{
                marginLeft: "10px",
                padding: "11px 18px",
                borderRadius: "8px",
                cursor: "pointer"
            }}
        >
            Cancel
        </button>

    </div>
)}

                <p style={{ color: "#94A3B8" }}>
                    {task.description || "No description"}
                </p>

                <p style={{ color: "#C4B5FD", fontSize: "13px" }}>
                    Assigned to: {task.assigned_user || "Unassigned"}
                </p>

                <p style={{ color: "#22D3EE", fontSize: "13px" }}>
                    Priority: {task.priority} | Status: {task.status}
                </p>

                <p style={{ color: "#94A3B8", fontSize: "13px" }}>
                    Due date: {task.due_date
                        ? String(task.due_date).substring(0, 10)
                        : "Not set"}
                </p>
                <div style={{
    display: "flex",
    gap: "10px",
    marginTop: "12px"
}}>
    <button
        type="button"
        onClick={() => startEditingTask(task)}
        style={styles.primaryButton}
    >
        Edit Task
    </button>

    <button
        type="button"
        onClick={() => handleDeleteProjectTask(task.id, editingId)}
        style={{
            ...styles.primaryButton,
            background: "linear-gradient(110deg, #BE123C, #E11D48)"
        }}
    >
        Delete Task
    </button>
</div>
            </div>
        ))}

    </div>
)}

        {/* Messages */}
        {error && (
            <p style={{ color: "#F87171" }}>{error}</p>
        )}

        {message && (
            <p style={{ color: "#34D399" }}>{message}</p>
        )}

        {/* Projects List */}
        <h2 style={{ color: "#F8FAFC", marginBottom: "20px" }}>
            Your Projects
        </h2>

        {loading && <p style={{ color: "#A78BFA" }}>Loading projects...</p>}

        {!loading && projects.length === 0 && (
            <p style={{ color: "#94A3B8" }}>
                No projects found. Create your first project!
            </p>
        )}

        <div style={{
            display: "grid",
            gridTemplateColumns: "repeat(auto-fit, minmax(260px, 1fr))",
            gap: "20px"
        }}>

            {projects.map(project => (
                <div
                    key={project.id}
                    style={{
                        background: "linear-gradient(145deg, #18213A, #11182B)",
                        border: "1px solid rgba(139,92,246,0.25)",
                        borderRadius: "16px",
                        padding: "22px",
                        boxShadow: "0 8px 25px rgba(0,0,0,0.2)"
                    }}
                >
                    <p style={{
                        color: "#22D3EE",
                        fontSize: "11px",
                        letterSpacing: "1px",
                        fontWeight: "bold"
                    }}>
                        PROJECT #{project.id}
                    </p>

                    <h2 style={{
                        color: "#F8FAFC",
                        fontSize: "20px"
                    }}>
                        {project.name}
                    </h2>

                    <p style={{
                        color: "#94A3B8",
                        lineHeight: "1.6",
                        minHeight: "45px"
                    }}>
                        {project.description || "No description provided."}
                    </p>

                    <div style={{
                        display: "flex",
                        flexWrap: "wrap",
                        gap: "8px",
                        marginTop: "18px"
                    }}>
                        <button
                            onClick={() => handleEdit(project)}
                            style={styles.primaryButton}
                        >
                            Edit
                        </button>

                        <button
                            onClick={() => handleDelete(project.id)}
                            style={{
                                ...styles.primaryButton,
                                background: "linear-gradient(110deg, #BE123C, #E11D48)"
                            }}
                        >
                            Delete
                        </button>

                        <button
                            onClick={() => toggleMembers(project.id)}
                            style={{
                                ...styles.primaryButton,
                                background: "linear-gradient(110deg, #0E7490, #0891B2)"
                            }}
                        >
                            {expandedProject === project.id
                                ? "Hide Members"
                                : "Members"}
                        </button>
                    </div>

                    {/* Project Members */}
                    {expandedProject === project.id && (
                        <div style={{
                            marginTop: "20px",
                            padding: "16px",
                            background: "#0D1428",
                            border: "1px solid #334155",
                            borderRadius: "12px"
                        }}>
                            <h3 style={{ color: "#C4B5FD" }}>
                                Project Members
                            </h3>

                            {(membersByProject[project.id] || []).map(member => (
                                <p key={member.user_id} style={{
                                    color: "#CBD5E1",
                                    fontSize: "13px"
                                }}>
                                    {member.name} — {member.email}
                                    {" "} (ID: {member.user_id})
                                </p>
                            ))}

                            {(membersByProject[project.id] || []).length === 0 && (
                                <p style={{ color: "#94A3B8" }}>
                                    No members found.
                                </p>
                            )}

                            <hr style={{ borderColor: "#334155" }} />

                            <h3 style={{ color: "#C4B5FD" }}>
                                Add Member
                            </h3>

                            <input
                                type="number"
                                min="1"
                                placeholder="Enter registered User ID"
                                value={memberInputs[project.id] || ""}
                                onChange={event =>
                                    setMemberInputs(previous => ({
                                        ...previous,
                                        [project.id]: event.target.value
                                    }))
                                }
                                style={{
                                    width: "100%",
                                    padding: "10px",
                                    boxSizing: "border-box",
                                    marginBottom: "12px",
                                    borderRadius: "8px"
                                }}
                            />

                            <button
                                onClick={() => handleAddMember(project.id)}
                                style={styles.primaryButton}
                            >
                                + Add Member
                            </button>
                        </div>
                    )}
                </div>
            ))}

        </div>
       </div>
);
}

export default Projects;