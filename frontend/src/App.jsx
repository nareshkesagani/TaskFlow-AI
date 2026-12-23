
import { useState, useEffect } from "react";
import Register from "./components/Register";
import Login from "./components/Login";
import Projects from "./components/Projects";
import Tasks from "./components/Tasks";
import { supabase } from "./lib/supabaseClient";

function App() {
    const [isLoggedIn, setIsLoggedIn] = useState(false);
    const [loading, setLoading] = useState(true);
    const [userName, setUserName] = useState("");
    const [userEmail, setUserEmail] = useState("");
    const [activePage, setActivePage] = useState("Dashboard");

   const [stats, setStats] = useState(null);

const [aiSummary, setAiSummary] = useState("");
const [aiLoading, setAiLoading] = useState(false);
const [aiError, setAiError] = useState("");

const [aiProjects, setAiProjects] = useState([]);
const [selectedProjectId, setSelectedProjectId] = useState("");
    const [dashboardLoading, setDashboardLoading] = useState(false);
    const [dashboardError, setDashboardError] = useState("");
    const [refreshKey, setRefreshKey] = useState(0);

    // Check login session
    useEffect(() => {
        async function checkSession() {
            const { data, error } = await supabase.auth.getSession();

            if (error) {
                console.log("Session error:", error.message);
            }

           setIsLoggedIn(!!data.session);

if (data.session) {
    const user = data.session.user;

    setUserName(
        user.user_metadata?.full_name ||
        user.email?.split("@")[0] ||
        "User"
    );
    setUserEmail(user.email || "");
}

setLoading(false);
        }

        checkSession();

        const {
            data: { subscription }
        } = supabase.auth.onAuthStateChange((_event, session) => {
    setIsLoggedIn(!!session);

    if (session) {
        const user = session.user;

      setUserName(
    user.user_metadata?.full_name ||
    user.email?.split("@")[0] ||
    "User"
);

setUserEmail(user.email || "");

} else {
    setUserName("");
    setUserEmail("");
}
});

        return () => subscription.unsubscribe();
    }, []);

    // Fetch dashboard statistics
    useEffect(() => {
        if (!isLoggedIn) {
            setStats(null);
            return;
        }

        async function fetchDashboardStats() {
            try {
                setDashboardLoading(true);
                setDashboardError("");

                const { data, error } = await supabase.auth.getSession();

                if (error || !data.session) {
                    throw new Error("Please log in again.");
                }

                const response = await fetch(
                    "http://localhost:5000/api/dashboard/stats",
                    {
                        method: "GET",
                        headers: {
                            Authorization: `Bearer ${data.session.access_token}`,
                            "Content-Type": "application/json"
                        }
                    }
                );

                const result = await response.json();

                if (!response.ok) {
                    throw new Error(
                        result.message || "Failed to load dashboard."
                    );
                }

                setStats(result.stats);
            } catch (error) {
                console.error("Dashboard error:", error.message);
                setDashboardError(error.message);
            } finally {
                setDashboardLoading(false);
            }
        }

        fetchDashboardStats();
    }, [isLoggedIn, refreshKey]);
    // Load projects for AI Assistant
async function fetchAIProjects() {
    try {
        const { data, error } = await supabase.auth.getSession();

        if (error || !data.session) {
            throw new Error("Please log in again.");
        }
      

        const response = await fetch(
            "http://localhost:5000/api/projects",
            {
                headers: {
                    Authorization: `Bearer ${data.session.access_token}`
                }
            }
        );

        const result = await response.json();

        if (!response.ok) {
            throw new Error(result.message || "Failed to load projects.");
        }

      setAiProjects(
    Array.isArray(result)
        ? result
        : result.projects || []
);
    } catch (error) {
        setAiError(error.message);
    }
}
// Load projects when AI Assistant page opens
useEffect(() => {
    if (activePage === "AI Assistant") {
        fetchAIProjects();
    }
}, [activePage]);
// Generate AI Project Summary
async function generateProjectSummary() {
    if (!selectedProjectId) {
        setAiError("Please select a project first.");
        return;
    }

    setAiLoading(true);
    setAiError("");
    setAiSummary("");

    try {
        const { data, error } = await supabase.auth.getSession();

        if (error || !data.session) {
            throw new Error("Please log in again.");
        }

        const response = await fetch(
            "http://localhost:5000/api/ai/project-summary",
            {
                method: "POST",
                headers: {
                    Authorization: `Bearer ${data.session.access_token}`,
                    "Content-Type": "application/json"
                },
                body: JSON.stringify({
                    projectId: selectedProjectId
                })
            }
        );

        const result = await response.json();

        if (!response.ok) {
            throw new Error(result.message || "Failed to generate summary.");
        }

        setAiSummary(result.summary);

    } catch (error) {
        setAiError(error.message);
    } finally {
        setAiLoading(false);
    }
}

    // Logout
    async function handleLogout() {
        const { error } = await supabase.auth.signOut();

        if (error) {
            console.log("Logout error:", error.message);
        }
    }

    const menuItems = [
        { name: "Dashboard", icon: "▦" },
        { name: "Projects", icon: "▣" },
        { name: "My Tasks", icon: "✓" },
        { name: "Team Members", icon: "♙" },
        { name: "AI Assistant", icon: "✦" }
    ];

    if (loading) {
        return <h2 style={{ padding: "30px" }}>Checking login session...</h2>;
    }

    // Login and registration screen
    if (!isLoggedIn) {
        return (
            <div style={styles.authPage}>
                <h1>TaskFlow AI</h1>
                <p>Manage projects. Organize tasks. Work smarter.</p>

                <div style={styles.authContainer}>
                    <Register />
                    <hr />
                    <Login onLogin={() => setIsLoggedIn(true)} />
                </div>
            </div>
        );
    }

    // Main page content
    function renderPage() {
        switch (activePage) {
           case "Dashboard":
    return (
        <div>
            <div style={{
                display: "flex",
                justifyContent: "space-between",
                alignItems: "center",
                flexWrap: "wrap",
                gap: "20px",
                marginBottom: "35px"
            }}>
                <div>
                    <p style={{
                        color: "#22D3EE",
                        fontSize: "12px",
                        fontWeight: "700",
                        letterSpacing: "2px"
                    }}>
                        YOUR AI WORKSPACE
                    </p>

                    <h1 style={{ fontSize: "30px", margin: "8px 0", color: "#F8FAFC" }}>
                        Welcome back, {userName || "User"} 👋
                    </h1>

                    <p style={{ color: "#94A3B8", margin: 0 }}>
                        Here's what's happening in your workspace today.
                    </p>
                </div>

                <button
                    style={styles.refreshButton}
                    onClick={() => setRefreshKey(prev => prev + 1)}
                >
                    ↻ Refresh Dashboard
                </button>
            </div>

            {dashboardLoading && <p>Loading your workspace statistics...</p>}
            {dashboardError && <p style={{ color: "#F87171" }}>{dashboardError}</p>}

            <div style={styles.statsGrid}>
                <StatCard title="Total Tasks" value={stats?.total_tasks} icon="▤" accent="#A78BFA" />
                <StatCard title="In Progress" value={stats?.in_progress_tasks} icon="◷" accent="#22D3EE" />
                <StatCard title="Completed" value={stats?.completed_tasks} icon="✓" accent="#34D399" />
                <StatCard title="Overdue" value={stats?.overdue_tasks} icon="!" accent="#FB7185" />
                <StatCard title="Total Projects" value={stats?.total_projects} icon="▣" accent="#FBBF24" />
            </div>

            <div style={{ ...styles.welcomeCard, marginTop: "30px" }}>
                <p style={{ color: "#22D3EE", letterSpacing: "2px", fontSize: "11px" }}>
                    WORKSPACE OVERVIEW
                </p>
                <h2 style={{ color: "#F8FAFC" }}>Your productivity at a glance</h2>
                <p style={{ color: "#94A3B8", lineHeight: "1.7" }}>
                    Manage your projects, organize tasks and collaborate with your team.
                </p>
                <button
                    style={styles.primaryButton}
                    onClick={() => setActivePage("Projects")}
                >
                    Explore Projects →
                </button>
            </div>

            <div style={{
                marginTop: "22px",
                padding: "25px",
                borderRadius: "18px",
                background: "linear-gradient(120deg, #211A42, #14243A)",
                border: "1px solid rgba(139,92,246,0.35)"
            }}>
                <h2 style={{ color: "#DDD6FE" }}>✦ AI Project Assistant</h2>
                <p style={{ color: "#A5B4D0" }}>
                    Get intelligent task suggestions and project progress summaries.
                </p>
                <button
                    style={styles.primaryButton}
                    onClick={() => setActivePage("AI Assistant")}
                >
                    Open AI Assistant →
                </button>
            </div>
        </div>
    );

            case "Projects":
                return <Projects />;

            case "My Tasks":
                return <Tasks />;

            case "Team Members":
                return (
                    <div>
                        <h1>Team Members</h1>
                        <p>
                            Open Projects to view and manage members of each project.
                        </p>
                        <button
                            style={styles.primaryButton}
                            onClick={() => setActivePage("Projects")}
                        >
                            Go to Projects
                        </button>
                    </div>
                );

           case "AI Assistant":
    return (
        <div>
            <h1>AI Assistant ✦</h1>

            <div style={{
                ...styles.welcomeCard,
                padding: "25px",
                marginTop: "20px"
            }}>
                <h2>AI Project Summary</h2>

                <p>
                    Select a project and let AI analyze its actual tasks,
                    progress and priorities.
                </p>

                <select
                    value={selectedProjectId}
                    onChange={(e) => {
                        setSelectedProjectId(e.target.value);
                        setAiSummary("");
                        setAiError("");
                    }}
                    style={{
                        padding: "12px",
                        borderRadius: "8px",
                        width: "100%",
                        maxWidth: "400px",
                        marginTop: "15px"
                    }}
                >
                    <option value="">Select a project</option>

                    {aiProjects.map(project => (
                        <option
                            key={project.id}
                            value={project.id}
                        >
                            {project.name}
                        </option>
                    ))}
                </select>

                <div style={{ marginTop: "20px" }}>
                    <button
                        style={styles.primaryButton}
                        onClick={generateProjectSummary}
                        disabled={aiLoading}
                    >
                        {aiLoading
                            ? "Generating Summary..."
                            : "✦ Generate Summary"}
                    </button>
                </div>

                {aiError && (
                    <p style={{ color: "#FB7185" }}>
                        {aiError}
                    </p>
                )}

                {aiSummary && (
                    <div style={{
                        marginTop: "25px",
                        padding: "20px",
                        background: "#11182B",
                        borderRadius: "12px",
                        border: "1px solid #8B5CF6"
                    }}>
                        <h2 style={{ color: "#A78BFA" }}>
                            ✦ AI Generated Summary
                        </h2>

                        <p style={{
                            whiteSpace: "pre-wrap",
                            lineHeight: "1.8"
                        }}>
                            {aiSummary}
                        </p>
                    </div>
                )}
            </div>
        </div>
    );

            default:
                return null;
        }
    }

    return (
        <div style={styles.appLayout}>

            {/* LEFT SIDEBAR */}
            <aside style={styles.sidebar}>
                <div style={styles.logo}>
                    <span style={styles.logoIcon}>✦</span>
                    <span>TaskFlow AI</span>
                </div>

                <p style={styles.menuHeading}>WORKSPACE</p>

                <nav>
                    {menuItems.map(item => (
                        <button
                            key={item.name}
                            onClick={() => setActivePage(item.name)}
                            style={{
                                ...styles.menuButton,
                                ...(activePage === item.name
                                    ? styles.activeMenuButton
                                    : {})
                            }}
                        >
                            <span style={styles.menuIcon}>{item.icon}</span>
                            {item.name}
                        </button>
                    ))}
                </nav>

               <div style={styles.sidebarBottom}>

    {/* USER PROFILE */}
   <div style={styles.profileBox}>
    <div style={styles.profileAvatar}>
        {userName.charAt(0).toUpperCase() || "U"}
    </div>

    <div style={styles.profileDetails}>
        <div style={styles.profileName}>
            {userName || "User"}
        </div>

        <div style={styles.profileEmail}>
            {userEmail}
        </div>
    </div>
</div>

    {/* LOGOUT */}
    <button
        onClick={handleLogout}
        style={styles.logoutButton}
    >
        ⇥ Logout
    </button>

</div>
            </aside>

            {/* MAIN CONTENT */}
            <main style={styles.mainContent}>
                <header style={styles.topBar}>
                    <span>{activePage}</span>
                    <span style={styles.workspaceLabel}>My Workspace</span>
                </header>

                <section style={styles.contentArea}>
                    {renderPage()}
                </section>
            </main>
        </div>
    );
}

