import { useCallback, useEffect, useRef, useState } from "react";
import { auth, type Account } from "./auth/api";
import { AuthForm } from "./auth/AuthForm";
import { ApiError } from "./http";
import { Landing } from "./landing/Landing";
import { api } from "./tasks/api";
import { Board } from "./tasks/Board";
import { columns, type Destination, type Status, type Task, type TaskInput } from "./tasks/model";
import { TaskDialog } from "./tasks/TaskDialog";
import { useBoard } from "./tasks/useBoard";
import { Icon } from "./ui/Icon";
import { BoardProgress } from "./ui/BoardProgress";
import { SiteHeader } from "./ui/SiteHeader";

type Editor = { task: Task | null; status: Status; trigger: HTMLElement };
const authChanged = "mantra.auth.changed";
const path = window.location.pathname.replace(/\/+$/, "") || "/";
const isBoard = path === "/board";
const isAuthPage = path === "/sign-in" || path === "/register";

export function App() {
  const [account, setAccount] = useState<Account | null | undefined>(undefined);
  const [error, setError] = useState("");
  const sequence = useRef(0);

  const checkSession = useCallback(async () => {
    const current = ++sequence.current;
    try {
      const profile = await auth.me();
      if (sequence.current === current) {
        setAccount(profile);
        setError("");
      }
    } catch (failure) {
      if (sequence.current !== current) return;
      if (failure instanceof ApiError && failure.status === 401) {
        setAccount(null);
        setError("");
      } else {
        setError("Could not check your session.");
      }
    }
  }, []);

  useEffect(() => {
    const onStorage = (event: StorageEvent) => {
      if (event.key === authChanged) {
        setAccount(undefined);
        void checkSession();
      }
    };
    const onFocus = () => { void checkSession(); };
    void checkSession();
    window.addEventListener("storage", onStorage);
    window.addEventListener("focus", onFocus);
    return () => {
      window.removeEventListener("storage", onStorage);
      window.removeEventListener("focus", onFocus);
      sequence.current++;
    };
  }, [checkSession]);

  const expired = useCallback(() => {
    sequence.current++;
    setAccount(null);
  }, []);

  const redirect = account && isAuthPage ? "/board" : account === null && isBoard ? "/sign-in" : null;
  useEffect(() => {
    if (redirect) window.location.replace(redirect);
  }, [redirect]);

  useEffect(() => {
    if (isBoard) document.title = "Your board · Mantra To-do";
    if (isAuthPage) document.title = (path === "/register" ? "Create an account" : "Sign in") + " · Mantra To-do";
  }, []);

  function changeAccount(next: Account | null) {
    sequence.current++;
    setAccount(next);
    setError("");
    try { localStorage.setItem(authChanged, String(Date.now())); } catch { /* The cookie still controls the session. */ }
  }

  if (!isBoard && !isAuthPage) return <Landing signedIn={Boolean(account)} />;
  if (account === undefined || redirect) return <>
    <SiteHeader />
    <main className="site-container site-main">
      {error ? <div className="session-error" role="alert">
        <p>{error}</p><button className="secondary-button" type="button" onClick={checkSession}>Try again</button>
      </div> : <p role="status">Loading…</p>}
    </main>
  </>;
  if (account === null) return <AuthForm registering={path === "/register"} onSignedIn={changeAccount} />;
  return <AccountBoard key={account.id} account={account} onSessionExpired={expired}
    onSignedOut={() => changeAccount(null)} />;
}

