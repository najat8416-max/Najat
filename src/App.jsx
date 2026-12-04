import { useEffect, useState } from "react";
import { apiRequest } from "./services/api";

const catalog = [
  "Database", "Advanced Database", "Accounting 1", "Accounting 2",
  "Managerial Accounting", "Multimedia", "Human Computer Interaction", "AI",
  "Intro to Programming", "Web Programming",
  "Information System Analysis and Design", "E-business", "E-commerce",
  "Web Design", "Social Media", "Marketing", "Finance"
];

const today = () => new Date().toISOString().slice(0, 10);
const nextWeek = () => new Date(Date.now() + 7 * 86400000).toISOString().slice(0, 10);

export default function App() {
  const [page, setPage] = useState("dashboard");
  const [user, setUser] = useState(null);
  const [msg, setMsg] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [name, setName] = useState("");
  const [hours, setHours] = useState(4);
  const [subjects, setSubjects] = useState([]);
  const [plans, setPlans] = useState([]);
  const [tasks, setTasks] = useState([]);
  const [subject, setSubject] = useState("Database");
  const [difficulty, setDifficulty] = useState("medium");
  const [planTitle, setPlanTitle] = useState("My Study Plan");
  const [start, setStart] = useState(today());
  const [end, setEnd] = useState(nextWeek());
  const [planId, setPlanId] = useState("");
  const [subjectId, setSubjectId] = useState("");
  const [topic, setTopic] = useState("");
  const [taskDate, setTaskDate] = useState(today());
  const [duration, setDuration] = useState(1);

  async function load() {
    const [a, b, c] = await Promise.all([
      apiRequest("/subjects"), apiRequest("/plans"), apiRequest("/tasks")
    ]);
    setSubjects(a.subjects);
    setPlans(b.plans);
    setTasks(c.tasks);
    if (b.plans[0]) setPlanId(current => current || b.plans[0].id);
    if (a.subjects[0]) setSubjectId(current => current || a.subjects[0].id);
  }

  useEffect(() => {
    apiRequest("/auth/me").then(async result => {
      setUser(result.user);
      await load();
    }).catch(() => {});
  }, []);

  async function auth(event) {
    event.preventDefault();
    setMsg("");
    try {
      const result = await apiRequest(
        page === "register" ? "/auth/register" : "/auth/login",
        {
          method: "POST",
          body: JSON.stringify(page === "register"
            ? { full_name: name, email, password, available_hours_per_day: Number(hours) }
            : { email, password })
        }
      );
      setUser(result.user);
      setPage("dashboard");
      await load();
    } catch (error) {
      setMsg(error.message);
    }
  }

  async function action(path, body, method = "POST") {
    try {
      await apiRequest(path, {
        method,
        body: body ? JSON.stringify(body) : undefined
      });
      await load();
      setMsg("Your changes have been saved.");
    } catch (error) {
      setMsg(error.message);
    }
  }

  async function logout() {
    try { await apiRequest("/auth/logout", { method: "POST" }); }
    finally {
      setUser(null);
      setPassword("");
      setPage("login");
      setMsg("");
    }
  }

  const completed = tasks.filter(task => task.status === "completed").length;
  const progress = tasks.length ? Math.round((completed / tasks.length) * 100) : 0;
  const todayTasks = tasks.filter(task => String(task.task_date).slice(0, 10) === today());
  const nav = [
    { id: "dashboard", icon: "⌂", label: "Dashboard" },
    { id: "subjects", icon: "▤", label: "My subjects" },
    { id: "study plan", icon: "◷", label: "Study plan" },
    { id: "study tasks", icon: "✓", label: "Daily tasks" }
  ];

  if (!user) {
    return (
      <div className="auth-page">
        <div className="auth-orb auth-orb-one" />
        <div className="auth-orb auth-orb-two" />
        <div className="auth-wrap">
          <div className="auth-brand">
            <div className="brand-mark">✳</div>
            <span>studyflow<span className="brand-star">✦</span></span>
          </div>
          <div className="auth-grid">
            <section className="auth-intro">
              <span className="eyebrow">YOUR SPACE TO GROW</span>
              <h1>A calmer way to<br /><em>reach your goals.</em></h1>
              <p>Bring your subjects, study plans, and daily progress together in one beautiful space.</p>
              <div className="auth-art">
                <div className="art-sun" />
                <div className="art-card art-card-back"><span>YOUR WEEK</span><b>Little steps add up.</b><div className="art-lines"><i /><i /><i /></div></div>
                <div className="art-card art-card-front"><span className="art-check">✓</span><div><b>Study session</b><small>One thing at a time</small></div></div>
                <div className="art-flower">✿</div>
              </div>
              <div className="auth-note"><span>✧</span> Make room for focus, balance, and progress.</div>
            </section>
            <form className="auth-card" onSubmit={auth}>
              <span className="eyebrow">{page === "register" ? "A FRESH START" : "WELCOME BACK"}</span>
              <h2>{page === "register" ? "Create your account" : "Let's get focused."}</h2>
              <p className="auth-subtitle">{page === "register" ? "Set up your personal study space." : "Log in to continue your study journey."}</p>
              {page === "register" && <label>Full name<input value={name} onChange={event => setName(event.target.value)} placeholder="Your name" required minLength="2" /></label>}
              <label>Email address<input type="email" value={email} onChange={event => setEmail(event.target.value)} placeholder="you@example.com" required /></label>
              <label>Password<input type="password" value={password} onChange={event => setPassword(event.target.value)} placeholder="Enter your password" required minLength={page === "register" ? 10 : 1} /></label>
              {page === "register" && <label>Available study hours per day<input type="number" min="1" max="24" value={hours} onChange={event => setHours(event.target.value)} required /></label>}
              {msg && <p className="form-error">{msg}</p>}
              <button className="button-primary auth-submit">{page === "register" ? "Create my account" : "Log in"} <span>→</span></button>
              <p className="auth-switch">{page === "register" ? "Already have an account?" : "New to StudyFlow?"} <button type="button" onClick={() => { setPage(page === "register" ? "login" : "register"); setMsg(""); }}>{page === "register" ? "Log in" : "Create an account"}</button></p>
              <div className="auth-bottom">A LITTLE PROGRESS, EVERY DAY <span>✦</span></div>
            </form>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="app-shell">
      <aside className="sidebar">
        <div className="brand"><span className="brand-mark">✳</span><span>studyflow<span className="brand-star">✦</span></span></div>
        <div className="side-caption">WORKSPACE</div>
        <nav className="side-nav">
          {nav.map(item => (
            <button key={item.id} className={page === item.id ? "nav-item selected" : "nav-item"} onClick={() => { setPage(item.id); setMsg(""); }}>
              <span className="nav-icon">{item.icon}</span>{item.label}
              {page === item.id && <span className="nav-dot" />}
            </button>
          ))}
        </nav>
        <div className="sidebar-quote">
          <span>✿</span>
          <b>Remember</b>
          <p>You don't have to do it all today. Just begin.</p>
        </div>
        <div className="sidebar-user">
          <div className="avatar">{user.full_name?.trim()?.charAt(0)?.toUpperCase() || "S"}</div>
          <div className="user-meta"><b>{user.full_name}</b><small>Student account</small></div>
          <button className="logout-button" onClick={logout} title="Log out">↗</button>
        </div>
      </aside>

      <main className="main-area">
        <header className="topbar">
          <div><span className="topbar-kicker">YOUR PERSONAL STUDY SPACE</span><span className="topbar-title">{nav.find(item => item.id === page)?.label || "StudyFlow"}</span></div>
          <div className="topbar-right"><span className="date-chip">✧ &nbsp; {new Date().toLocaleDateString(undefined, { weekday: "short", month: "short", day: "numeric" })}</span><div className="top-avatar">{user.full_name?.charAt(0)?.toUpperCase() || "S"}</div></div>
        </header>

        <div className="page-content">
          {msg && <div className="notice"><span>✧</span>{msg}<button onClick={() => setMsg("")}>×</button></div>}

          {page === "dashboard" && <>
            <section className="welcome-row">
              <div><span className="eyebrow">A NEW DAY, A NEW PAGE</span><h1>Hello, {user.full_name.split(" ")[0]} <span>✿</span></h1><p>Small steps today make a big difference tomorrow.</p></div>
              <button className="button-primary" onClick={() => setPage("study tasks")}>+ Add a study task</button>
            </section>
            <section className="hero-card">
              <div className="hero-copy"><span className="hero-label">YOUR STUDY JOURNEY</span><h2>Make today<br /><em>count.</em></h2><p>Stay consistent, celebrate your progress, and give yourself time to grow.</p><button className="hero-button" onClick={() => setPage("study plan")}>View my study plan <span>→</span></button></div>
              <div className="hero-illustration"><div className="hero-circle" /><div className="hero-plant">✿</div><div className="hero-note"><span>THIS IS YOUR TIME</span><b>Focus on<br />what matters.</b><i>✦</i></div><div className="hero-sparkle sparkle-one">✧</div><div className="hero-sparkle sparkle-two">✳</div></div>
            </section>
            <section className="stats-grid">
              <StatCard icon="▤" label="My subjects" value={subjects.length} note="Keep learning" tone="lavender" />
              <StatCard icon="◷" label="Study plans" value={plans.length} note="Your bigger picture" tone="peach" />
              <StatCard icon="✓" label="Total tasks" value={tasks.length} note="One step at a time" tone="sage" />
              <StatCard icon="✦" label="Completed" value={completed} note={tasks.length ? `${progress}% of all tasks` : "Ready when you are"} tone="rose" />
            </section>
            <section className="dashboard-lower">
              <div className="content-card today-card"><div className="section-heading"><div><span className="eyebrow">KEEP YOUR MOMENTUM</span><h2>Today's tasks</h2></div><button className="text-link" onClick={() => setPage("study tasks")}>See all →</button></div>
                {todayTasks.length ? todayTasks.map(task => <Task key={task.id} t={task} action={action} />) : <EmptyState icon="☼" title="A little room to breathe" text="No tasks for today. Add one whenever you're ready." action={() => setPage("study tasks")} actionText="Add a task" />}
              </div>
              <div className="content-card progress-card"><span className="eyebrow">YOUR PROGRESS</span><h2>You're growing.</h2><div className="progress-ring" style={{ "--progress": `${progress}%` }}><div><b>{progress}%</b><small>complete</small></div></div><p>{completed} of {tasks.length} study tasks completed</p><div className="progress-track"><span style={{ width: `${progress}%` }} /></div><small className="gentle-note">Every completed task is a win. Keep going ✿</small></div>
            </section>
          </>}

          {page === "subjects" && <>
            <PageIntro eyebrow="BUILD YOUR LEARNING ROUTINE" title="My subjects" description="All the topics you're working towards, gathered in one place." />
            <section className="content-card form-card"><div className="section-heading"><div><span className="eyebrow">ADD TO YOUR LIST</span><h2>Add a subject</h2></div><span className="card-flower">✿</span></div>
              <form className="form-grid" onSubmit={event => { event.preventDefault(); action("/subjects", { name: subject, difficulty_level: difficulty }); }}>
                <label>Subject<select value={subject} onChange={event => setSubject(event.target.value)}>{catalog.map(item => <option key={item}>{item}</option>)}</select></label>
                <label>Difficulty level<select value={difficulty} onChange={event => setDifficulty(event.target.value)}><option value="easy">Easy</option><option value="medium">Medium</option><option value="hard">Hard</option></select></label>
                <button className="button-primary form-button">Add subject <span>+</span></button>
              </form>
            </section>
            <div className="list-heading"><h2>Your learning list</h2><span>{subjects.length} subjects</span></div>
            <section className="subject-grid">{subjects.length ? subjects.map((item, index) => <article className="subject-card" key={item.id}><div className={`subject-symbol symbol-${index % 4}`}>{["✧", "◈", "✿", "⌘"][index % 4]}</div><div className="subject-info"><b>{item.name}</b><span>{item.difficulty_level} level</span></div><span className="subject-number">{String(index + 1).padStart(2, "0")}</span></article>) : <EmptyState icon="▤" title="Your subject list is waiting" text="Add your first subject to get started." />}</section>
          </>}

          {page === "study plan" && <>
            <PageIntro eyebrow="MAKE TIME FOR WHAT MATTERS" title="My study plan" description="Set a time frame for your goals and keep your study journey on track." />
            <section className="content-card form-card"><div className="section-heading"><div><span className="eyebrow">A PLAN WITH PURPOSE</span><h2>Create a study plan</h2></div><span className="card-flower">◷</span></div>
              <form className="form-grid plan-form" onSubmit={event => { event.preventDefault(); action("/plans", { title: planTitle, start_date: start, end_date: end }); }}>
                <label className="wide-field">Plan name<input value={planTitle} onChange={event => setPlanTitle(event.target.value)} placeholder="e.g. Midterm preparation" required /></label>
                <label>Start date<input type="date" value={start} onChange={event => setStart(event.target.value)} required /></label>
                <label>End date<input type="date" value={end} min={start} onChange={event => setEnd(event.target.value)} required /></label>
                <button className="button-primary form-button">Create my plan <span>→</span></button>
              </form>
            </section>
            <div className="list-heading"><h2>Your plans</h2><span>{plans.length} saved</span></div>
            <section className="content-card plan-list">{plans.length ? plans.map((plan, index) => <article className="plan-row" key={plan.id}><div className="plan-icon">{index % 2 ? "✧" : "◷"}</div><div className="plan-details"><b>{plan.title}</b><span>{String(plan.start_date).slice(0, 10)} <i>→</i> {String(plan.end_date).slice(0, 10)}</span></div><span className="plan-tag">Study plan</span></article>) : <EmptyState icon="◷" title="Your first plan starts here" text="Create a study plan to organize the weeks ahead." />}</section>
          </>}

          {page === "study tasks" && <>
            <PageIntro eyebrow="PROGRESS, NOT PERFECTION" title="Daily study tasks" description="Break your study goals into small, manageable sessions." />
            <section className="content-card form-card"><div className="section-heading"><div><span className="eyebrow">MAKE A LITTLE PROGRESS</span><h2>Add a study task</h2></div><span className="card-flower">✓</span></div>
              {!plans.length || !subjects.length ? <div className="setup-hint">First, add at least one subject and create a study plan. Then you can add your tasks here.</div> : <form className="form-grid task-form" onSubmit={event => { event.preventDefault(); action("/tasks", { study_plan_id: planId, subject_id: subjectId, topic, task_date: taskDate, duration_hours: Number(duration), status: "not started" }); setTopic(""); }}>
                <label>Study plan<select value={planId} onChange={event => setPlanId(event.target.value)}>{plans.map(plan => <option key={plan.id} value={plan.id}>{plan.title}</option>)}</select></label>
                <label>Subject<select value={subjectId} onChange={event => setSubjectId(event.target.value)}>{subjects.map(item => <option key={item.id} value={item.id}>{item.name}</option>)}</select></label>
                <label className="wide-field">Topic or task<input value={topic} onChange={event => setTopic(event.target.value)} placeholder="What would you like to study?" required /></label>
                <label>Date<input type="date" value={taskDate} onChange={event => setTaskDate(event.target.value)} required /></label>
                <label>Duration (hours)<input type="number" min="0.25" max="24" step="0.25" value={duration} onChange={event => setDuration(event.target.value)} required /></label>
                <button className="button-primary form-button">Add task <span>+</span></button>
              </form>}
            </section>
            <div className="list-heading"><h2>All study tasks</h2><span>{tasks.length} tasks · {completed} completed</span></div>
            <section className="content-card task-list">{tasks.length ? tasks.map(task => <Task key={task.id} t={task} action={action} />) : <EmptyState icon="✓" title="Nothing on your list yet" text="Add your first study task and build your momentum." />}</section>
          </>}
          <footer className="app-footer">Made for your goals, one day at a time <span>✦</span></footer>
        </div>
      </main>
    </div>
  );
}

function StatCard({ icon, label, value, note, tone }) {
  return <article className={`stat-card ${tone}`}><div className="stat-top"><span>{label}</span><i>{icon}</i></div><b className="stat-value">{value}</b><small>{note}</small></article>;
}

function PageIntro({ eyebrow, title, description }) {
  return <section className="page-intro"><span className="eyebrow">{eyebrow}</span><h1>{title}</h1><p>{description}</p></section>;
}

function EmptyState({ icon, title, text, action, actionText }) {
  return <div className="empty-state"><span>{icon}</span><b>{title}</b><p>{text}</p>{action && <button className="text-link" onClick={action}>{actionText} →</button>}</div>;
}

function Task({ t, action }) {
  return <div className="task-row"><span className={`task-check ${t.status === "completed" ? "is-done" : ""}`}>{t.status === "completed" ? "✓" : "✧"}</span><div className="task-main"><b>{t.topic}</b><small>{t.subject_name} <span>·</span> {String(t.task_date).slice(0, 10)} <span>·</span> {t.duration_hours} hour(s)</small></div><select aria-label={`Status for ${t.topic}`} className={`status-select status-${t.status.replace(" ", "-")}`} value={t.status} onChange={event => action(`/tasks/${t.id}`, { status: event.target.value }, "PATCH")}><option value="not started">Not started</option><option value="in progress">In progress</option><option value="completed">Completed</option></select></div>;
}