// Dashboard statistic card
function StatCard({ title, value, icon, accent }) {
    return (
        <div style={{
            background: "linear-gradient(145deg, #18213A, #11182B)",
            padding: "22px",
            borderRadius: "16px",
            border: "1px solid rgba(139,92,246,0.18)",
            boxShadow: "0 8px 25px rgba(0,0,0,0.2)",
            position: "relative",
            overflow: "hidden"
        }}>
            <div style={{
                display: "flex",
                justifyContent: "space-between",
                alignItems: "center"
            }}>
                <p style={{
                    color: "#94A3B8",
                    fontSize: "13px",
                    margin: 0
                }}>
                    {title}
                </p>

                <span style={{
                    color: accent,
                    fontSize: "22px",
                    fontWeight: "bold",
                    textShadow: `0 0 12px ${accent}`
                }}>
                    {icon}
                </span>
            </div>

            <h1 style={{
                color: accent,
                fontSize: "34px",
                margin: "18px 0 5px",
                textShadow: `0 0 15px ${accent}55`
            }}>
                {value ?? 0}
            </h1>

            <div style={{
                height: "3px",
                width: "45px",
                borderRadius: "5px",
                background: accent,
                boxShadow: `0 0 10px ${accent}`
            }} />
        </div>
    );
}