function AccountBoard({ account, onSignedOut, onSessionExpired }: {
  account: Account; onSignedOut: () => void; onSessionExpired: () => void;
}) {
  const board = useBoard(onSessionExpired);
  const [editor, setEditor] = useState<Editor | null>(null);
  const [deleted, setDeleted] = useState<Task | null>(null);
  const [announcement, setAnnouncement] = useState("");
  const [signingOut, setSigningOut] = useState(false);
  const [logoutError, setLogoutError] = useState("");

  async function signOut() {
    setSigningOut(true);
    setLogoutError("");
    try {
      await auth.logout();
      onSignedOut();
    } catch {
      setLogoutError("Could not sign out. Please try again.");
    } finally {
      setSigningOut(false);
    }
  }

  function openEditor(next: Editor) {
    board.clearError();
    setEditor(next);
  }

  function closeEditor(focus?: () => HTMLElement | null) {
    const trigger = editor?.trigger;
    setEditor(null);
    requestAnimationFrame(() => (focus?.() ?? trigger)?.focus());
  }

  async function save(input: TaskInput) {
    if (!editor) return;
    const task = editor.task;
    const snapshot = task
      ? await board.mutate(() => api.update(task.id, input))
      : await board.mutate(() => api.create(input));
    if (!snapshot) return;
    const id = task?.id ?? ("created_id" in snapshot && typeof snapshot.created_id === "string" ? snapshot.created_id : null);
    closeEditor(id ? () => findCard(id) : undefined);
    setAnnouncement(task ? "Task updated" : "Task added");
  }

  async function remove() {
    if (!editor?.task) return;
    const id = editor.task.id;
    const snapshot = await board.mutate(() => api.remove(id));
    if (!snapshot) return;
    setDeleted(snapshot.deleted);
    closeEditor(() => document.getElementById("undo-delete"));
    setAnnouncement("Task deleted. Undo is available.");
  }

  async function restore() {
    if (!deleted) return;
    const task = deleted;
    if (await board.mutate(() => api.restore(task.id))) {
      setDeleted(null);
      setAnnouncement("Task restored");
      requestAnimationFrame(() => findCard(task.id)?.focus());
    }
  }

  async function move(id: string, target: Destination) {
    if (await board.mutate(() => api.move(id, target))) {
      setAnnouncement("Task moved to " + columns.find(({ id: status }) => status === target.status)?.label);
    }
  }

  return <>
    <SiteHeader>
      <span className="account-email" title={account.email}>{account.email}</span>
      <button type="button" className="secondary-button" disabled={signingOut || board.busy || Boolean(editor)} onClick={signOut}>
        Sign out
      </button>
    </SiteHeader>
    <main className="site-container site-main">
      <header className="page-lead">
        <div className="board-title">
          <h1>Your board</h1>
          {board.tasks.length > 0 && <BoardProgress tasks={board.tasks} />}
          {board.ready && board.canImport && <button className="text-button" type="button"
            disabled={board.busy || signingOut} onClick={board.importPrevious}>Import tasks from this browser</button>}
        </div>
        {board.ready && <button className="primary-button" type="button" disabled={board.busy || signingOut}
          onClick={(event) => openEditor({ task: null, status: "not-started", trigger: event.currentTarget })}>
          <Icon name="plus" />Add task
        </button>}
      </header>
      {logoutError && <p className="field-error" role="alert">{logoutError}</p>}
      {!board.ready && !board.error && <p role="status">Loading tasks…</p>}
      {!editor && board.error && <div className="board-message" role="alert">
        <span>{board.error}</span>
        <button className="secondary-button" type="button" disabled={board.busy} onClick={() => void board.load()}>Refresh board</button>
      </div>}
      {board.ready && <section className="board-panel" aria-label="Task board">
        <Board tasks={board.tasks} busy={board.busy || signingOut}
          onSelect={(task, trigger) => openEditor({ task, status: task.status, trigger })}
          onMove={move}
          controls={{
            onAdd: (status, trigger) => openEditor({ task: null, status, trigger }),
            onSort: async (status) => {
              if (await board.mutate(() => api.sort(status))) setAnnouncement("Tasks sorted by title");
            },
          }} />
      </section>}
      {editor && <TaskDialog task={editor.task} status={editor.status} busy={board.busy} error={board.error}
        onSave={save} onDelete={remove} onClose={() => { board.clearError(); closeEditor(); }} />}
      {deleted && <div className="toast">
        <span>Task deleted</span>
        <button className="secondary-button" id="undo-delete" type="button" disabled={board.busy} onClick={restore}>Undo</button>
        <button className="icon-button" type="button" aria-label="Dismiss notification" onClick={() => {
          setDeleted(null);
          requestAnimationFrame(() => document.querySelector<HTMLElement>(`[data-column="${deleted.status}"] .lane-add`)?.focus());
        }}>
          <Icon name="close" />
        </button>
      </div>}
      <div className="sr-only" role="status" aria-atomic="true">{announcement}</div>
    </main>
  </>;
}

function findCard(id: string) {
  return document.querySelector<HTMLButtonElement>('[data-id="' + CSS.escape(id) + '"] .task-card');
}
