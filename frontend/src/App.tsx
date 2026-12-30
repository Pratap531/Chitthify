import {

  useEffect,

  useMemo,

  useRef,

  useState,

} from "react";

import type { ChangeEvent } from "react";

import "./App.css";

const API = "http://localhost:5000/api/emails";

const AUTH_API = "http://localhost:5000/auth";

type User = {
  id: string;
  email: string;
  name: string;
  avatarUrl: string | null;
};

type AuthUserPayload = Partial<User> & {
  picture?: string | null;
  photoURL?: string | null;
  photo?: string | null;
  image?: string | null;
  avatar?: string | null;
  profilePicture?: string | null;
  displayName?: string | null;
  photos?: Array<string | { value?: string | null; url?: string | null }>;
};

type Sender = {

  id: string;

  email: string;

  name: string | null;

};

type EmailStatus =
  | "SCHEDULED"
  | "SENDING"
  | "SENT"
  | "FAILED"
  | "CANCELLED";

type Email = {

  id: string;

  recipient: string;

  subject: string;

  body: string;

  scheduledAt: string;

  sentAt: string | null;

  status: EmailStatus;

  error: string | null;

  senderId: string;

  sender?: Sender;

};

type Page =

  | "scheduled"

  | "sent"

  | "compose"

  | "detail";

function Icon({

  name,

  size = 19,

}: {

  name:

  | "clock"

  | "send"

  | "search"

  | "refresh"


  | "back"

  | "paperclip"

  | "chevron"

  | "calendar"

  | "trash";

  size?: number;

}) {

  const common = {

    width: size,

    height: size,

    viewBox: "0 0 24 24",

    fill: "none",

    stroke: "currentColor",

    strokeWidth: 1.8,

    strokeLinecap: "round" as const,

    strokeLinejoin: "round" as const,

  };

  const paths = {

    clock: (

      <>

        <circle cx="12" cy="12" r="9" />

        <path d="M12 7v5l3 2" />

      </>

    ),

    send: (

      <>

        <path d="M21 3 9.8 14.2" />

        <path d="m21 3-7.1 18-4.1-6.8L3 10.1 21 3Z" />

      </>

    ),

    search: (

      <>

        <circle cx="11" cy="11" r="6.5" />

        <path d="m16 16 4.5 4.5" />

      </>

    ),

    refresh: (

      <>

        <path d="M20 11a8 8 0 0 0-14.7-4.2L4 9" />

        <path d="M4 5v4h4" />

        <path d="M4 13a8 8 0 0 0 14.7 4.2L20 15" />

        <path d="M20 19v-4h-4" />

      </>

    ),

    back: (

      <>

        <path d="m15 18-6-6 6-6" />

        <path d="M9 12h12" />

      </>

    ),

    paperclip: (

      <path d="m20.5 11.5-8.4 8.4a5 5 0 0 1-7.1-7.1l8.5-8.5a3.5 3.5 0 0 1 5 5l-8.5 8.5a2 2 0 0 1-2.8-2.8l7.5-7.5" />

    ),

    chevron: <path d="m7 10 5 5 5-5" />,

    calendar: (

      <>

        <rect

          x="3.5"

          y="5"

          width="17"

          height="15.5"

          rx="2"

        />

        <path d="M7 3v4M17 3v4M3.5 9h17" />

      </>

    ),

    trash: (

      <>

        <path d="M4 7h16" />

        <path d="M9 7V4h6v3" />

        <path d="m7 7 1 13h8l1-13" />

      </>

    ),

  };

  return <svg {...common}>{paths[name]}</svg>;

}