// UI styles

const styles = {
    appLayout: {
        display: "flex",
        minHeight: "100vh",
        background: "#090D1B",
        fontFamily: "'Inter', 'Segoe UI', sans-serif",
        color: "#F1F5F9"
    },

    sidebar: {
        width: "250px",
        minWidth: "250px",
        background: "linear-gradient(180deg, #11172B 0%, #0D1223 100%)",
        color: "#FFFFFF",
        padding: "28px 18px",
        display: "flex",
        flexDirection: "column",
        boxSizing: "border-box",
        borderRight: "1px solid rgba(139,92,246,0.18)"
    },

    logo: {
        display: "flex",
        alignItems: "center",
        gap: "12px",
        fontSize: "22px",
        fontWeight: "800",
        marginBottom: "48px",
        paddingLeft: "8px",
        letterSpacing: "-0.5px"
    },

    logoIcon: {
        color: "#A78BFA",
        fontSize: "30px",
        textShadow: "0 0 15px #8B5CF6"
    },

    menuHeading: {
        color: "#64748B",
        fontSize: "10px",
        fontWeight: "700",
        letterSpacing: "2px",
        paddingLeft: "12px",
        marginBottom: "15px"
    },

    menuButton: {
        display: "flex",
        alignItems: "center",
        gap: "14px",
        width: "100%",
        padding: "14px 13px",
        marginBottom: "8px",
        border: "1px solid transparent",
        borderRadius: "12px",
        background: "transparent",
        color: "#9CAAC5",
        fontSize: "14px",
        textAlign: "left",
        cursor: "pointer",
        transition: "all 0.2s ease"
    },

    activeMenuButton: {
        background: "linear-gradient(110deg, rgba(139,92,246,0.25), rgba(34,211,238,0.08))",
        border: "1px solid rgba(139,92,246,0.4)",
        color: "#FFFFFF",
        fontWeight: "700",
        boxShadow: "0 0 18px rgba(139,92,246,0.12)"
    },

    menuIcon: {
        fontSize: "19px",
        width: "22px",
        textAlign: "center",
        color: "#A78BFA"
    },

    profileBox: {
        display: "flex",
        alignItems: "center",
        gap: "11px",
        padding: "13px 10px",
        marginBottom: "12px",
        background: "rgba(30,41,70,0.65)",
        borderRadius: "14px",
        border: "1px solid rgba(148,163,184,0.15)",
        width: "100%",
        boxSizing: "border-box"
    },

    profileAvatar: {
        width: "36px",
        height: "36px",
        minWidth: "36px",
        borderRadius: "50%",
        background: "linear-gradient(135deg, #8B5CF6, #22D3EE)",
        color: "#FFFFFF",
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        fontSize: "14px",
        fontWeight: "bold",
        boxShadow: "0 0 15px rgba(139,92,246,0.3)"
    },

    profileDetails: {
        flex: 1,
        minWidth: 0,
        display: "flex",
        flexDirection: "column",
        gap: "5px"
    },

    profileName: {
        color: "#F8FAFC",
        fontSize: "13px",
        fontWeight: "700"
    },

    profileEmail: {
        color: "#94A3B8",
        fontSize: "10px",
        overflow: "hidden",
        textOverflow: "ellipsis",
        whiteSpace: "nowrap"
    },

    sidebarBottom: {
        marginTop: "auto",
        borderTop: "1px solid rgba(148,163,184,0.15)",
        paddingTop: "20px"
    },

    logoutButton: {
        width: "100%",
        padding: "13px",
        background: "transparent",
        border: "1px solid transparent",
        borderRadius: "10px",
        color: "#94A3B8",
        textAlign: "left",
        fontSize: "14px",
        cursor: "pointer"
    },

    mainContent: {
        flex: 1,
        minWidth: 0,
        background: "#090D1B"
    },

    topBar: {
        height: "72px",
        background: "rgba(17,23,43,0.85)",
        backdropFilter: "blur(16px)",
        borderBottom: "1px solid rgba(139,92,246,0.15)",
        display: "flex",
        justifyContent: "space-between",
        alignItems: "center",
        padding: "0 35px",
        fontWeight: "700",
        color: "#F8FAFC",
        position: "sticky",
        top: 0,
        zIndex: 10
    },

    workspaceLabel: {
        color: "#A78BFA",
        fontSize: "12px",
        fontWeight: "600",
        background: "rgba(139,92,246,0.12)",
        border: "1px solid rgba(139,92,246,0.2)",
        borderRadius: "20px",
        padding: "8px 15px"
    },

    contentArea: {
        padding: "35px",
        maxWidth: "1500px",
        margin: "auto",
        color: "#F1F5F9"
    },

    pageHeading: {
        display: "flex",
        justifyContent: "space-between",
        alignItems: "center",
        flexWrap: "wrap",
        gap: "15px",
        marginBottom: "30px"
    },

    statsGrid: {
        display: "grid",
        gridTemplateColumns: "repeat(auto-fit, minmax(170px, 1fr))",
        gap: "18px"
    },

    statCard: {
        background: "linear-gradient(145deg, #18213A, #11182B)",
        padding: "23px",
        borderRadius: "16px",
        border: "1px solid rgba(139,92,246,0.2)",
        boxShadow: "0 8px 25px rgba(0,0,0,0.2)"
    },

    statTitle: {
        color: "#94A3B8",
        fontSize: "13px"
    },

    statValue: {
        color: "#C4B5FD",
        fontSize: "32px",
        marginBottom: "5px",
        textShadow: "0 0 15px rgba(139,92,246,0.3)"
    },

    welcomeCard: {
        background: "linear-gradient(135deg, #171D35, #11182B)",
        padding: "28px",
        borderRadius: "18px",
        marginTop: "28px",
        border: "1px solid rgba(34,211,238,0.16)",
        color: "#F1F5F9",
        boxShadow: "0 10px 30px rgba(0,0,0,0.18)"
    },

    refreshButton: {
        background: "linear-gradient(110deg, #8B5CF6, #6366F1)",
        color: "#FFFFFF",
        border: "none",
        borderRadius: "10px",
        padding: "12px 19px",
        cursor: "pointer",
        fontWeight: "600",
        boxShadow: "0 0 18px rgba(139,92,246,0.2)"
    },

    primaryButton: {
        background: "linear-gradient(110deg, #8B5CF6, #6366F1)",
        color: "#FFFFFF",
        border: "none",
        borderRadius: "10px",
        padding: "12px 19px",
        cursor: "pointer"
    },

    authPage: {
        fontFamily: "'Inter', 'Segoe UI', sans-serif",
        maxWidth: "500px",
        margin: "40px auto",
        padding: "20px",
        color: "#F1F5F9"
    },

    authContainer: {
        marginTop: "25px",
        padding: "25px",
        background: "#151D33",
        border: "1px solid rgba(139,92,246,0.25)",
        borderRadius: "18px",
        boxShadow: "0 15px 40px rgba(0,0,0,0.3)"
    }
};



export default App;
