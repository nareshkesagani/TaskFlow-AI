
import { useEffect, useState } from "react";
import { supabase } from "../lib/supabaseClient";

function Tasks() {
    const [projects, setProjects] = useState([]);
    const [tasks, setTasks] = useState([]);
    const [members, setMembers] = useState([]);

    const [projectId, setProjectId] = useState("");
    const [title, setTitle] = useState("");
    const [description, setDescription] = useState("");
    const [assignedTo, setAssignedTo] = useState("");
    const [priority, setPriority] = useState("Medium");
    const [dueDate, setDueDate] = useState("");
    const [status, setStatus] = useState("To Do");

    const [editingId, setEditingId] = useState(null);
    const [loading, setLoading] = useState(false);
    const [saving, setSaving] = useState(false);
    const [error, setError] = useState("");
    const [message, setMessage] = useState("");
    const [activeSection, setActiveSection] = useState("");

    // Get Supabase access token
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

            const projectList = Array.isArray(result)
                ? result
                : result.projects || [];

            setProjects(projectList);

            if (projectList.length > 0) {
                setProjectId(String(projectList[0].id));
            }

        } catch (error) {
            setError(error.message);
        }
    }

    // Fetch all tasks
    async function fetchTasks() {
        try {
            setLoading(true);
            setError("");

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

            setTasks(Array.isArray(result) ? result : result.tasks || []);

        } catch (error) {
            setError(error.message);
        } finally {
            setLoading(false);
        }
    }

    // Fetch members for selected project
    async function fetchMembers(selectedProjectId) {
        if (!selectedProjectId) {
            setMembers([]);
            return;
        }

        try {
            const token = await getAccessToken();

            const response = await fetch(
                `http://localhost:5000/api/projects/${selectedProjectId}/members`,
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

            setMembers(result.members || []);

        } catch (error) {
            setError(error.message);
        }
    }

    useEffect(() => {
        fetchProjects();
        fetchTasks();
    }, []);

    useEffect(() => {
        fetchMembers(projectId);
    }, [projectId]);

    // Reset form
    function resetForm() {
        setTitle("");
        setDescription("");
        setAssignedTo("");
        setPriority("Medium");
        setDueDate("");
        setStatus("To Do");
        setEditingId(null);
    }

    // Create or update task
    async function handleSubmit(event) {
        event.preventDefault();

        if (!title.trim() || !projectId) {
            setError("Please enter a task title and select a project.");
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
                    ? `http://localhost:5000/api/tasks/${editingId}`
                    : "http://localhost:5000/api/tasks",
                {
                    method: isEditing ? "PUT" : "POST",
                    headers: {
                        "Content-Type": "application/json",
                        Authorization: `Bearer ${token}`
                    },
                    body: JSON.stringify({
                        title: title.trim(),
                        description: description.trim(),
                        project_id: Number(projectId),
                        assigned_to: assignedTo
                            ? Number(assignedTo)
                            : null,
                        priority,
                        due_date: dueDate || null,
                        status
                    })
                }
            );

            const result = await response.json();

            if (!response.ok) {
                throw new Error(result.message || "Task operation failed.");
            }

            resetForm();

            setMessage(
                isEditing
                    ? "Task updated successfully!"
                    : "Task created successfully!"
            );

            await fetchTasks();

        } catch (error) {
            setError(error.message);
        } finally {
            setSaving(false);
        }
    }

    // Edit task
    async function handleEdit(task) {
        setEditingId(task.id);
        setTitle(task.title);
        setDescription(task.description || "");
        setProjectId(String(task.project_id));
        setAssignedTo(task.assigned_to ? String(task.assigned_to) : "");
        setPriority(task.priority || "Medium");
        setDueDate(
            task.due_date
                ? String(task.due_date).substring(0, 10)
                : ""
        );
        setStatus(task.status || "To Do");
        setError("");
        setMessage("");

        await fetchMembers(task.project_id);
    }

    // Delete task
    async function handleDelete(taskId) {
        if (!window.confirm("Are you sure you want to delete this task?")) {
            return;
        }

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

            if (editingId === taskId) {
                resetForm();
            }

            setMessage("Task deleted successfully!");
            await fetchTasks();

        } catch (error) {
            setError(error.message);
        }
    }

    // Update task status directly
    async function handleStatusChange(task, newStatus) {
        try {
            setError("");

            const token = await getAccessToken();

            const response = await fetch(
                `http://localhost:5000/api/tasks/${task.id}`,
                {
                    method: "PUT",
                    headers: {
                        "Content-Type": "application/json",
                        Authorization: `Bearer ${token}`
                    },
                    body: JSON.stringify({
                        title: task.title,
                        description: task.description || "",
                        project_id: task.project_id,
                        assigned_to: task.assigned_to || null,
                        priority: task.priority,
                        due_date: task.due_date
                            ? String(task.due_date).substring(0, 10)
                            : null,
                        status: newStatus
                    })
                }
            );

            const result = await response.json();

            if (!response.ok) {
                throw new Error(result.message || "Failed to update status.");
            }

            setMessage("Task status updated!");
            await fetchTasks();

        } catch (error) {
            setError(error.message);
        }
    }

    // Filter tasks by selected project
    const filteredTasks = tasks.filter(
        task => String(task.project_id) === String(projectId)
    );

    const groupedTasks = {
        "To Do": filteredTasks.filter(task => task.status === "To Do"),
        "In Progress": filteredTasks.filter(task => task.status === "In Progress"),
        "Completed": filteredTasks.filter(task => task.status === "Completed")
    };

    return (
      <div style={{ marginTop: "40px" }}>

    <h2>My Tasks</h2>

    {!activeSection && (
        <div style={{
            display: "grid",
            gridTemplateColumns: "repeat(2, minmax(0, 250px))",
            gap: "20px",
            marginTop: "25px"
        }}>

            <div
                onClick={() => setActiveSection("management")}
                style={{
                    background: "#252943",
                    padding: "25px",
                    borderRadius: "12px",
                    border: "1px solid #454B6B",
                    cursor: "pointer"
                }}
            >
                <h3>Task Management</h3>
                <p>Create, edit and delete tasks.</p>
                <strong>Open →</strong>
            </div>

            <div
                onClick={() => setActiveSection("projectTasks")}
                style={{
                    background: "#252943",
                    padding: "25px",
                    borderRadius: "12px",
                    border: "1px solid #454B6B",
                    cursor: "pointer"
                }}
            >
                <h3>Project Tasks</h3>
                <p>View and manage your Kanban board.</p>
                <strong>Open →</strong>
            </div>

        </div>
    )}

    {activeSection && (
        <button
            onClick={() => setActiveSection("")}
            style={{ marginBottom: "20px" }}
        >
            ← Back to My Tasks
        </button>
    )}

          {activeSection === "management" && (
    <h2>Task Management</h2>
)}
            {activeSection === "management" && (
    <>

            <form
                onSubmit={handleSubmit}
            style={{
    maxWidth: "550px",
    padding: "25px",
 background: "linear-gradient(145deg, #1C2948, #11182B)",
border: "1px solid #8B5CF6",
    borderRadius: "16px",
    marginBottom: "30px",
    boxShadow: "0 8px 25px rgba(0,0,0,0.2)"
}}
            >
              <h3 style={{
    color: "#A78BFA",
    fontSize: "21px",
    fontWeight: "700",
    marginTop: 0,
    marginBottom: "25px",
    textShadow: "0 0 12px rgba(167,139,250,0.25)"
}}>
    {editingId ? "Edit Task" : "Create New Task"}
</h3>

              <label style={{
    color: "#C4B5FD",
    fontSize: "13px",
    fontWeight: "600",
    letterSpacing: "0.4px"
}}>
    Project
</label>
                <select
                    value={projectId}
                    onChange={event => setProjectId(event.target.value)}
                    required
                    style={inputStyle}
                >
                    <option value="">Select Project</option>
                    {projects.map(project => (
                        <option key={project.id} value={project.id}>
                            {project.name}
                        </option>
                    ))}
                </select>

              <label style={{
    color: "#C4B5FD",
    fontSize: "13px",
    fontWeight: "600",
    letterSpacing: "0.4px"
}}>
    Task Title
</label>
                <input
                    value={title}
                    onChange={event => setTitle(event.target.value)}
                    placeholder="Enter task title"
                    required
                    style={inputStyle}
                />

              <label style={{
    color: "#C4B5FD",
    fontSize: "13px",
    fontWeight: "600",
    letterSpacing: "0.4px"
}}>
    Description
</label>
                <textarea
                    value={description}
                    onChange={event => setDescription(event.target.value)}
                    placeholder="Task description"
                    rows="3"
                    style={inputStyle}
                />

             <label style={{
    color: "#C4B5FD",
    fontSize: "13px",
    fontWeight: "600",
    letterSpacing: "0.4px"
}}>
    Assign To
</label>
                <select
                    value={assignedTo}
                    onChange={event => setAssignedTo(event.target.value)}
                    style={inputStyle}
                >
                    <option value="">Unassigned</option>
                    {members.map(member => (
                        <option key={member.user_id} value={member.user_id}>
                            {member.name} (ID: {member.user_id})
                        </option>
                    ))}
                </select>

               <label style={{
    color: "#C4B5FD",
    fontSize: "13px",
    fontWeight: "600",
    letterSpacing: "0.4px"
}}>
    Priority
</label>
                <select
                    value={priority}
                    onChange={event => setPriority(event.target.value)}
                    style={inputStyle}
                >
                    <option value="Low">Low</option>
                    <option value="Medium">Medium</option>
                    <option value="High">High</option>
                </select>

               <label style={{
    color: "#C4B5FD",
    fontSize: "13px",
    fontWeight: "600",
    letterSpacing: "0.4px"
}}>
    Due Date
</label>
                <input
                    type="date"
                    value={dueDate}
                    onChange={event => setDueDate(event.target.value)}
                    style={inputStyle}
                />

              <label style={{
    color: "#C4B5FD",
    fontSize: "13px",
    fontWeight: "600",
    letterSpacing: "0.4px"
}}>
    Status
</label>
                <select
                    value={status}
                    onChange={event => setStatus(event.target.value)}
                    style={inputStyle}
                >
                    <option value="To Do">To Do</option>
                    <option value="In Progress">In Progress</option>
                    <option value="Completed">Completed</option>
                </select>

        
 <button
    type="submit"
    disabled={saving}
    style={{
        padding: "12px 22px",
        background: "linear-gradient(110deg, #8B5CF6, #06B6D4)",
        color: "#FFFFFF",
        border: "none",
        borderRadius: "9px",
        fontWeight: "600",
        cursor: saving ? "not-allowed" : "pointer",
        opacity: saving ? 0.7 : 1,
        boxShadow: "0 0 15px rgba(139,92,246,0.25)"
    }}
>
    {saving
        ? "Saving..."
        : editingId
            ? "Update Task"
            : "Create Task"}
</button>
                {editingId && (
                  <button
    type="button"
    onClick={resetForm}
    style={{
        marginLeft: "10px",
        padding: "12px 20px",
        background: "#252D46",
        color: "#CBD5E1",
        border: "1px solid #454B6B",
        borderRadius: "8px",
        fontWeight: "600",
        cursor: "pointer"
    }}
>
    Cancel
</button>
                )}
            </form>

           {error && (
    <p style={{
        color: "#FB7185",
        background: "rgba(251,113,133,0.1)",
        border: "1px solid rgba(251,113,133,0.3)",
        padding: "10px",
        borderRadius: "8px"
    }}>
        {error}
    </p>
)}

{message && (
    <p style={{
        color: "#34D399",
        background: "rgba(52,211,153,0.1)",
        border: "1px solid rgba(52,211,153,0.3)",
        padding: "10px",
        borderRadius: "8px"
    }}>
        {message}
    </p>
)}
                </>
)}

          {activeSection === "projectTasks" && (
    <>
        <h3>Project Tasks</h3>

            <label>Choose Project</label>
            <select
                value={projectId}
                onChange={event => setProjectId(event.target.value)}
                style={inputStyle}
            >
                {projects.map(project => (
                    <option key={project.id} value={project.id}>
                        {project.name}
                    </option>
                ))}
            </select>

            {loading && <p>Loading tasks...</p>}

            {!loading && filteredTasks.length === 0 && (
                <p>No tasks found for this project.</p>
            )}

            <div style={{
                display: "grid",
                gridTemplateColumns: "repeat(3, minmax(0, 1fr))",
                gap: "15px",
                marginTop: "20px",
                alignItems: "stretch",
                width: "100%",
                boxSizing: "border-box"
            }}>

                {["To Do", "In Progress", "Completed"].map(column => (
                    <div
                        key={column}
                     style={{
    background: "linear-gradient(160deg, #1C2948, #11182B)",
    borderRadius: "14px",
    padding: "16px",
    minHeight: "350px",
    border: column === "To Do"
        ? "1px solid rgba(139,92,246,0.5)"
        : column === "In Progress"
            ? "1px solid rgba(8,145,178,0.5)"
            : "1px solid rgba(16,185,129,0.5)",
    boxShadow: column === "To Do"
        ? "0 0 18px rgba(139,92,246,0.08)"
        : column === "In Progress"
            ? "0 0 18px rgba(8,145,178,0.08)"
            : "0 0 18px rgba(16,185,129,0.08)",
    boxSizing: "border-box"
}}
                    >

                       <h3 style={{
    display: "flex",
    alignItems: "center",
    justifyContent: "space-between",
    color: column === "To Do"
        ? "#A78BFA"
        : column === "In Progress"
            ? "#22D3EE"
            : "#34D399",
    fontSize: "17px",
    fontWeight: "700",
    marginTop: 0,
    marginBottom: "18px",
    paddingBottom: "12px",
    borderBottom: column === "To Do"
        ? "2px solid #8B5CF6"
        : column === "In Progress"
            ? "2px solid #0891B2"
            : "2px solid #10B981",
    textShadow: "0 0 12px rgba(139,92,246,0.25)"
}}>
                            {column} ({groupedTasks[column].length})
                        </h3>

                        {groupedTasks[column].map(task => (
                            <div
                                key={task.id}
                              style={{
   background: "linear-gradient(145deg, #253454, #18243D)",
    padding: "18px",
    borderRadius: "14px",
    marginBottom: "14px",
    border: "1px solid rgba(139,92,246,0.45)",
    textAlign: "left",
    width: "100%",
    boxSizing: "border-box",
    boxShadow: "0 6px 20px rgba(0,0,0,0.25)",
   transition: "all 0.3s ease",
transform: "translateY(-2px)"
}}
                            >

                              <h4 style={{
    color: "#C4B5FD",
    fontSize: "17px",
    fontWeight: "700",
    marginTop: 0,
    marginBottom: "12px",
    textShadow: "0 0 12px rgba(167,139,250,0.3)",
    letterSpacing: "0.3px"
}}>
    {task.title}
</h4>

                             <p style={{
    color: "#B8C1D9",
    fontSize: "13px",
    lineHeight: "1.7",
    marginBottom: "15px",
    letterSpacing: "0.2px"
}}>
                                    {task.description || "No description"}
                                </p>

                               <div style={{
    display: "flex",
    flexWrap: "wrap",
    gap: "10px",
    marginTop: "12px"
}}>
    <span style={{
        background: "#332B52",
        color: "#C4B5FD",
        padding: "6px 10px",
        borderRadius: "20px",
        fontSize: "11px",
        fontWeight: "600",
        border: "1px solid #8B5CF6"
    }}>
        Priority: {task.priority}
    </span>

    <span style={{
        background: "#183746",
        color: "#67E8F9",
        padding: "6px 10px",
        borderRadius: "20px",
        fontSize: "11px",
        fontWeight: "600",
        border: "1px solid #0891B2"
    }}>
        Due: {task.due_date
            ? String(task.due_date).substring(0, 10)
            : "Not set"}
    </span>
</div>

                             <div style={{
    display: "inline-flex",
    alignItems: "center",
    gap: "7px",
    marginTop: "12px",
    marginBottom: "12px",
    background: "#263451",
    color: "#93C5FD",
    padding: "7px 12px",
    borderRadius: "20px",
    border: "1px solid #3B82F6",
    fontSize: "11px",
    fontWeight: "600"
}}>
    <span>👤</span>
    <span>
        Assigned to: {
            members.find(
                member => Number(member.user_id) === Number(task.assigned_to)
            )?.name || "Unassigned"
        }
    </span>
</div>

                                <label style={{
    display: "block",
    color: "#C4B5FD",
    fontSize: "12px",
    fontWeight: "600",
    marginTop: "15px",
    marginBottom: "8px"
}}>
    Change Status
</label>

                                <select
                                    value={task.status}
                                    onChange={event =>
                                        handleStatusChange(task, event.target.value)
                                    }
                                  style={{
    ...inputStyle,
    background: "#151D33",
    color: "#67E8F9",
    border: "1px solid #0891B2",
    borderRadius: "8px",
    fontWeight: "600",
    cursor: "pointer"
}}
                                >
                                    <option value="To Do">To Do</option>
                                    <option value="In Progress">In Progress</option>
                                    <option value="Completed">Completed</option>
                                </select>

                                <div style={{
                                    display: "flex",
                                    gap: "8px",
                                    marginTop: "14px"
                                }}>
                                    <button
                                        onClick={() => handleEdit(task)}
                                      style={{
    flex: 1,
    padding: "9px",
    background: "linear-gradient(110deg, #6D4BC3, #51417D)",
    color: "#FFFFFF",
    border: "1px solid #A78BFA",
    borderRadius: "8px",
    cursor: "pointer",
    fontSize: "12px",
    fontWeight: "600",
    boxShadow: "0 0 10px rgba(139,92,246,0.2)"
}}
                                    >
                                        Edit
                                    </button>

                                    <button
                                        onClick={() => handleDelete(task.id)}
                                      style={{
    flex: 1,
    padding: "9px",
    background: "linear-gradient(110deg, #BE456B, #7F2949)",
    color: "#FFFFFF",
    border: "1px solid #FB7185",
    borderRadius: "8px",
    cursor: "pointer",
    fontSize: "12px",
    fontWeight: "600",
    boxShadow: "0 0 10px rgba(251,113,133,0.2)"
}}
                                    >
                                        Delete
                                    </button>
                                </div>

                            </div>
                        ))}

                        {groupedTasks[column].length === 0 && (
                            <div style={{
                                background: "#202640",
                                border: "1px dashed #454B6B",
                                borderRadius: "10px",
                                padding: "25px 10px",
                                textAlign: "center",
                                marginTop: "10px"
                            }}>
                                <div style={{
                                    fontSize: "26px",
                                    marginBottom: "10px",
                                    opacity: 0.7
                                }}>
                                    {column === "To Do" ? "📋" :
                                        column === "In Progress" ? "⚡" : "🎉"}
                                </div>

                                <p style={{
                                    color: "#A9AEC8",
                                    fontSize: "13px",
                                    margin: 0
                                }}>
                                    No tasks here yet
                                </p>

                                <p style={{
                                    color: "#777F9F",
                                    fontSize: "11px",
                                    marginTop: "6px"
                                }}>
                                    Tasks will appear here
                                </p>
                            </div>
                        )}

                    </div>
                ))}
            </div>
        </>
    )}
    </div>
    );
}

const inputStyle = {
    display: "block",
    width: "100%",
    padding: "11px",
    marginTop: "7px",
    marginBottom: "18px",
    boxSizing: "border-box",
    borderRadius: "8px",
    background: "#151D33",
    color: "#F4F2FF",
    border: "1px solid #394365",
    outline: "none",
    fontSize: "14px"
};

export default Tasks;