function App() {

  const [loggedIn, setLoggedIn] = useState(false);
  const [showProfileMenu, setShowProfileMenu] = useState(false);

  const [user, setUser] = useState<User | null>(null);

  const [page, setPage] = useState<Page>("scheduled");

  const [emails, setEmails] = useState<Email[]>([]);

  const [senders, setSenders] = useState<Sender[]>([]);

  const [selectedEmail, setSelectedEmail] =

    useState<Email | null>(null);

  const [search, setSearch] = useState("");

  const [showSchedulePanel, setShowSchedulePanel] =

    useState(false);

  const [scheduleTime, setScheduleTime] =

    useState("");

  const [recipient, setRecipient] =

    useState("");

  const [recipients, setRecipients] =

    useState<string[]>([]);

  const [fileName, setFileName] =

    useState("");

  const [subject, setSubject] =

    useState("");

  const [body, setBody] =

    useState("");

  const [senderId, setSenderId] =

    useState("");

  const [email, setEmail] =

    useState("");

  const [password, setPassword] =

    useState("");

  const [delaySeconds, setDelaySeconds] =

    useState("1");

  const [hourlyLimit, setHourlyLimit] =

    useState("100");

  const [loading, setLoading] =

    useState(false);

  const [listLoading, setListLoading] =

    useState(false);

  const [notice, setNotice] =

    useState("");

  const [cancelNotice, setCancelNotice] =

    useState("");

  const [cancellingEmailId, setCancellingEmailId] =

    useState<string | null>(null);

  const fileInputRef =

    useRef<HTMLInputElement>(null);

  async function loadEmails(silent = false) {

    if (!silent) {

      setListLoading(true);

    }

    try {

      const [

        scheduledResponse,

        sentResponse,

        senderResponse,

      ] = await Promise.all([

        fetch(`${API}/scheduled`, {

          credentials: "include",

        }),

        fetch(`${API}/sent`, {

          credentials: "include",

        }),

        fetch(`${API}/senders`, {

          credentials: "include",

        }),

      ]);

      if (

        !scheduledResponse.ok ||

        !sentResponse.ok ||

        !senderResponse.ok

      ) {

        throw new Error("Failed to load email data");

      }

      const scheduledData =

        await scheduledResponse.json();

      const sentData =

        await sentResponse.json();

      const senderData =

        await senderResponse.json();

      const scheduled: Email[] =

        Array.isArray(scheduledData)

          ? scheduledData

          : [];

      const sent: Email[] =

        Array.isArray(sentData)

          ? sentData

          : [];

      const validSenders: Sender[] =

        Array.isArray(senderData)

          ? senderData.filter(

            (sender: Sender) =>

              sender.email !== "YOUR_ETHEREAL_USER"

          )

          : [];

      setEmails([...scheduled, ...sent]);

      setSenders(validSenders);

      if (

        !senderId &&

        validSenders.length > 0

      ) {

        setSenderId(validSenders[0].id);

      }

    } catch {

      setNotice("Backend is not reachable.");

    } finally {

      if (!silent) {

        setListLoading(false);

      }

    }

  }

  async function cancelEmail(item: Email) {
    if (item.status !== "SCHEDULED") {
      return;
    }

    const confirmed = window.confirm(
      `Cancel the scheduled email to ${item.recipient}?`
    );

    if (!confirmed) {
      return;
    }

    setCancellingEmailId(item.id);
    setCancelNotice("");

    try {
      const response = await fetch(
        `${API}/${encodeURIComponent(item.id)}/cancel`,
        {
          method: "POST",
          credentials: "include",
        }
      );

      const result = await response.json().catch(() => ({}));

      if (!response.ok) {
        throw new Error(
          typeof result.error === "string"
            ? result.error
            : "Failed to cancel email"
        );
      }

      const cancelledEmail = result.email as Email | undefined;

      if (cancelledEmail) {
        setEmails((current) =>
          current.map((existing) =>
            existing.id === cancelledEmail.id
              ? cancelledEmail
              : existing
          )
        );

        setSelectedEmail((current) =>
          current?.id === cancelledEmail.id
            ? cancelledEmail
            : current
        );
      }

      setCancelNotice(result.message || "Email cancelled successfully.");
      await loadEmails(true);
    } catch (error) {
      setCancelNotice(
        error instanceof Error
          ? error.message
          : "Failed to cancel email"
      );
    } finally {
      setCancellingEmailId(null);
    }
  }

  useEffect(() => {

    async function checkAuth() {

      try {

        const response = await fetch(

          `${AUTH_API}/me`,

          {

            credentials: "include",

          }

        );

        if (!response.ok) {

          setLoggedIn(false);

          return;

        }

        const data = await response.json();

        if (data.authenticated && data.user) {
          const authUser = data.user as AuthUserPayload;
          const photoFromPhotos = Array.isArray(authUser.photos)
            ? authUser.photos
                .map((photo) =>
                  typeof photo === "string"
                    ? photo
                    : photo?.value || photo?.url || ""
                )
                .find(Boolean)
            : undefined;

          const avatarUrl =
            authUser.avatarUrl ||
            authUser.picture ||
            authUser.photoURL ||
            authUser.photo ||
            authUser.image ||
            authUser.avatar ||
            authUser.profilePicture ||
            photoFromPhotos ||
            null;

          setUser({
            id: authUser.id || "",
            email: authUser.email || "",
            name: authUser.name || authUser.displayName || "User",
            avatarUrl,
          });

          setLoggedIn(true);

        } else {

          setLoggedIn(false);

        }

      } catch {

        setLoggedIn(false);

      }

    }

    void checkAuth();

  }, []);

  useEffect(() => {

    if (!loggedIn) return;

    void loadEmails();

    const intervalId = window.setInterval(() => {

      void loadEmails(true);

    }, 3000);

    return () => {

      window.clearInterval(intervalId);

    };

  }, [loggedIn]);

  const scheduledEmails = useMemo(

    () =>

      emails

        .filter(

          (item) =>

            (item.status === "SCHEDULED" || item.status === "SENDING")

        )

        .filter((item) =>

          `${item.recipient} ${item.subject} ${item.body}`

            .toLowerCase()

            .includes(search.toLowerCase())

        )

        .sort(

          (a, b) =>

            new Date(a.scheduledAt).getTime() -

            new Date(b.scheduledAt).getTime()

        ),

    [emails, search]

  );

  const sentEmails = useMemo(

    () =>

      emails

        .filter(

          (item) =>

            item.status === "SENT" ||

            item.status === "FAILED" ||

            item.status === "CANCELLED"

        )

        .filter((item) =>

          `${item.recipient} ${item.subject} ${item.body}`

            .toLowerCase()

            .includes(search.toLowerCase())

        )

        .sort(

          (a, b) =>

            new Date(

              b.sentAt || b.scheduledAt

            ).getTime() -

            new Date(

              a.sentAt || a.scheduledAt

            ).getTime()

        ),

    [emails, search]

  );

  function login() {

    window.location.href =

      `${AUTH_API}/google`;

  }

  async function logout() {

    try {

      await fetch(`${AUTH_API}/logout`, {

        method: "POST",

        credentials: "include",

      });

    } finally {

      setUser(null);

      setLoggedIn(false);

      setPage("scheduled");

    }

  }

  function formatDate(value: string) {

    return new Date(value).toLocaleString(

      "en-IN",

      {

        weekday: "short",

        hour: "numeric",

        minute: "2-digit",

      }

    );

  }

  function formatFullDate(value: string) {

    return new Date(value).toLocaleString(

      "en-IN",

      {

        dateStyle: "medium",

        timeStyle: "short",

      }

    );

  }

  function handleLeadFileChange(

    event: ChangeEvent<HTMLInputElement>

  ) {

    const file = event.target.files?.[0];

    if (!file) {

      return;

    }

    setFileName(file.name);

    setNotice("");

    void file.text().then((text) => {

      const matches =

        text.match(

          /[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/gi

        ) || [];

      const detectedEmails =

        Array.from(

          new Set(

            matches.map((item) =>

              item.trim().toLowerCase()

            )

          )

        );

      setRecipients(detectedEmails);

      if (detectedEmails.length === 0) {

        setNotice(

          "No email addresses found in the file."

        );

        return;

      }

      setNotice(

        `${detectedEmails.length} email${detectedEmails.length === 1

          ? ""

          : "s"

        } detected.`

      );

    });

    event.target.value = "";

  }

  function removeRecipient(

    emailToRemove: string

  ) {

    setRecipients((current) =>

      current.filter(

        (item) => item !== emailToRemove

      )

    );

  }

  async function scheduleEmail() {

    if (!scheduleTime) {

      setNotice(

        "Choose a delivery time first."

      );

      setShowSchedulePanel(true);

      return;

    }

    const manualRecipients = recipient

      .split(/[,\n;]/)

      .map((item) =>

        item.trim().toLowerCase()

      )

      .filter(Boolean);

    const targetRecipients =

      recipients.length > 0

        ? recipients

        : Array.from(

          new Set(manualRecipients)

        );

    if (targetRecipients.length === 0) {

      setNotice(

        "Add at least one recipient or upload a lead list."

      );

      return;

    }

    if (!subject.trim()) {

      setNotice("Subject is required.");

      return;

    }

    if (!body.trim()) {

      setNotice("Email body is required.");

      return;

    }

    const startTime =

      new Date(scheduleTime).getTime();

    if (Number.isNaN(startTime)) {

      setNotice("Invalid schedule time.");

      return;

    }

    if (startTime <= Date.now()) {

      setNotice(

        "Please choose a future date and time."

      );

      return;

    }

    const parsedDelaySeconds =

      Math.max(

        0,

        Number(delaySeconds) || 0

      );

    const parsedHourlyLimit =

      Math.max(

        1,

        Math.floor(

          Number(hourlyLimit) || 1

        )

      );

    /*

     * Frontend spacing:

     * - user selected delay

     * - hourly limit converted to minimum spacing

     *

     * The backend will also enforce its own

     * server-side rate limiting.

     */

    const spacingFromHourlyLimit =

      60 * 60 * 1000 /

      parsedHourlyLimit;

    const spacingMs = Math.max(

      1000,

      parsedDelaySeconds * 1000,

      spacingFromHourlyLimit

    );

    setLoading(true);

    setNotice("");

    let scheduledCount = 0;

    try {

      for (

        let index = 0;

        index < targetRecipients.length;

        index++

      ) {

        const scheduledAt =

          new Date(

            startTime +

            index * spacingMs

          ).toISOString();

        const response =

          await fetch(

            `${API}/schedule`,

            {

              method: "POST",

              headers: {

                "Content-Type":

                  "application/json",

              },

              credentials: "include",

              body: JSON.stringify({

                recipient:

                  targetRecipients[index],

                subject: subject.trim(),

                body: body.trim(),

                scheduledAt,

                senderId:

                  senderId || undefined,

              }),

            }

          );

        const data =

          await response.json();

        if (!response.ok) {

          throw new Error(

            data.error ||

            "Failed to schedule email"

          );

        }

        scheduledCount++;

        setNotice(

          `Scheduling ${scheduledCount} of ${targetRecipients.length}...`

        );

      }

      setNotice(

        `${scheduledCount} email${scheduledCount === 1

          ? ""

          : "s"

        } scheduled successfully.`

      );

      setRecipient("");

      setRecipients([]);

      setFileName("");

      setSubject("");

      setBody("");

      setScheduleTime("");

      setShowSchedulePanel(false);

      await loadEmails();

      setPage("scheduled");

    } catch (error) {

      setNotice(

        `Scheduled ${scheduledCount} of ${targetRecipients.length}. ${error instanceof Error

          ? error.message

          : "Failed to schedule the remaining emails."

        }`

      );

    } finally {

      setLoading(false);

    }

  }

  function openEmail(item: Email) {
    setSelectedEmail(item);
    setCancelNotice("");
    setPage("detail");
  }

  function currentList() {

    return page === "sent"

      ? sentEmails

      : scheduledEmails;

  }

  function setTomorrow(

    hour: number,

    minute: number

  ) {

    const value = new Date();

    value.setDate(

      value.getDate() + 1

    );

    value.setHours(

      hour,

      minute,

      0,

      0

    );

    const offset =

      value.getTimezoneOffset() *

      60000;

    setScheduleTime(

      new Date(

        value.getTime() - offset

      )

        .toISOString()

        .slice(0, 16)

    );

  }

  if (!loggedIn) {

    return (

      <div className="login-screen">

        <div className="login-card">

          <h1>Chitthify</h1>
          <p style={{ marginTop: -8, color: "#7b8794" }}>Har email, sahi waqt par.</p>

          <button

            className="google-button"

            onClick={login}

          >

            <span className="google-g">

              G

            </span>

            Login with Google

          </button>

          <div className="login-divider">

            <span>

              or sign up through email

            </span>

          </div>

          <input

            className="login-input"

            placeholder="Email ID"

            type="email"

            value={email}

            onChange={(event) =>

              setEmail(

                event.target.value

              )

            }

          />

          <input

            className="login-input"

            placeholder="Password"

            type="password"

            value={password}

            onChange={(event) =>

              setPassword(

                event.target.value

              )

            }

          />

          <button

            className="login-button"

            onClick={login}

          >

            Login

          </button>

        </div>

      </div>

    );

  }

  if (page === "compose") {

    return (

      <div className="compose-page">

        <input

          ref={fileInputRef}

          type="file"

          accept=".csv,.txt,text/csv,text/plain"

          hidden

          onChange={

            handleLeadFileChange

          }

        />

        <div className="compose-header">

          <button

            type="button"

            className="icon-button"

            onClick={() =>

              setPage("scheduled")

            }

          >

            <Icon

              name="back"

              size={25}

            />

          </button>

          <h1>

            Compose New Email

          </h1>

          <div className="compose-actions">

            <button

              type="button"

              className="icon-button"

              onClick={() =>

                fileInputRef.current?.click()

              }

            >

              <Icon name="paperclip" />

            </button>

            <button

              type="button"

              className={

                `icon-button ${showSchedulePanel

                  ? "green-icon"

                  : ""

                }`

              }

              onClick={() =>

                setShowSchedulePanel(

                  (value) => !value

                )

              }

            >

              <Icon name="clock" />

            </button>

            <button

              type="button"

              className="outline-green-button"

              disabled={loading}

              onClick={() => {

                void scheduleEmail();

              }}

            >

              {loading ? "Scheduling..." : "Send Later"}

            </button>

          </div>

        </div>

        <form

          className="compose-form"

          onSubmit={(event) => {

            event.preventDefault();

            void scheduleEmail();

          }}

        >

          <div className="compose-row">

            <label>From</label>

            <select

              value={senderId}

              onChange={(event) =>

                setSenderId(

                  event.target.value

                )

              }

            >

              {senders.map((sender) => (

                <option

                  key={sender.id}

                  value={sender.id}

                >

                  {sender.email}

                </option>

              ))}

            </select>

          </div>

          <div className="compose-row">

            <label>To</label>

            <div className="recipient-upload-area">

              <div className="recipient-content">

                {recipients

                  .slice(0, 4)

                  .map((item) => (

                    <span

                      className="recipient-chip"

                      key={item}

                    >

                      {item}

                      <button

                        type="button"

                        onClick={() =>

                          removeRecipient(

                            item

                          )

                        }

                      >

                        ×

                      </button>

                    </span>

                  ))}

                {recipients.length > 4 && (

                  <span className="recipient-chip more-chip">

                    +{recipients.length - 4}

                  </span>

                )}

                <input

                  placeholder={

                    recipients.length > 0

                      ? ""

                      : "recipient\\@example.com"

                  }

                  value={recipient}

                  onChange={(event) =>

                    setRecipient(

                      event.target.value

                    )

                  }

                />

              </div>

              <button

                type="button"

                className="upload-list-button"

                onClick={() =>

                  fileInputRef.current?.click()

                }

              >

                ↥ Upload List

              </button>

            </div>

            {fileName && (

              <div className="upload-summary">

                {recipients.length} email

                {recipients.length === 1

                  ? ""

                  : "s"} detected ·{" "}

                {fileName}

              </div>

            )}

          </div>

          <div className="compose-row">

            <label>Subject</label>

            <input

              placeholder="Subject"

              value={subject}

              onChange={(event) =>

                setSubject(

                  event.target.value

                )

              }

            />

          </div>

          <div className="settings-row">

            <div>

              <span>

                Delay between 2 emails

              </span>

              <input

                type="number"

                min="0"

                value={delaySeconds}

                onChange={(event) =>

                  setDelaySeconds(

                    event.target.value

                  )

                }

              />

            </div>

            <div>

              <span>

                Hourly Limit

              </span>

              <input

                type="number"

                min="1"

                value={hourlyLimit}

                onChange={(event) =>

                  setHourlyLimit(

                    event.target.value

                  )

                }

              />

            </div>

          </div>

          <div className="editor">

            <div className="editor-placeholder">

              Type Your Reply...

            </div>

            <div className="toolbar">

              <span>↶</span>

              <span>↷</span>

              <span>|</span>

              <b>Tt</b>

              <b>B</b>

              <i>I</i>

              <u>U</u>

              <span>≡</span>

              <span>↕</span>

              <span>1.</span>

              <span>•</span>

              <span>→</span>

              <span>←</span>

              <span>❝</span>

              <span>▤</span>

              <span>S̶</span>

            </div>

            <textarea

              value={body}

              onChange={(event) =>

                setBody(

                  event.target.value

                )

              }

              placeholder=""

            />

          </div>

          {showSchedulePanel && (

            <div className="schedule-popover">

              <h3>

                Send Later

              </h3>

              <label>

                Pick date & time

              </label>

              <div className="date-input-wrapper">

                <input

                  type="datetime-local"

                  value={scheduleTime}

                  onChange={(event) =>

                    setScheduleTime(

                      event.target.value

                    )

                  }

                />

                <Icon

                  name="calendar"

                  size={17}

                />

              </div>

              <button

                type="button"

                className="preset"

                onClick={() =>

                  setTomorrow(10, 0)

                }

              >

                Tomorrow, 10:00 AM

              </button>

              <button

                type="button"

                className="preset"

                onClick={() =>

                  setTomorrow(11, 0)

                }

              >

                Tomorrow, 11:00 AM

              </button>

              <button

                type="button"

                className="preset"

                onClick={() =>

                  setTomorrow(15, 0)

                }

              >

                Tomorrow, 3:00 PM

              </button>

              <div className="popover-actions">

                <button

                  type="button"

                  onClick={() =>

                    setShowSchedulePanel(

                      false

                    )

                  }

                >

                  Cancel

                </button>

                <button

                  type="button"

                  className="done-button"

                  onClick={() => {

                    if (!scheduleTime) {

                      setNotice(

                        "Choose a date and time first."

                      );

                      return;

                    }

                    setShowSchedulePanel(

                      false

                    );

                  }}

                >

                  Done

                </button>

              </div>

            </div>

          )}

          {notice && (

            <div className="compose-notice">

              {notice}

            </div>

          )}

        </form>

      </div>

    );

  }

  if (

    page === "detail" &&

    selectedEmail

  ) {

    return (

      <div className="detail-page">

        <div className="detail-header">

          <button

            type="button"

            className="icon-button"

            onClick={() =>

              setPage(

                selectedEmail.status ===

                  "SENT" ||

                  selectedEmail.status ===

                  "FAILED" ||

                  selectedEmail.status ===

                  "CANCELLED"

                  ? "sent"

                  : "scheduled"

              )

            }

          >

            <Icon

              name="back"

              size={26}

            />

          </button>

          <h1>

            {selectedEmail.sender?.name ||

              "Email"}{" "}

            | {selectedEmail.subject}

          </h1>

        </div>

        <div className="detail-toolbar">
          <span
            className={`status-pill ${
              selectedEmail.status === "SENT"
                ? "sent-status"
                : selectedEmail.status === "FAILED"
                  ? "failed-status"
                  : selectedEmail.status === "CANCELLED"
                    ? "cancelled-status"
                    : selectedEmail.status === "SENDING"
                      ? "sending-status"
                      : "scheduled-status"
            }`}
          >
            {selectedEmail.status === "SENT"
              ? "Sent"
              : selectedEmail.status === "FAILED"
                ? "Failed"
                : selectedEmail.status === "CANCELLED"
                  ? "Cancelled"
                  : selectedEmail.status === "SENDING"
                    ? "Sending..."
                    : "Scheduled"}
          </span>

          {selectedEmail.status === "SCHEDULED" && (
            <button
              type="button"
              className="cancel-email-button"
              onClick={() => void cancelEmail(selectedEmail)}
              disabled={cancellingEmailId === selectedEmail.id}
            >
              {cancellingEmailId === selectedEmail.id
                ? "Cancelling..."
                : "Cancel scheduled email"}
            </button>
          )}

          {selectedEmail.status === "SENDING" && (
            <span className="cancel-hint">
              Cancellation is unavailable after sending has started.
            </span>
          )}
        </div>

        {cancelNotice && (
          <div
            className={`cancel-notice ${
              cancelNotice.toLowerCase().includes("successfully") ||
              cancelNotice.toLowerCase().includes("already cancelled")
                ? "cancel-notice-success"
                : "cancel-notice-error"
            }`}
            role="status"
          >
            {cancelNotice}
          </div>
        )}

        <div className="detail-message">

          <div className="detail-sender">

            <div className="large-avatar">

              {(

                selectedEmail.sender?.name ||

                "E"

              )[0].toUpperCase()}

            </div>

            <div>

              <strong>

                {selectedEmail.sender

                  ?.name ||

                  "Ethereal Sender"}

              </strong>

              <span>

                &lt;

                {selectedEmail.sender

                  ?.email ||

                  "sender\\@example.com"}

                &gt;

              </span>

              <small>

                to me

              </small>

            </div>

            <time>

              {formatFullDate(

                selectedEmail.sentAt ||

                selectedEmail.scheduledAt

              )}

            </time>

          </div>

          <div className="detail-body">

            {selectedEmail.body

              .split("\n")

              .map((line, index) => (

                <p

                  key={`${line}-${index}`}

                >

                  {line || "\u00A0"}

                </p>

              ))}

          </div>

          {selectedEmail.status ===

            "FAILED" &&

            selectedEmail.error && (

              <div className="compose-notice">

                Failed:{" "}

                {selectedEmail.error}

              </div>

            )}

        </div>

      </div>

    );

  }

  const list = currentList();

  return (

    <div className="mail-app">

      <aside className="sidebar">

        <div className="brand">
          <div className="logo">Chitthify</div>
          <div className="brand-tagline">Har email, sahi waqt par.</div>
        </div>

        <div className="profile-menu-wrapper">
          <button
            type="button"
            className="profile-card"
            onClick={() => setShowProfileMenu((open) => !open)}
            aria-expanded={showProfileMenu}
            aria-haspopup="menu"
          >

            <div className="avatar">
              <span className="avatar-fallback">
                {user?.name?.trim()?.charAt(0).toUpperCase() || "U"}
              </span>
              {user?.avatarUrl && (
                <img
                  src={user.avatarUrl}
                  alt=""
                  referrerPolicy="no-referrer"
                  onError={(event) => {
                    event.currentTarget.style.display = "none";
                  }}
                />
              )}
            </div>

          <div className="profile-info">

            <strong>

              {user?.name || "User"}

            </strong>

            <span>

              {user?.email || ""}

            </span>

          </div>

          <Icon

            name="chevron"

            size={17}

          />

        </button>

          {showProfileMenu && (
            <div className="profile-dropdown" role="menu">
              <button
                type="button"
                role="menuitem"
                className="logout-button"
                onClick={() => {
                  setShowProfileMenu(false);
                  void logout();
                }}
              >
                Log out
              </button>
            </div>
          )}
        </div>

        <button

          type="button"

          className="compose-button"

          onClick={() => {

            setNotice("");

            setPage("compose");

          }}

        >

          Compose

        </button>

        <div className="sidebar-label">

          CORE

        </div>

        <button

          type="button"

          className={

            `nav-item ${page === "scheduled"

              ? "active"

              : ""

            }`

          }

          onClick={() =>

            setPage("scheduled")

          }

        >

          <Icon name="clock" />

          <span>

            Scheduled

          </span>

          <strong>

            {scheduledEmails.length}

          </strong>

        </button>

        <button

          type="button"

          className={

            `nav-item ${page === "sent"

              ? "active"

              : ""

            }`

          }

          onClick={() =>

            setPage("sent")

          }

        >

          <Icon name="send" />

          <span>

            History

          </span>

          <strong>

            {sentEmails.length}

          </strong>

        </button>

      </aside>

      <main className="mail-content">

        <div className="mail-toolbar">

          <div className="search-box">

            <Icon name="search" />

            <input

              placeholder="Search"

              value={search}

              onChange={(event) =>

                setSearch(

                  event.target.value

                )

              }

            />

          </div>

          <button

            type="button"

            className="toolbar-button"

            onClick={() =>

              void loadEmails()

            }

            disabled={listLoading}

          >

            <Icon name="refresh" />

          </button>

        </div>

        <div className="message-list">

          {listLoading ? (

            <div className="empty-state">

              <h2>

                Loading...

              </h2>

              <p>

                Loading your emails.

              </p>

            </div>

          ) : list.length === 0 ? (

            <div className="empty-state">

              <h2>

                {page === "sent"

                  ? "No email history"

                  : "No scheduled emails"}

              </h2>

              <p>

                {page === "sent"

                  ? "Sent, failed, and cancelled emails will appear here."

                  : "Scheduled emails will appear here."}

              </p>

            </div>

          ) : (

            list.map((item) => (

              <button

                type="button"

                className="message-row"

                key={item.id}

                onClick={() =>

                  openEmail(item)

                }

              >

                <div className="message-left">

                  <strong>

                    To:{" "}

                    {item.recipient}

                  </strong>

                </div>

                <div className="message-center">

                  <span

                    className={

                      `status-pill ${item.status ===

                        "SENT"

                        ? "sent-status"

                        : item.status ===
                          "FAILED"
                          ? "failed-status"
                          : item.status === "CANCELLED"
                          ? "cancelled-status"
                          : item.status === "SENDING"
                            ? "sending-status"
                            : "scheduled-status"

                      }`

                    }

                  >

                    {item.status === "SENT" ? (
                      "Sent"
                    ) : item.status === "FAILED" ? (
                      "Failed"
                    ) : item.status === "CANCELLED" ? (
                      "Cancelled"
                    ) : item.status === "SENDING" ? (
                      "Sending..."
                    ) : (
                      <>
                        <Icon name="clock" size={13} />
                        {formatDate(item.scheduledAt)}
                      </>
                    )}

                  </span>

                  <strong>

                    {item.subject}

                  </strong>

                  <span className="message-preview">

                    {" "}

                    - {item.body}

                  </span>

                </div>

              </button>

            ))

          )}

        </div>

      </main>

    </div>

  );

}

export default App;